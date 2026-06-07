import { useState } from 'react';
import {
  CalendarPlus, Trash2, Plus, BellRing, Check, MessageSquare, Mail, Phone,
  Clock, AlertCircle, RefreshCw, Inbox, UserPlus, X,
} from 'lucide-react';
import type { Patient, WaitlistEntry } from '@/types';
import { useData } from '@/data/store';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { Badge, StatTile, SectionCard, EmptyState } from '@/components/ui/primitives';
import { Avatar } from '@/components/ui/Avatar';
import { ProgressRing } from '@/components/charts/Charts';
import {
  overdueRecalls, upcomingRecalls, lapsedPatients, unconfirmedAppointments,
  appointmentsOn, getPatient, providerName, scheduledProduction,
} from '@/data/selectors';
import { monthToDate } from '@/data/analytics';
import {
  formatDateMed, formatTime, relativeDay, weekDays, weekdayShort, todayISO, addMonths,
} from '@/utils/dates';
import { patientName, patientInitials, formatMoney, formatMoneyCompact, percent } from '@/utils/format';
import { uid } from '@/utils/id';
import type { BookingPrefill } from './shared';

type Booker = (prefill: BookingPrefill, onCreated?: () => void) => void;

// ===========================================================================
// Waitlist
// ===========================================================================
export function WaitlistPanel({ openBooking }: { openBooking: Booker }) {
  const { db, update } = useData();
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);

  const priorityVariant = (p: string) => (p === 'high' ? 'danger' : p === 'low' ? 'neutral' : 'warning');

  return (
    <SectionCard
      title="Waitlist"
      icon={<Clock size={17} color="var(--amber)" />}
      actions={<button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}><Plus size={15} /> Add to waitlist</button>}
      bodyClass=""
    >
      {db.waitlist.length === 0 ? (
        <EmptyState icon={<Clock />} title="Waitlist is empty" message="Add patients who want earlier slots when cancellations open up." />
      ) : (
        <table className="table">
          <thead><tr><th>Patient</th><th>Reason</th><th>Preferred</th><th>Priority</th><th>Provider</th><th></th></tr></thead>
          <tbody>
            {db.waitlist.map((w) => {
              const p = getPatient(db, w.patientId);
              if (!p) return null;
              return (
                <tr key={w.id}>
                  <td><div className="row gap-8"><Avatar initials={patientInitials(p)} color={p.avatarColor} size="sm" /><span className="semibold">{patientName(p)}</span></div></td>
                  <td className="small">{w.reason}</td>
                  <td className="small muted">{w.preferredDays.join(', ') || 'Any'} · {w.preferredTime}</td>
                  <td><Badge variant={priorityVariant(w.priority)}>{w.priority}</Badge></td>
                  <td className="small">{providerName(db, w.providerId).replace('Dr. ', '')}</td>
                  <td className="right">
                    <div className="row gap-6" style={{ justifyContent: 'flex-end' }}>
                      <button className="btn btn-secondary btn-xs" onClick={() => openBooking({ patientId: w.patientId, providerId: w.providerId }, () => {
                        update((draft) => { draft.waitlist = draft.waitlist.filter((x) => x.id !== w.id); });
                        toast('Scheduled from waitlist');
                      })}><CalendarPlus size={13} /> Schedule</button>
                      <button className="btn btn-ghost btn-xs" onClick={() => { update((draft) => { draft.waitlist = draft.waitlist.filter((x) => x.id !== w.id); }); toast('Removed from waitlist'); }}><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {showAdd && <AddWaitlistModal onClose={() => setShowAdd(false)} />}
    </SectionCard>
  );
}

function AddWaitlistModal({ onClose }: { onClose: () => void }) {
  const { db, update } = useData();
  const { toast } = useToast();
  const [patientId, setPatientId] = useState('');
  const [reason, setReason] = useState('Hygiene');
  const [preferredTime, setPreferredTime] = useState<WaitlistEntry['preferredTime']>('any');
  const [priority, setPriority] = useState<WaitlistEntry['priority']>('normal');

  const save = () => {
    if (!patientId) return;
    const p = getPatient(db, patientId);
    update((draft) => {
      draft.waitlist.push({
        id: uid('wl'), patientId, reason, preferredDays: [], preferredTime, priority,
        providerId: p?.preferredProviderId, createdAt: todayISO(),
      });
    });
    toast('Added to waitlist');
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Add to Waitlist"
      footer={<><button className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!patientId} onClick={save}>Add</button></>}>
      <div className="col gap-12">
        <label className="field"><span className="label">Patient</span>
          <select className="select" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Select…</option>
            {[...db.patients].sort((a, b) => a.lastName.localeCompare(b.lastName)).map((p) => <option key={p.id} value={p.id}>{patientName(p)}</option>)}
          </select>
        </label>
        <label className="field"><span className="label">Reason</span><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <div className="grid grid-2" style={{ gap: 12 }}>
          <label className="field"><span className="label">Preferred time</span>
            <select className="select" value={preferredTime} onChange={(e) => setPreferredTime(e.target.value as WaitlistEntry['preferredTime'])}>
              <option value="any">Any</option><option value="am">Morning</option><option value="pm">Afternoon</option>
            </select>
          </label>
          <label className="field"><span className="label">Priority</span>
            <select className="select" value={priority} onChange={(e) => setPriority(e.target.value as WaitlistEntry['priority'])}>
              <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option>
            </select>
          </label>
        </div>
      </div>
    </Modal>
  );
}

// ===========================================================================
// Recalls & Reactivation
// ===========================================================================
export function RecallsPanel({ openBooking }: { openBooking: Booker }) {
  const { db } = useData();
  const overdue = overdueRecalls(db);
  const dueSoon = upcomingRecalls(db, 30);
  const lapsed = lapsedPatients(db);
  const hyg = db.providers.find((p) => p.type === 'hygienist');

  const schedule = (patientId: string) => openBooking({ patientId, typeId: 'at_hyg', providerId: hyg?.id });

  return (
    <div className="col gap-16">
      <div className="grid grid-3">
        <StatTile label="Overdue Recalls" value={String(overdue.length)} icon={<AlertCircle />} color="var(--rose)" bg="#fff1f2" />
        <StatTile label="Due in 30 Days" value={String(dueSoon.length)} icon={<Clock />} color="var(--amber)" bg="#fffbeb" />
        <StatTile label="Lapsed (12m+)" value={String(lapsed.length)} icon={<RefreshCw />} color="var(--violet)" bg="#f5f3ff" />
      </div>

      <RecallTable title="Overdue Recalls" icon={<AlertCircle size={17} color="var(--rose)" />} patients={overdue} schedule={schedule} due />
      <RecallTable title="Due Soon" icon={<Clock size={17} color="var(--amber)" />} patients={dueSoon} schedule={schedule} due />
      <RecallTable title="Reactivation — Not Seen in 12+ Months" icon={<RefreshCw size={17} color="var(--violet)" />} patients={lapsed.slice(0, 10)} schedule={schedule} />
    </div>
  );
}

function RecallTable({ title, icon, patients, schedule, due }: {
  title: string; icon: React.ReactNode; patients: Patient[]; schedule: (id: string) => void; due?: boolean;
}) {
  return (
    <SectionCard title={title} icon={icon} actions={<Badge variant="neutral">{patients.length}</Badge>} bodyClass="">
      {patients.length === 0 ? (
        <div className="small muted" style={{ padding: 16 }}>Nobody here right now. 🎉</div>
      ) : (
        <table className="table">
          <thead><tr><th>Patient</th><th>Type</th><th>Last Visit</th>{due && <th>Due</th>}<th></th></tr></thead>
          <tbody>
            {patients.map((p) => (
              <tr key={p.id}>
                <td><div className="row gap-8"><Avatar initials={patientInitials(p)} color={p.avatarColor} size="sm" /><span className="semibold">{patientName(p)}</span></div></td>
                <td className="small">{p.recall.type}</td>
                <td className="small muted">{p.lastVisit ? formatDateMed(p.lastVisit) : '—'}</td>
                {due && <td className="small"><span className={p.recall.nextDue && p.recall.nextDue < todayISO() ? 'balance-pos' : 'muted'}>{p.recall.nextDue ? relativeDay(p.recall.nextDue) : '—'}</span></td>}
                <td className="right">
                  <button className="btn btn-secondary btn-xs" onClick={() => schedule(p.id)}><CalendarPlus size={13} /> Schedule</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </SectionCard>
  );
}

// ===========================================================================
// Booking Requests (online self-booking inbox)
// ===========================================================================
export function RequestsPanel({ openBooking }: { openBooking: Booker }) {
  const { db, update } = useData();
  const { toast } = useToast();
  const pending = db.bookingRequests.filter((b) => b.status === 'pending');

  const approve = (reqId: string) => {
    const req = db.bookingRequests.find((b) => b.id === reqId);
    if (!req) return;
    const markApproved = () => update((draft) => {
      const r = draft.bookingRequests.find((x) => x.id === reqId);
      if (r) r.status = 'approved';
    });

    let patientId = req.patientId;
    if (!patientId) {
      // Create a lightweight patient record from the request (new patient).
      const [firstName, ...rest] = req.name.split(' ');
      const newPat: Patient = {
        id: uid('pat'), firstName, lastName: rest.join(' ') || '—', dob: '1990-01-01', gender: 'Other',
        phone: req.phone, email: req.email, address: '', avatarColor: '#0ea5e9', status: 'active', balance: 0,
        insurance: null, alerts: [], allergies: [], medications: [], medicalConditions: [],
        emergencyContact: { name: '', relationship: '', phone: '' }, preferredProviderId: db.providers[0].id,
        referralSource: 'Online Booking', recall: { intervalMonths: 6, type: 'Prophy', lastVisit: null, nextDue: addMonths(todayISO(), 6) },
        lastVisit: null, createdAt: todayISO(),
      };
      patientId = newPat.id;
      update((draft) => { draft.patients.push(newPat); });
    }
    openBooking({ patientId, date: req.requestedDate, typeId: req.isNewPatient ? 'at_new' : 'at_hyg' }, () => {
      markApproved();
      toast('Request approved & booked');
    });
  };

  const decline = (reqId: string) => {
    update((draft) => { const r = draft.bookingRequests.find((x) => x.id === reqId); if (r) r.status = 'declined'; });
    toast('Request declined');
  };

  return (
    <SectionCard title="Online Booking Requests" icon={<Inbox size={17} color="var(--sky)" />} actions={<Badge variant="info">{pending.length} pending</Badge>} bodyClass="card-body">
      {pending.length === 0 ? (
        <EmptyState icon={<Inbox />} title="No pending requests" message="Self-booking requests from your website would appear here for approval." />
      ) : (
        <div className="col gap-10">
          {pending.map((req) => (
            <div key={req.id} className="row between" style={{ padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 'var(--r)' }}>
              <div className="row gap-12">
                <div className="attention-ico" style={{ background: '#e0f2fe', color: 'var(--sky)' }}>
                  {req.isNewPatient ? <UserPlus size={17} /> : <BellRing size={17} />}
                </div>
                <div>
                  <div className="row gap-8"><span className="semibold">{req.name}</span>{req.isNewPatient && <Badge variant="brand">New patient</Badge>}</div>
                  <div className="tiny muted">{req.reason} · requested {formatDateMed(req.requestedDate)} ({req.requestedTime}) · {req.phone}</div>
                </div>
              </div>
              <div className="row gap-6">
                <button className="btn btn-ghost btn-sm" onClick={() => decline(req.id)}><X size={14} /> Decline</button>
                <button className="btn btn-primary btn-sm" onClick={() => approve(req.id)}><Check size={14} /> Approve & book</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

// ===========================================================================
// Reminders & Confirmations
// ===========================================================================
function fmtCadence(h: number): string {
  if (h % 24 === 0) return h / 24 === 7 ? '1 week before' : `${h / 24} days before`;
  return `${h} hours before`;
}

export function RemindersPanel({ date }: { date: string }) {
  const { db, update } = useData();
  const { toast } = useToast();
  const unconfirmed = unconfirmedAppointments(db, date);
  const all = appointmentsOn(db, date).filter((a) => !a.isBlock && a.patientId);
  const confirmed = all.filter((a) => a.reminderStatus === 'confirmed').length;
  const sent = all.filter((a) => a.reminderStatus === 'sent').length;

  const setReminder = (apptId: string, status: 'sent' | 'confirmed') => {
    update((draft) => {
      const a = draft.appointments.find((x) => x.id === apptId);
      if (a) { a.reminderStatus = status; if (status === 'confirmed' && a.status === 'scheduled') a.status = 'confirmed'; }
    });
  };

  const sendAll = () => {
    update((draft) => {
      for (const a of draft.appointments) {
        if (a.date === date && !a.isBlock && a.patientId && a.reminderStatus === 'none') a.reminderStatus = 'sent';
      }
    });
    toast('Reminders sent to all unconfirmed patients');
  };

  return (
    <div className="col gap-16">
      <div className="grid grid-3">
        <StatTile label="Confirmed" value={String(confirmed)} icon={<Check />} color="var(--success)" bg="#dcfce7" />
        <StatTile label="Reminder Sent" value={String(sent)} icon={<BellRing />} color="var(--info)" bg="#e0f2fe" />
        <StatTile label="No Response" value={String(all.length - confirmed - sent)} icon={<AlertCircle />} color="var(--amber)" bg="#fffbeb" />
      </div>

      <SectionCard title="Reminder Cadence" icon={<Clock size={17} color="var(--brand-600)" />}>
        <div className="row gap-8 wrap">
          {db.settings.reminderCadenceHours.map((h) => <span key={h} className="chip">{fmtCadence(h)}</span>)}
          <div className="vdivider" />
          <span className="chip"><MessageSquare size={13} /> SMS</span>
          <span className="chip"><Mail size={13} /> Email</span>
          <span className="chip"><Phone size={13} /> Voice</span>
        </div>
      </SectionCard>

      <SectionCard
        title={`Unconfirmed — ${formatDateMed(date)}`}
        icon={<BellRing size={17} color="var(--amber)" />}
        actions={unconfirmed.length > 0 ? <button className="btn btn-secondary btn-sm" onClick={sendAll}><BellRing size={14} /> Send all</button> : undefined}
        bodyClass=""
      >
        {unconfirmed.length === 0 ? (
          <div className="small muted" style={{ padding: 16 }}>Everyone is confirmed for this day. 🎉</div>
        ) : (
          <table className="table">
            <thead><tr><th>Time</th><th>Patient</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {unconfirmed.map((a) => {
                const p = getPatient(db, a.patientId);
                if (!p) return null;
                return (
                  <tr key={a.id}>
                    <td className="small bold">{formatTime(a.start)}</td>
                    <td><div className="row gap-8"><Avatar initials={patientInitials(p)} color={p.avatarColor} size="sm" /><span className="semibold">{patientName(p)}</span></div></td>
                    <td>{a.reminderStatus === 'sent' ? <Badge variant="info" dot>Reminder sent</Badge> : <Badge variant="warning" dot>Not contacted</Badge>}</td>
                    <td className="right">
                      <div className="row gap-6" style={{ justifyContent: 'flex-end' }}>
                        {a.reminderStatus === 'none' && <button className="btn btn-secondary btn-xs" onClick={() => { setReminder(a.id, 'sent'); toast('Reminder sent'); }}><BellRing size={13} /> Send</button>}
                        <button className="btn btn-primary btn-xs" onClick={() => { setReminder(a.id, 'confirmed'); toast('Appointment confirmed'); }}><Check size={13} /> Confirm</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </SectionCard>
    </div>
  );
}

// ===========================================================================
// Production Goal Tracking
// ===========================================================================
export function GoalsPanel({ date }: { date: string }) {
  const { db } = useData();
  const cur = db.settings.currency;
  const mtd = monthToDate();
  const week = weekDays(date);
  const totalDailyGoal = db.providers.reduce((s, p) => s + p.dailyGoal, 0);

  return (
    <div className="col gap-16">
      <SectionCard title={`Daily Production Goals — ${formatDateMed(date)}`} icon={<BellRing size={17} color="var(--emerald)" />}>
        <div className="grid grid-4">
          {db.providers.map((prov) => {
            const actual = scheduledProduction(db, prov.id, date);
            const pct = prov.dailyGoal ? actual / prov.dailyGoal : 0;
            return (
              <div key={prov.id} className="col center gap-8" style={{ padding: 8 }}>
                <ProgressRing value={pct} size={108} color={pct >= 1 ? 'var(--emerald)' : prov.color} label={percent(pct)} />
                <div className="center col" style={{ gap: 1 }}>
                  <div className="semibold small">{prov.name.replace('Dr. ', '')}</div>
                  <div className="tiny muted">{formatMoneyCompact(actual, cur)} / {formatMoneyCompact(prov.dailyGoal, cur)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="Monthly Production vs Goal" icon={<BellRing size={17} color="var(--brand-600)" />}>
        <div className="col gap-12">
          {db.providers.map((prov) => {
            const realActual = db.transactions
              .filter((t) => t.type === 'production' && t.providerId === prov.id && t.date >= mtd.from && t.date <= mtd.to)
              .reduce((s, t) => s + t.amount, 0);
            const pct = prov.monthlyGoal ? realActual / prov.monthlyGoal : 0;
            return (
              <div key={prov.id} className="col gap-6">
                <div className="row between small">
                  <span className="semibold">{prov.name.replace('Dr. ', '')}</span>
                  <span className="muted">{formatMoney(realActual, cur, { decimals: false })} / {formatMoney(prov.monthlyGoal, cur, { decimals: false })}</span>
                </div>
                <div className="progress"><span style={{ width: `${Math.min(100, pct * 100)}%`, background: pct >= 1 ? 'var(--emerald)' : prov.color }} /></div>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="Schedule Density — This Week" icon={<AlertCircle size={17} color="var(--amber)" />}>
        <div className="small muted" style={{ marginBottom: 12 }}>Days booked well below the daily goal are flagged as "weak days" to fill.</div>
        <div className="density-grid">
          {week.map((d) => {
            const booked = db.providers.reduce((s, p) => s + scheduledProduction(db, p.id, d), 0);
            const pct = totalDailyGoal ? booked / totalDailyGoal : 0;
            const weak = pct < 0.6;
            return (
              <div key={d} className="density-cell" style={{ borderColor: weak ? 'var(--amber)' : 'var(--border)' }}>
                <div className="row between">
                  <span className="semibold small">{weekdayShort(d)}</span>
                  {weak && <Badge variant="warning">Weak</Badge>}
                </div>
                <div className="tiny muted">{formatMoneyCompact(booked, cur)}</div>
                <div className="density-bar"><span style={{ display: 'block', height: '100%', width: `${Math.min(100, pct * 100)}%`, background: weak ? 'var(--amber)' : 'var(--brand-500)' }} /></div>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
