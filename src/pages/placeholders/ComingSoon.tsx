import { Sparkles, Lock, Mail } from 'lucide-react';
import type { ModuleKey } from '@/auth/roles';
import { Badge } from '@/components/ui/primitives';
import { contentForModule } from './comingSoonContent';

export function ComingSoon({ moduleKey }: { moduleKey: ModuleKey }) {
  const content = contentForModule(moduleKey);
  if (!content) return null;
  const HeroIcon = content.icon;

  return (
    <div className="page" style={{ maxWidth: 1000 }}>
      <div className="card">
        <div className="soon-hero">
          <div className="soon-mark">
            <HeroIcon />
          </div>
          <Badge variant="brand">
            <Sparkles size={12} /> Module {content.module} · Coming soon
          </Badge>
          <div>
            <h1 style={{ fontSize: 24 }}>{content.title}</h1>
            <div className="muted" style={{ marginTop: 6, fontSize: 14 }}>{content.tagline}</div>
          </div>
          <p className="muted" style={{ maxWidth: 620, lineHeight: 1.6 }}>{content.description}</p>
        </div>
      </div>

      <div className="eyebrow" style={{ margin: '26px 2px 12px' }}>Planned capabilities</div>
      <div className="grid grid-2">
        {content.features.map((f) => {
          const Icon = f.icon;
          return (
            <div key={f.title} className="soon-feature locked">
              <div className="sf-ico"><Icon size={18} /></div>
              <div className="grow">
                <div className="row between">
                  <div className="semibold">{f.title}</div>
                  <Lock size={13} color="var(--text-subtle)" />
                </div>
                <div className="small muted" style={{ marginTop: 3 }}>{f.desc}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card card-pad" style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div className="stat-icon" style={{ background: 'var(--brand-50)', color: 'var(--brand-600)' }}>
          <Mail size={18} />
        </div>
        <div className="grow">
          <div className="semibold">This module is available on request</div>
          <div className="small muted">
            These features are specialized and may not apply to every clinic, so they're built only when requested.
            Sections 1–4, 8, and 9 are fully functional today.
          </div>
        </div>
        <Badge variant="neutral">Not included in this build</Badge>
      </div>
    </div>
  );
}
