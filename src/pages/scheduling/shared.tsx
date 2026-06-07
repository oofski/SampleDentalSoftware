import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Appointment, Database } from '@/types';
import { useData } from '@/data/store';
import { Modal } from '@/components/ui/Modal';
import { formatTime, todayISO } from '@/utils/dates';
import { patientName } from '@/utils/format';
import { uid } from '@/utils/id';

export const DAY_START = 480; // 8:00 AM
export const DAY_END = 1080; // 6:00 PM
export const MIN_H = 0.85; // px per minute (matches .cal-hour height)

/** Representative procedures per appointment type, for production estimates. */
export const TYPE_PROCEDURES: Record<string, string[]> = {
  at_new: ['D0150', 'D0210', 'D1110'],
  at_hyg: ['D0120', 'D1110', 'D1206'],
  at_rest: ['D2391', 'D2392'],
  at_crown: ['D2740', 'D2950'],
  at_endo: ['D3330'],
  at_surg: ['D7140'],
  at_perio: ['D4341', 'D4910'],
  at_emerg: ['D9110', 'D0120'],
};

export const START_SLOTS: number[] = (() => {
  const out: number[] = [];
  for (let m = DAY_START; m < DAY_END; m += 10) out.push(m);
  return out;
})();

export interface ConflictArgs {
  date: string;
  providerId: string;
  operatoryId: string;
  start: number;
  duration: number;
  ignoreId?: string;
}

export function hasConflict(db: Database, a: ConflictArgs): Appointment | null {
  const end = a.start + a.duration;
  return (
    db.appointments.find(
      (x) =>
        x.id !== a.ignoreId &&
        x.date === a.date &&
        x.status !== 'cancelled' &&
        (x.providerId === a.providerId || x.operatoryId === a.operatoryId) &&
        a.start < x.start + x.duration &&
        x.start < end,
    ) ?? null
  );
}

export function productionFor(db: Database, typeId: string): { procedures: string[]; production: number } {
  const procedures = TYPE_PROCEDURES[typeId] ?? [];
  const production = procedures.reduce((s, c) => s + (db.procedures.find((p) => p.code === c)?.fee ?? 0), 0);
  return { procedures, production };
}

export interface BookingPrefill {
  patientId?: string;
  providerId?: string;
  operatoryId?: string;
  date?: string;
  typeId?: string;
  start?: number;
}

export function NewAppointmentModal({
  prefill,
  onClose,
  onCreated,
}: {
  prefill: BookingPrefill;
  onClose: () => void;
  onCreated?: (appt: Appointment) => void;
}) {
  const { db, update } = useData();
  const [patientId, setPatientId] = useState(prefill.patientId ?? '');
  const [typeId, setTypeId] = useState(prefill.typeId ?? db.appointmentTypes[0].id);
  const [providerId, setProviderId] = useState(prefill.providerId ?? db.providers[0].id);
  const [operatoryId, setOperatoryId] = useState(prefill.operatoryId ?? db.operatories[0].id);
  const [date, setDate] = useState(prefill.date ?? todayISO());
  const [start, setStart] = useState(prefill.start ?? 540);
  const type = db.appointmentTypes.find((t) => t.id === typeId)!;
  const [duration, setDuration] = useState(prefill.typeId ? type.defaultDuration : type.defaultDuration);

  const patients = useMemo(
    () => [...db.patients].sort((a, b) => a.lastName.localeCompare(b.lastName)),
    [db.patients],
  );

  const conflict = patientId
    ? hasConflict(db, { date, providerId, operatoryId, start, duration })
    : null;

  const save = () => {
    if (!patientId || conflict) return;
    const { procedures, production } = productionFor(db, typeId);
    const appt: Appointment = {
      id: uid('apt'),
      patientId,
      providerId,
      operatoryId,
      date,
      start,
      duration,
      typeId,
      status: 'scheduled',
      reason: type.name,
      reminderStatus: 'none',
      production,
      procedures,
      noShowRisk: Math.floor(Math.random() * 60) + 5,
      createdAt: todayISO(),
    };
    update((draft) => {
      draft.appointments.push(appt);
    });
    onCreated?.(appt);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="New Appointment"
      size="lg"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!patientId || !!conflict} onClick={save}>
            Book Appointment
          </button>
        </>
      }
    >
      <div className="col gap-14">
        {conflict && (
          <div className="conflict-warn">
            <AlertTriangle size={16} />
            Time conflicts with an existing appointment on this provider or chair.
          </div>
        )}
        <label className="field">
          <span className="label">Patient *</span>
          <select className="select" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Select a patient…</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{patientName(p)}</option>
            ))}
          </select>
        </label>
        <div className="grid grid-2" style={{ gap: 14 }}>
          <label className="field">
            <span className="label">Appointment type</span>
            <select
              className="select"
              value={typeId}
              onChange={(e) => {
                setTypeId(e.target.value);
                const t = db.appointmentTypes.find((x) => x.id === e.target.value);
                if (t) setDuration(t.defaultDuration);
              }}
            >
              {db.appointmentTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="label">Provider</span>
            <select className="select" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
              {db.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="label">Operatory</span>
            <select className="select" value={operatoryId} onChange={(e) => setOperatoryId(e.target.value)}>
              {db.operatories.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="label">Date</span>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="field">
            <span className="label">Start time</span>
            <select className="select" value={start} onChange={(e) => setStart(Number(e.target.value))}>
              {START_SLOTS.map((m) => <option key={m} value={m}>{formatTime(m)}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="label">Duration (min)</span>
            <select className="select" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              {[20, 30, 40, 50, 60, 75, 90, 120].map((d) => <option key={d} value={d}>{d} min</option>)}
            </select>
          </label>
        </div>
      </div>
    </Modal>
  );
}
