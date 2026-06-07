import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, CalendarPlus, Phone, Mail, MapPin, ShieldCheck, AlertTriangle,
  Pill, HeartPulse, Activity, FileText, Grid3x3, ClipboardList, Stethoscope,
  CalendarClock, Plus, PenLine, CheckCircle2, ScanLine, Images,
} from 'lucide-react';
import './patients.css';
import './chart.css';
import type { ClinicalNote, PatientForm, Provider, User } from '@/types';
import { useDb, useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { providerName, appointmentsForPatient, appointmentTypeById } from '@/data/selectors';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, SectionCard } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Odontogram } from './Odontogram';
import { PerioChart } from './PerioChart';
import { patientName, patientInitials, formatMoney } from '@/utils/format';
import { ageFromDOB, formatDateMed, formatDateLong, formatTime, relativeDay, todayISO } from '@/utils/dates';
import { uid } from '@/utils/id';

type Tab = 'overview' | 'odontogram' | 'perio' | 'notes' | 'forms' | 'history';

function providerForUser(providers: Provider[], user: User | null): Provider | undefined {
  if (!user) return undefined;
  return providers.find((p) => p.name === user.name);
}

export function PatientChart() {
  const { id } = useParams<{ id: string }>();
  const db = useDb();
  const navigate = useNavigate();
  const { currentUser, permissions } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');

  const patient = db.patients.find((p) => p.id === id);
  if (!patient) {
    return (
      <div className="page">
        <button className="btn btn-secondary" onClick={() => navigate('/patients')}>
          <ArrowLeft size={16} /> Back to patients
        </button>
        <div className="empty" style={{ marginTop: 24 }}>
          <div className="empty-icon"><FileText /></div>
          <div className="bold">Patient not found</div>
        </div>
      </div>
    );
  }

  const cur = db.settings.currency;
  const canClinical = permissions.editClinical;
  const canForms = permissions.editClinical || permissions.editSchedule;
  const actingProviderId = providerForUser(db.providers, currentUser)?.id;
  const ins = patient.insurance;

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Overview', icon: <ClipboardList size={16} /> },
    { key: 'odontogram', label: 'Odontogram', icon: <Grid3x3 size={16} /> },
    { key: 'perio', label: 'Perio Chart', icon: <Activity size={16} /> },
    { key: 'notes', label: 'Clinical Notes', icon: <Stethoscope size={16} /> },
    { key: 'forms', label: 'Forms & Consents', icon: <FileText size={16} /> },
    { key: 'history', label: 'History', icon: <CalendarClock size={16} /> },
  ];

  return (
    <div className="page">
      <button className="btn btn-ghost btn-sm" onClick={() => navigate('/patients')} style={{ marginBottom: 12 }}>
        <ArrowLeft size={15} /> All patients
      </button>

      {/* Header */}
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="chart-header">
          <Avatar initials={patientInitials(patient)} color={patient.avatarColor} size="lg" />
          <div className="grow">
            <div className="row gap-12 wrap">
              <h1 style={{ fontSize: 22 }}>{patientName(patient)}</h1>
              <Badge variant={patient.status === 'active' ? 'success' : 'neutral'} dot>{patient.status}</Badge>
              {ins ? <Badge variant="info"><ShieldCheck size={12} /> {ins.carrier}</Badge> : <Badge variant="neutral">Self-pay</Badge>}
            </div>
            <div className="chart-id">
              <div className="kv"><span className="k">Age / Sex</span><span className="v">{ageFromDOB(patient.dob)} yrs · {patient.gender}</span></div>
              <div className="kv"><span className="k">Date of Birth</span><span className="v">{formatDateMed(patient.dob)}</span></div>
              <div className="kv"><span className="k">Provider</span><span className="v">{providerName(db, patient.preferredProviderId)}</span></div>
              <div className="kv"><span className="k">Patient ID</span><span className="v mono">{patient.id}</span></div>
              <div className="kv"><span className="k">Balance</span><span className="v" style={{ color: patient.balance > 0 ? 'var(--danger)' : 'var(--text)' }}>{formatMoney(patient.balance, cur)}</span></div>
            </div>
          </div>
          <div className="col gap-8">
            {permissions.editSchedule && (
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/scheduling')}>
                <CalendarPlus size={15} /> Schedule
              </button>
            )}
            {permissions.modules.includes('imaging') && (
              <button className="btn btn-secondary btn-sm" onClick={() => navigate('/imaging')}>
                <ScanLine size={15} /> Imaging
              </button>
            )}
          </div>
        </div>

        {(patient.alerts.length > 0 || patient.allergies.length > 0) && (
          <div className="alert-flags" style={{ marginTop: 14 }}>
            {patient.alerts.map((a) => (
              <Badge key={a} variant="warning"><AlertTriangle size={12} /> {a}</Badge>
            ))}
            {patient.allergies.map((a) => (
              <Badge key={a} variant="danger"><Pill size={12} /> Allergy: {a}</Badge>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 18 }}>
        {tabs.map((t) => (
          <button key={t.key} className={`tab${tab === t.key ? ' active' : ''}`} onClick={() => setTab(t.key)}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <Overview patient={patient} />}
      {tab === 'odontogram' && <Odontogram patientId={patient.id} canEdit={canClinical} actingProviderId={actingProviderId} />}
      {tab === 'perio' && <PerioChart patientId={patient.id} canEdit={canClinical} actingProviderId={actingProviderId} />}
      {tab === 'notes' && <NotesTab patientId={patient.id} canEdit={canClinical} actingProviderId={actingProviderId} />}
      {tab === 'forms' && <FormsTab patientId={patient.id} canManage={canForms} patientFullName={patientName(patient)} />}
      {tab === 'history' && <HistoryTab patientId={patient.id} />}
    </div>
  );

  // --- Overview tab ---
  function Overview({ patient }: { patient: typeof db.patients[number] }) {
    const remaining = ins ? ins.annualMax - ins.benefitsUsed : 0;
    return (
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="col gap-16">
          <SectionCard title="Medical & Dental History" icon={<HeartPulse size={17} color="var(--rose)" />}>
            <HistoryBlock label="Medical conditions" items={patient.medicalConditions} empty="No reported conditions" />
            <div className="divider" />
            <HistoryBlock label="Allergies" items={patient.allergies} empty="No known allergies" danger />
            <div className="divider" />
            <HistoryBlock label="Medications" items={patient.medications} empty="None on file" />
            {patient.comfortPreferences && (
              <>
                <div className="divider" />
                <div className="small"><span className="muted">Comfort preferences: </span>{patient.comfortPreferences}</div>
              </>
            )}
          </SectionCard>

          <SectionCard title="Contact & Emergency" icon={<Phone size={17} color="var(--brand-600)" />}>
            <div className="col gap-10">
              <Row icon={<Phone size={15} />} label={patient.phone} />
              <Row icon={<Mail size={15} />} label={patient.email || '—'} />
              <Row icon={<MapPin size={15} />} label={patient.address || '—'} />
              <div className="divider" />
              <div className="small">
                <span className="muted">Emergency contact: </span>
                {patient.emergencyContact.name
                  ? `${patient.emergencyContact.name} (${patient.emergencyContact.relationship}) · ${patient.emergencyContact.phone}`
                  : 'Not provided'}
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="col gap-16">
          <SectionCard title="Insurance" icon={<ShieldCheck size={17} color="var(--info)" />}>
            {ins ? (
              <div className="info-grid">
                <span className="ig-k">Carrier</span><span className="ig-v">{ins.carrier}</span>
                <span className="ig-k">Plan</span><span className="ig-v">{ins.planName}</span>
                <span className="ig-k">Member ID</span><span className="ig-v mono">{ins.memberId}</span>
                <span className="ig-k">Annual maximum</span><span className="ig-v">{formatMoney(ins.annualMax, cur, { decimals: false })}</span>
                <span className="ig-k">Benefits used</span><span className="ig-v">{formatMoney(ins.benefitsUsed, cur, { decimals: false })}</span>
                <span className="ig-k">Remaining</span><span className="ig-v" style={{ color: 'var(--success)' }}>{formatMoney(remaining, cur, { decimals: false })}</span>
                <span className="ig-k">Deductible</span><span className="ig-v">{formatMoney(ins.deductibleMet, cur, { decimals: false })} / {formatMoney(ins.deductible, cur, { decimals: false })}</span>
              </div>
            ) : (
              <div className="small muted">This patient is self-pay. No insurance on file.</div>
            )}
          </SectionCard>

          <SectionCard title="Recall Status" icon={<CalendarClock size={17} color="var(--amber)" />}>
            <div className="info-grid">
              <span className="ig-k">Type</span><span className="ig-v">{patient.recall.type}</span>
              <span className="ig-k">Interval</span><span className="ig-v">{patient.recall.intervalMonths} months</span>
              <span className="ig-k">Last visit</span><span className="ig-v">{patient.lastVisit ? formatDateMed(patient.lastVisit) : '—'}</span>
              <span className="ig-k">Next due</span><span className="ig-v">{patient.recall.nextDue ? formatDateMed(patient.recall.nextDue) : '—'}</span>
            </div>
            {patient.recall.nextDue && (
              <div style={{ marginTop: 12 }}>
                <Badge variant={patient.recall.nextDue < todayISO() ? 'danger' : 'success'} dot>
                  {patient.recall.nextDue < todayISO() ? 'Overdue' : 'Up to date'} · due {relativeDay(patient.recall.nextDue)}
                </Badge>
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    );
  }
}

function HistoryBlock({ label, items, empty, danger }: { label: string; items: string[]; empty: string; danger?: boolean }) {
  return (
    <div>
      <div className="tiny muted uppercase" style={{ marginBottom: 6 }}>{label}</div>
      {items.length === 0 ? (
        <div className="small subtle">{empty}</div>
      ) : (
        <div className="pill-list">
          {items.map((i) => (
            <span key={i} className={`badge ${danger ? 'badge-danger' : 'badge-neutral'}`}>{i}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function Row({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="row gap-8 small">
      <span style={{ color: 'var(--text-subtle)' }}>{icon}</span>
      {label}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Clinical Notes tab
// ---------------------------------------------------------------------------
const NOTE_TEMPLATES = ['Recall / Prophy', 'Composite Restoration', 'Crown Prep', 'Limited Exam', 'Extraction', 'Perio Maintenance', 'Other'];

function NotesTab({ patientId, canEdit, actingProviderId }: { patientId: string; canEdit: boolean; actingProviderId?: string }) {
  const db = useDb();
  const { update } = useData();
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);

  const notes = db.clinicalNotes
    .filter((n) => n.patientId === patientId)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div className="col gap-16">
      <div className="row between">
        <div className="section-title"><Stethoscope size={17} color="var(--brand-600)" /> Clinical Notes ({notes.length})</div>
        {canEdit && (
          <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
            <Plus size={15} /> New note
          </button>
        )}
      </div>

      {notes.length === 0 ? (
        <div className="card"><div className="empty"><div className="empty-icon"><Stethoscope /></div><div className="bold">No clinical notes yet</div></div></div>
      ) : (
        notes.map((n) => (
          <div key={n.id} className="card card-pad">
            <div className="row between" style={{ marginBottom: 10 }}>
              <div className="row gap-8">
                <Badge variant="brand">{n.template}</Badge>
                <span className="small muted">{formatDateLong(n.date)}</span>
              </div>
              {n.signed ? (
                <Badge variant="success"><CheckCircle2 size={12} /> Signed · {providerName(db, n.providerId).replace('Dr. ', '')}</Badge>
              ) : (
                <Badge variant="warning"><PenLine size={12} /> Unsigned</Badge>
              )}
            </div>
            <div className="soap">
              <SoapLine k="S" text={n.subjective} />
              <SoapLine k="O" text={n.objective} />
              <SoapLine k="A" text={n.assessment} />
              <SoapLine k="P" text={n.plan} />
            </div>
            {n.codes.length > 0 && (
              <div className="row gap-6 wrap" style={{ marginTop: 10 }}>
                {n.codes.map((c) => <span key={c} className="chip mono">{c}</span>)}
              </div>
            )}
          </div>
        ))
      )}

      {showAdd && (
        <AddNoteModal
          onClose={() => setShowAdd(false)}
          onSave={(note) => {
            update((draft) => { draft.clinicalNotes.push(note); });
            setShowAdd(false);
            toast('Clinical note saved');
          }}
          patientId={patientId}
          providerId={actingProviderId ?? db.providers[0].id}
          signerName={currentUser?.name ?? ''}
        />
      )}
    </div>
  );
}

function SoapLine({ k, text }: { k: string; text: string }) {
  if (!text) return null;
  return (
    <div className="row gap-8" style={{ alignItems: 'flex-start' }}>
      <span className="soap-k">{k}</span>
      <span className="small">{text}</span>
    </div>
  );
}

function AddNoteModal({ onClose, onSave, patientId, providerId, signerName }: {
  onClose: () => void;
  onSave: (n: ClinicalNote) => void;
  patientId: string;
  providerId: string;
  signerName: string;
}) {
  const [template, setTemplate] = useState(NOTE_TEMPLATES[0]);
  const [s, setS] = useState('');
  const [o, setO] = useState('');
  const [a, setA] = useState('');
  const [p, setP] = useState('');
  const [codes, setCodes] = useState('');
  const [sign, setSign] = useState(true);

  const build = (): ClinicalNote => ({
    id: uid('note'),
    patientId,
    providerId,
    date: todayISO(),
    template,
    subjective: s.trim(),
    objective: o.trim(),
    assessment: a.trim(),
    plan: p.trim(),
    codes: codes.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean),
    signed: sign,
    signedBy: sign ? signerName : undefined,
    signedAt: sign ? todayISO() : undefined,
  });

  return (
    <Modal open onClose={onClose} title="New Clinical Note" size="lg"
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave(build())}>{sign ? 'Sign & Save' : 'Save Draft'}</button>
      </>}>
      <div className="col gap-12">
        <label className="field">
          <span className="label">Note template</span>
          <select className="select" value={template} onChange={(e) => setTemplate(e.target.value)}>
            {NOTE_TEMPLATES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label className="field"><span className="label">Subjective</span><textarea className="textarea" value={s} onChange={(e) => setS(e.target.value)} placeholder="Chief complaint, history…" /></label>
        <label className="field"><span className="label">Objective</span><textarea className="textarea" value={o} onChange={(e) => setO(e.target.value)} placeholder="Clinical findings, exam…" /></label>
        <label className="field"><span className="label">Assessment</span><textarea className="textarea" value={a} onChange={(e) => setA(e.target.value)} placeholder="Diagnosis…" /></label>
        <label className="field"><span className="label">Plan</span><textarea className="textarea" value={p} onChange={(e) => setP(e.target.value)} placeholder="Treatment performed / planned…" /></label>
        <label className="field"><span className="label">CDT codes (comma-separated)</span><input className="input" value={codes} onChange={(e) => setCodes(e.target.value)} placeholder="D2391, D0220" /></label>
        <label className="row gap-8 small">
          <input type="checkbox" checked={sign} onChange={(e) => setSign(e.target.checked)} />
          Sign electronically as {signerName} ({formatDateMed(todayISO())})
        </label>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Forms & Consents tab
// ---------------------------------------------------------------------------
const FORM_TEMPLATES: { name: string; type: PatientForm['type'] }[] = [
  { name: 'Medical History', type: 'health-history' },
  { name: 'Medical History Update', type: 'update' },
  { name: 'HIPAA Privacy Acknowledgement', type: 'hipaa' },
  { name: 'Consent for Treatment', type: 'consent' },
  { name: 'Financial Policy', type: 'financial' },
];

function FormsTab({ patientId, canManage, patientFullName }: { patientId: string; canManage: boolean; patientFullName: string }) {
  const db = useDb();
  const { update } = useData();
  const { toast } = useToast();
  const forms = db.forms.filter((f) => f.patientId === patientId).sort((a, b) => (a.sentAt < b.sentAt ? 1 : -1));
  const [sendOpen, setSendOpen] = useState(false);

  const markComplete = (formId: string) => {
    const sig = window.prompt('Type full name to sign this form:', patientFullName);
    if (sig === null) return;
    update((draft) => {
      const f = draft.forms.find((x) => x.id === formId);
      if (f) { f.status = 'completed'; f.completedAt = todayISO(); f.signature = sig || patientFullName; }
    });
    toast('Form completed & signed');
  };

  return (
    <div className="col gap-16">
      <div className="row between">
        <div className="section-title"><FileText size={17} color="var(--brand-600)" /> Forms & Consents</div>
        {canManage && <button className="btn btn-primary btn-sm" onClick={() => setSendOpen(true)}><Plus size={15} /> Send form</button>}
      </div>

      <div className="card">
        {forms.length === 0 ? (
          <div className="empty"><div className="empty-icon"><FileText /></div><div className="bold">No forms on file</div></div>
        ) : (
          <table className="table">
            <thead><tr><th>Form</th><th>Type</th><th>Status</th><th>Date</th><th>Signature</th><th></th></tr></thead>
            <tbody>
              {forms.map((f) => (
                <tr key={f.id}>
                  <td className="semibold">{f.name}</td>
                  <td><span className="chip">{f.type}</span></td>
                  <td>
                    {f.status === 'completed' ? <Badge variant="success" dot>Completed</Badge>
                      : f.status === 'sent' ? <Badge variant="info" dot>Sent</Badge>
                      : <Badge variant="warning" dot>Pending</Badge>}
                  </td>
                  <td className="small muted">{f.completedAt ? formatDateMed(f.completedAt) : formatDateMed(f.sentAt)}</td>
                  <td className="small mono">{f.signature ?? '—'}</td>
                  <td className="right">
                    {canManage && f.status !== 'completed' && (
                      <button className="btn btn-secondary btn-xs" onClick={() => markComplete(f.id)}>
                        <PenLine size={13} /> Sign
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {sendOpen && (
        <Modal open onClose={() => setSendOpen(false)} title="Send Form to Patient"
          footer={<button className="btn btn-secondary" onClick={() => setSendOpen(false)}>Done</button>}>
          <div className="small muted" style={{ marginBottom: 12 }}>Select a form to send for digital completion (simulated — no internet required).</div>
          <div className="col gap-8">
            {FORM_TEMPLATES.map((t) => (
              <button key={t.name} className="row between" style={{ padding: '11px 14px', border: '1px solid var(--border)', borderRadius: 'var(--r)', background: 'var(--surface)' }}
                onClick={() => {
                  update((draft) => {
                    draft.forms.push({ id: uid('form'), patientId, name: t.name, type: t.type, status: 'sent', sentAt: todayISO() });
                  });
                  toast(`${t.name} sent`);
                  setSendOpen(false);
                }}>
                <span className="semibold small">{t.name}</span>
                <span className="chip">{t.type}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// History tab
// ---------------------------------------------------------------------------
function HistoryTab({ patientId }: { patientId: string }) {
  const db = useDb();
  const navigate = useNavigate();
  const appts = appointmentsForPatient(db, patientId);
  const plans = db.treatmentPlans.filter((p) => p.patientId === patientId);
  const images = db.images.filter((i) => i.patientId === patientId);

  return (
    <div className="grid grid-2" style={{ alignItems: 'start' }}>
      <SectionCard title="Appointment History" icon={<CalendarClock size={17} color="var(--indigo)" />}
        actions={<Badge variant="neutral">{appts.length}</Badge>}>
        {appts.length === 0 ? <div className="small muted">No appointments recorded.</div> : (
          <div className="col">
            {appts.slice(0, 12).map((a) => {
              const type = appointmentTypeById(db, a.typeId);
              return (
                <div key={a.id} className="list-row">
                  <span className="dot" style={{ background: type?.color }} />
                  <div className="grow">
                    <div className="semibold small">{type?.name ?? a.reason}</div>
                    <div className="tiny muted">{formatDateMed(a.date)} · {formatTime(a.start)} · {providerName(db, a.providerId).replace('Dr. ', '')}</div>
                  </div>
                  <Badge variant={a.status === 'completed' ? 'success' : a.status === 'cancelled' || a.status === 'noshow' ? 'danger' : 'info'}>{a.status}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      <div className="col gap-16">
        <SectionCard title="Treatment Plans" icon={<ClipboardList size={17} color="var(--violet)" />}
          actions={<button className="btn btn-ghost btn-xs" onClick={() => navigate('/treatment')}>Open</button>}>
          {plans.length === 0 ? <div className="small muted">No treatment plans.</div> : (
            <div className="col gap-10">
              {plans.map((p) => (
                <div key={p.id} className="row between">
                  <div><div className="semibold small">{p.name}</div><div className="tiny muted">{p.phases.reduce((s, ph) => s + ph.items.length, 0)} procedures</div></div>
                  <Badge variant={p.status === 'completed' ? 'success' : p.status === 'accepted' ? 'brand' : p.status === 'rejected' ? 'danger' : 'warning'}>{p.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Imaging" icon={<Images size={17} color="var(--sky)" />}
          actions={<button className="btn btn-ghost btn-xs" onClick={() => navigate('/imaging')}>View</button>}>
          <div className="small muted">{images.length} image{images.length === 1 ? '' : 's'} on file.</div>
        </SectionCard>
      </div>
    </div>
  );
}
