import { useState } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, CalendarDays, BellRing, RefreshCw, Inbox,
  Clock, Target,
} from 'lucide-react';
import './scheduling.css';
import '../patients/patients.css';
import { useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { unconfirmedAppointments } from '@/data/selectors';
import { CalendarView } from './CalendarView';
import {
  WaitlistPanel, RecallsPanel, RequestsPanel, RemindersPanel, GoalsPanel,
} from './Panels';
import { NewAppointmentModal, type BookingPrefill } from './shared';
import { addDays, todayISO, formatDateLong, weekDays } from '@/utils/dates';

type SchedTab = 'calendar' | 'reminders' | 'recalls' | 'requests' | 'waitlist' | 'goals';

interface BookingState {
  prefill: BookingPrefill;
  onCreated?: () => void;
}

export function Scheduling() {
  const { db } = useData();
  const { permissions } = useAuth();
  const [tab, setTab] = useState<SchedTab>('calendar');
  const [date, setDate] = useState(todayISO());
  const [view, setView] = useState<'day' | 'week'>('day');
  const [booking, setBooking] = useState<BookingState | null>(null);

  const openBooking = (prefill: BookingPrefill, onCreated?: () => void) =>
    setBooking({ prefill: { date, ...prefill }, onCreated });

  const pendingRequests = db.bookingRequests.filter((b) => b.status === 'pending').length;
  const unconfirmedToday = unconfirmedAppointments(db, todayISO()).length;

  const tabs: { key: SchedTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'calendar', label: 'Calendar', icon: <CalendarDays size={16} /> },
    { key: 'reminders', label: 'Reminders', icon: <BellRing size={16} />, badge: unconfirmedToday },
    { key: 'recalls', label: 'Recalls', icon: <RefreshCw size={16} /> },
    { key: 'requests', label: 'Booking Requests', icon: <Inbox size={16} />, badge: pendingRequests },
    { key: 'waitlist', label: 'Waitlist', icon: <Clock size={16} /> },
    { key: 'goals', label: 'Production Goals', icon: <Target size={16} /> },
  ];

  const step = view === 'week' ? 7 : 1;
  const dateLabel = view === 'week'
    ? (() => {
        const days = weekDays(date);
        return `${formatDateLong(days[0])} – ${formatDateLong(days[6]).replace(/, \d{4}$/, '')}`;
      })()
    : formatDateLong(date);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="page-title">Scheduling</div>
          <div className="page-sub">Appointments, reminders, recalls, and production goals</div>
        </div>
        {permissions.editSchedule && tab === 'calendar' && (
          <button className="btn btn-primary" onClick={() => openBooking({})}>
            <Plus size={16} /> New appointment
          </button>
        )}
      </div>

      <div className="tabs" style={{ marginBottom: 18 }}>
        {tabs.map((t) => (
          <button key={t.key} className={`tab${tab === t.key ? ' active' : ''}`} onClick={() => setTab(t.key)}>
            {t.icon}{t.label}
            {t.badge ? <span className="nav-badge" style={{ marginLeft: 2 }}>{t.badge}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'calendar' && (
        <>
          <div className="sched-toolbar">
            <div className="date-nav">
              <button onClick={() => setDate(addDays(date, -step))} aria-label="Previous"><ChevronLeft size={18} /></button>
              <button onClick={() => setDate(todayISO())} className="date-today" style={{ width: 'auto', padding: '0 12px', fontSize: 12.5, fontWeight: 600 }}>Today</button>
              <button onClick={() => setDate(addDays(date, step))} aria-label="Next"><ChevronRight size={18} /></button>
            </div>
            <div className="date-label">{dateLabel}</div>
            <div className="grow" />
            <div className="segmented">
              <button className={view === 'day' ? 'active' : ''} onClick={() => setView('day')}>Day</button>
              <button className={view === 'week' ? 'active' : ''} onClick={() => setView('week')}>Week</button>
            </div>
          </div>
          <CalendarView view={view} date={date} setDate={(d) => { setDate(d); setView('day'); }} openBooking={openBooking} />
        </>
      )}

      {tab === 'reminders' && <RemindersPanel date={date} />}
      {tab === 'recalls' && <RecallsPanel openBooking={openBooking} />}
      {tab === 'requests' && <RequestsPanel openBooking={openBooking} />}
      {tab === 'waitlist' && <WaitlistPanel openBooking={openBooking} />}
      {tab === 'goals' && <GoalsPanel date={date} />}

      {booking && (
        <NewAppointmentModal
          prefill={booking.prefill}
          onClose={() => setBooking(null)}
          onCreated={() => booking.onCreated?.()}
        />
      )}
    </div>
  );
}
