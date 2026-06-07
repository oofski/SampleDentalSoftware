import { useMemo, useState } from 'react';
import {
  BarChart3, DollarSign, TrendingUp, Receipt, Wallet, PieChart, CalendarDays,
  Users, UserCheck, Activity, Stethoscope, FileText, Printer, Plus,
  CalendarClock, AlertCircle, Clock, Percent, FileSpreadsheet, Layers,
  Gauge, Banknote, Lock, Repeat, Mail,
} from 'lucide-react';
import type { ReportTemplate } from '@/types';
import { useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { StatTile, SectionCard, Badge, EmptyState, Progress } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import {
  BarChart, AreaChart, DonutChart, ProgressRing, HBarList, ChartLegend, PALETTE,
  type Series,
} from '@/components/charts/Charts';
import {
  productionInRange, collectionsInRange, adjustmentsInRange, collectionRate,
  productionByProvider, productionByCategory, dailyProduction, monthlyProduction,
  arAging, caseAcceptance, unscheduledValue, recallCompliance, scheduleStats,
  referralSources, monthToDate, lastNDays,
} from '@/data/analytics';
import { formatMoney, formatMoneyCompact, percent } from '@/utils/format';
import { todayISO, formatDateLong } from '@/utils/dates';
import { uid } from '@/utils/id';
import './reporting.css';

type Tab = 'financial' | 'ar' | 'clinical' | 'operational' | 'builder';
type RangeKey = 'mtd' | 'd30' | 'd90';
type Dataset = ReportTemplate['dataset'];

const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
  { key: 'financial', label: 'Financial', icon: <BarChart3 /> },
  { key: 'ar', label: 'Accounts Receivable', icon: <Receipt /> },
  { key: 'clinical', label: 'Clinical', icon: <Stethoscope /> },
  { key: 'operational', label: 'Operational', icon: <Gauge /> },
  { key: 'builder', label: 'Report Builder', icon: <FileText /> },
];

const RANGES: { key: RangeKey; label: string }[] = [
  { key: 'mtd', label: 'This Month' },
  { key: 'd30', label: 'Last 30 Days' },
  { key: 'd90', label: 'Last 90 Days' },
];

/** Selectable fields offered by the report builder, per dataset. */
const DATASET_FIELDS: Record<Dataset, string[]> = {
  production: ['Provider', 'Production', 'Collections', 'Adjustments', 'Collection %', 'Category', 'Net Production'],
  ar: ['Bucket', 'Current', '31–60', '61–90', '91–120', '120+', 'Insurance AR', 'Patient AR', 'Total'],
  clinical: ['Provider', 'Case Acceptance %', 'Recalls Due', 'Scheduled', 'Overdue', 'Unscheduled $', 'New Patients'],
  operational: ['Provider', 'Utilization %', 'No-show %', 'Cancellations', 'Visits', 'Avg / Visit', 'Active Patients'],
};

const DATASET_LABEL: Record<Dataset, string> = {
  production: 'Production & Collections',
  ar: 'Accounts Receivable',
  clinical: 'Clinical & Patient',
  operational: 'Operational KPIs',
};

export function Reporting() {
  const { db, update } = useData();
  const { currentUser, permissions } = useAuth();
  const { toast } = useToast();
  const cur = db.settings.currency;

  const [tab, setTab] = useState<Tab>('financial');
  const [range, setRange] = useState<RangeKey>('mtd');
  const [builderOpen, setBuilderOpen] = useState(false);

  // Resolve the active date range via the analytics helpers.
  const { from, to, rangeLabel } = useMemo(() => {
    if (range === 'd30') return { ...lastNDays(30), rangeLabel: 'Last 30 days' };
    if (range === 'd90') return { ...lastNDays(90), rangeLabel: 'Last 90 days' };
    return { ...monthToDate(), rangeLabel: 'Month to date' };
  }, [range]);

  const moneyC = (v: number) => formatMoneyCompact(v, cur);

  return (
    <div className="page">
      <div className="page-head rep-no-print">
        <div>
          <h1 className="page-title row gap-8">
            <BarChart3 size={22} color="var(--brand-600)" /> Reporting & Practice Analytics
          </h1>
          <div className="page-sub">
            Live figures from the practice ledger · {formatDateLong(todayISO())}
          </div>
        </div>
        <div className="row gap-8">
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} /> Export PDF
          </button>
          {permissions.viewReports && (
            <button className="btn btn-primary" onClick={() => setBuilderOpen(true)}>
              <Plus size={16} /> New report
            </button>
          )}
        </div>
      </div>

      <div className="tabs rep-tabs rep-no-print">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`tab${tab === t.key ? ' active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'financial' && (
        <Financial
          db={db}
          from={from}
          to={to}
          rangeLabel={rangeLabel}
          range={range}
          setRange={setRange}
          moneyC={moneyC}
          onExportCsv={() => exportProviderCsv(db, from, to, toast)}
        />
      )}
      {tab === 'ar' && <AccountsReceivable db={db} moneyC={moneyC} />}
      {tab === 'clinical' && <Clinical db={db} moneyC={moneyC} />}
      {tab === 'operational' && <Operational db={db} from={from} to={to} rangeLabel={rangeLabel} range={range} setRange={setRange} moneyC={moneyC} />}
      {tab === 'builder' && (
        <Builder
          templates={db.reportTemplates}
          canEdit={permissions.viewReports}
          onNew={() => setBuilderOpen(true)}
        />
      )}

      {builderOpen && (
        <ReportBuilderModal
          onClose={() => setBuilderOpen(false)}
          onSave={(tpl) => {
            update((draft) => {
              draft.reportTemplates.push(tpl);
            });
            toast(`Report "${tpl.name}" saved`);
            setBuilderOpen(false);
            setTab('builder');
          }}
          createdBy={currentUser?.name ?? 'Unknown'}
        />
      )}
    </div>
  );
}

/* ===========================================================================
   Range selector (segmented control)
   =========================================================================== */
function RangeSelector({ range, setRange }: { range: RangeKey; setRange: (r: RangeKey) => void }) {
  return (
    <div className="segmented rep-no-print">
      {RANGES.map((r) => (
        <button
          key={r.key}
          className={range === r.key ? 'active' : ''}
          onClick={() => setRange(r.key)}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

/* ===========================================================================
   1 — Financial dashboard
   =========================================================================== */
function Financial({
  db, from, to, rangeLabel, range, setRange, moneyC, onExportCsv,
}: {
  db: ReturnType<typeof useData>['db'];
  from: string;
  to: string;
  rangeLabel: string;
  range: RangeKey;
  setRange: (r: RangeKey) => void;
  moneyC: (v: number) => string;
  onExportCsv: () => void;
}) {
  const cur = db.settings.currency;
  const production = productionInRange(db, from, to);
  const collections = collectionsInRange(db, from, to);
  const adjustments = adjustmentsInRange(db, from, to);
  const rate = collectionRate(db, from, to);
  const target = db.settings.collectionTarget;

  const days = range === 'mtd' ? 30 : range === 'd30' ? 30 : 90;
  const daily = dailyProduction(db, days);
  const monthly = monthlyProduction(db, 6);
  const byProvider = productionByProvider(db, from, to);
  const byCategory = productionByCategory(db, from, to).slice(0, 6);

  return (
    <div className="col gap-18">
      <div className="rep-toolbar">
        <div className="eyebrow">Production & Collections · {rangeLabel}</div>
        <RangeSelector range={range} setRange={setRange} />
      </div>

      <div className="grid grid-4">
        <StatTile
          label={`Production (${rangeLabel})`}
          value={moneyC(production)}
          icon={<DollarSign />}
          color="var(--brand-600)"
          bg="var(--brand-50)"
          foot={<span className="muted">{byProvider.length} provider(s) producing</span>}
        />
        <StatTile
          label="Collections"
          value={moneyC(collections)}
          icon={<Wallet />}
          color="var(--emerald)"
          bg="#ecfdf5"
          foot={<span className="muted">Patient + insurance receipts</span>}
        />
        <StatTile
          label="Collection Rate"
          value={percent(rate)}
          icon={<TrendingUp />}
          color={rate >= target ? 'var(--emerald)' : 'var(--amber)'}
          bg={rate >= target ? '#ecfdf5' : '#fffbeb'}
          foot={
            <span className={rate >= target ? 'trend-up' : 'trend-down'}>
              Target {percent(target)}
            </span>
          }
        />
        <StatTile
          label="Adjustments & Write-offs"
          value={moneyC(adjustments)}
          icon={<Receipt />}
          color="var(--rose)"
          bg="#fff1f2"
          foot={<span className="muted">Reductions to production</span>}
        />
      </div>

      <div className="rep-split">
        <SectionCard
          title="Daily Production"
          icon={<Activity size={17} color="var(--brand-600)" />}
          actions={<Badge variant="brand">{rangeLabel}</Badge>}
        >
          {daily.some((d) => d.value > 0) ? (
            <AreaChart points={daily} height={230} color="var(--brand-500)" format={moneyC} />
          ) : (
            <EmptyState icon={<Activity />} title="No production in range" />
          )}
        </SectionCard>

        <SectionCard
          title="Production by Category"
          icon={<PieChart size={17} color="var(--violet)" />}
        >
          {byCategory.length > 0 ? (
            <div className="rep-donut-wrap">
              <DonutChart
                segments={byCategory}
                size={184}
                centerValue={moneyC(byCategory.reduce((s, c) => s + c.value, 0))}
                centerLabel="Total"
              />
              <ChartLegend items={byCategory} />
            </div>
          ) : (
            <EmptyState icon={<PieChart />} title="No categorized production" />
          )}
        </SectionCard>
      </div>

      <div className="rep-split-even">
        <SectionCard
          title="Production vs Collections"
          icon={<BarChart3 size={17} color="var(--indigo)" />}
          actions={
            <div className="row gap-12 small rep-no-print">
              <span className="row gap-6"><span className="rep-swatch" style={{ background: PALETTE[0] }} /> Production</span>
              <span className="row gap-6"><span className="rep-swatch" style={{ background: PALETTE[1] }} /> Collections</span>
            </div>
          }
        >
          <BarChart
            data={monthly.production.map((p) => ({
              label: p.label,
              value: p.value,
              color: PALETTE[0],
            })).concat(
              monthly.collections.map((c) => ({ label: c.label, value: c.value, color: PALETTE[1] })),
            )}
            height={230}
            format={moneyC}
          />
          <div className="tiny muted" style={{ marginTop: 6 }}>
            Trailing 6 months — production (teal) then collections (indigo).
          </div>
        </SectionCard>

        <SectionCard
          title="Production by Provider"
          icon={<Users size={17} color="var(--brand-600)" />}
          actions={
            <button className="btn btn-secondary btn-sm rep-no-print" onClick={onExportCsv}>
              <FileSpreadsheet size={15} /> Export CSV
            </button>
          }
        >
          {byProvider.length > 0 ? (
            <>
              <BarChart data={byProvider} height={200} format={moneyC} />
              <table className="table" style={{ marginTop: 10 }}>
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th className="right">Production</th>
                    <th className="right">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {byProvider.map((p) => {
                    const total = byProvider.reduce((s, x) => s + x.value, 0) || 1;
                    return (
                      <tr key={p.label}>
                        <td className="row gap-8">
                          <span className="rep-swatch" style={{ background: p.color ?? 'var(--brand-500)' }} />
                          <span className="semibold">{p.label}</span>
                        </td>
                        <td className="right mono">{formatMoney(p.value, cur, { decimals: false })}</td>
                        <td className="right muted">{percent(p.value / total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          ) : (
            <EmptyState icon={<Users />} title="No production in range" />
          )}
        </SectionCard>
      </div>
    </div>
  );
}

/* ===========================================================================
   2 — Accounts Receivable
   =========================================================================== */
function AccountsReceivable({
  db, moneyC,
}: {
  db: ReturnType<typeof useData>['db'];
  moneyC: (v: number) => string;
}) {
  const cur = db.settings.currency;
  const aging = arAging(db);

  const buckets: { label: string; value: number; color: string }[] = [
    { label: 'Current', value: aging.current, color: PALETTE[5] },
    { label: '31–60', value: aging.d31_60, color: PALETTE[0] },
    { label: '61–90', value: aging.d61_90, color: PALETTE[3] },
    { label: '91–120', value: aging.d91_120, color: PALETTE[6] },
    { label: '120+', value: aging.d120plus, color: 'var(--danger)' },
  ];
  const splitSegments: Series[] = [
    { label: 'Insurance AR', value: aging.insurance, color: PALETTE[1] },
    { label: 'Patient AR', value: aging.patient, color: PALETTE[3] },
  ];
  const total = aging.total || 1;
  const over90 = aging.d91_120 + aging.d120plus;

  return (
    <div className="col gap-18">
      <div className="rep-toolbar">
        <div className="eyebrow">Accounts Receivable Aging · as of {formatDateLong(todayISO())}</div>
      </div>

      <div className="grid grid-4">
        <StatTile label="Total A/R" value={moneyC(aging.total)} icon={<Banknote />} color="var(--brand-600)" bg="var(--brand-50)" />
        <StatTile label="Current (0–30)" value={moneyC(aging.current)} icon={<Clock />} color="var(--emerald)" bg="#ecfdf5" foot={<span className="muted">{percent(aging.current / total)} of A/R</span>} />
        <StatTile label="Over 90 Days" value={moneyC(over90)} icon={<AlertCircle />} color="var(--rose)" bg="#fff1f2" foot={<span className={over90 / total > 0.1 ? 'trend-down' : 'muted'}>{percent(over90 / total)} of A/R</span>} />
        <StatTile label="Insurance Share" value={percent(aging.insurance / total)} icon={<Percent />} color="var(--indigo)" bg="#eef2ff" foot={<span className="muted">{moneyC(aging.insurance)} outstanding</span>} />
      </div>

      <div className="rep-split">
        <SectionCard title="Aging Buckets" icon={<BarChart3 size={17} color="var(--brand-600)" />}>
          <BarChart data={buckets} height={210} format={moneyC} />
          <table className="table" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Bucket</th>
                <th className="right">Balance</th>
                <th className="right">% of A/R</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((b) => (
                <tr key={b.label}>
                  <td>
                    <div className="rep-bucket">
                      <span className="rep-bucket-bar" style={{ background: b.color }} />
                      <span className="semibold">{b.label}</span>
                    </div>
                  </td>
                  <td className="right mono">{formatMoney(b.value, cur, { decimals: false })}</td>
                  <td className="right muted">{percent(b.value / total)}</td>
                </tr>
              ))}
              <tr>
                <td className="semibold">Total</td>
                <td className="right mono semibold">{formatMoney(aging.total, cur, { decimals: false })}</td>
                <td className="right muted">100%</td>
              </tr>
            </tbody>
          </table>
        </SectionCard>

        <SectionCard title="Insurance vs Patient" icon={<PieChart size={17} color="var(--indigo)" />}>
          <div className="rep-donut-wrap">
            <DonutChart
              segments={splitSegments}
              size={184}
              centerValue={moneyC(aging.total)}
              centerLabel="Total A/R"
            />
            <div className="col gap-12" style={{ width: '100%' }}>
              {splitSegments.map((s) => (
                <div key={s.label} className="row between">
                  <span className="row gap-8 small semibold">
                    <span className="rep-swatch" style={{ background: s.color }} /> {s.label}
                  </span>
                  <span className="mono small">{formatMoney(s.value, cur, { decimals: false })}</span>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

/* ===========================================================================
   3 — Clinical & patient metrics
   =========================================================================== */
function Clinical({
  db, moneyC,
}: {
  db: ReturnType<typeof useData>['db'];
  moneyC: (v: number) => string;
}) {
  const cur = db.settings.currency;
  const accept = caseAcceptance(db);
  const recall = recallCompliance(db);
  const unsched = unscheduledValue(db);
  const referrals = referralSources(db);
  const activePatients = db.patients.filter((p) => p.status === 'active').length;
  const totalPatients = db.patients.length;

  const recallSegments: Series[] = [
    { label: 'Scheduled', value: recall.scheduled, color: PALETTE[5] },
    { label: 'Overdue', value: recall.overdue, color: 'var(--danger)' },
    { label: 'Due (unbooked)', value: Math.max(0, recall.due - recall.scheduled - recall.overdue), color: PALETTE[3] },
  ];

  return (
    <div className="col gap-18">
      <div className="rep-toolbar">
        <div className="eyebrow">Clinical & Patient Metrics</div>
      </div>

      <div className="grid grid-4">
        <StatTile label="Case Acceptance" value={percent(accept.rate)} icon={<UserCheck />} color="var(--emerald)" bg="#ecfdf5" foot={<span className="muted">{moneyC(accept.acceptedValue)} of {moneyC(accept.presentedValue)}</span>} />
        <StatTile label="Recall Compliance" value={percent(recall.rate)} icon={<CalendarClock />} color="var(--indigo)" bg="#eef2ff" foot={<span className="muted">{recall.scheduled} of {recall.due} due</span>} />
        <StatTile label="Unscheduled Treatment" value={moneyC(unsched)} icon={<AlertCircle />} color="var(--amber)" bg="#fffbeb" foot={<span className="muted">Accepted, not yet booked</span>} />
        <StatTile label="Active Patients" value={String(activePatients)} icon={<Users />} color="var(--brand-600)" bg="var(--brand-50)" foot={<span className="muted">of {totalPatients} total</span>} />
      </div>

      <div className="rep-split">
        <SectionCard title="New-Patient Referral Sources" icon={<Users size={17} color="var(--brand-600)" />}>
          {referrals.length > 0 ? (
            <HBarList data={referrals} format={(v) => `${Math.round(v)} pt`} />
          ) : (
            <EmptyState icon={<Users />} title="No referral data" />
          )}
        </SectionCard>

        <div className="col gap-18">
          <SectionCard title="Case Acceptance" icon={<UserCheck size={17} color="var(--emerald)" />}>
            <div className="row gap-16">
              <ProgressRing
                value={accept.rate}
                size={132}
                color={accept.rate >= 0.7 ? 'var(--emerald)' : 'var(--brand-500)'}
                label={percent(accept.rate)}
                sublabel="accepted"
              />
              <div className="col gap-12 grow">
                <div className="rep-metric">
                  <span className="tiny muted uppercase">Presented</span>
                  <span className="rep-metric-val">{formatMoney(accept.presentedValue, cur, { decimals: false })}</span>
                </div>
                <div className="rep-metric">
                  <span className="tiny muted uppercase">Accepted</span>
                  <span className="rep-metric-val">{formatMoney(accept.acceptedValue, cur, { decimals: false })}</span>
                </div>
                <Badge variant={accept.rate >= 0.7 ? 'success' : 'warning'} dot>
                  {accept.rate >= 0.7 ? 'Healthy' : 'Room to grow'}
                </Badge>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Recall Status" icon={<CalendarClock size={17} color="var(--indigo)" />}>
            <div className="rep-donut-wrap">
              <DonutChart
                segments={recallSegments}
                size={150}
                centerValue={String(recall.due)}
                centerLabel="due in window"
              />
              <ChartLegend items={recallSegments} />
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

/* ===========================================================================
   4 — Operational KPIs
   =========================================================================== */
function Operational({
  db, from, to, rangeLabel, range, setRange, moneyC,
}: {
  db: ReturnType<typeof useData>['db'];
  from: string;
  to: string;
  rangeLabel: string;
  range: RangeKey;
  setRange: (r: RangeKey) => void;
  moneyC: (v: number) => string;
}) {
  const stats = scheduleStats(db, from, to);
  const production = productionInRange(db, from, to);
  const completedVisits = stats.completed || 0;
  const avgPerVisit = completedVisits > 0 ? production / completedVisits : 0;
  const activePatients = db.patients.filter((p) => p.status === 'active').length;

  const dispositions: Series[] = [
    { label: 'Completed', value: stats.completed, color: PALETTE[5] },
    { label: 'No-show', value: stats.noShow, color: 'var(--danger)' },
    { label: 'Cancelled', value: stats.cancelled, color: PALETTE[3] },
    { label: 'Other', value: Math.max(0, stats.total - stats.completed - stats.noShow - stats.cancelled), color: PALETTE[2] },
  ];

  return (
    <div className="col gap-18">
      <div className="rep-toolbar">
        <div className="eyebrow">Operational KPIs · {rangeLabel}</div>
        <RangeSelector range={range} setRange={setRange} />
      </div>

      <div className="grid grid-4">
        <StatTile label="Schedule Utilization" value={percent(stats.utilization)} icon={<Gauge />} color="var(--brand-600)" bg="var(--brand-50)" foot={<span className="muted">Booked vs chair capacity</span>} />
        <StatTile label="No-show Rate" value={percent(stats.noShowRate)} icon={<AlertCircle />} color={stats.noShowRate > 0.05 ? 'var(--rose)' : 'var(--emerald)'} bg={stats.noShowRate > 0.05 ? '#fff1f2' : '#ecfdf5'} foot={<span className="muted">{stats.noShow} no-shows · {stats.cancelled} cancelled</span>} />
        <StatTile label="Avg Production / Visit" value={moneyC(avgPerVisit)} icon={<Banknote />} color="var(--indigo)" bg="#eef2ff" foot={<span className="muted">{completedVisits} completed visits</span>} />
        <StatTile label="Active Patients" value={String(activePatients)} icon={<Users />} color="var(--violet)" bg="#f5f3ff" foot={<span className="muted">{stats.total} appointments in range</span>} />
      </div>

      <div className="rep-split">
        <SectionCard title="Appointment Dispositions" icon={<CalendarDays size={17} color="var(--brand-600)" />}>
          {stats.total > 0 ? (
            <BarChart data={dispositions} height={220} format={(v) => String(Math.round(v))} />
          ) : (
            <EmptyState icon={<CalendarDays />} title="No appointments in range" />
          )}
        </SectionCard>

        <SectionCard title="Utilization & Reliability" icon={<Gauge size={17} color="var(--indigo)" />}>
          <div className="col gap-16">
            <div>
              <div className="row between small">
                <span className="semibold">Chair utilization</span>
                <span className="muted">{percent(stats.utilization)}</span>
              </div>
              <Progress value={stats.utilization * 100} color="var(--brand-500)" />
            </div>
            <div>
              <div className="row between small">
                <span className="semibold">Completed rate</span>
                <span className="muted">{percent(stats.total ? stats.completed / stats.total : 0)}</span>
              </div>
              <Progress value={stats.total ? (stats.completed / stats.total) * 100 : 0} color="var(--emerald)" />
            </div>
            <div>
              <div className="row between small">
                <span className="semibold">No-show + cancel rate</span>
                <span className="muted">{percent(stats.total ? (stats.noShow + stats.cancelled) / stats.total : 0)}</span>
              </div>
              <Progress value={stats.total ? ((stats.noShow + stats.cancelled) / stats.total) * 100 : 0} color="var(--rose)" />
            </div>
            <div className="rep-note">
              <Clock />
              <span>
                Utilization assumes 8 chair-hours per operatory per day across {db.operatories.length} operatories.
              </span>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

/* ===========================================================================
   5 — Custom report builder
   =========================================================================== */
function Builder({
  templates, canEdit, onNew,
}: {
  templates: ReportTemplate[];
  canEdit: boolean;
  onNew: () => void;
}) {
  return (
    <div className="col gap-18">
      <div className="rep-toolbar">
        <div className="eyebrow">Saved Reports · {templates.length}</div>
        {canEdit && (
          <button className="btn btn-primary btn-sm rep-no-print" onClick={onNew}>
            <Plus size={15} /> New report
          </button>
        )}
      </div>

      <div className="rep-note">
        <Lock />
        <span>
          Reporting is role-gated. Administrators see every dataset; doctors, hygienists and
          front-desk staff each see analytics relevant to their role. Scheduled reports are
          emailed to the configured recipients (simulated offline).
        </span>
      </div>

      {templates.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={<FileText />}
            title="No saved reports yet"
            message="Build a custom report to pin the metrics your team reviews regularly."
            action={canEdit ? <button className="btn btn-primary btn-sm" onClick={onNew}><Plus size={15} /> New report</button> : undefined}
          />
        </SectionCard>
      ) : (
        <div className="col gap-12">
          {templates.map((t) => (
            <div key={t.id} className="rep-template">
              <span className="rep-template-ico"><FileSpreadsheet /></span>
              <div className="grow col gap-4">
                <div className="row gap-8 wrap">
                  <span className="bold">{t.name}</span>
                  <Badge variant="brand">{DATASET_LABEL[t.dataset]}</Badge>
                  {t.schedule && t.schedule !== 'none' && (
                    <Badge variant="info"><Repeat size={12} /> {t.schedule}</Badge>
                  )}
                </div>
                <div className="row wrap gap-6">
                  {t.fields.map((f) => (
                    <span key={f} className="chip">{f}</span>
                  ))}
                </div>
                <div className="row gap-12 tiny muted wrap">
                  <span>Created by {t.createdBy}</span>
                  {t.recipients && <span className="row gap-4"><Mail size={12} /> {t.recipients}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportBuilderModal({
  onClose, onSave, createdBy,
}: {
  onClose: () => void;
  onSave: (tpl: ReportTemplate) => void;
  createdBy: string;
}) {
  const [name, setName] = useState('');
  const [dataset, setDataset] = useState<Dataset>('production');
  const [fields, setFields] = useState<string[]>(['Provider', 'Production']);
  const [schedule, setSchedule] = useState<NonNullable<ReportTemplate['schedule']>>('none');
  const [recipients, setRecipients] = useState('');

  const available = DATASET_FIELDS[dataset];
  const canSave = name.trim().length > 0 && fields.length > 0;

  function toggleField(f: string) {
    setFields((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));
  }

  function pickDataset(d: Dataset) {
    setDataset(d);
    // Reset fields to the first two of the new dataset for a sensible default.
    setFields(DATASET_FIELDS[d].slice(0, 2));
  }

  function handleSave() {
    if (!canSave) return;
    onSave({
      id: uid('rt'),
      name: name.trim(),
      dataset,
      fields,
      createdBy,
      createdAt: todayISO(),
      schedule,
      recipients: recipients.trim() || undefined,
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="New custom report"
      size="lg"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={!canSave}>
            <Plus size={16} /> Save report
          </button>
        </>
      }
    >
      <div className="col gap-16">
        <div className="field">
          <label className="label">Report name</label>
          <input
            className="input"
            placeholder="e.g. Weekly Production by Provider"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </div>

        <div className="field">
          <label className="label">Dataset</label>
          <div className="grid grid-2 gap-8">
            {(Object.keys(DATASET_LABEL) as Dataset[]).map((d) => (
              <button
                key={d}
                className={`btn ${dataset === d ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => pickDataset(d)}
                type="button"
              >
                {d === 'production' && <DollarSign size={16} />}
                {d === 'ar' && <Receipt size={16} />}
                {d === 'clinical' && <Stethoscope size={16} />}
                {d === 'operational' && <Layers size={16} />}
                {DATASET_LABEL[d]}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="label">Columns ({fields.length} selected)</label>
          <div className="rep-field-grid">
            {available.map((f) => (
              <label key={f} className="rep-check">
                <input
                  type="checkbox"
                  checked={fields.includes(f)}
                  onChange={() => toggleField(f)}
                />
                {f}
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-2">
          <div className="field">
            <label className="label">Schedule</label>
            <select
              className="select"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value as NonNullable<ReportTemplate['schedule']>)}
            >
              <option value="none">Manual (no schedule)</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div className="field">
            <label className="label">Recipients (optional)</label>
            <input
              className="input"
              placeholder="team@practice.example"
              value={recipients}
              onChange={(e) => setRecipients(e.target.value)}
            />
          </div>
        </div>

        {!canSave && (
          <div className="rep-note">
            <AlertCircle />
            <span>Give the report a name and select at least one column to save it.</span>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ===========================================================================
   CSV export — production-by-provider, fully offline via Blob + anchor.
   =========================================================================== */
function exportProviderCsv(
  db: ReturnType<typeof useData>['db'],
  from: string,
  to: string,
  toast: (m: string, t?: 'success' | 'error' | 'info') => void,
): void {
  const rows = productionByProvider(db, from, to);
  if (rows.length === 0) {
    toast('Nothing to export for this range', 'info');
    return;
  }
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

  const header = ['Provider', 'Production', 'Share %'];
  const lines = [
    `Production by Provider,${from} to ${to}`,
    header.join(','),
    ...rows.map((r) =>
      [esc(r.label), r.value.toFixed(2), `${((r.value / total) * 100).toFixed(1)}%`].join(','),
    ),
    ['Total', total.toFixed(2), '100.0%'].join(','),
  ];
  const csv = lines.join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `production-by-provider_${from}_${to}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast('CSV exported');
}
