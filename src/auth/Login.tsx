import { ShieldCheck, Stethoscope, ClipboardList, Sparkles, WifiOff, Lock, HardDrive } from 'lucide-react';
import type { Role } from '@/types';
import { BrandMark } from '@/components/Brand';
import { Avatar } from '@/components/ui/Avatar';
import { useDb } from '@/data/store';
import { useAuth } from './AuthContext';
import { ROLE_LABELS, ROLE_DESCRIPTIONS, ROLE_COLORS } from './roles';

const ROLE_ICONS: Record<Role, typeof ShieldCheck> = {
  admin: ShieldCheck,
  doctor: Stethoscope,
  frontdesk: ClipboardList,
  hygienist: Sparkles,
};

export function Login() {
  const db = useDb();
  const { login } = useAuth();

  return (
    <div className="login">
      <div className="login-card">
        <div className="login-aside">
          <BrandMark size={46} />
          <h1>Mock Dental</h1>
          <p>
            A complete, offline-first practice management system designed for
            resource-limited clinics. Your data lives on this computer — no
            internet connection required.
          </p>
          <div className="login-features">
            <div>
              <WifiOff /> Works fully offline, anywhere
            </div>
            <div>
              <HardDrive /> Local data with one-click backups
            </div>
            <div>
              <Lock /> Role-based access for every team member
            </div>
          </div>
          <div style={{ marginTop: 'auto', paddingTop: 24, fontSize: 11.5, color: 'rgba(255,255,255,0.6)' }}>
            {db.settings.tagline} · v1.0
          </div>
        </div>

        <div className="login-main">
          <div className="eyebrow">Choose your role</div>
          <h2>Who's signing in?</h2>
          <p className="muted small" style={{ marginTop: 6 }}>
            Each role sees a tailored workspace. Select a profile to continue —
            this is a demo, so no password is required.
          </p>

          <div className="role-grid">
            {db.users.map((u) => {
              const Icon = ROLE_ICONS[u.role];
              return (
                <button key={u.id} className="role-option" onClick={() => login(u.id)}>
                  <div className="row between">
                    <div className="ro-icon" style={{ background: `${ROLE_COLORS[u.role]}18`, color: ROLE_COLORS[u.role] }}>
                      <Icon />
                    </div>
                    <Avatar initials={u.initials} color={u.color} size="sm" />
                  </div>
                  <div>
                    <div className="ro-name">{ROLE_LABELS[u.role]}</div>
                    <div className="tiny muted" style={{ marginTop: 1 }}>{u.name}</div>
                  </div>
                  <div className="ro-desc">{ROLE_DESCRIPTIONS[u.role]}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
