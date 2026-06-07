import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import type { ToothCondition, ToothConditionType, ToothStatus } from '@/types';
import { useData } from '@/data/store';
import { Badge } from '@/components/ui/primitives';
import { todayISO } from '@/utils/dates';
import { uid } from '@/utils/id';

const SURFACE_TYPES: ToothConditionType[] = ['caries', 'filling', 'sealant', 'fracture'];
const WHOLE_LETTER: Partial<Record<ToothConditionType, string>> = {
  crown: 'C', bridge: 'B', implant: 'I', veneer: 'V', rootcanal: 'RC', extraction: '✕',
};
const TYPE_LABEL: Record<ToothConditionType, string> = {
  caries: 'Caries', filling: 'Filling', crown: 'Crown', bridge: 'Bridge', implant: 'Implant',
  rootcanal: 'Root canal', veneer: 'Veneer', sealant: 'Sealant', extraction: 'Extraction',
  missing: 'Missing', fracture: 'Fracture', watch: 'Watch',
};
const STATUS_COLOR: Record<ToothStatus, string> = {
  existing: '#64748b', planned: '#f59e0b', 'in-progress': '#0ea5e9', completed: '#10b981',
};
const SURFACES = ['M', 'O', 'D', 'B', 'L'];

function condColor(c: ToothCondition): string {
  return c.type === 'caries' ? '#ef4444' : STATUS_COLOR[c.status];
}

function surfaceRegion(letter: string): string {
  if (letter === 'F') return 'B';
  if (letter === 'I') return 'O';
  return letter;
}

const UPPER = Array.from({ length: 16 }, (_, i) => i + 1); // 1..16
const LOWER = Array.from({ length: 16 }, (_, i) => 32 - i); // 32..17

export function Odontogram({
  patientId,
  canEdit,
  actingProviderId,
}: {
  patientId: string;
  canEdit: boolean;
  actingProviderId?: string;
}) {
  const { db, update } = useData();
  const [selected, setSelected] = useState<number | null>(null);
  const conditions = db.toothConditions.filter((c) => c.patientId === patientId);

  const forTooth = (n: number) => conditions.filter((c) => c.tooth === n);

  return (
    <>
      <div className="card">
        <div className="card-head">
          <h3 className="row gap-8">Odontogram</h3>
          <div className="small muted">Click any tooth to chart a condition</div>
        </div>
        <div className="card-body">
          <div className="odontogram">
            <Arch nums={UPPER} forTooth={forTooth} selected={selected} onSelect={setSelected} />
            <Arch nums={LOWER} forTooth={forTooth} selected={selected} onSelect={setSelected} lower />
          </div>
          <div className="divider" />
          <div className="legend">
            {(['existing', 'planned', 'in-progress', 'completed'] as ToothStatus[]).map((s) => (
              <span key={s} className="li">
                <span className="sw" style={{ background: STATUS_COLOR[s] }} /> {s}
              </span>
            ))}
            <span className="li"><span className="sw" style={{ background: '#ef4444' }} /> caries</span>
            <span className="li"><span className="sw" style={{ background: '#fff' }} /> healthy</span>
          </div>
        </div>
      </div>

      <div className="card tooth-editor" style={{ marginTop: 16 }}>
        <div className="card-head">
          <h3>{selected ? `Tooth #${selected}` : 'Tooth details'}</h3>
          {selected && <Badge variant="neutral">{forTooth(selected).length} finding(s)</Badge>}
        </div>
        <div className="card-body">
          {!selected ? (
            <div className="small muted">Select a tooth above to view or chart findings.</div>
          ) : (
            <ToothDetail
              tooth={selected}
              conditions={forTooth(selected)}
              canEdit={canEdit}
              onAdd={(cond) => update((draft) => { draft.toothConditions.push(cond); })}
              onRemove={(id) => update((draft) => {
                draft.toothConditions = draft.toothConditions.filter((c) => c.id !== id);
              })}
              patientId={patientId}
              actingProviderId={actingProviderId}
            />
          )}
        </div>
      </div>
    </>
  );
}

function Arch({
  nums, forTooth, selected, onSelect, lower,
}: {
  nums: number[];
  forTooth: (n: number) => ToothCondition[];
  selected: number | null;
  onSelect: (n: number) => void;
  lower?: boolean;
}) {
  return (
    <div className={`arch ${lower ? 'lower' : ''}`}>
      {nums.map((n, i) => (
        <span key={n} style={{ display: 'contents' }}>
          {i === 8 && <span className="quad-gap" />}
          <button
            className={`tooth ${selected === n ? 'selected' : ''} ${forTooth(n).length ? 'has-tx' : ''}`}
            onClick={() => onSelect(n)}
          >
            {lower && <span className="tooth-num">{n}</span>}
            <ToothGlyph conditions={forTooth(n)} />
            {!lower && <span className="tooth-num">{n}</span>}
          </button>
        </span>
      ))}
    </div>
  );
}

function ToothGlyph({ conditions }: { conditions: ToothCondition[] }) {
  const missing = conditions.find((c) => c.type === 'missing');
  const whole = conditions.find((c) => WHOLE_LETTER[c.type]);
  const regionFill: Record<string, string> = {};
  for (const c of conditions) {
    if (!SURFACE_TYPES.includes(c.type)) continue;
    for (const s of c.surfaces) regionFill[surfaceRegion(s)] = condColor(c);
  }

  if (missing) {
    return (
      <svg width={30} height={30} viewBox="0 0 28 28">
        <rect x={2} y={2} width={24} height={24} rx={3} fill="#f1f5f9" stroke="#cbd5e1" />
        <path d="M6 6 L22 22 M22 6 L6 22" stroke="#94a3b8" strokeWidth={1.6} />
      </svg>
    );
  }

  const fill = (r: string) => regionFill[r] ?? '#ffffff';
  const stroke = '#cbd5e1';
  return (
    <svg width={30} height={30} viewBox="0 0 28 28">
      {/* B (top), L (bottom), M (left), D (right), O (center) */}
      <polygon points="0,0 28,0 19,9 9,9" fill={fill('B')} stroke={stroke} strokeWidth={0.6} />
      <polygon points="0,28 28,28 19,19 9,19" fill={fill('L')} stroke={stroke} strokeWidth={0.6} />
      <polygon points="0,0 9,9 9,19 0,28" fill={fill('M')} stroke={stroke} strokeWidth={0.6} />
      <polygon points="28,0 19,9 19,19 28,28" fill={fill('D')} stroke={stroke} strokeWidth={0.6} />
      <rect x={9} y={9} width={10} height={10} fill={fill('O')} stroke={stroke} strokeWidth={0.6} />
      {whole && (
        <>
          <rect x={1} y={1} width={26} height={26} rx={3} fill="none" stroke={condColor(whole)} strokeWidth={2} />
          <circle cx={14} cy={14} r={7} fill="#fff" opacity={0.85} />
          <text x={14} y={17.5} textAnchor="middle" fontSize={9} fontWeight={700} fill={condColor(whole)}>
            {WHOLE_LETTER[whole.type]}
          </text>
        </>
      )}
    </svg>
  );
}

function ToothDetail({
  tooth, conditions, canEdit, onAdd, onRemove, patientId, actingProviderId,
}: {
  tooth: number;
  conditions: ToothCondition[];
  canEdit: boolean;
  onAdd: (c: ToothCondition) => void;
  onRemove: (id: string) => void;
  patientId: string;
  actingProviderId?: string;
}) {
  const [type, setType] = useState<ToothConditionType>('caries');
  const [surfaces, setSurfaces] = useState<string[]>([]);
  const [status, setStatus] = useState<ToothStatus>('planned');
  const [note, setNote] = useState('');
  const isSurfaceType = SURFACE_TYPES.includes(type);

  const toggleSurface = (s: string) =>
    setSurfaces((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const add = () => {
    onAdd({
      id: uid('tc'),
      patientId,
      tooth,
      type,
      surfaces: isSurfaceType ? surfaces : [],
      status,
      date: todayISO(),
      providerId: actingProviderId,
      note: note.trim() || undefined,
    });
    setSurfaces([]);
    setNote('');
  };

  return (
    <div className="col gap-16">
      <div className="col gap-8">
        {conditions.length === 0 && <div className="small muted">No findings charted on this tooth.</div>}
        <div className="row wrap gap-8">
          {conditions.map((c) => (
            <span key={c.id} className="cond-chip" style={{ boxShadow: `inset 3px 0 0 ${condColor(c)}` }}>
              <span>
                {TYPE_LABEL[c.type]}
                {c.surfaces.length > 0 && <span className="mono"> · {c.surfaces.join('')}</span>}
                <span className="muted small"> ({c.status})</span>
              </span>
              {canEdit && (
                <button onClick={() => onRemove(c.id)} aria-label="Remove">
                  <X size={13} />
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      {canEdit && (
        <div className="card" style={{ background: 'var(--surface-2)', boxShadow: 'none' }}>
          <div className="card-body col gap-12">
            <div className="eyebrow">Add finding</div>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field">
                <span className="label">Condition</span>
                <select className="select" value={type} onChange={(e) => setType(e.target.value as ToothConditionType)}>
                  {Object.keys(TYPE_LABEL).map((t) => (
                    <option key={t} value={t}>{TYPE_LABEL[t as ToothConditionType]}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <span className="label">Status</span>
                <select className="select" value={status} onChange={(e) => setStatus(e.target.value as ToothStatus)}>
                  {(['existing', 'planned', 'in-progress', 'completed'] as ToothStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            {isSurfaceType && (
              <div className="field">
                <span className="label">Surfaces</span>
                <div className="surface-toggle">
                  {SURFACES.map((s) => (
                    <button key={s} className={surfaces.includes(s) ? 'on' : ''} onClick={() => toggleSurface(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="field">
              <span className="label">Note (optional)</span>
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Clinical note…" />
            </div>
            <div className="row">
              <button className="btn btn-primary btn-sm" onClick={add} disabled={isSurfaceType && surfaces.length === 0}>
                <Plus size={15} /> Add to chart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
