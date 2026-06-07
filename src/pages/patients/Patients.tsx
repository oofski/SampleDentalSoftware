import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, UserPlus, Users, CalendarClock, DollarSign } from 'lucide-react';
import './patients.css';
import type { Patient } from '@/types';
import { useDb, useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { providerName, overdueRecalls } from '@/data/selectors';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, StatTile } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { patientName, patientInitials, formatMoney } from '@/utils/format';
import { ageFromDOB, formatDateMed, relativeDay, todayISO, addMonths } from '@/utils/dates';
import { uid } from '@/utils/id';

type StatusFilter = 'all' | 'active' | 'inactive';

export function Patients() {
  const db = useDb();
  const { update } = useData();
  const { permissions } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const cur = db.settings.currency;

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('active');
  const [providerFilter, setProviderFilter] = useState('all');
  const [showAdd, setShowAdd] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.patients
      .filter((p) => (status === 'all' ? true : p.status === status))
      .filter((p) => (providerFilter === 'all' ? true : p.preferredProviderId === providerFilter))
      .filter((p) =>
        !q
          ? true
          : patientName(p).toLowerCase().includes(q) ||
            p.phone.includes(q) ||
            p.email.toLowerCase().includes(q),
      )
      .sort((a, b) => a.lastName.localeCompare(b.lastName));
  }, [db.patients, query, status, providerFilter]);

  const activeCount = db.patients.filter((p) => p.status === 'active').length;
  const withBalance = db.patients.filter((p) => p.balance > 0).length;
  const overdue = overdueRecalls(db).length;
  const newThisMonth = db.patients.filter((p) => p.createdAt >= todayISO().slice(0, 8) + '01').length;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="page-title">Patient Records</div>
          <div className="page-sub">{activeCount} active patients · electronic records & clinical charting</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <UserPlus size={16} /> Add Patient
        </button>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <StatTile label="Active Patients" value={String(activeCount)} icon={<Users />} color="var(--indigo)" bg="#eef2ff" />
        <StatTile label="New This Month" value={String(newThisMonth)} icon={<UserPlus />} color="var(--brand-600)" bg="var(--brand-50)" />
        <StatTile label="Overdue Recalls" value={String(overdue)} icon={<CalendarClock />} color="var(--amber)" bg="#fffbeb" />
        <StatTile label="With Balance" value={String(withBalance)} icon={<DollarSign />} color="var(--rose)" bg="#fff1f2" />
      </div>

      <div className="filters-bar">
        <div className="search">
          <Search />
          <input className="input" placeholder="Search by name, phone, or email…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="segmented">
          {(['active', 'all', 'inactive'] as StatusFilter[]).map((s) => (
            <button key={s} className={status === s ? 'active' : ''} onClick={() => setStatus(s)}>
              {s === 'all' ? 'All' : s === 'active' ? 'Active' : 'Inactive'}
            </button>
          ))}
        </div>
        <select className="select" style={{ width: 200 }} value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)}>
          <option value="all">All providers</option>
          {db.providers.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      <div className="card">
        <table className="table table-hover">
          <thead>
            <tr>
              <th>Patient</th>
              <th>Age / Sex</th>
              <th>Phone</th>
              <th>Provider</th>
              <th>Insurance</th>
              <th>Last Visit</th>
              <th>Recall Due</th>
              <th className="right">Balance</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const recallOverdue = p.recall.nextDue && p.recall.nextDue < todayISO();
              return (
                <tr key={p.id} onClick={() => navigate(`/patients/${p.id}`)}>
                  <td>
                    <div className="patient-name-cell">
                      <Avatar initials={patientInitials(p)} color={p.avatarColor} size="sm" />
                      <div>
                        <div className="semibold">{patientName(p)}</div>
                        <div className="tiny muted">{p.alerts.length > 0 ? p.alerts[0] : p.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="small">{ageFromDOB(p.dob)} · {p.gender}</td>
                  <td className="small mono">{p.phone}</td>
                  <td className="small">{providerName(db, p.preferredProviderId).replace('Dr. ', '')}</td>
                  <td className="small">
                    {p.insurance ? <Badge variant="info">{p.insurance.carrier}</Badge> : <span className="subtle">Self-pay</span>}
                  </td>
                  <td className="small muted">{p.lastVisit ? formatDateMed(p.lastVisit) : '—'}</td>
                  <td className="small">
                    {p.recall.nextDue ? (
                      <span className={recallOverdue ? 'balance-pos' : 'muted'}>{relativeDay(p.recall.nextDue)}</span>
                    ) : '—'}
                  </td>
                  <td className="right">
                    <span className={p.balance > 0 ? 'balance-pos' : 'balance-zero'}>{formatMoney(p.balance, cur)}</span>
                  </td>
                  <td className="right subtle">›</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="empty">
            <div className="empty-icon"><Users /></div>
            <div className="bold">No patients found</div>
            <div className="small muted">Try adjusting your search or filters.</div>
          </div>
        )}
      </div>

      {showAdd && (
        <AddPatientModal
          providers={db.providers.map((p) => ({ id: p.id, name: p.name }))}
          defaultRecall={db.settings.defaultRecallMonths}
          onClose={() => setShowAdd(false)}
          onSave={(patient) => {
            update((draft) => {
              draft.patients.push(patient);
            });
            setShowAdd(false);
            toast(`${patientName(patient)} added`);
            navigate(`/patients/${patient.id}`);
          }}
          canSave={permissions.editSchedule || permissions.editFinancial}
        />
      )}
    </div>
  );
}

function AddPatientModal({
  providers,
  defaultRecall,
  onClose,
  onSave,
  canSave,
}: {
  providers: { id: string; name: string }[];
  defaultRecall: number;
  onClose: () => void;
  onSave: (p: Patient) => void;
  canSave: boolean;
}) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    dob: '1990-01-01',
    gender: 'F' as Patient['gender'],
    phone: '',
    email: '',
    address: '',
    providerId: providers[0]?.id ?? '',
    referralSource: 'Walk-in',
    hasInsurance: false,
    carrier: '',
    memberId: '',
  });

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.firstName.trim() && form.lastName.trim() && form.phone.trim();

  const colors = ['#0d9488', '#6366f1', '#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#f43f5e', '#06b6d4'];

  const build = (): Patient => {
    const today = todayISO();
    return {
      id: uid('pat'),
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      dob: form.dob,
      gender: form.gender,
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      avatarColor: colors[Math.floor(Math.random() * colors.length)],
      status: 'active',
      balance: 0,
      insurance: form.hasInsurance
        ? {
            carrier: form.carrier || 'Unspecified',
            memberId: form.memberId,
            groupNumber: '',
            planName: 'PPO',
            annualMax: 1500,
            deductible: 50,
            deductibleMet: 0,
            benefitsUsed: 0,
            coverage: { preventive: 100, basic: 80, major: 50 },
            renewalMonth: 1,
          }
        : null,
      alerts: [],
      allergies: [],
      medications: [],
      medicalConditions: [],
      emergencyContact: { name: '', relationship: '', phone: '' },
      preferredProviderId: form.providerId,
      referralSource: form.referralSource,
      recall: { intervalMonths: defaultRecall, type: 'Prophy', lastVisit: null, nextDue: addMonths(today, defaultRecall) },
      lastVisit: null,
      createdAt: today,
    };
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Add New Patient"
      size="lg"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!valid || !canSave} onClick={() => onSave(build())}>
            Create Patient
          </button>
        </>
      }
    >
      {!canSave && <div className="badge badge-warning" style={{ marginBottom: 12 }}>Your role can view but not add patients.</div>}
      <div className="grid grid-2" style={{ gap: 14 }}>
        <Field label="First name *"><input className="input" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></Field>
        <Field label="Last name *"><input className="input" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
        <Field label="Date of birth"><input type="date" className="input" value={form.dob} onChange={(e) => set('dob', e.target.value)} /></Field>
        <Field label="Sex">
          <select className="select" value={form.gender} onChange={(e) => set('gender', e.target.value as Patient['gender'])}>
            <option value="F">Female</option>
            <option value="M">Male</option>
            <option value="Other">Other</option>
          </select>
        </Field>
        <Field label="Phone *"><input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+1 (555) 000-0000" /></Field>
        <Field label="Email"><input className="input" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Address"><input className="input" value={form.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label="Preferred provider">
          <select className="select" value={form.providerId} onChange={(e) => set('providerId', e.target.value)}>
            {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Referral source">
          <select className="select" value={form.referralSource} onChange={(e) => set('referralSource', e.target.value)}>
            {['Walk-in', 'Existing Patient', 'Google Search', 'Insurance Directory', 'Community Clinic', 'Social Media'].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </Field>
        <Field label="Insurance">
          <label className="row gap-8 small" style={{ height: 38 }}>
            <input type="checkbox" checked={form.hasInsurance} onChange={(e) => set('hasInsurance', e.target.checked)} />
            Has dental insurance
          </label>
        </Field>
        {form.hasInsurance && (
          <>
            <Field label="Carrier"><input className="input" value={form.carrier} onChange={(e) => set('carrier', e.target.value)} placeholder="e.g. Delta Dental" /></Field>
            <Field label="Member ID"><input className="input" value={form.memberId} onChange={(e) => set('memberId', e.target.value)} /></Field>
          </>
        )}
      </div>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      {children}
    </div>
  );
}
