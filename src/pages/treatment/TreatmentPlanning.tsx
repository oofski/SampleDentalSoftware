import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList, Plus, Presentation, FileCheck, CheckCircle2, XCircle,
  CalendarPlus, DollarSign, Layers, CreditCard, Sparkles, PhoneCall, Trash2,
  TrendingUp, AlertCircle,
} from 'lucide-react';
import './treatment.css';
import type { Database, PlanItem, PlanItemStatus, TreatmentPlan } from '@/types';
import { useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Badge, StatTile, SectionCard, EmptyState } from '@/components/ui/primitives';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { DonutChart, ProgressRing, ChartLegend, type Series } from '@/components/charts/Charts';
import { getPatient, providerName, unscheduledTreatment } from '@/data/selectors';
import { caseAcceptance, unscheduledValue } from '@/data/analytics';
import { patientName, patientInitials, formatMoney, formatMoneyCompact, percent } from '@/utils/format';
import { formatDateMed, todayISO } from '@/utils/dates';
import { uid } from '@/utils/id';

type Tab = 'plans' | 'unscheduled' | 'acceptance';

const STATUS_VARIANT: Record<string, 'neutral' | 'warning' | 'brand' | 'info' | 'success' | 'danger'> = {
  proposed: 'warning', accepted: 'brand', scheduled: 'info', 'in-progress': 'info', completed: 'success', rejected: 'danger',
};

function planValue(plan: TreatmentPlan): { fee: number; ins: number; pat: number } {
  let fee = 0, ins = 0, pat = 0;
  for (const ph of plan.phases) for (const it of ph.items) {
    if (it.isAlternative) continue;
    fee += it.fee; ins += it.insuranceEstimate; pat += it.patientPortion;
  }
  return { fee, ins, pat };
}

function estimateFor(db: Database, patientId: string, code: string) {
  const proc = db.procedures.find((p) => p.code === code);
  if (!proc) return { fee: 0, ins: 0, pat: 0 };
  const pat = getPatient(db, patientId);
  const cov = pat?.insurance ? pat.insurance.coverage[proc.tier] / 100 : 0;
  const ins = Math.round(proc.fee * cov);
  return { fee: proc.fee, ins, pat: proc.fee - ins };
}

export function TreatmentPlanning() {
  const { db } = useData();
  const { permissions } = useAuth();
  const [tab, setTab] = useState<Tab>('plans');
  const canEdit = permissions.editClinical || permissions.editFinancial;

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'plans', label: 'Treatment Plans', icon: <ClipboardList size={16} /> },
    { key: 'unscheduled', label: 'Unscheduled Treatment', icon: <AlertCircle size={16} /> },
    { key: 'acceptance', label: 'Case Acceptance', icon: <TrendingUp size={16} /> },
  ];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="page-title">Treatment Planning</div>
          <div className="page-sub">Build plans, present cases, and track acceptance · {db.treatmentPlans.length} plans</div>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: 18 }}>
        {tabs.map((t) => (
          <button key={t.key} className={`tab${tab === t.key ? ' active' : ''}`} onClick={() => setTab(t.key)}>{t.icon}{t.label}</button>
        ))}
      </div>

      {tab === 'plans' && <PlansTab canEdit={canEdit} />}
      {tab === 'unscheduled' && <UnscheduledTab />}
      {tab === 'acceptance' && <AcceptanceTab />}
    </div>
  );
}

// ===========================================================================
// Plans tab — master / detail
// ===========================================================================
function PlansTab({ canEdit }: { canEdit: boolean }) {
  const { db } = useData();
  const [selectedId, setSelectedId] = useState<string | null>(db.treatmentPlans[0]?.id ?? null);
  const [newOpen, setNewOpen] = useState(false);
  const plan = db.treatmentPlans.find((p) => p.id === selectedId) ?? null;

  return (
    <div className="split">
      <div className="col gap-12">
        <button className="btn btn-primary btn-block" disabled={!canEdit} onClick={() => setNewOpen(true)}>
          <Plus size={16} /> New treatment plan
        </button>
        <div className="plan-list">
          {db.treatmentPlans.length === 0 && <div className="small muted">No plans yet.</div>}
          {db.treatmentPlans.map((p) => {
            const pat = getPatient(db, p.patientId);
            const val = planValue(p);
            return (
              <button key={p.id} className={`plan-card ${selectedId === p.id ? 'active' : ''}`} onClick={() => setSelectedId(p.id)}>
                <div className="row between" style={{ marginBottom: 6 }}>
                  <div className="row gap-8">
                    {pat && <Avatar initials={patientInitials(pat)} color={pat.avatarColor} size="sm" />}
                    <div>
                      <div className="semibold small">{pat ? patientName(pat) : 'Unknown'}</div>
                      <div className="tiny muted">{p.name}</div>
                    </div>
                  </div>
                  <Badge variant={STATUS_VARIANT[p.status]}>{p.status}</Badge>
                </div>
                <div className="row between tiny muted">
                  <span>{p.phases.reduce((s, ph) => s + ph.items.length, 0)} procedures</span>
                  <span className="semibold" style={{ color: 'var(--text)' }}>{formatMoneyCompact(val.fee, db.settings.currency)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {plan ? (
        <PlanDetail key={plan.id} plan={plan} canEdit={canEdit} />
      ) : (
        <div className="card"><EmptyState icon={<ClipboardList />} title="Select a plan" message="Choose a treatment plan to view details, or create a new one." /></div>
      )}

      {newOpen && <NewPlanModal onClose={() => setNewOpen(false)} onCreated={(id) => { setSelectedId(id); setNewOpen(false); }} />}
    </div>
  );
}

function PlanDetail({ plan, canEdit }: { plan: TreatmentPlan; canEdit: boolean }) {
  const { db, update } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();
  const cur = db.settings.currency;
  const patient = getPatient(db, plan.patientId);
  const [present, setPresent] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const val = planValue(plan);

  const setItemStatus = (itemId: string, status: PlanItemStatus) => {
    update((draft) => {
      const p = draft.treatmentPlans.find((x) => x.id === plan.id);
      if (!p) return;
      for (const ph of p.phases) {
        const it = ph.items.find((i) => i.id === itemId);
        if (it) { it.status = status; if (status === 'accepted' && !it.acceptedDate) it.acceptedDate = todayISO(); }
      }
    });
  };

  const removeItem = (itemId: string) => update((draft) => {
    const p = draft.treatmentPlans.find((x) => x.id === plan.id);
    if (p) for (const ph of p.phases) ph.items = ph.items.filter((i) => i.id !== itemId);
  });

  const acceptPlan = () => {
    update((draft) => {
      const p = draft.treatmentPlans.find((x) => x.id === plan.id);
      if (!p) return;
      p.status = 'accepted';
      for (const ph of p.phases) for (const it of ph.items) if (it.status === 'proposed') { it.status = 'accepted'; it.acceptedDate = todayISO(); }
    });
    toast('Treatment plan accepted');
  };

  return (
    <div className="col gap-16">
      <div className="card card-pad">
        <div className="row between wrap gap-12">
          <div className="row gap-12">
            {patient && <Avatar initials={patientInitials(patient)} color={patient.avatarColor} size="lg" />}
            <div>
              <div className="row gap-8">
                <h2 style={{ fontSize: 18 }}>{plan.name}</h2>
                <Badge variant={STATUS_VARIANT[plan.status]} dot>{plan.status}</Badge>
              </div>
              <div className="small muted">
                {patient && <span className="link" onClick={() => navigate(`/patients/${patient.id}`)}>{patientName(patient)}</span>} · created {formatDateMed(plan.createdAt)}
              </div>
            </div>
          </div>
          <div className="row gap-8">
            <button className="btn btn-secondary btn-sm" onClick={() => setPresent(true)}><Presentation size={15} /> Present</button>
            {canEdit && plan.status !== 'accepted' && plan.status !== 'completed' && (
              <button className="btn btn-primary btn-sm" onClick={acceptPlan}><CheckCircle2 size={15} /> Accept plan</button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="col gap-12" style={{ gridColumn: '1 / 2' }}>
          {plan.phases.map((phase) => (
            <div key={phase.id} className="phase">
              <div className="phase-head">
                <span className="row gap-8"><Layers size={15} color="var(--brand-600)" /> {phase.name}</span>
                <span className="tiny muted">{phase.items.length} items</span>
              </div>
              <table className="table">
                <tbody>
                  {phase.items.length === 0 && <tr><td className="small muted" style={{ padding: 14 }}>No procedures in this phase.</td></tr>}
                  {phase.items.map((it) => (
                    <tr key={it.id}>
                      <td>
                        <div className="semibold small mono">{it.code}{it.tooth ? ` · #${it.tooth}` : ''}</div>
                        <div className="tiny muted">{it.description}</div>
                      </td>
                      <td className="right small nowrap">{formatMoney(it.fee, cur, { decimals: false })}</td>
                      <td className="right">
                        {canEdit ? (
                          <select className="item-status" value={it.status} onChange={(e) => setItemStatus(it.id, e.target.value as PlanItemStatus)}>
                            {(['proposed', 'accepted', 'scheduled', 'in-progress', 'completed', 'rejected'] as PlanItemStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        ) : <Badge variant={STATUS_VARIANT[it.status]}>{it.status}</Badge>}
                      </td>
                      {canEdit && <td className="right" style={{ width: 30 }}><button className="btn btn-ghost btn-xs" onClick={() => removeItem(it.id)}><Trash2 size={13} /></button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          {canEdit && (
            <button className="btn btn-secondary btn-sm" onClick={() => setAddOpen(true)}><Plus size={15} /> Add procedure</button>
          )}
        </div>

        <div className="col gap-16">
          <div className="estimate-box">
            <div className="row gap-8" style={{ marginBottom: 10 }}>
              <DollarSign size={17} color="var(--brand-700)" />
              <span className="bold">Cost Estimate</span>
            </div>
            <div className="estimate-row"><span className="muted">Total fee</span><span className="semibold">{formatMoney(val.fee, cur)}</span></div>
            <div className="estimate-row"><span className="muted">Est. insurance</span><span className="semibold" style={{ color: 'var(--success)' }}>−{formatMoney(val.ins, cur)}</span></div>
            <div className="estimate-row total"><span>Patient portion</span><span>{formatMoney(val.pat, cur)}</span></div>
          </div>

          <SectionCard title="Payment Plan Options" icon={<CreditCard size={16} color="var(--violet)" />}>
            <div className="col gap-8">
              {[3, 6, 12].map((months) => (
                <div key={months} className="row between small">
                  <span className="muted">{months} months</span>
                  <span className="semibold">{formatMoney(Math.ceil(val.pat / months), cur)}/mo</span>
                </div>
              ))}
              <div className="tiny subtle" style={{ marginTop: 4 }}>Illustrative in-house financing (e.g. CareCredit) — interest-free example.</div>
            </div>
          </SectionCard>

          {canEdit && (
            <button className="btn btn-secondary btn-block" onClick={() => toast('Pre-authorization submitted to payer')}>
              <FileCheck size={15} /> Submit pre-authorization
            </button>
          )}
        </div>
      </div>

      {present && <PresentationModal plan={plan} onClose={() => setPresent(false)} canEdit={canEdit} />}
      {addOpen && <AddItemModal plan={plan} onClose={() => setAddOpen(false)} />}
    </div>
  );
}

// ===========================================================================
// Presentation (chairside, patient-facing)
// ===========================================================================
function PresentationModal({ plan, onClose, canEdit }: { plan: TreatmentPlan; onClose: () => void; canEdit: boolean }) {
  const { db, update } = useData();
  const { toast } = useToast();
  const cur = db.settings.currency;
  const patient = getPatient(db, plan.patientId);
  const val = planValue(plan);

  const decide = (accepted: boolean) => {
    update((draft) => {
      const p = draft.treatmentPlans.find((x) => x.id === plan.id);
      if (!p) return;
      p.status = accepted ? 'accepted' : 'rejected';
      for (const ph of p.phases) for (const it of ph.items) {
        if (accepted && it.status === 'proposed') { it.status = 'accepted'; it.acceptedDate = todayISO(); }
        if (!accepted && it.status === 'proposed') it.status = 'rejected';
      }
    });
    toast(accepted ? 'Patient accepted the plan' : 'Plan marked declined');
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="" size="xl">
      <div className="present">
        <div className="present-head">
          <div className="row between">
            <div>
              <div className="eyebrow" style={{ color: 'rgba(255,255,255,0.7)' }}>Your treatment plan</div>
              <h1 style={{ color: '#fff', fontSize: 26 }}>{patient ? patientName(patient) : ''}</h1>
              <div style={{ color: 'rgba(255,255,255,0.8)', marginTop: 2 }}>{plan.name} · {db.settings.practiceName}</div>
            </div>
            <Sparkles size={28} color="var(--brand-300)" />
          </div>
        </div>
        <div className="present-body">
          <div>
            {plan.phases.map((phase) => (
              <div key={phase.id} className="present-phase">
                <div className="semibold" style={{ marginBottom: 8, color: 'var(--brand-200)' }}>{phase.name}</div>
                {phase.items.map((it) => (
                  <div key={it.id} className="present-proc">
                    <span>{it.description}{it.tooth ? ` (tooth #${it.tooth})` : ''}</span>
                    <span style={{ color: 'rgba(255,255,255,0.7)' }}>{formatMoney(it.fee, cur, { decimals: false })}</span>
                  </div>
                ))}
                {phase.items.length === 0 && <div className="small" style={{ color: 'rgba(255,255,255,0.5)' }}>No procedures.</div>}
              </div>
            ))}
          </div>
          <div className="col gap-16">
            <div className="present-cost">
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>Your estimated portion</div>
              <div className="big-num">{formatMoney(val.pat, cur, { decimals: false })}</div>
              <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12.5, marginTop: 6 }}>
                Total {formatMoney(val.fee, cur, { decimals: false })} · insurance covers ~{formatMoney(val.ins, cur, { decimals: false })}
              </div>
              <div style={{ marginTop: 12, color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
                or about <b>{formatMoney(Math.ceil(val.pat / 12), cur, { decimals: false })}/mo</b> over 12 months
              </div>
            </div>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <div className="xray-thumb">Before</div>
              <div className="xray-thumb">After</div>
            </div>
            {canEdit && (
              <div className="row gap-8">
                <button className="btn btn-secondary grow" onClick={() => decide(false)}><XCircle size={15} /> Not now</button>
                <button className="btn btn-primary grow" onClick={() => decide(true)}><CheckCircle2 size={15} /> Accept plan</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ===========================================================================
// New plan / add item modals
// ===========================================================================
function NewPlanModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { db, update } = useData();
  const [patientId, setPatientId] = useState('');
  const [name, setName] = useState('Comprehensive Care Plan');

  const create = () => {
    if (!patientId) return;
    const id = uid('tp');
    const pat = getPatient(db, patientId);
    update((draft) => {
      draft.treatmentPlans.unshift({
        id, patientId, providerId: pat?.preferredProviderId ?? db.providers[0].id, name,
        createdAt: todayISO(), status: 'proposed',
        phases: [{ id: uid('ph'), name: 'Phase 1 — Treatment', priority: 1, items: [] }],
      });
    });
    onCreated(id);
  };

  return (
    <Modal open onClose={onClose} title="New Treatment Plan"
      footer={<><button className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!patientId} onClick={create}>Create plan</button></>}>
      <div className="col gap-12">
        <label className="field"><span className="label">Patient</span>
          <select className="select" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Select…</option>
            {[...db.patients].sort((a, b) => a.lastName.localeCompare(b.lastName)).map((p) => <option key={p.id} value={p.id}>{patientName(p)}</option>)}
          </select>
        </label>
        <label className="field"><span className="label">Plan name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
      </div>
    </Modal>
  );
}

function AddItemModal({ plan, onClose }: { plan: TreatmentPlan; onClose: () => void }) {
  const { db, update } = useData();
  const [code, setCode] = useState(db.procedures[9]?.code ?? db.procedures[0].code);
  const [tooth, setTooth] = useState('');
  const [phaseId, setPhaseId] = useState(plan.phases[0].id);
  const est = estimateFor(db, plan.patientId, code);

  const add = () => {
    const proc = db.procedures.find((p) => p.code === code);
    if (!proc) return;
    const item: PlanItem = {
      id: uid('pli'), code, description: proc.description, tooth: tooth ? Number(tooth) : undefined,
      fee: est.fee, insuranceEstimate: est.ins, patientPortion: est.pat, status: 'proposed',
    };
    update((draft) => {
      const p = draft.treatmentPlans.find((x) => x.id === plan.id);
      const ph = p?.phases.find((x) => x.id === phaseId);
      ph?.items.push(item);
    });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Add Procedure"
      footer={<><button className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={add}>Add to plan</button></>}>
      <div className="col gap-12">
        <label className="field"><span className="label">Procedure (CDT)</span>
          <select className="select" value={code} onChange={(e) => setCode(e.target.value)}>
            {db.procedures.map((p) => <option key={p.code} value={p.code}>{p.code} — {p.description}</option>)}
          </select>
        </label>
        <div className="grid grid-2" style={{ gap: 12 }}>
          <label className="field"><span className="label">Tooth # (optional)</span><input className="input" value={tooth} onChange={(e) => setTooth(e.target.value)} placeholder="e.g. 14" /></label>
          <label className="field"><span className="label">Phase</span>
            <select className="select" value={phaseId} onChange={(e) => setPhaseId(e.target.value)}>
              {plan.phases.map((ph) => <option key={ph.id} value={ph.id}>{ph.name}</option>)}
            </select>
          </label>
        </div>
        <div className="estimate-box">
          <div className="estimate-row"><span className="muted">Fee</span><span className="semibold">{formatMoney(est.fee, db.settings.currency)}</span></div>
          <div className="estimate-row"><span className="muted">Est. insurance</span><span style={{ color: 'var(--success)' }}>−{formatMoney(est.ins, db.settings.currency)}</span></div>
          <div className="estimate-row total"><span>Patient portion</span><span>{formatMoney(est.pat, db.settings.currency)}</span></div>
        </div>
      </div>
    </Modal>
  );
}

// ===========================================================================
// Unscheduled treatment tracking
// ===========================================================================
function UnscheduledTab() {
  const { db } = useData();
  const navigate = useNavigate();
  const { toast } = useToast();
  const cur = db.settings.currency;
  const [minAge, setMinAge] = useState(0);
  const all = useMemo(() => unscheduledTreatment(db), [db]);
  const filtered = all.filter((u) => u.ageDays >= minAge);
  const totalValue = filtered.reduce((s, u) => s + u.item.fee, 0);

  return (
    <div className="col gap-16">
      <div className="grid grid-3">
        <StatTile label="Unscheduled Procedures" value={String(all.length)} icon={<AlertCircle />} color="var(--amber)" bg="#fffbeb" />
        <StatTile label="Total Value" value={formatMoneyCompact(unscheduledValue(db), cur)} icon={<DollarSign />} color="var(--brand-600)" bg="var(--brand-50)" />
        <StatTile label="Aged 90+ Days" value={String(all.filter((u) => u.ageDays >= 90).length)} icon={<TrendingUp />} color="var(--rose)" bg="#fff1f2" />
      </div>

      <SectionCard
        title="Accepted but Not Scheduled"
        icon={<AlertCircle size={17} color="var(--amber)" />}
        actions={
          <div className="row gap-6">
            {[{ l: 'All', v: 0 }, { l: '30+', v: 30 }, { l: '60+', v: 60 }, { l: '90+', v: 90 }].map((f) => (
              <span key={f.v} className={`chip aging-chip ${minAge === f.v ? '' : ''}`} style={{ background: minAge === f.v ? 'var(--brand-600)' : undefined, color: minAge === f.v ? '#fff' : undefined }} onClick={() => setMinAge(f.v)}>{f.l}</span>
            ))}
          </div>
        }
        bodyClass=""
      >
        {filtered.length === 0 ? (
          <EmptyState icon={<CheckCircle2 />} title="Nothing outstanding" message="All accepted treatment in this range has been scheduled." />
        ) : (
          <table className="table">
            <thead><tr><th>Patient</th><th>Procedure</th><th>Accepted</th><th>Age</th><th className="right">Value</th><th>Provider</th><th></th></tr></thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.item.id}>
                  <td><div className="row gap-8"><Avatar initials={patientInitials(u.patient)} color={u.patient.avatarColor} size="sm" /><span className="semibold">{patientName(u.patient)}</span></div></td>
                  <td><div className="small mono">{u.item.code}{u.item.tooth ? ` · #${u.item.tooth}` : ''}</div><div className="tiny muted">{u.item.description}</div></td>
                  <td className="small muted">{u.item.acceptedDate ? formatDateMed(u.item.acceptedDate) : '—'}</td>
                  <td><Badge variant={u.ageDays >= 90 ? 'danger' : u.ageDays >= 60 ? 'warning' : 'neutral'}>{u.ageDays}d</Badge></td>
                  <td className="right semibold">{formatMoney(u.item.fee, cur, { decimals: false })}</td>
                  <td className="small">{providerName(db, u.item.assignedProviderId).replace('Dr. ', '')}</td>
                  <td className="right">
                    <div className="row gap-6" style={{ justifyContent: 'flex-end' }}>
                      <button className="btn btn-ghost btn-xs" onClick={() => toast(`Outreach logged for ${u.patient.firstName}`)}><PhoneCall size={13} /></button>
                      <button className="btn btn-secondary btn-xs" onClick={() => navigate('/scheduling')}><CalendarPlus size={13} /> Schedule</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {filtered.length > 0 && (
          <div className="row between card-pad" style={{ borderTop: '1px solid var(--border)' }}>
            <span className="small muted">{filtered.length} procedures shown</span>
            <span className="bold">{formatMoney(totalValue, cur)}</span>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

// ===========================================================================
// Case acceptance analytics
// ===========================================================================
function AcceptanceTab() {
  const { db } = useData();
  const cur = db.settings.currency;
  const ca = caseAcceptance(db);

  const byStatus = useMemo<Series[]>(() => {
    const map = new Map<string, number>();
    for (const plan of db.treatmentPlans) for (const ph of plan.phases) for (const it of ph.items) {
      map.set(it.status, (map.get(it.status) ?? 0) + it.fee);
    }
    const colors: Record<string, string> = { proposed: '#f59e0b', accepted: '#0d9488', scheduled: '#0ea5e9', 'in-progress': '#6366f1', completed: '#10b981', rejected: '#f43f5e' };
    return [...map.entries()].map(([label, value]) => ({ label, value, color: colors[label] }));
  }, [db.treatmentPlans]);

  return (
    <div className="col gap-16">
      <div className="grid grid-3">
        <StatTile label="Case Acceptance Rate" value={percent(ca.rate)} icon={<TrendingUp />} color="var(--emerald)" bg="#ecfdf5" />
        <StatTile label="Presented" value={formatMoneyCompact(ca.presentedValue, cur)} icon={<Presentation />} color="var(--indigo)" bg="#eef2ff" />
        <StatTile label="Accepted" value={formatMoneyCompact(ca.acceptedValue, cur)} icon={<CheckCircle2 />} color="var(--brand-600)" bg="var(--brand-50)" />
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <SectionCard title="Conversion" icon={<TrendingUp size={17} color="var(--emerald)" />}>
          <div className="row gap-20 center" style={{ padding: '12px 0' }}>
            <ProgressRing value={ca.rate} size={150} color="var(--emerald)" label={percent(ca.rate)} sublabel="accepted" />
            <div className="col gap-12">
              <div><div className="tiny muted uppercase">Presented value</div><div className="big bold">{formatMoney(ca.presentedValue, cur, { decimals: false })}</div></div>
              <div><div className="tiny muted uppercase">Accepted value</div><div className="big bold" style={{ color: 'var(--success)' }}>{formatMoney(ca.acceptedValue, cur, { decimals: false })}</div></div>
              <div><div className="tiny muted uppercase">Opportunity remaining</div><div className="big bold" style={{ color: 'var(--amber)' }}>{formatMoney(ca.presentedValue - ca.acceptedValue, cur, { decimals: false })}</div></div>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Planned Treatment by Status" icon={<Layers size={17} color="var(--violet)" />}>
          <div className="row gap-20 center">
            <DonutChart segments={byStatus} size={170} centerValue={formatMoneyCompact(byStatus.reduce((s, x) => s + x.value, 0), cur)} centerLabel="planned" />
            <ChartLegend items={byStatus} />
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
