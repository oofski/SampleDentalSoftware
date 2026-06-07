/**
 * Practice analytics derived from the transaction ledger and clinical records.
 * Shared by the Dashboard and the Reporting module so the numbers always agree.
 */

import type { Database } from '@/types';
import type { Series } from '@/components/charts/Charts';
import { addDays, diffDays, parseISO, todayISO } from '@/utils/dates';
import { providerName } from './selectors';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function inRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to;
}

export function productionInRange(db: Database, from: string, to: string): number {
  return db.transactions
    .filter((t) => t.type === 'production' && inRange(t.date, from, to))
    .reduce((s, t) => s + t.amount, 0);
}

export function collectionsInRange(db: Database, from: string, to: string): number {
  return db.transactions
    .filter(
      (t) => (t.type === 'patient-payment' || t.type === 'insurance-payment') && inRange(t.date, from, to),
    )
    .reduce((s, t) => s + Math.abs(t.amount), 0);
}

export function adjustmentsInRange(db: Database, from: string, to: string): number {
  return db.transactions
    .filter((t) => (t.type === 'adjustment' || t.type === 'writeoff') && inRange(t.date, from, to))
    .reduce((s, t) => s + Math.abs(t.amount), 0);
}

export function collectionRate(db: Database, from: string, to: string): number {
  const prod = productionInRange(db, from, to);
  if (prod <= 0) return 0;
  return collectionsInRange(db, from, to) / prod;
}

export function productionByProvider(db: Database, from: string, to: string): Series[] {
  const map = new Map<string, number>();
  for (const t of db.transactions) {
    if (t.type !== 'production' || !inRange(t.date, from, to)) continue;
    map.set(t.providerId, (map.get(t.providerId) ?? 0) + t.amount);
  }
  return [...map.entries()]
    .map(([id, value]) => ({
      label: providerName(db, id).replace('Dr. ', '').split(',')[0].split(' ')[0],
      value,
      color: db.providers.find((p) => p.id === id)?.color,
    }))
    .sort((a, b) => b.value - a.value);
}

export function productionByCategory(db: Database, from: string, to: string): Series[] {
  const map = new Map<string, number>();
  for (const t of db.transactions) {
    if (t.type !== 'production' || !inRange(t.date, from, to) || !t.category) continue;
    map.set(t.category, (map.get(t.category) ?? 0) + t.amount);
  }
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

/** Daily production for the last `days` days, oldest first. */
export function dailyProduction(db: Database, days: number): Series[] {
  const today = todayISO();
  const out: Series[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const d = parseISO(date);
    const value = db.transactions
      .filter((t) => t.type === 'production' && t.date === date)
      .reduce((s, t) => s + t.amount, 0);
    out.push({ label: `${MONTHS[d.getMonth()]} ${d.getDate()}`, value });
  }
  return out;
}

/** Monthly production/collections for the last `months` months. */
export function monthlyProduction(db: Database, months: number): { production: Series[]; collections: Series[] } {
  const now = new Date();
  const production: Series[] = [];
  const collections: Series[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    const to = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-31`;
    const label = MONTHS[d.getMonth()];
    production.push({ label, value: productionInRange(db, from, to) });
    collections.push({ label, value: collectionsInRange(db, from, to) });
  }
  return { production, collections };
}

export interface ARAging {
  current: number;
  d31_60: number;
  d61_90: number;
  d91_120: number;
  d120plus: number;
  total: number;
  insurance: number;
  patient: number;
}

export function arAging(db: Database): ARAging {
  const today = todayISO();
  const aging: ARAging = {
    current: 0, d31_60: 0, d61_90: 0, d91_120: 0, d120plus: 0, total: 0, insurance: 0, patient: 0,
  };
  for (const t of db.transactions) {
    if (t.type !== 'production' || !t.outstanding || t.outstanding <= 0) continue;
    const age = diffDays(today, t.agingDate ?? t.date);
    const amt = t.outstanding;
    if (age <= 30) aging.current += amt;
    else if (age <= 60) aging.d31_60 += amt;
    else if (age <= 90) aging.d61_90 += amt;
    else if (age <= 120) aging.d91_120 += amt;
    else aging.d120plus += amt;
    aging.total += amt;
    const insured = db.patients.find((p) => p.id === t.patientId)?.insurance;
    if (insured) {
      aging.insurance += amt * 0.55;
      aging.patient += amt * 0.45;
    } else {
      aging.patient += amt;
    }
  }
  return aging;
}

export interface CaseAcceptance {
  presentedValue: number;
  acceptedValue: number;
  rate: number;
}

export function caseAcceptance(db: Database): CaseAcceptance {
  let presented = 0;
  let accepted = 0;
  for (const plan of db.treatmentPlans) {
    for (const phase of plan.phases) {
      for (const item of phase.items) {
        if (item.isAlternative) continue;
        presented += item.fee;
        if (['accepted', 'scheduled', 'in-progress', 'completed'].includes(item.status)) accepted += item.fee;
      }
    }
  }
  return { presentedValue: presented, acceptedValue: accepted, rate: presented ? accepted / presented : 0 };
}

export function unscheduledValue(db: Database): number {
  let total = 0;
  for (const plan of db.treatmentPlans)
    for (const phase of plan.phases)
      for (const item of phase.items) if (item.status === 'accepted') total += item.fee;
  return total;
}

export interface RecallCompliance {
  due: number;
  scheduled: number;
  overdue: number;
  rate: number;
}

export function recallCompliance(db: Database): RecallCompliance {
  const today = todayISO();
  let due = 0;
  let scheduled = 0;
  let overdue = 0;
  for (const p of db.patients) {
    if (p.status !== 'active' || !p.recall.nextDue) continue;
    const d = diffDays(p.recall.nextDue, today);
    if (d > 45) continue; // not yet in the recall window
    due++;
    const hasFuture = db.appointments.some(
      (a) => a.patientId === p.id && a.date >= today && a.status !== 'cancelled',
    );
    if (hasFuture) scheduled++;
    else if (d < 0) overdue++;
  }
  return { due, scheduled, overdue, rate: due ? scheduled / due : 0 };
}

export interface ScheduleStats {
  total: number;
  completed: number;
  noShow: number;
  cancelled: number;
  noShowRate: number;
  utilization: number;
}

export function scheduleStats(db: Database, from: string, to: string): ScheduleStats {
  const appts = db.appointments.filter((a) => !a.isBlock && a.patientId && inRange(a.date, from, to));
  const completed = appts.filter((a) => a.status === 'completed').length;
  const noShow = appts.filter((a) => a.status === 'noshow').length;
  const cancelled = appts.filter((a) => a.status === 'cancelled').length;
  const total = appts.length;
  // Utilization: booked minutes vs available chair minutes (rough estimate).
  const bookedMin = appts.reduce((s, a) => s + a.duration, 0);
  const days = new Set(appts.map((a) => a.date)).size || 1;
  const capacity = days * db.operatories.length * 8 * 60; // 8h per op per day
  return {
    total,
    completed,
    noShow,
    cancelled,
    noShowRate: total ? noShow / total : 0,
    utilization: capacity ? Math.min(1, bookedMin / capacity) : 0,
  };
}

export function referralSources(db: Database): Series[] {
  const map = new Map<string, number>();
  for (const p of db.patients) map.set(p.referralSource, (map.get(p.referralSource) ?? 0) + 1);
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

/** Range helpers anchored to today. */
export function monthToDate(): { from: string; to: string } {
  const now = new Date();
  const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  return { from, to: todayISO() };
}

export function lastNDays(n: number): { from: string; to: string } {
  return { from: addDays(todayISO(), -n), to: todayISO() };
}
