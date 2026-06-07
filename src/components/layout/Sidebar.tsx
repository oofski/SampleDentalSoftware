import { NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { BrandMark } from '@/components/Brand';
import { Avatar } from '@/components/ui/Avatar';
import { useAuth } from '@/auth/AuthContext';
import { ROLE_LABELS } from '@/auth/roles';
import { useDb } from '@/data/store';
import { lowStockItems } from '@/data/selectors';
import { NAV, GROUP_ORDER } from './nav';

export function Sidebar() {
  const { currentUser, can, logout } = useAuth();
  const db = useDb();

  const pendingBookings = db.bookingRequests.filter((b) => b.status === 'pending').length;
  const lowStock = lowStockItems(db).length;
  const badges: Partial<Record<string, number>> = {
    scheduling: pendingBookings,
    inventory: lowStock,
  };

  const visible = NAV.filter((n) => can(n.key));

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <BrandMark />
        <div>
          <div className="brand-name">Mock Dental</div>
          <div className="brand-sub">{db.settings.tagline}</div>
        </div>
      </div>

      <nav className="nav">
        {GROUP_ORDER.map((group) => {
          const items = visible.filter((n) => n.group === group);
          if (!items.length) return null;
          return (
            <div key={group}>
              <div className="nav-group-label">{group}</div>
              {items.map((item) => {
                const Icon = item.icon;
                const badge = badges[item.key];
                return (
                  <NavLink
                    key={item.key}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) =>
                      `nav-item${isActive ? ' active' : ''}${item.soon ? ' locked' : ''}`
                    }
                  >
                    <Icon />
                    <span>{item.label}</span>
                    {item.soon ? (
                      <span className="soon">Soon</span>
                    ) : badge ? (
                      <span className="nav-badge">{badge}</span>
                    ) : null}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="sidebar-foot">
        <div className="user-card" onClick={logout} title="Sign out / switch user">
          {currentUser && <Avatar initials={currentUser.initials} color={currentUser.color} size="sm" />}
          <div className="grow">
            <div className="name">{currentUser?.name}</div>
            <div className="role">{currentUser ? ROLE_LABELS[currentUser.role] : ''}</div>
          </div>
          <LogOut size={16} color="var(--sidebar-muted)" />
        </div>
      </div>
    </aside>
  );
}
