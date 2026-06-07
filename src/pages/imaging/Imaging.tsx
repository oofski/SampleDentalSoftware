import { useMemo, useRef, useState } from 'react';
import {
  Images, Camera, ScanLine, Filter, Type, Circle as CircleIcon, Ruler,
  MoveRight, Trash2, Share2, Paperclip, Sun, Contrast, Columns2, X,
  LayoutGrid, RadioTower, Aperture, Crosshair, Check,
} from 'lucide-react';
import type { ImageAnnotation, ImageRecord, ImageType, Patient } from '@/types';
import { useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { getPatient, providerName } from '@/data/selectors';
import { StatTile, SectionCard, EmptyState, Badge } from '@/components/ui/primitives';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { patientInitials, patientName } from '@/utils/format';
import { formatDateMed, relativeDay, todayISO } from '@/utils/dates';
import { uid } from '@/utils/id';
import './imaging.css';

// ---------------------------------------------------------------------------
// Image-type metadata (label + icon used across the module).
// ---------------------------------------------------------------------------

const IMAGE_TYPES: ImageType[] = ['bitewing', 'periapical', 'pano', 'fmx', 'photo', 'cbct'];

const TYPE_META: Record<ImageType, { label: string; short: string }> = {
  bitewing: { label: 'Bitewing', short: 'BW' },
  periapical: { label: 'Periapical', short: 'PA' },
  pano: { label: 'Panoramic', short: 'PAN' },
  fmx: { label: 'Full Mouth Series', short: 'FMX' },
  photo: { label: 'Intraoral Photo', short: 'PHOTO' },
  cbct: { label: 'CBCT', short: 'CBCT' },
};

const ANNOTATION_COLORS = ['#f43f5e', '#f59e0b', '#22d3ee', '#a3e635', '#ffffff'];

type AnnoKind = ImageAnnotation['kind'];

// ---------------------------------------------------------------------------
// Deterministic PRNG so a given seed always renders the same radiograph.
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// MockRadiograph — a deterministic, X-ray-like SVG seeded by `seed`.
// No external assets: keeps the app fully offline.
// ---------------------------------------------------------------------------

function ToothShape({
  x, y, w, h, rng, root = true,
}: { x: number; y: number; w: number; h: number; rng: () => number; root?: boolean }) {
  const crownH = h * (root ? 0.42 : 0.85);
  const shade = 150 + Math.floor(rng() * 70);
  const fill = `rgb(${shade},${shade - 6},${shade - 18})`;
  // Occasional radiolucency (dark spot) hinting at caries — purely decorative.
  const caries = rng() > 0.82;
  return (
    <g>
      <rect
        x={x} y={y} width={w} height={crownH} rx={w * 0.32}
        fill={fill} stroke="rgba(0,0,0,0.25)" strokeWidth={0.6}
      />
      {root && (
        <>
          <path
            d={`M${x + w * 0.16},${y + crownH} Q${x + w * 0.2},${y + h} ${x + w * 0.34},${y + h}`}
            fill="none" stroke={fill} strokeWidth={w * 0.22} strokeLinecap="round"
          />
          <path
            d={`M${x + w * 0.84},${y + crownH} Q${x + w * 0.8},${y + h} ${x + w * 0.66},${y + h}`}
            fill="none" stroke={fill} strokeWidth={w * 0.22} strokeLinecap="round"
          />
        </>
      )}
      {caries && (
        <circle
          cx={x + w * (0.3 + rng() * 0.4)} cy={y + crownH * 0.5}
          r={w * 0.12} fill="rgba(8,10,14,0.55)"
        />
      )}
    </g>
  );
}

function MockRadiograph({
  seed, type, brightness = 100, contrast = 100,
}: { seed: number; type: ImageType; brightness?: number; contrast?: number }) {
  const W = 320;
  const H = 200;
  const rng = mulberry32(seed + type.length * 7919);

  // Seeded grain — a sparse field of faint specks for that film-noise look.
  const grain = useMemo(() => {
    const r = mulberry32(seed * 2654435761);
    return Array.from({ length: 130 }, () => ({
      x: r() * W,
      y: r() * H,
      o: 0.03 + r() * 0.09,
      s: 0.5 + r() * 1.1,
    }));
  }, [seed]);

  const body = (() => {
    if (type === 'pano' || type === 'fmx') {
      // Wide dental arch of many teeth following a gentle curve.
      const count = type === 'fmx' ? 16 : 14;
      const tw = (W - 24) / count;
      return Array.from({ length: count }, (_, i) => {
        const t = i / (count - 1);
        const arch = Math.sin(t * Math.PI) * 34;
        const yTop = 70 - arch;
        return (
          <ToothShape
            key={i} rng={rng}
            x={12 + i * tw} y={yTop} w={tw - 3} h={64 + arch * 0.7}
          />
        );
      });
    }
    if (type === 'bitewing') {
      // A couple of posterior molars meeting at the bite plane.
      return (
        <>
          {[0, 1, 2].map((i) => (
            <ToothShape key={`u${i}`} rng={rng} x={60 + i * 70} y={28} w={56} h={70} />
          ))}
          {[0, 1, 2].map((i) => (
            <g key={`l${i}`} transform={`translate(${60 + i * 70 + 56},${H - 28}) rotate(180)`}>
              <ToothShape rng={rng} x={0} y={0} w={56} h={70} />
            </g>
          ))}
          <line x1={20} y1={H / 2} x2={W - 20} y2={H / 2} stroke="rgba(0,0,0,0.3)" strokeWidth={1} />
        </>
      );
    }
    if (type === 'photo') {
      // Soft-tissue intraoral photo: gum band over a row of bright teeth.
      return (
        <>
          <rect x={0} y={0} width={W} height={H} fill="#3a1b22" />
          <rect x={0} y={H * 0.34} width={W} height={H * 0.36} rx={10} fill="#e9d9d2" />
          {Array.from({ length: 9 }, (_, i) => (
            <rect
              key={i} x={14 + i * 34} y={H * 0.36} width={28} height={H * 0.32}
              rx={7} fill="#f6efe9" stroke="rgba(120,90,80,0.4)" strokeWidth={0.8}
            />
          ))}
          <rect x={0} y={0} width={W} height={H * 0.16} fill="rgba(60,20,28,0.85)" />
          <rect x={0} y={H * 0.84} width={W} height={H * 0.16} fill="rgba(60,20,28,0.85)" />
        </>
      );
    }
    if (type === 'cbct') {
      // 3-D cone-beam cross-section: a sagittal slice with a bony ridge.
      return (
        <>
          <path
            d={`M0,${H} L0,120 Q${W / 2},${60 + rng() * 20} ${W},120 L${W},${H} Z`}
            fill="rgba(120,118,108,0.55)"
          />
          {Array.from({ length: 7 }, (_, i) => (
            <ToothShape key={i} rng={rng} x={26 + i * 42} y={70} w={34} h={70} />
          ))}
          <line x1={0} y1={120} x2={W} y2={120} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
          <line x1={W / 2} y1={0} x2={W / 2} y2={H} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
        </>
      );
    }
    // periapical — a single tooth with its full root and surrounding bone.
    return (
      <>
        <ToothShape rng={rng} x={W / 2 - 52} y={36} w={104} h={130} />
        <ToothShape rng={rng} x={W / 2 - 120} y={44} w={56} h={110} />
        <ToothShape rng={rng} x={W / 2 + 64} y={44} w={56} h={110} />
      </>
    );
  })();

  const gradId = `rad-grad-${seed}-${type}`;

  return (
    <svg
      className="rad-svg"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      style={{ filter: `brightness(${brightness}%) contrast(${contrast}%)` }}
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="46%" r="75%">
          <stop offset="0%" stopColor={type === 'photo' ? '#5a2c34' : '#2a2f3a'} />
          <stop offset="100%" stopColor={type === 'photo' ? '#241015' : '#0a0d13'} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${gradId})`} />
      {body}
      <g>
        {grain.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.s} fill="#fff" opacity={p.o} />
        ))}
      </g>
      {/* Subtle vignette for that captured-film feel. */}
      <rect
        x={0} y={0} width={W} height={H} fill="none"
        stroke="rgba(0,0,0,0.5)" strokeWidth={14} opacity={0.25}
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Annotation overlay — renders + (optionally) captures annotations.
// ---------------------------------------------------------------------------

function AnnotationLayer({
  annotations, draftStart,
}: { annotations: ImageAnnotation[]; draftStart: { x: number; y: number } | null }) {
  return (
    <svg className="anno-layer" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        {ANNOTATION_COLORS.map((c, i) => (
          <marker
            key={i} id={`arrow-${i}`} markerWidth={6} markerHeight={6}
            refX={5} refY={3} orient="auto"
          >
            <path d="M0,0 L6,3 L0,6 Z" fill={c} />
          </marker>
        ))}
      </defs>
      {annotations.map((a) => {
        const ci = Math.max(0, ANNOTATION_COLORS.indexOf(a.color));
        if (a.kind === 'circle') {
          const rx = Math.abs((a.x2 ?? a.x) - a.x) || 6;
          const ry = Math.abs((a.y2 ?? a.y) - a.y) || 6;
          return (
            <ellipse
              key={a.id} cx={a.x} cy={a.y} rx={rx} ry={ry}
              fill="none" stroke={a.color} strokeWidth={0.7} vectorEffect="non-scaling-stroke"
            />
          );
        }
        if (a.kind === 'arrow') {
          return (
            <line
              key={a.id} x1={a.x} y1={a.y} x2={a.x2 ?? a.x + 12} y2={a.y2 ?? a.y}
              stroke={a.color} strokeWidth={0.7} vectorEffect="non-scaling-stroke"
              markerEnd={`url(#arrow-${ci})`}
            />
          );
        }
        if (a.kind === 'measure') {
          const x2 = a.x2 ?? a.x + 12;
          const y2 = a.y2 ?? a.y;
          const mm = (Math.hypot(x2 - a.x, y2 - a.y) * 0.32).toFixed(1);
          return (
            <g key={a.id}>
              <line
                x1={a.x} y1={a.y} x2={x2} y2={y2}
                stroke={a.color} strokeWidth={0.7} strokeDasharray="2 1.5"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={a.x} cy={a.y} r={0.9} fill={a.color} />
              <circle cx={x2} cy={y2} r={0.9} fill={a.color} />
              <text
                x={(a.x + x2) / 2} y={(a.y + y2) / 2 - 1.5} fill={a.color}
                fontSize={4} textAnchor="middle" className="anno-text"
              >
                {mm} mm
              </text>
            </g>
          );
        }
        // text
        return (
          <text
            key={a.id} x={a.x} y={a.y} fill={a.color} fontSize={4.5}
            className="anno-text"
          >
            {a.text || 'Note'}
          </text>
        );
      })}
      {draftStart && (
        <circle
          cx={draftStart.x} cy={draftStart.y} r={1.2}
          fill="none" stroke="#fff" strokeWidth={0.6} vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Gallery thumbnail.
// ---------------------------------------------------------------------------

function ImageThumb({
  image, patient, showPatient, onOpen, onCompareToggle, comparing, selected,
}: {
  image: ImageRecord;
  patient: Patient | undefined;
  showPatient: boolean;
  onOpen: () => void;
  onCompareToggle: () => void;
  comparing: boolean;
  selected: boolean;
}) {
  return (
    <div className={`img-card${selected ? ' is-selected' : ''}`}>
      <button className="img-frame" onClick={onOpen} aria-label={`Open ${image.label}`}>
        <MockRadiograph
          seed={image.seed} type={image.type}
          brightness={image.brightness} contrast={image.contrast}
        />
        {image.annotations.length > 0 && (
          <span className="img-anno-flag">{image.annotations.length}</span>
        )}
        <span className="img-type-tag">{TYPE_META[image.type].short}</span>
      </button>
      <div className="img-meta">
        <div className="row between gap-8">
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="semibold small truncate">{image.label}</div>
            <div className="tiny muted truncate">
              {showPatient && patient ? `${patientName(patient)} · ` : ''}
              {formatDateMed(image.date)}
            </div>
          </div>
          {comparing && (
            <button
              className={`compare-pick${selected ? ' active' : ''}`}
              onClick={onCompareToggle}
              aria-label="Select for comparison"
            >
              {selected ? <Check size={14} /> : <Columns2 size={14} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Viewer modal — large image, tools, sliders, annotations.
// ---------------------------------------------------------------------------

function Viewer({
  image, onClose,
}: { image: ImageRecord; onClose: () => void }) {
  const db = useData().db;
  const { update } = useData();
  const { permissions } = useAuth();
  const { toast } = useToast();
  const canEdit = permissions.editClinical;

  const patient = getPatient(db, image.patientId);
  const [annotations, setAnnotations] = useState<ImageAnnotation[]>(image.annotations);
  const [brightness, setBrightness] = useState(image.brightness);
  const [contrast, setContrast] = useState(image.contrast);
  const [tool, setTool] = useState<AnnoKind | null>(null);
  const [color, setColor] = useState(ANNOTATION_COLORS[0]);
  const [draftStart, setDraftStart] = useState<{ x: number; y: number } | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  const dirty =
    brightness !== image.brightness ||
    contrast !== image.contrast ||
    JSON.stringify(annotations) !== JSON.stringify(image.annotations);

  function pointFromEvent(e: React.MouseEvent): { x: number; y: number } {
    const rect = surfaceRef.current!.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    return {
      x: Math.max(0, Math.min(100, Math.round(x * 10) / 10)),
      y: Math.max(0, Math.min(100, Math.round(y * 10) / 10)),
    };
  }

  function handleSurfaceClick(e: React.MouseEvent) {
    if (!canEdit || !tool) return;
    const pt = pointFromEvent(e);
    // Single-click tools.
    if (tool === 'text') {
      const text = window.prompt('Annotation text', 'Note');
      if (text === null) return;
      setAnnotations((a) => [...a, { id: uid('an'), kind: 'text', x: pt.x, y: pt.y, text, color }]);
      return;
    }
    // Two-click tools (arrow / circle / measure): first click sets start.
    if (!draftStart) {
      setDraftStart(pt);
      return;
    }
    setAnnotations((a) => [
      ...a,
      { id: uid('an'), kind: tool, x: draftStart.x, y: draftStart.y, x2: pt.x, y2: pt.y, color },
    ]);
    setDraftStart(null);
  }

  function removeAnnotation(id: string) {
    setAnnotations((a) => a.filter((x) => x.id !== id));
  }

  function save() {
    update((draft) => {
      const rec = draft.images.find((im) => im.id === image.id);
      if (!rec) return;
      rec.annotations = annotations;
      rec.brightness = brightness;
      rec.contrast = contrast;
    });
    toast('Image saved');
    onClose();
  }

  function share() {
    const token = `mdx-${image.id}-${uid()}`;
    const link = `https://share.mockdental.local/secure/${token}`;
    void navigator.clipboard?.writeText(link);
    toast('Encrypted share link copied', 'info');
  }

  function selectTool(k: AnnoKind) {
    setTool((cur) => (cur === k ? null : k));
    setDraftStart(null);
  }

  const tools: Array<{ kind: AnnoKind; icon: React.ReactNode; label: string }> = [
    { kind: 'arrow', icon: <MoveRight size={15} />, label: 'Arrow' },
    { kind: 'circle', icon: <CircleIcon size={15} />, label: 'Circle' },
    { kind: 'measure', icon: <Ruler size={15} />, label: 'Measure' },
    { kind: 'text', icon: <Type size={15} />, label: 'Text' },
  ];

  const footer = (
    <>
      <button className="btn btn-ghost" onClick={onClose}>Close</button>
      <button className="btn btn-secondary" onClick={share}>
        <Share2 size={15} /> Share securely
      </button>
      <button className="btn btn-secondary" onClick={() => toast('Attached to claim')}>
        <Paperclip size={15} /> Attach to claim
      </button>
      {canEdit && (
        <button className="btn btn-primary" onClick={save} disabled={!dirty}>
          Save changes
        </button>
      )}
    </>
  );

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={
        <span className="row gap-8">
          <Aperture size={18} color="var(--brand-600)" />
          {image.label}
        </span>
      }
      footer={footer}
    >
      <div className="viewer">
        <div className="viewer-stage">
          <div
            ref={surfaceRef}
            className={`viewer-surface${canEdit && tool ? ' is-placing' : ''}`}
            onClick={handleSurfaceClick}
          >
            <MockRadiograph
              seed={image.seed} type={image.type}
              brightness={brightness} contrast={contrast}
            />
            <AnnotationLayer annotations={annotations} draftStart={draftStart} />
          </div>
          <div className="viewer-stagebar tiny muted">
            <span className="row gap-6">
              <RadioTower size={13} /> Connected device: Dexis Titanium sensor
            </span>
            {canEdit && tool && (
              <span className="row gap-6">
                <Crosshair size={13} />
                {tool === 'text' ? 'Click to place text' : draftStart ? 'Click end point' : 'Click start point'}
              </span>
            )}
          </div>
        </div>

        <div className="viewer-side">
          <div className="vs-block">
            <div className="eyebrow">Image</div>
            <div className="row between">
              <span className="small muted">Patient</span>
              <span className="small semibold">{patient ? patientName(patient) : '—'}</span>
            </div>
            <div className="row between">
              <span className="small muted">Type</span>
              <Badge variant="info">{TYPE_META[image.type].label}</Badge>
            </div>
            <div className="row between">
              <span className="small muted">Date</span>
              <span className="small">{formatDateMed(image.date)}</span>
            </div>
            {image.tooth !== undefined && (
              <div className="row between">
                <span className="small muted">Tooth</span>
                <span className="small">#{image.tooth}</span>
              </div>
            )}
            <div className="row between">
              <span className="small muted">Provider</span>
              <span className="small">{providerName(db, image.providerId)}</span>
            </div>
          </div>

          <div className="vs-block">
            <div className="eyebrow">Enhancement</div>
            <label className="vs-slider">
              <span className="row gap-6 small"><Sun size={14} /> Brightness</span>
              <input
                type="range" min={40} max={180} value={brightness}
                disabled={!canEdit}
                onChange={(e) => setBrightness(Number(e.target.value))}
              />
              <span className="tiny muted mono">{brightness}%</span>
            </label>
            <label className="vs-slider">
              <span className="row gap-6 small"><Contrast size={14} /> Contrast</span>
              <input
                type="range" min={40} max={180} value={contrast}
                disabled={!canEdit}
                onChange={(e) => setContrast(Number(e.target.value))}
              />
              <span className="tiny muted mono">{contrast}%</span>
            </label>
            {canEdit && (brightness !== 100 || contrast !== 100) && (
              <button
                className="btn btn-ghost btn-xs"
                onClick={() => { setBrightness(100); setContrast(100); }}
              >
                Reset enhancement
              </button>
            )}
          </div>

          {canEdit ? (
            <div className="vs-block">
              <div className="eyebrow">Annotation tools</div>
              <div className="tool-row">
                {tools.map((t) => (
                  <button
                    key={t.kind}
                    className={`tool-btn${tool === t.kind ? ' active' : ''}`}
                    onClick={() => selectTool(t.kind)}
                    title={t.label}
                  >
                    {t.icon}
                    <span className="tiny">{t.label}</span>
                  </button>
                ))}
              </div>
              <div className="color-row">
                {ANNOTATION_COLORS.map((c) => (
                  <button
                    key={c}
                    className={`swatch${color === c ? ' active' : ''}`}
                    style={{ background: c }}
                    onClick={() => setColor(c)}
                    aria-label={`Colour ${c}`}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="vs-block">
              <Badge variant="neutral">Read-only</Badge>
              <div className="tiny muted">Clinical editing requires the appropriate role.</div>
            </div>
          )}

          <div className="vs-block grow">
            <div className="row between">
              <div className="eyebrow">Markups</div>
              <span className="tiny muted">{annotations.length}</span>
            </div>
            {annotations.length === 0 ? (
              <div className="tiny muted">No annotations yet.</div>
            ) : (
              <div className="anno-list">
                {annotations.map((a) => (
                  <div key={a.id} className="anno-item">
                    <span className="anno-swatch" style={{ background: a.color }} />
                    <span className="grow tiny truncate">
                      {a.kind === 'text' ? `“${a.text}”` : a.kind === 'measure'
                        ? `Measure · ${(Math.hypot((a.x2 ?? a.x) - a.x, (a.y2 ?? a.y) - a.y) * 0.32).toFixed(1)} mm`
                        : a.kind[0].toUpperCase() + a.kind.slice(1)}
                    </span>
                    {canEdit && (
                      <button
                        className="icon-x"
                        onClick={() => removeAnnotation(a.id)}
                        aria-label="Delete annotation"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Compare modal — two images of the same patient, side by side.
// ---------------------------------------------------------------------------

function ComparePane({ image, db }: { image: ImageRecord; db: ReturnType<typeof useData>['db'] }) {
  return (
    <div className="cmp-pane">
      <div className="cmp-img">
        <MockRadiograph
          seed={image.seed} type={image.type}
          brightness={image.brightness} contrast={image.contrast}
        />
        <AnnotationLayer annotations={image.annotations} draftStart={null} />
      </div>
      <div className="cmp-cap">
        <div className="semibold small">{image.label}</div>
        <div className="tiny muted">
          {TYPE_META[image.type].label} · {formatDateMed(image.date)} · {providerName(db, image.providerId)}
        </div>
      </div>
    </div>
  );
}

function CompareModal({
  a, b, onClose,
}: { a: ImageRecord; b: ImageRecord; onClose: () => void }) {
  const db = useData().db;
  // Order chronologically: prior on the left, current on the right.
  const [prior, current] = a.date <= b.date ? [a, b] : [b, a];
  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={<span className="row gap-8"><Columns2 size={18} color="var(--brand-600)" /> Historical comparison</span>}
      footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}
    >
      <div className="cmp-grid">
        <div className="cmp-col">
          <Badge variant="neutral">Prior · {relativeDay(prior.date)}</Badge>
          <ComparePane image={prior} db={db} />
        </div>
        <div className="cmp-col">
          <Badge variant="brand">Current · {relativeDay(current.date)}</Badge>
          <ComparePane image={current} db={db} />
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Capture modal — simulate a sensor / intraoral camera acquisition.
// ---------------------------------------------------------------------------

function CaptureModal({
  patients, defaultPatientId, onClose,
}: { patients: Patient[]; defaultPatientId: string; onClose: (created?: ImageRecord) => void }) {
  const { update } = useData();
  const { toast } = useToast();
  const [patientId, setPatientId] = useState(defaultPatientId || patients[0]?.id || '');
  const [type, setType] = useState<ImageType>('bitewing');

  function capture() {
    if (!patientId) return;
    const patient = patients.find((p) => p.id === patientId);
    const rec: ImageRecord = {
      id: uid('img'),
      patientId,
      date: todayISO(),
      type,
      label: TYPE_META[type].label === 'Periapical' ? 'Periapical (new)' : `${TYPE_META[type].label} (new)`,
      tooth: undefined,
      providerId: patient?.preferredProviderId,
      seed: Math.floor(Math.random() * 99999) + 1,
      annotations: [],
      brightness: 100,
      contrast: 100,
    };
    update((draft) => {
      draft.images.push(rec);
    });
    toast(`Captured ${TYPE_META[type].label} from sensor`);
    onClose(rec);
  }

  return (
    <Modal
      open
      onClose={() => onClose()}
      title={<span className="row gap-8"><Camera size={18} color="var(--brand-600)" /> Capture from sensor</span>}
      footer={
        <>
          <button className="btn btn-ghost" onClick={() => onClose()}>Cancel</button>
          <button className="btn btn-primary" onClick={capture} disabled={!patientId}>
            <ScanLine size={15} /> Acquire image
          </button>
        </>
      }
    >
      <div className="capture-dev">
        <div className="capture-dev-ico"><RadioTower size={20} /></div>
        <div>
          <div className="semibold small">Carestream CS 1500 · intraoral camera</div>
          <div className="tiny muted">Sensor ready · Dexis Titanium connected · USB</div>
        </div>
        <Badge variant="success" dot>Online</Badge>
      </div>
      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <div className="field">
          <span className="label">Patient</span>
          <select className="select" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{patientName(p)}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <span className="label">Image type</span>
          <select className="select" value={type} onChange={(e) => setType(e.target.value as ImageType)}>
            {IMAGE_TYPES.map((t) => (
              <option key={t} value={t}>{TYPE_META[t].label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="capture-preview">
        <MockRadiograph seed={1234} type={type} />
        <div className="tiny muted" style={{ textAlign: 'center', marginTop: 8 }}>
          Live preview — acquisition will store a new study on the patient record.
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Page.
// ---------------------------------------------------------------------------

export function Imaging() {
  const db = useData().db;
  const { permissions } = useAuth();
  const { toast } = useToast();

  const [patientFilter, setPatientFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<ImageType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [openImage, setOpenImage] = useState<ImageRecord | null>(null);
  const [comparing, setComparing] = useState(false);
  const [comparePair, setComparePair] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState<[ImageRecord, ImageRecord] | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);

  // Patients that actually have imaging (for the picker), plus all for capture.
  const patientsWithImages = useMemo(() => {
    const ids = new Set(db.images.map((i) => i.patientId));
    return db.patients
      .filter((p) => ids.has(p.id))
      .sort((a, b) => patientName(a).localeCompare(patientName(b)));
  }, [db.images, db.patients]);

  const allPatients = useMemo(
    () => [...db.patients].sort((a, b) => patientName(a).localeCompare(patientName(b))),
    [db.patients],
  );

  // Apply filters.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.images
      .filter((im) => (patientFilter === 'all' ? true : im.patientId === patientFilter))
      .filter((im) => (typeFilter === 'all' ? true : im.type === typeFilter))
      .filter((im) => {
        if (!q) return true;
        const p = getPatient(db, im.patientId);
        return (
          im.label.toLowerCase().includes(q) ||
          TYPE_META[im.type].label.toLowerCase().includes(q) ||
          (p ? patientName(p).toLowerCase().includes(q) : false)
        );
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [db, patientFilter, typeFilter, query]);

  // Group filtered images by date (newest first).
  const groups = useMemo(() => {
    const map = new Map<string, ImageRecord[]>();
    for (const im of filtered) {
      const arr = map.get(im.date) ?? [];
      arr.push(im);
      map.set(im.date, arr);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filtered]);

  // Type counts (respecting the current patient scope) for the filter chips.
  const typeCounts = useMemo(() => {
    const scope = db.images.filter(
      (im) => patientFilter === 'all' || im.patientId === patientFilter,
    );
    const counts: Record<string, number> = { all: scope.length };
    for (const t of IMAGE_TYPES) counts[t] = scope.filter((im) => im.type === t).length;
    return counts;
  }, [db.images, patientFilter]);

  const annotatedCount = useMemo(
    () => db.images.filter((im) => im.annotations.length > 0).length,
    [db.images],
  );

  const showPatientOnCards = patientFilter === 'all';

  function toggleCompare(id: string) {
    setComparePair((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      const next = [...cur, id];
      return next.slice(-2);
    });
  }

  function launchCompare() {
    const imgs = comparePair
      .map((id) => db.images.find((im) => im.id === id))
      .filter((x): x is ImageRecord => Boolean(x));
    if (imgs.length !== 2) {
      toast('Pick two images to compare', 'error');
      return;
    }
    if (imgs[0].patientId !== imgs[1].patientId) {
      toast('Comparison requires two images of the same patient', 'error');
      return;
    }
    setCompareOpen([imgs[0], imgs[1]]);
  }

  function exitCompare() {
    setComparing(false);
    setComparePair([]);
  }

  const selectedPatient = patientFilter === 'all' ? undefined : getPatient(db, patientFilter);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Imaging &amp; Radiology</h1>
          <div className="page-sub">
            Library, viewer, and acquisition · {db.images.length} studies on file
          </div>
        </div>
        <div className="row gap-8">
          <button
            className={`btn btn-secondary${comparing ? ' is-on' : ''}`}
            onClick={() => (comparing ? exitCompare() : setComparing(true))}
          >
            <Columns2 size={16} /> {comparing ? 'Exit compare' : 'Compare'}
          </button>
          <button className="btn btn-primary" onClick={() => setCaptureOpen(true)}>
            <Camera size={16} /> Capture from sensor
          </button>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <StatTile
          label="Total Studies" value={String(db.images.length)}
          icon={<Images />} color="var(--brand-600)" bg="var(--brand-50)"
        />
        <StatTile
          label="Patients Imaged" value={String(patientsWithImages.length)}
          icon={<LayoutGrid />} color="var(--indigo)" bg="#eef2ff"
        />
        <StatTile
          label="Annotated" value={String(annotatedCount)}
          icon={<Type />} color="var(--violet)" bg="#f5f3ff"
        />
        <StatTile
          label="Panoramic / FMX"
          value={String(db.images.filter((i) => i.type === 'pano' || i.type === 'fmx').length)}
          icon={<Aperture />} color="var(--sky)" bg="#e0f2fe"
        />
      </div>

      {comparing && (
        <div className="cmp-banner">
          <Columns2 size={16} />
          <span className="small">
            Comparison mode — pick two images of the same patient
            {comparePair.length > 0 ? ` (${comparePair.length}/2 selected)` : ''}.
          </span>
          <div className="grow" />
          <button
            className="btn btn-primary btn-sm"
            onClick={launchCompare}
            disabled={comparePair.length !== 2}
          >
            View side by side
          </button>
          <button className="btn btn-ghost btn-sm" onClick={exitCompare}>Cancel</button>
        </div>
      )}

      <SectionCard
        title="Image Library"
        icon={<Filter size={16} color="var(--brand-600)" />}
        actions={<Badge variant="brand">{filtered.length} shown</Badge>}
      >
        <div className="img-filters">
          <div className="field" style={{ maxWidth: 240 }}>
            <span className="label">Patient</span>
            <select
              className="select"
              value={patientFilter}
              onChange={(e) => { setPatientFilter(e.target.value); setComparePair([]); }}
            >
              <option value="all">All patients ({patientsWithImages.length})</option>
              {patientsWithImages.map((p) => (
                <option key={p.id} value={p.id}>{patientName(p)}</option>
              ))}
            </select>
          </div>
          <div className="field grow">
            <span className="label">Search</span>
            <input
              className="input"
              placeholder="Search by label, type, or patient…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="type-chips">
          <button
            className={`type-chip${typeFilter === 'all' ? ' active' : ''}`}
            onClick={() => setTypeFilter('all')}
          >
            All <span className="tc-count">{typeCounts.all}</span>
          </button>
          {IMAGE_TYPES.map((t) => (
            <button
              key={t}
              className={`type-chip${typeFilter === t ? ' active' : ''}`}
              onClick={() => setTypeFilter(t)}
              disabled={typeCounts[t] === 0}
            >
              {TYPE_META[t].label} <span className="tc-count">{typeCounts[t]}</span>
            </button>
          ))}
        </div>

        {selectedPatient && (
          <div className="patient-scope">
            <Avatar
              initials={patientInitials(selectedPatient)}
              color={selectedPatient.avatarColor}
              size="sm"
            />
            <div className="grow">
              <div className="semibold small">{patientName(selectedPatient)}</div>
              <div className="tiny muted">
                {filtered.length} image{filtered.length === 1 ? '' : 's'} in view
              </div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setPatientFilter('all')}>
              <X size={14} /> Clear
            </button>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Images />}
            title="No images match these filters"
            message="Try a different patient or image type, or capture a new study from the sensor."
            action={
              <button className="btn btn-primary btn-sm" onClick={() => setCaptureOpen(true)}>
                <Camera size={15} /> Capture from sensor
              </button>
            }
          />
        ) : (
          <div className="img-groups">
            {groups.map(([date, imgs]) => (
              <div key={date} className="img-group">
                <div className="img-group-head">
                  <span className="semibold small">{formatDateMed(date)}</span>
                  <span className="tiny muted">{relativeDay(date)}</span>
                  <div className="img-group-line" />
                  <span className="tiny muted">{imgs.length} image{imgs.length === 1 ? '' : 's'}</span>
                </div>
                <div className="img-grid">
                  {imgs.map((im) => (
                    <ImageThumb
                      key={im.id}
                      image={im}
                      patient={getPatient(db, im.patientId)}
                      showPatient={showPatientOnCards}
                      onOpen={() => setOpenImage(im)}
                      comparing={comparing}
                      selected={comparePair.includes(im.id)}
                      onCompareToggle={() => toggleCompare(im.id)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {openImage && (
        <Viewer image={openImage} onClose={() => setOpenImage(null)} />
      )}
      {compareOpen && (
        <CompareModal
          a={compareOpen[0]}
          b={compareOpen[1]}
          onClose={() => { setCompareOpen(null); exitCompare(); }}
        />
      )}
      {captureOpen && (
        <CaptureModal
          patients={allPatients}
          defaultPatientId={patientFilter === 'all' ? '' : patientFilter}
          onClose={(created) => {
            setCaptureOpen(false);
            if (created) {
              setPatientFilter(created.patientId);
              setOpenImage(created);
            }
          }}
        />
      )}

      {!permissions.editClinical && (
        <div className="tiny muted" style={{ marginTop: 12 }}>
          You have read-only access to imaging. Enhancement and annotation tools are disabled.
        </div>
      )}
    </div>
  );
}
