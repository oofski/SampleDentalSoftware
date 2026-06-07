import { useMemo, useRef, useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, ChevronDown, CalendarClock, UserRound, Check } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { useAuth } from '@/auth/AuthContext';
import { ROLE_LABELS, ROLE_COLORS } from '@/auth/roles';
import { useDb } from '@/data/store';
import { NAV } from './nav';
import { formatDateLong, todayISO } from '@/utils/dates';
import { patientName, patientInitials } from '@/utils/format';

function useTitle(): string {
  const { pathname } = useLocation();
  return useMemo(() => {
    const match = NAV.filter((n) => n.path !== '/').find((n) => pathname.startsWith(n.path));
    if (pathname === '/') return 'Dashboard';
    return match?.label ?? 'Mock Dental';
  }, [pathname]);
}

export function Topbar() {
  const title = useTitle();
  const db = useDb();
  const navigate = useNavigate();
  const { currentUser, login, can } = useAuth();
  const [query, setQuery] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [showSwitcher, setShowSwitcher] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowResults(false);
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) setShowSwitcher(false);
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return db.patients
      .filter((p) => patientName(p).toLowerCase().includes(q) || p.phone.includes(q))
      .slice(0, 6);
  }, [query, db.patients]);

  const canSearch = can('patients');

  return (
    <header className="topbar">
      <div className="topbar-title">{title}</div>

      <div className="topbar-spacer" />

      {canSearch && (
        <div className="topbar-search" ref={searchRef} style={{ position: 'relative' }}>
          <div className="search">
            <Search />
            <input
              className="input"
              placeholder="Search patients…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowResults(true);
              }}
              onFocus={() => setShowResults(true)}
            />
          </div>
          {showResults && results.length > 0 && (
            <div className="search-results card">
              {results.map((p) => (
                <button
                  key={p.id}
                  className="search-result"
                  onClick={() => {
                    navigate(`/patients/${p.id}`);
                    setQuery('');
                    setShowResults(false);
                  }}
                >
                  <Avatar initials={patientInitials(p)} color={p.avatarColor} size="sm" />
                  <div className="grow">
                    <div className="semibold small">{patientName(p)}</div>
                    <div className="tiny muted">{p.phone}</div>
                  </div>
                  <UserRound size={14} color="var(--text-subtle)" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="chip" title="Today">
        <CalendarClock size={14} />
        {formatDateLong(todayISO())}
      </div>

      <div ref={switcherRef} style={{ position: 'relative' }}>
        <button className="role-pill" onClick={() => setShowSwitcher((s) => !s)}>
          {currentUser && <Avatar initials={currentUser.initials} color={currentUser.color} size="sm" />}
          {currentUser ? ROLE_LABELS[currentUser.role] : ''}
          <ChevronDown size={15} />
        </button>
        {showSwitcher && (
          <div className="switcher card">
            <div className="switcher-head">Switch view</div>
            {db.users.map((u) => (
              <button
                key={u.id}
                className="switcher-item"
                onClick={() => {
                  login(u.id);
                  setShowSwitcher(false);
                }}
              >
                <Avatar initials={u.initials} color={u.color} size="sm" />
                <div className="grow">
                  <div className="semibold small">{u.name}</div>
                  <div className="tiny" style={{ color: ROLE_COLORS[u.role] }}>
                    {ROLE_LABELS[u.role]}
                  </div>
                </div>
                {currentUser?.id === u.id && <Check size={15} color="var(--brand-600)" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
