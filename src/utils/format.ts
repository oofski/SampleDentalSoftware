import type { CurrencySettings, Patient } from '@/types';

/** Format a monetary amount using the practice's configured currency. */
export function formatMoney(
  amount: number,
  currency: CurrencySettings,
  opts: { decimals?: boolean } = {},
): string {
  const decimals = opts.decimals ?? true;
  const abs = Math.abs(amount);
  const body = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  });
  const sign = amount < 0 ? '-' : '';
  return currency.position === 'before'
    ? `${sign}${currency.symbol}${body}`
    : `${sign}${body}${currency.symbol}`;
}

/** Compact money for dashboards: 12,400 -> "12.4k". */
export function formatMoneyCompact(amount: number, currency: CurrencySettings): string {
  const abs = Math.abs(amount);
  let body: string;
  if (abs >= 1_000_000) body = `${(abs / 1_000_000).toFixed(1)}M`;
  else if (abs >= 1_000) body = `${(abs / 1_000).toFixed(1)}k`;
  else body = String(Math.round(abs));
  const sign = amount < 0 ? '-' : '';
  return currency.position === 'before'
    ? `${sign}${currency.symbol}${body}`
    : `${sign}${body}${currency.symbol}`;
}

export function patientName(p: Pick<Patient, 'firstName' | 'lastName' | 'preferredName'>): string {
  return `${p.firstName} ${p.lastName}`;
}

export function patientInitials(
  p: Pick<Patient, 'firstName' | 'lastName'>,
): string {
  return `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase();
}

export function percent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Initials for any full name string. */
export function nameInitials(name: string): string {
  const parts = name.replace(/(Dr\.|Dr|RDH|DDS|DMD)/g, '').trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}
