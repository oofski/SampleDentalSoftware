/**
 * Pure, memo-friendly selectors over the Database. Components import these
 * rather than re-deriving lookups, keeping the data logic in one place.
 */

import type {
  Appointment,
  Database,
  Patient,
  PlanItem,
  Provider,
  TreatmentPlan,
} from '@/types';
import { diffDays, todayISO } from '@/utils/dates';

export function byId<T extends { id: string }>(arr: T[]): Map<string, T> {
  return new Map(arr.map((x) => [x.id, x]));
}

export function getPatient(db: Database, id: string | null | undefined): Patient | undefined {
  if (!id) return undefined;
  return db.patients.find((p) => p.id === id);
}

export function getProvider(db: Database, id: string | undefined): Provider | undefined {
  return db.providers.find((p) => p.id === id);
}

export function providerName(db: Database, id: string | undefined): string {
  return getProvider(db, id)?.name ?? 'Unassigned';
}

export function appointmentTypeById(db: Database, id: string) {
  return db.appointmentTypes.find((t) => t.id === id);
}

export function appointmentsOn(db: Database, date: string): Appointment[] {
  return db.appointments
    .filter((a) => a.date === date)
    .sort((a, b) => a.start - b.start);
}

export function appointmentsForPatient(db: Database, patientId: string): Appointment[] {
  return db.appointments
    .filter((a) => a.patientId === patientId)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.start - b.start));
}

export function nextAppointmentFor(db: Database, patientId: string): Appointment | undefined {
  const today = todayISO();
  return db.appointments
    .filter((a) => a.patientId === patientId && a.date >= today && a.status !== 'cancelled')
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start))[0];
}

/** Patients whose recall is overdue (next due date in the past). */
export function overdueRecalls(db: Database): Patient[] {
  const today = todayISO();
  return db.patients
    .filter((p) => p.status === 'active' && p.recall.nextDue && p.recall.nextDue < today)
    .sort((a, b) => (a.recall.nextDue! < b.recall.nextDue! ? -1 : 1));
}

/** Patients due for recall within the next `days` days. */
export function upcomingRecalls(db: Database, days = 30): Patient[] {
  const today = todayISO();
  return db.patients.filter((p) => {
    if (!p.recall.nextDue) return false;
    const d = diffDays(p.recall.nextDue, today);
    return d >= 0 && d <= days;
  });
}

/** Patients not seen in 12+ months — reactivation candidates. */
export function lapsedPatients(db: Database): Patient[] {
  const today = todayISO();
  return db.patients.filter(
    (p) => p.lastVisit && diffDays(today, p.lastVisit) > 365,
  );
}

export interface UnscheduledItem {
  plan: TreatmentPlan;
  patient: Patient;
  item: PlanItem;
  ageDays: number;
}

/** Accepted-but-unscheduled treatment across all patients (for follow-up). */
export function unscheduledTreatment(db: Database): UnscheduledItem[] {
  const today = todayISO();
  const out: UnscheduledItem[] = [];
  for (const plan of db.treatmentPlans) {
    const patient = getPatient(db, plan.patientId);
    if (!patient) continue;
    for (const phase of plan.phases) {
      for (const item of phase.items) {
        if (item.status === 'accepted' && item.acceptedDate) {
          out.push({
            plan,
            patient,
            item,
            ageDays: diffDays(today, item.acceptedDate),
          });
        }
      }
    }
  }
  return out.sort((a, b) => b.ageDays - a.ageDays);
}

export function lowStockItems(db: Database) {
  return db.inventory.filter((i) => i.quantity <= i.parLevel);
}

export function expiringItems(db: Database, days = 60) {
  const today = todayISO();
  return db.inventory.filter(
    (i) => i.expirationDate && diffDays(i.expirationDate, today) <= days,
  );
}

export function unconfirmedAppointments(db: Database, date: string): Appointment[] {
  return appointmentsOn(db, date).filter(
    (a) => !a.isBlock && a.patientId && a.reminderStatus !== 'confirmed' && a.status !== 'cancelled',
  );
}

/** Production booked for a provider on a given day (excludes cancellations). */
export function scheduledProduction(db: Database, providerId: string, date: string): number {
  return appointmentsOn(db, date)
    .filter((a) => a.providerId === providerId && a.status !== 'cancelled' && a.status !== 'noshow')
    .reduce((sum, a) => sum + a.production, 0);
}
