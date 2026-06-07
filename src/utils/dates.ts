/**
 * Lightweight date helpers. The app deliberately avoids a date library to keep
 * the offline bundle small; these cover everything the UI needs.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

/** ISO date (YYYY-MM-DD) for a Date, in local time. */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso);
  d.setMonth(d.getMonth() + months);
  return toISODate(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / DAY_MS);
}

/** Monday-based start of week for a given ISO date. */
export function startOfWeek(iso: string): string {
  const d = parseISO(iso);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  d.setDate(d.getDate() - day);
  return toISODate(d);
}

export function weekDays(iso: string): string[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const MONTH = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function weekdayShort(iso: string): string {
  return WEEKDAY[parseISO(iso).getDay()];
}

export function weekdayLong(iso: string): string {
  return WEEKDAY_LONG[parseISO(iso).getDay()];
}

export function monthShort(iso: string): string {
  return MONTH[parseISO(iso).getMonth()];
}

/** "Mon, Jun 8" */
export function formatDateShort(iso: string): string {
  const d = parseISO(iso);
  return `${WEEKDAY[d.getDay()]}, ${MONTH[d.getMonth()]} ${d.getDate()}`;
}

/** "June 8, 2026" */
export function formatDateLong(iso: string): string {
  const d = parseISO(iso);
  return `${MONTH_LONG[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/** "Jun 8, 2026" */
export function formatDateMed(iso: string): string {
  const d = parseISO(iso);
  return `${MONTH[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/** Convert minutes-from-midnight to "8:00 AM". */
export function formatTime(minutes: number): string {
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

/** Age in years from a date-of-birth ISO string. */
export function ageFromDOB(dob: string): number {
  const b = parseISO(dob);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

/** Friendly relative label such as "Today", "Tomorrow", "in 3 days", "5 days ago". */
export function relativeDay(iso: string): string {
  const d = diffDays(iso, todayISO());
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d > 0) return `in ${d} days`;
  return `${Math.abs(d)} days ago`;
}
