import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check, LogIn, CheckCheck, X, BellRing, UserRound, Trash2,
} from 'lucide-react';
import type { Appointment } from '@/types';
import { useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/primitives';
import { Avatar } from '@/components/ui/Avatar';
import {
  appointmentsOn, appointmentTypeById, getPatient, providerName, scheduledProduction,
} from '@/data/selectors';
import { formatTime, weekDays, weekdayShort, parseISO, todayISO, formatDateMed } from '@/utils/dates';
import { patientName, patientInitials, formatMoneyCompact } from '@/utils/format';
import { DAY_START, DAY_END, MIN_H, hasConflict, type BookingPrefill } from './shared';

const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START / 60 + i);

export function CalendarView({
  view, date, setDate, openBooking,
}: {
  view: 'day' | 'week';
  date: string;
  setDate: (d: string) => void;
  openBooking: (prefill: BookingPrefill) => void;
}) {
  if (view === 'week') return <WeekView date={date} setDate={setDate} />;
  return <DayView date={date} openBooking={openBooking} />;
}

function DayView({ date, openBooking }: { date: string; openBooking: (p: BookingPrefill) => void }) {
  const { db, update } = useData();
  const { permissions } = useAuth();
  const { toast } = useToast();
  const [detail, setDetail] = useState<Appointment | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const canEdit = permissions.editSchedule;

  const gridHeight = (DAY_END - DAY_START) * MIN_H;
  const appts = appointmentsOn(db, date);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNow = date === todayISO() && nowMin >= DAY_START && nowMin <= DAY_END;

  const drop = (providerId: string, e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!dragId) return;
    const appt = db.appointments.find((a) => a.id === dragId);
    if (!appt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const raw = DAY_START + (e.clientY - rect.top) / MIN_H;
    const newStart = Math.max(DAY_START, Math.min(DAY_END - appt.duration, Math.round(raw / 10) * 10));
    const conflict = hasConflict(db, { date, providerId, operatoryId: appt.operatoryId, start: newStart, duration: appt.duration, ignoreId: appt.id });
    if (conflict) {
      toast('Reschedule conflicts with another appointment', 'error');
      setDragId(null);
      return;
    }
    update((draft) => {
      const a = draft.appointments.find((x) => x.id === dragId);
      if (a) { a.providerId = providerId; a.start = newStart; }
    });
    setDragId(null);
    toast('Appointment rescheduled');
  };

  return (
    <>
      <div className="cal">
        <div className="cal-gutter">
          {HOURS.map((h) => (
            <div key={h} className="cal-hour" style={{ height: 60 * MIN_H }}>
              <span>{formatTime(h * 60)}</span>
            </div>
          ))}
        </div>
        <div className="cal-cols">
          {db.providers.map((prov) => {
            const provAppts = appts.filter((a) => a.providerId === prov.id);
            return (
              <div key={prov.id} className="cal-col">
                <div className="cal-col-head">
                  <span className="dot" style={{ background: prov.color }} />
                  <div className="grow">
                    <div className="pname">{prov.name.replace('Dr. ', '')}</div>
                    <div className="pprod">{formatMoneyCompact(scheduledProduction(db, prov.id, date), db.settings.currency)} booked</div>
                  </div>
                </div>
                <div
                  className="cal-grid"
                  style={{ height: gridHeight }}
                  onDragOver={(e) => canEdit && e.preventDefault()}
                  onDrop={(e) => canEdit && drop(prov.id, e)}
                  onClick={(e) => {
                    if (!canEdit) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const raw = DAY_START + (e.clientY - rect.top) / MIN_H;
                    const start = Math.max(DAY_START, Math.round(raw / 10) * 10);
                    openBooking({ providerId: prov.id, date, start });
                  }}
                >
                  {HOURS.map((h, i) => (
                    <div key={h} className="cal-hline" style={{ top: i * 60 * MIN_H }} />
                  ))}
                  {showNow && <div className="cal-now" style={{ top: (nowMin - DAY_START) * MIN_H }} />}
                  {provAppts.map((a) => (
                    <ApptBlock
                      key={a.id}
                      appt={a}
                      draggable={canEdit && !a.isBlock}
                      onDragStart={() => setDragId(a.id)}
                      onClick={() => !a.isBlock && setDetail(a)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {detail && (
        <AppointmentDetail
          appt={detail}
          onClose={() => setDetail(null)}
          canEdit={canEdit}
          onStatus={(status, extra) => {
            update((draft) => {
              const a = draft.appointments.find((x) => x.id === detail.id);
              if (a) {
                a.status = status;
                if (extra?.reminder) a.reminderStatus = extra.reminder;
              }
            });
            setDetail(null);
            toast(`Marked ${status}`);
          }}
          onDelete={() => {
            update((draft) => { draft.appointments = draft.appointments.filter((x) => x.id !== detail.id); });
            setDetail(null);
            toast('Appointment removed');
          }}
        />
      )}
    </>
  );
}

function ApptBlock({
  appt, draggable, onDragStart, onClick,
}: {
  appt: Appointment;
  draggable: boolean;
  onDragStart: () => void;
  onClick: () => void;
}) {
  const { db } = useData();
  const type = appointmentTypeById(db, appt.typeId);
  const patient = getPatient(db, appt.patientId);
  const top = (appt.start - DAY_START) * MIN_H;
  const height = appt.duration * MIN_H - 2;

  if (appt.isBlock) {
    return (
      <div className="appt block" style={{ top, height }} title={appt.blockLabel}>
        <div className="appt-name">{appt.blockLabel ?? 'Blocked'}</div>
      </div>
    );
  }

  return (
    <div
      className={`appt ${appt.status}`}
      style={{ top, height, borderLeftColor: type?.color, background: `${type?.color}0d` }}
      draggable={draggable}
      onDragStart={onDragStart}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
    >
      <div className="row between" style={{ gap: 4 }}>
        <div className="appt-name">{patient ? patientName(patient) : 'Open'}</div>
        {appt.reminderStatus === 'confirmed' && <Check size={12} color="var(--success)" />}
      </div>
      {height > 30 && <div className="appt-meta">{formatTime(appt.start)} · {type?.name}</div>}
    </div>
  );
}

function AppointmentDetail({
  appt, onClose, canEdit, onStatus, onDelete,
}: {
  appt: Appointment;
  onClose: () => void;
  canEdit: boolean;
  onStatus: (status: Appointment['status'], extra?: { reminder?: Appointment['reminderStatus'] }) => void;
  onDelete: () => void;
}) {
  const { db } = useData();
  const navigate = useNavigate();
  const patient = getPatient(db, appt.patientId);
  const type = appointmentTypeById(db, appt.typeId);

  return (
    <Modal
      open
      onClose={onClose}
      title="Appointment"
      footer={
        canEdit ? (
          <>
            <button className="btn btn-ghost btn-sm" onClick={onDelete}><Trash2 size={14} /> Remove</button>
            <div className="grow" />
            <button className="btn btn-secondary btn-sm" onClick={() => onStatus('cancelled')}><X size={14} /> Cancel</button>
            <button className="btn btn-secondary btn-sm" onClick={() => onStatus('noshow')}>No-show</button>
            <button className="btn btn-primary btn-sm" onClick={() => onStatus('completed')}><CheckCheck size={14} /> Complete</button>
          </>
        ) : (
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        )
      }
    >
      <div className="row gap-12" style={{ marginBottom: 16 }}>
        {patient && <Avatar initials={patientInitials(patient)} color={patient.avatarColor} size="lg" />}
        <div className="grow">
          <div className="row gap-8">
            <h2 style={{ fontSize: 18 }}>{patient ? patientName(patient) : 'Unknown'}</h2>
            <StatusBadge appt={appt} />
          </div>
          <div className="small muted">{type?.name} · {formatMoneyCompact(appt.production, db.settings.currency)} production</div>
        </div>
        {patient && (
          <button className="btn btn-secondary btn-sm" onClick={() => { onClose(); navigate(`/patients/${patient.id}`); }}>
            <UserRound size={14} /> Chart
          </button>
        )}
      </div>

      <div className="info-grid">
        <span className="ig-k">Date</span><span className="ig-v">{formatDateMed(appt.date)}</span>
        <span className="ig-k">Time</span><span className="ig-v">{formatTime(appt.start)} – {formatTime(appt.start + appt.duration)}</span>
        <span className="ig-k">Provider</span><span className="ig-v">{providerName(db, appt.providerId)}</span>
        <span className="ig-k">Operatory</span><span className="ig-v">{db.operatories.find((o) => o.id === appt.operatoryId)?.name}</span>
        <span className="ig-k">Procedures</span><span className="ig-v mono">{appt.procedures.join(', ') || '—'}</span>
        {appt.noShowRisk !== undefined && (
          <>
            <span className="ig-k">No-show risk</span>
            <span className="ig-v">
              <Badge variant={appt.noShowRisk > 60 ? 'danger' : appt.noShowRisk > 30 ? 'warning' : 'success'}>{appt.noShowRisk}%</Badge>
            </span>
          </>
        )}
      </div>

      {canEdit && (
        <div className="row gap-8 wrap" style={{ marginTop: 16 }}>
          {appt.reminderStatus !== 'confirmed' && (
            <button className="btn btn-secondary btn-sm" onClick={() => onStatus(appt.status === 'scheduled' ? 'confirmed' : appt.status, { reminder: 'confirmed' })}>
              <BellRing size={14} /> Mark confirmed
            </button>
          )}
          <button className="btn btn-secondary btn-sm" onClick={() => onStatus('arrived')}><LogIn size={14} /> Check in</button>
        </div>
      )}
    </Modal>
  );
}

function StatusBadge({ appt }: { appt: Appointment }) {
  const s = appt.status;
  if (s === 'completed') return <Badge variant="success" dot>Completed</Badge>;
  if (s === 'arrived') return <Badge variant="info" dot>Arrived</Badge>;
  if (s === 'cancelled') return <Badge variant="danger" dot>Cancelled</Badge>;
  if (s === 'noshow') return <Badge variant="danger" dot>No-show</Badge>;
  if (s === 'confirmed' || appt.reminderStatus === 'confirmed') return <Badge variant="brand" dot>Confirmed</Badge>;
  return <Badge variant="warning" dot>Unconfirmed</Badge>;
}

// ---------------------------------------------------------------------------
// Week overview
// ---------------------------------------------------------------------------
function WeekView({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const { db } = useData();
  const days = weekDays(date);
  const today = todayISO();

  return (
    <div className="week">
      {days.map((d) => {
        const dayAppts = appointmentsOn(db, d).filter((a) => !a.isBlock);
        return (
          <div key={d} className={`week-day ${d === today ? 'today' : ''}`}>
            <div className="week-day-head" onClick={() => setDate(d)}>
              <div className="tiny muted uppercase">{weekdayShort(d)}</div>
              <div className="row between">
                <span className="bold">{parseISO(d).getDate()}</span>
                <span className="tiny muted">{dayAppts.length}</span>
              </div>
            </div>
            <div className="week-appts">
              {dayAppts.map((a) => {
                const type = appointmentTypeById(db, a.typeId);
                const patient = getPatient(db, a.patientId);
                return (
                  <div key={a.id} className="week-appt" style={{ borderLeftColor: type?.color }} title={`${formatTime(a.start)} ${patient ? patientName(patient) : ''}`}>
                    {formatTime(a.start).replace(':00', '')} {patient?.lastName ?? ''}
                  </div>
                );
              })}
              {dayAppts.length === 0 && <div className="tiny subtle" style={{ padding: 6 }}>No appts</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
