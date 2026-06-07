import type { ReactNode } from 'react';

/** Small status/category badge with semantic colour variants. */
export function Badge({
  children,
  variant = 'neutral',
  dot = false,
}: {
  children: ReactNode;
  variant?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand' | 'violet';
  dot?: boolean;
}) {
  return (
    <span className={`badge badge-${variant}${dot ? ' badge-dot' : ''}`}>{children}</span>
  );
}

/** Dashboard stat tile. */
export function StatTile({
  label,
  value,
  icon,
  color = 'var(--brand-600)',
  bg = 'var(--brand-50)',
  foot,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  color?: string;
  bg?: string;
  foot?: ReactNode;
}) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && (
          <span className="stat-icon" style={{ background: bg, color }}>
            {icon}
          </span>
        )}
      </div>
      <div className="stat-value">{value}</div>
      {foot && <div className="stat-foot">{foot}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <div>
        <div className="bold" style={{ color: 'var(--text)' }}>
          {title}
        </div>
        {message && <div className="small muted" style={{ marginTop: 4 }}>{message}</div>}
      </div>
      {action}
    </div>
  );
}

/** A titled card with optional header actions. */
export function SectionCard({
  title,
  icon,
  actions,
  children,
  bodyClass = 'card-body',
  className = '',
}: {
  title?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  bodyClass?: string;
  className?: string;
}) {
  return (
    <div className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          <h3 className="row gap-8">
            {icon}
            {title}
          </h3>
          {actions}
        </div>
      )}
      <div className={bodyClass}>{children}</div>
    </div>
  );
}

/** Linear progress bar with optional colour. */
export function Progress({ value, color }: { value: number; color?: string }) {
  return (
    <div className="progress">
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}
