import { useNavigate } from 'react-router-dom';
import {
  DollarSign, TrendingUp, Users, AlertCircle, CalendarCheck, ClipboardList,
  CalendarDays, BellRing, Inbox, Package, Activity, CheckCircle2, Stethoscope,
} from 'lucide-react';
import type { Provider, User } from '@/types';
import { useDb } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { StatTile, SectionCard, Badge } from '@/components/ui/primitives';
import { Avatar } from '@/components/ui/Avatar';
import { ProgressRing } from '@/components/charts/Charts';
import {
  appointmentsOn, overdueRecalls, upcomingRecalls, unconfirmedAppointments,
  lowStockItems, scheduledProduction, appointmentTypeById, getPatient,
} from '@/data/selectors';
import {
  productionInRange, collectionRate, arAging, unscheduledValue, monthToDate,
} from '@/data/analytics';
import { todayISO, formatDateLong, formatTime } from '@/utils/dates';
import { formatMoney, formatMoneyCompact, patientName, patientInitials, percent } from '@/utils/format';

function providerForUser(providers: Provider[], user: User | null): Provider | undefined {
  if (!user) return undefined;
  return providers.find((p) => p.name === user.name);
}

export function Dashboard() {
  const db = useDb();
  const { currentUser, permissions } = useAuth();
  const navigate = useNavigate();
  const today = todayISO();
  const cur = db.settings.currency;
  const myProvider = providerForUser(db.providers, currentUser);
  const role = currentUser?.role ?? 'admin';

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = currentUser?.name.replace('Dr. ', '').split(' ')[0] ?? '';

  // Today's appointments, optionally scoped to the signed-in provider.
  const allToday = appointmentsOn(db, today).filter((a) => !a.isBlock && a.patientId);
  const myToday = myProvider ? allToday.filter((a) => a.providerId === myProvider.id) : allToday;
  const agenda = (role === 'doctor' || role === 'hygienist') ? myToday : allToday;

  const mtd = monthToDate();
  const stats = buildStats();

  function buildStats() {
    if (role === 'doctor') {
      const pendingPlans = db.treatmentPlans.filter((p) => p.status === 'proposed').length;
      return [
        { label: 'My Appointments Today', value: String(myToday.length), icon: <CalendarDays />, color: 'var(--indigo)', bg: '#eef2ff' },
        { label: 'My Production Today', value: formatMoneyCompact(myProvider ? scheduledProduction(db, myProvider.id, today) : 0, cur), icon: <DollarSign />, color: 'var(--brand-600)', bg: 'var(--brand-50)' },
        { label: 'Plans Pending Acceptance', value: String(pendingPlans), icon: <ClipboardList />, color: 'var(--violet)', bg: '#f5f3ff' },
        { label: 'Unscheduled Treatment', value: formatMoneyCompact(unscheduledValue(db), cur), icon: <AlertCircle />, color: 'var(--amber)', bg: '#fffbeb' },
      ];
    }
    if (role === 'frontdesk') {
      const withBalance = db.patients.filter((p) => p.balance > 0).length;
      return [
        { label: 'Appointments Today', value: String(allToday.length), icon: <CalendarDays />, color: 'var(--indigo)', bg: '#eef2ff' },
        { label: 'Unconfirmed Today', value: String(unconfirmedAppointments(db, today).length), icon: <BellRing />, color: 'var(--amber)', bg: '#fffbeb' },
        { label: 'Booking Requests', value: String(db.bookingRequests.filter((b) => b.status === 'pending').length), icon: <Inbox />, color: 'var(--sky)', bg: '#e0f2fe' },
        { label: 'Patients with Balance', value: String(withBalance), icon: <DollarSign />, color: 'var(--brand-600)', bg: 'var(--brand-50)' },
      ];
    }
    if (role === 'hygienist') {
      return [
        { label: 'My Hygiene Today', value: String(myToday.length), icon: <CalendarCheck />, color: 'var(--violet)', bg: '#f5f3ff' },
        { label: 'Recalls Due (45d)', value: String(upcomingRecalls(db, 45).length), icon: <Activity />, color: 'var(--sky)', bg: '#e0f2fe' },
        { label: 'Overdue Recalls', value: String(overdueRecalls(db).length), icon: <AlertCircle />, color: 'var(--amber)', bg: '#fffbeb' },
        { label: 'Perio Exams on File', value: String(db.perioExams.length), icon: <Stethoscope />, color: 'var(--brand-600)', bg: 'var(--brand-50)' },
      ];
    }
    // admin
    return [
      { label: 'Production (MTD)', value: formatMoneyCompact(productionInRange(db, mtd.from, mtd.to), cur), icon: <DollarSign />, color: 'var(--brand-600)', bg: 'var(--brand-50)' },
      { label: 'Collection Rate (MTD)', value: percent(collectionRate(db, mtd.from, mtd.to)), icon: <TrendingUp />, color: 'var(--emerald)', bg: '#ecfdf5' },
      { label: 'Active Patients', value: String(db.patients.filter((p) => p.status === 'active').length), icon: <Users />, color: 'var(--indigo)', bg: '#eef2ff' },
      { label: 'Outstanding A/R', value: formatMoneyCompact(arAging(db).total, cur), icon: <AlertCircle />, color: 'var(--amber)', bg: '#fffbeb' },
    ];
  }

  // Production-vs-goal ring data.
  const goalTarget = myProvider
    ? myProvider.dailyGoal
    : db.providers.reduce((s, p) => s + p.dailyGoal, 0);
  const goalActual = myProvider
    ? scheduledProduction(db, myProvider.id, today)
    : db.providers.reduce((s, p) => s + scheduledProduction(db, p.id, today), 0);
  const goalPct = goalTarget ? goalActual / goalTarget : 0;

  // "Needs attention" actionable items, filtered by permission.
  const attention: Array<{ icon: React.ReactNode; color: string; bg: string; label: string; value: number; to: string }> = [];
  if (permissions.editSchedule) {
    attention.push({ icon: <BellRing />, color: 'var(--amber)', bg: '#fffbeb', label: 'Unconfirmed appointments today', value: unconfirmedAppointments(db, today).length, to: '/scheduling' });
    attention.push({ icon: <Inbox />, color: 'var(--sky)', bg: '#e0f2fe', label: 'Pending booking requests', value: db.bookingRequests.filter((b) => b.status === 'pending').length, to: '/scheduling' });
  }
  attention.push({ icon: <Activity />, color: 'var(--rose)', bg: '#fff1f2', label: 'Overdue recall patients', value: overdueRecalls(db).length, to: permissions.editSchedule ? '/scheduling' : '/patients' });
  if (permissions.modules.includes('inventory')) {
    attention.push({ icon: <Package />, color: 'var(--violet)', bg: '#f5f3ff', label: 'Supplies below par level', value: lowStockItems(db).length, to: '/inventory' });
  }

  return (
    <div className="page">
      <div className="page-head">
        <div className="greeting">
          <h1>{greeting}, {firstName} 👋</h1>
          <div className="page-sub">{formatDateLong(today)} · Here's what's happening at {db.settings.practiceName}.</div>
        </div>
        <div className="row gap-8">
          {permissions.editSchedule && (
            <button className="btn btn-secondary" onClick={() => navigate('/scheduling')}>
              <CalendarDays size={16} /> Open Schedule
            </button>
          )}
          {permissions.modules.includes('patients') && (
            <button className="btn btn-primary" onClick={() => navigate('/patients')}>
              <Users size={16} /> Patients
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        {stats.map((s) => (
          <StatTile key={s.label} {...s} />
        ))}
      </div>

      <div className="dash-grid">
        <SectionCard
          title="Today's Schedule"
          icon={<CalendarDays size={17} color="var(--brand-600)" />}
          actions={<Badge variant="brand">{agenda.length} appointments</Badge>}
          bodyClass="card-body"
        >
          {agenda.length === 0 ? (
            <div className="empty">
              <div className="empty-icon"><CalendarCheck /></div>
              <div className="bold">No appointments scheduled</div>
              <div className="small muted">Enjoy the quiet day, or open the schedule to book one.</div>
            </div>
          ) : (
            <div className="agenda">
              {agenda.map((a) => {
                const p = getPatient(db, a.patientId);
                const type = appointmentTypeById(db, a.typeId);
                return (
                  <div
                    key={a.id}
                    className="agenda-row"
                    style={{ borderLeftColor: type?.color }}
                    onClick={() => p && permissions.modules.includes('patients') ? navigate(`/patients/${p.id}`) : navigate('/scheduling')}
                  >
                    <div className="agenda-time">
                      {formatTime(a.start).replace(/ (AM|PM)/, '')}
                      <span className="ampm"> {formatTime(a.start).slice(-2)}</span>
                    </div>
                    {p && <Avatar initials={patientInitials(p)} color={p.avatarColor} size="sm" />}
                    <div className="grow">
                      <div className="semibold small">{p ? patientName(p) : 'Unknown'}</div>
                      <div className="tiny muted">{type?.name} · {a.duration} min</div>
                    </div>
                    <StatusBadge status={a.status} reminder={a.reminderStatus} />
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        <div className="col gap-16">
          {role !== 'frontdesk' && (
            <SectionCard title="Production vs Goal" icon={<TrendingUp size={17} color="var(--emerald)" />}>
              <div className="row gap-16">
                <ProgressRing
                  value={goalPct}
                  size={132}
                  color={goalPct >= 1 ? 'var(--emerald)' : 'var(--brand-500)'}
                  label={percent(goalPct)}
                  sublabel="of goal"
                />
                <div className="col gap-12 grow">
                  <div>
                    <div className="tiny muted uppercase">Scheduled today</div>
                    <div className="big bold">{formatMoney(goalActual, cur, { decimals: false })}</div>
                  </div>
                  <div>
                    <div className="tiny muted uppercase">Daily goal</div>
                    <div className="big bold">{formatMoney(goalTarget, cur, { decimals: false })}</div>
                  </div>
                  <Badge variant={goalPct >= 1 ? 'success' : goalPct >= 0.75 ? 'info' : 'warning'} dot>
                    {goalPct >= 1 ? 'Goal reached' : goalPct >= 0.75 ? 'On track' : 'Below pace'}
                  </Badge>
                </div>
              </div>
            </SectionCard>
          )}

          <SectionCard title="Needs Attention" icon={<AlertCircle size={17} color="var(--amber)" />}>
            <div className="col">
              {attention.map((item, i) => (
                <div key={i} className="attention-item" onClick={() => navigate(item.to)}>
                  <div className="attention-ico" style={{ background: item.bg, color: item.color }}>
                    {item.icon}
                  </div>
                  <div className="grow small semibold">{item.label}</div>
                  {item.value > 0 ? (
                    <Badge variant="neutral">{item.value}</Badge>
                  ) : (
                    <CheckCircle2 size={17} color="var(--success)" />
                  )}
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status, reminder }: { status: string; reminder: string }) {
  if (status === 'completed') return <Badge variant="success" dot>Completed</Badge>;
  if (status === 'arrived') return <Badge variant="info" dot>Arrived</Badge>;
  if (status === 'cancelled') return <Badge variant="danger" dot>Cancelled</Badge>;
  if (status === 'noshow') return <Badge variant="danger" dot>No-show</Badge>;
  if (reminder === 'confirmed' || status === 'confirmed') return <Badge variant="brand" dot>Confirmed</Badge>;
  return <Badge variant="warning" dot>Unconfirmed</Badge>;
}
