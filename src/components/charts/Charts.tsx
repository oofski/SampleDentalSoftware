/**
 * Lightweight, dependency-free SVG charts. Each uses a fixed internal viewBox
 * and scales to its container, so they stay crisp at any size while keeping
 * the offline bundle small (no charting library).
 */

import { useId } from 'react';

export interface Series {
  label: string;
  value: number;
  color?: string;
}

const PALETTE = ['#0d9488', '#6366f1', '#0ea5e9', '#f59e0b', '#8b5cf6', '#10b981', '#f43f5e', '#06b6d4'];

// ---------------------------------------------------------------------------
// Vertical bar chart
// ---------------------------------------------------------------------------
export function BarChart({
  data,
  height = 200,
  format = (v) => String(Math.round(v)),
  accent = '#0d9488',
  target,
}: {
  data: Series[];
  height?: number;
  format?: (v: number) => string;
  accent?: string;
  target?: number;
}) {
  const W = 560;
  const H = height;
  const padX = 14;
  const padTop = 18;
  const padBottom = 34;
  const max = Math.max(1, ...data.map((d) => d.value), target ?? 0);
  const innerW = W - padX * 2;
  const innerH = H - padTop - padBottom;
  const slot = innerW / Math.max(1, data.length);
  const barW = Math.min(46, slot * 0.6);
  const y = (v: number) => padTop + innerH - (v / max) * innerH;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" preserveAspectRatio="xMidYMid meet">
      {[0.25, 0.5, 0.75, 1].map((g) => (
        <line key={g} x1={padX} x2={W - padX} y1={padTop + innerH - g * innerH} y2={padTop + innerH - g * innerH} stroke="var(--border)" strokeWidth={1} />
      ))}
      {target !== undefined && (
        <line x1={padX} x2={W - padX} y1={y(target)} y2={y(target)} stroke="var(--amber)" strokeWidth={1.5} strokeDasharray="5 4" />
      )}
      {data.map((d, i) => {
        const cx = padX + slot * i + slot / 2;
        const barH = innerH - (y(d.value) - padTop);
        return (
          <g key={i}>
            <rect x={cx - barW / 2} y={y(d.value)} width={barW} height={Math.max(0, barH)} rx={5} fill={d.color ?? accent} />
            <text x={cx} y={y(d.value) - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--text-muted)">
              {format(d.value)}
            </text>
            <text x={cx} y={H - 12} textAnchor="middle" fontSize={11} fill="var(--text-subtle)">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Line / area chart
// ---------------------------------------------------------------------------
export function AreaChart({
  points,
  height = 220,
  color = '#0d9488',
  format = (v) => String(Math.round(v)),
  showDots = false,
}: {
  points: Series[];
  height?: number;
  color?: string;
  format?: (v: number) => string;
  showDots?: boolean;
}) {
  const gradId = useId();
  const W = 580;
  const H = height;
  const padX = 16;
  const padTop = 16;
  const padBottom = 30;
  const innerW = W - padX * 2;
  const innerH = H - padTop - padBottom;
  const values = points.map((p) => p.value);
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const x = (i: number) => padX + (i / Math.max(1, points.length - 1)) * innerW;
  const y = (v: number) => padTop + innerH - ((v - min) / (max - min || 1)) * innerH;

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.value)}`).join(' ');
  const area = `${line} L ${x(points.length - 1)} ${padTop + innerH} L ${x(0)} ${padTop + innerH} Z`;
  const labelStep = Math.ceil(points.length / 7);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.22} />
          <stop offset="100%" stopColor={color} stopOpacity={0.01} />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((g) => (
        <line key={g} x1={padX} x2={W - padX} y1={padTop + g * innerH} y2={padTop + g * innerH} stroke="var(--border)" strokeWidth={1} />
      ))}
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
      {showDots && points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r={2.6} fill={color} />)}
      {points.map((p, i) =>
        i % labelStep === 0 ? (
          <text key={i} x={x(i)} y={H - 10} textAnchor="middle" fontSize={10.5} fill="var(--text-subtle)">
            {p.label}
          </text>
        ) : null,
      )}
      <text x={padX} y={padTop + 4} fontSize={10.5} fill="var(--text-subtle)">{format(max)}</text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Donut chart
// ---------------------------------------------------------------------------
export function DonutChart({
  segments,
  size = 168,
  thickness = 22,
  centerValue,
  centerLabel,
}: {
  segments: Series[];
  size?: number;
  thickness?: number;
  centerValue?: string;
  centerLabel?: string;
}) {
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  let offset = 0;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img">
      <circle cx={c} cy={c} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
      {segments.map((s, i) => {
        const len = (s.value / total) * circ;
        const dash = `${len} ${circ - len}`;
        const el = (
          <circle
            key={i}
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke={s.color ?? PALETTE[i % PALETTE.length]}
            strokeWidth={thickness}
            strokeDasharray={dash}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${c} ${c})`}
            strokeLinecap="butt"
          />
        );
        offset += len;
        return el;
      })}
      {(centerValue || centerLabel) && (
        <>
          <text x={c} y={c - 2} textAnchor="middle" fontSize={22} fontWeight={700} fill="var(--text)">
            {centerValue}
          </text>
          <text x={c} y={c + 16} textAnchor="middle" fontSize={11} fill="var(--text-subtle)">
            {centerLabel}
          </text>
        </>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Progress ring (single value goal)
// ---------------------------------------------------------------------------
export function ProgressRing({
  value,
  size = 120,
  thickness = 11,
  color = '#0d9488',
  label,
  sublabel,
}: {
  value: number; // 0..1
  size?: number;
  thickness?: number;
  color?: string;
  label?: string;
  sublabel?: string;
}) {
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img">
      <circle cx={c} cy={c} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
      <circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={thickness}
        strokeDasharray={`${clamped * circ} ${circ}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${c} ${c})`}
      />
      {label && (
        <text x={c} y={c - 1} textAnchor="middle" fontSize={20} fontWeight={700} fill="var(--text)">
          {label}
        </text>
      )}
      {sublabel && (
        <text x={c} y={c + 15} textAnchor="middle" fontSize={10} fill="var(--text-subtle)">
          {sublabel}
        </text>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Horizontal bar list (rankings)
// ---------------------------------------------------------------------------
export function HBarList({
  data,
  format = (v) => String(Math.round(v)),
}: {
  data: Series[];
  format?: (v: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="col gap-12">
      {data.map((d, i) => (
        <div key={i} className="col gap-6">
          <div className="row between small">
            <span className="semibold">{d.label}</span>
            <span className="muted">{format(d.value)}</span>
          </div>
          <div className="progress">
            <span style={{ width: `${(d.value / max) * 100}%`, background: d.color ?? PALETTE[i % PALETTE.length] }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChartLegend({ items }: { items: Series[] }) {
  return (
    <div className="row wrap gap-16">
      {items.map((s, i) => (
        <div key={i} className="row gap-6 small">
          <span className="dot" style={{ background: s.color ?? PALETTE[i % PALETTE.length] }} />
          <span className="muted">{s.label}</span>
        </div>
      ))}
    </div>
  );
}

export { PALETTE };
