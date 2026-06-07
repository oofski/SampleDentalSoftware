import { useState } from 'react';
import {
  Building2, Coins, Users, CalendarClock, DatabaseBackup, Info, Save, Plus,
  Pencil, Check, Download, Upload, RotateCcw, HardDrive, Lock, Palette,
  ShieldCheck, X, Sparkles, type LucideIcon,
} from 'lucide-react';
import type {
  AppointmentType, CurrencySettings, Database, Operatory, PracticeSettings, Provider,
} from '@/types';
import { useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { Badge, SectionCard, EmptyState } from '@/components/ui/primitives';
import { formatMoney } from '@/utils/format';
import { uid } from '@/utils/id';
import './settings.css';

type SectionKey =
  | 'general'
  | 'currency'
  | 'providers'
  | 'types'
  | 'data'
  | 'about';

type Updater = (recipe: (draft: Database) => void) => void;
type Toaster = (message: string, type?: 'success' | 'error' | 'info') => void;

const SECTIONS: Array<{ key: SectionKey; label: string; icon: LucideIcon }> = [
  { key: 'general', label: 'General', icon: Building2 },
  { key: 'currency', label: 'Currency & Locale', icon: Coins },
  { key: 'providers', label: 'Providers & Rooms', icon: Users },
  { key: 'types', label: 'Appointment Types', icon: CalendarClock },
  { key: 'data', label: 'Data & Backup', icon: DatabaseBackup },
  { key: 'about', label: 'About', icon: Info },
];

/** Quick currency presets for clinics worldwide. */
const CURRENCY_PRESETS: Array<CurrencySettings & { locale: string }> = [
  { code: 'USD', symbol: '$', position: 'before', locale: 'en-US' },
  { code: 'EUR', symbol: '€', position: 'after', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', position: 'before', locale: 'en-GB' },
  { code: 'INR', symbol: '₹', position: 'before', locale: 'en-IN' },
  { code: 'NGN', symbol: '₦', position: 'before', locale: 'en-NG' },
  { code: 'KES', symbol: 'KSh', position: 'before', locale: 'en-KE' },
  { code: 'PHP', symbol: '₱', position: 'before', locale: 'en-PH' },
];

export function Settings() {
  const { db, appInfo, update, resetToSeed, backup, restore } = useData();
  const { permissions } = useAuth();
  const { toast } = useToast();
  const canEdit = permissions.manageSettings;

  const [section, setSection] = useState<SectionKey>('general');

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <div className="page-sub">
            Configure {db.settings.practiceName} and manage your local practice data.
          </div>
        </div>
        {!canEdit && (
          <Badge variant="warning" dot>
            <Lock size={12} /> View only
          </Badge>
        )}
      </div>

      {!canEdit && (
        <div className="card card-pad" style={{ marginBottom: 18 }}>
          <div className="row gap-12">
            <ShieldCheck size={18} color="var(--amber)" />
            <div className="small muted">
              Your role has read-only access to settings. Fields below are disabled.
              Sign in as an Administrator to make changes.
            </div>
          </div>
        </div>
      )}

      <div className="settings-shell">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.key}
                className={`settings-nav-item${section === s.key ? ' active' : ''}`}
                onClick={() => setSection(s.key)}
              >
                <Icon size={17} /> {s.label}
              </button>
            );
          })}
        </nav>

        <div className="settings-content">
          {section === 'general' && (
            <GeneralSection canEdit={canEdit} settings={db.settings} update={update} toast={toast} />
          )}
          {section === 'currency' && (
            <CurrencySection canEdit={canEdit} settings={db.settings} update={update} toast={toast} />
          )}
          {section === 'providers' && (
            <ProvidersSection
              canEdit={canEdit}
              providers={db.providers}
              operatories={db.operatories}
              currency={db.settings.currency}
              update={update}
              toast={toast}
            />
          )}
          {section === 'types' && (
            <TypesSection
              canEdit={canEdit}
              types={db.appointmentTypes}
              update={update}
              toast={toast}
            />
          )}
          {section === 'data' && (
            <DataSection
              dataPath={appInfo?.dataPath ?? 'localStorage'}
              platform={appInfo?.platform ?? 'browser'}
              version={appInfo?.version ?? '—'}
              canEdit={canEdit}
              backup={backup}
              restore={restore}
              resetToSeed={resetToSeed}
              toast={toast}
            />
          )}
          {section === 'about' && (
            <AboutSection version={appInfo?.version ?? '—'} />
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. General — practice profile
// ---------------------------------------------------------------------------

function GeneralSection({
  canEdit, settings, update, toast,
}: {
  canEdit: boolean;
  settings: PracticeSettings;
  update: Updater;
  toast: Toaster;
}) {
  const set = (key: 'practiceName' | 'tagline' | 'address' | 'phone' | 'email', value: string) => {
    update((draft) => {
      draft.settings[key] = value;
    });
  };

  return (
    <SectionCard title="Practice Profile" icon={<Building2 size={17} color="var(--brand-600)" />}>
      <div className="grid grid-2">
        <label className="field">
          <span className="label">Practice name</span>
          <input
            className="input"
            value={settings.practiceName}
            disabled={!canEdit}
            onChange={(e) => set('practiceName', e.target.value)}
          />
        </label>
        <label className="field">
          <span className="label">Tagline</span>
          <input
            className="input"
            value={settings.tagline}
            disabled={!canEdit}
            onChange={(e) => set('tagline', e.target.value)}
          />
        </label>
        <label className="field" style={{ gridColumn: '1 / -1' }}>
          <span className="label">Address</span>
          <input
            className="input"
            value={settings.address}
            disabled={!canEdit}
            onChange={(e) => set('address', e.target.value)}
          />
        </label>
        <label className="field">
          <span className="label">Phone</span>
          <input
            className="input"
            value={settings.phone}
            disabled={!canEdit}
            onChange={(e) => set('phone', e.target.value)}
          />
        </label>
        <label className="field">
          <span className="label">Email</span>
          <input
            className="input"
            type="email"
            value={settings.email}
            disabled={!canEdit}
            onChange={(e) => set('email', e.target.value)}
          />
        </label>
      </div>
      <div className="divider" />
      <div className="row between">
        <span className="small muted">Changes are saved to this computer automatically.</span>
        <button
          className="btn btn-primary"
          disabled={!canEdit}
          onClick={() => toast('Practice profile saved')}
        >
          <Save size={16} /> Saved
        </button>
      </div>
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------
// 2. Currency & Locale
// ---------------------------------------------------------------------------

function CurrencySection({
  canEdit, settings, update, toast,
}: {
  canEdit: boolean;
  settings: PracticeSettings;
  update: Updater;
  toast: Toaster;
}) {
  const cur = settings.currency;
  const [cadenceInput, setCadenceInput] = useState('');

  const setCurrency = (next: Partial<CurrencySettings>) => {
    update((draft) => {
      draft.settings.currency = { ...draft.settings.currency, ...next };
    });
  };
  const applyPreset = (p: CurrencySettings & { locale: string }) => {
    update((draft) => {
      draft.settings.currency = { code: p.code, symbol: p.symbol, position: p.position };
      draft.settings.locale = p.locale;
    });
    toast(`Currency set to ${p.code}`);
  };

  const addCadence = () => {
    const n = Number(cadenceInput.trim());
    if (!Number.isFinite(n) || n <= 0) return;
    update((draft) => {
      const list = draft.settings.reminderCadenceHours;
      if (!list.includes(n)) {
        list.push(n);
        list.sort((a, b) => b - a);
      }
    });
    setCadenceInput('');
  };
  const removeCadence = (hours: number) => {
    update((draft) => {
      draft.settings.reminderCadenceHours = draft.settings.reminderCadenceHours.filter(
        (h) => h !== hours,
      );
    });
  };

  const presetActive = (p: CurrencySettings) =>
    p.code === cur.code && p.symbol === cur.symbol && p.position === cur.position;

  return (
    <>
      <SectionCard title="Currency" icon={<Coins size={17} color="var(--brand-600)" />}>
        <div className="field" style={{ marginBottom: 16 }}>
          <span className="label">Quick presets</span>
          <div className="preset-chips">
            {CURRENCY_PRESETS.map((p) => (
              <button
                key={p.code}
                className={`preset-chip${presetActive(p) ? ' active' : ''}`}
                disabled={!canEdit}
                onClick={() => applyPreset(p)}
              >
                <span className="preset-sym">{p.symbol}</span> {p.code}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-3">
          <label className="field">
            <span className="label">Currency code</span>
            <input
              className="input"
              value={cur.code}
              disabled={!canEdit}
              maxLength={4}
              onChange={(e) => setCurrency({ code: e.target.value.toUpperCase() })}
            />
          </label>
          <label className="field">
            <span className="label">Symbol</span>
            <input
              className="input"
              value={cur.symbol}
              disabled={!canEdit}
              maxLength={4}
              onChange={(e) => setCurrency({ symbol: e.target.value })}
            />
          </label>
          <label className="field">
            <span className="label">Symbol position</span>
            <select
              className="select"
              value={cur.position}
              disabled={!canEdit}
              onChange={(e) => setCurrency({ position: e.target.value as 'before' | 'after' })}
            >
              <option value="before">Before amount ({cur.symbol}100)</option>
              <option value="after">After amount (100{cur.symbol})</option>
            </select>
          </label>
        </div>

        <div className="divider" />
        <div className="currency-preview">
          <div className="col gap-2">
            <span className="eyebrow">Live preview</span>
            <span className="small muted">Sample fee in your format</span>
          </div>
          <span className="cp-amount mono">{formatMoney(1234.5, cur, { decimals: true })}</span>
        </div>
      </SectionCard>

      <SectionCard title="Locale & Recall" icon={<Palette size={17} color="var(--brand-600)" />}>
        <div className="grid grid-2">
          <label className="field">
            <span className="label">Locale</span>
            <input
              className="input"
              value={settings.locale}
              disabled={!canEdit}
              placeholder="en-US"
              onChange={(e) =>
                update((draft) => {
                  draft.settings.locale = e.target.value;
                })
              }
            />
          </label>
          <label className="field">
            <span className="label">Default recall interval (months)</span>
            <input
              className="input"
              type="number"
              min={1}
              max={24}
              value={settings.defaultRecallMonths}
              disabled={!canEdit}
              onChange={(e) =>
                update((draft) => {
                  draft.settings.defaultRecallMonths = clampInt(e.target.value, 1, 24, 6);
                })
              }
            />
          </label>
          <label className="field">
            <span className="label">Collection target (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={100}
              step={1}
              value={Math.round(settings.collectionTarget * 100)}
              disabled={!canEdit}
              onChange={(e) =>
                update((draft) => {
                  draft.settings.collectionTarget = clampInt(e.target.value, 0, 100, 98) / 100;
                })
              }
            />
          </label>
        </div>

        <div className="divider" />
        <div className="field">
          <span className="label">Reminder cadence (hours before appointment)</span>
          <div className="row gap-8 wrap" style={{ marginBottom: 10 }}>
            {settings.reminderCadenceHours.length === 0 && (
              <span className="small muted">No reminders configured.</span>
            )}
            {settings.reminderCadenceHours.map((h) => (
              <span key={h} className="cadence-chip">
                {formatHours(h)}
                {canEdit && (
                  <button onClick={() => removeCadence(h)} aria-label={`Remove ${h} hours`}>
                    <X size={12} />
                  </button>
                )}
              </span>
            ))}
          </div>
          {canEdit && (
            <div className="row gap-8">
              <input
                className="input num-input"
                type="number"
                min={1}
                placeholder="hrs"
                value={cadenceInput}
                onChange={(e) => setCadenceInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCadence();
                  }
                }}
              />
              <button className="btn btn-secondary btn-sm" onClick={addCadence}>
                <Plus size={14} /> Add
              </button>
            </div>
          )}
        </div>
      </SectionCard>
    </>
  );
}

// ---------------------------------------------------------------------------
// 3. Providers & Rooms
// ---------------------------------------------------------------------------

function ProvidersSection({
  canEdit, providers, operatories, currency, update, toast,
}: {
  canEdit: boolean;
  providers: Provider[];
  operatories: Operatory[];
  currency: CurrencySettings;
  update: Updater;
  toast: Toaster;
}) {
  const [editing, setEditing] = useState<Provider | null>(null);

  const setColor = (id: string, color: string) => {
    update((draft) => {
      const p = draft.providers.find((x) => x.id === id);
      if (p) p.color = color;
    });
  };

  const addOperatory = () => {
    update((draft) => {
      const n = draft.operatories.length + 1;
      draft.operatories.push({
        id: uid('op'),
        name: `Operatory ${n}`,
        shortName: `OP${n}`,
      });
    });
    toast('Operatory added');
  };

  const setOperatory = (id: string, key: 'name' | 'shortName', value: string) => {
    update((draft) => {
      const op = draft.operatories.find((x) => x.id === id);
      if (op) op[key] = value;
    });
  };

  return (
    <>
      <SectionCard title="Providers" icon={<Users size={17} color="var(--brand-600)" />}>
        {providers.length === 0 ? (
          <EmptyState icon={<Users />} title="No providers" message="Providers appear as schedule columns." />
        ) : (
          <div className="col">
            {providers.map((p) => (
              <div key={p.id} className="setting-row">
                <ColorSwatch color={p.color} readOnly={!canEdit} onChange={(c) => setColor(p.id, c)} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="semibold">{p.name}</div>
                  <div className="tiny muted" style={{ textTransform: 'capitalize' }}>{p.type}</div>
                </div>
                <div className="col gap-2 right" style={{ minWidth: 120 }}>
                  <span className="tiny muted uppercase">Daily / Monthly</span>
                  <span className="small semibold mono">
                    {formatMoney(p.dailyGoal, currency, { decimals: false })} ·{' '}
                    {formatMoney(p.monthlyGoal, currency, { decimals: false })}
                  </span>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  disabled={!canEdit}
                  onClick={() => setEditing(p)}
                >
                  <Pencil size={14} /> Goals
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Treatment Rooms"
        icon={<Building2 size={17} color="var(--brand-600)" />}
        actions={
          <button className="btn btn-secondary btn-sm" disabled={!canEdit} onClick={addOperatory}>
            <Plus size={14} /> Add room
          </button>
        }
      >
        {operatories.length === 0 ? (
          <EmptyState icon={<Building2 />} title="No rooms" message="Add a treatment room to schedule into it." />
        ) : (
          <div className="col">
            {operatories.map((op) => (
              <div key={op.id} className="setting-row">
                <div className="grow">
                  <input
                    className="input input-sm"
                    value={op.name}
                    disabled={!canEdit}
                    aria-label="Room name"
                    onChange={(e) => setOperatory(op.id, 'name', e.target.value)}
                  />
                </div>
                <div style={{ width: 110 }}>
                  <input
                    className="input input-sm"
                    value={op.shortName}
                    disabled={!canEdit}
                    aria-label="Short name"
                    onChange={(e) => setOperatory(op.id, 'shortName', e.target.value)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <ProviderGoalsModal
        provider={editing}
        onClose={() => setEditing(null)}
        update={update}
        toast={toast}
      />
    </>
  );
}

function ProviderGoalsModal({
  provider, onClose, update, toast,
}: {
  provider: Provider | null;
  onClose: () => void;
  update: Updater;
  toast: Toaster;
}) {
  const [daily, setDaily] = useState(0);
  const [monthly, setMonthly] = useState(0);
  const [color, setColor] = useState('#0d9488');
  const [seeded, setSeeded] = useState<string | null>(null);

  // Seed local state when a provider is opened.
  if (provider && seeded !== provider.id) {
    setDaily(provider.dailyGoal);
    setMonthly(provider.monthlyGoal);
    setColor(provider.color);
    setSeeded(provider.id);
  }

  const save = () => {
    if (!provider) return;
    update((draft) => {
      const p = draft.providers.find((x) => x.id === provider.id);
      if (p) {
        p.dailyGoal = Math.max(0, Math.round(daily));
        p.monthlyGoal = Math.max(0, Math.round(monthly));
        p.color = color;
      }
    });
    toast('Provider goals updated');
    onClose();
  };

  return (
    <Modal
      open={!!provider}
      onClose={onClose}
      title={provider ? `Edit ${provider.name}` : 'Edit provider'}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save}>
            <Check size={16} /> Save goals
          </button>
        </>
      }
    >
      <div className="grid grid-2">
        <label className="field">
          <span className="label">Daily production goal</span>
          <input
            className="input"
            type="number"
            min={0}
            value={daily}
            onChange={(e) => setDaily(Number(e.target.value))}
          />
        </label>
        <label className="field">
          <span className="label">Monthly production goal</span>
          <input
            className="input"
            type="number"
            min={0}
            value={monthly}
            onChange={(e) => setMonthly(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="field" style={{ marginTop: 14 }}>
        <span className="label">Schedule color</span>
        <div className="row gap-12">
          <ColorSwatch color={color} onChange={setColor} />
          <span className="small mono muted">{color}</span>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// 4. Appointment Types
// ---------------------------------------------------------------------------

function TypesSection({
  canEdit, types, update, toast,
}: {
  canEdit: boolean;
  types: AppointmentType[];
  update: Updater;
  toast: Toaster;
}) {
  const setType = (id: string, patch: Partial<AppointmentType>) => {
    update((draft) => {
      const t = draft.appointmentTypes.find((x) => x.id === id);
      if (t) Object.assign(t, patch);
    });
  };

  const addType = () => {
    update((draft) => {
      draft.appointmentTypes.push({
        id: uid('at'),
        name: 'New Type',
        color: '#0ea5e9',
        defaultDuration: 30,
      });
    });
    toast('Appointment type added');
  };

  return (
    <SectionCard
      title="Appointment Types"
      icon={<CalendarClock size={17} color="var(--brand-600)" />}
      actions={
        <button className="btn btn-secondary btn-sm" disabled={!canEdit} onClick={addType}>
          <Plus size={14} /> Add type
        </button>
      }
    >
      {types.length === 0 ? (
        <EmptyState icon={<CalendarClock />} title="No appointment types" message="Add a type to color-code the schedule." />
      ) : (
        <div className="col">
          {types.map((t) => (
            <div key={t.id} className="setting-row">
              <ColorSwatch
                color={t.color}
                readOnly={!canEdit}
                onChange={(c) => setType(t.id, { color: c })}
              />
              <div className="grow" style={{ minWidth: 0 }}>
                <input
                  className="input input-sm"
                  value={t.name}
                  disabled={!canEdit}
                  aria-label="Type name"
                  onChange={(e) => setType(t.id, { name: e.target.value })}
                />
              </div>
              <label className="row gap-6" style={{ width: 150 }}>
                <input
                  className="input input-sm"
                  type="number"
                  min={5}
                  step={5}
                  value={t.defaultDuration}
                  disabled={!canEdit}
                  aria-label="Default duration"
                  onChange={(e) => setType(t.id, { defaultDuration: clampInt(e.target.value, 5, 480, 30) })}
                />
                <span className="small muted">min</span>
              </label>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------
// 5. Data & Backup
// ---------------------------------------------------------------------------

function DataSection({
  dataPath, platform, version, canEdit, backup, restore, resetToSeed, toast,
}: {
  dataPath: string;
  platform: string;
  version: string;
  canEdit: boolean;
  backup: () => Promise<{ ok: boolean; canceled?: boolean }>;
  restore: () => Promise<{ ok: boolean; canceled?: boolean; error?: string }>;
  resetToSeed: () => void;
  toast: Toaster;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);

  const doBackup = async () => {
    setBusy(true);
    const r = await backup();
    setBusy(false);
    if (r.ok) toast('Backup saved');
    else if (!r.canceled) toast('Backup failed', 'error');
  };

  const doRestore = async () => {
    setBusy(true);
    const r = await restore();
    setBusy(false);
    if (r.ok) toast('Practice data restored');
    else if (r.error) toast(`Restore failed: ${r.error}`, 'error');
  };

  const doReset = () => {
    resetToSeed();
    setConfirmReset(false);
    toast('Demo data restored');
  };

  return (
    <>
      <SectionCard title="Local Storage" icon={<HardDrive size={17} color="var(--brand-600)" />}>
        <div className="data-path">
          <div className="dp-ico"><HardDrive /></div>
          <div className="col gap-4" style={{ minWidth: 0 }}>
            <span className="semibold small">Everything is stored locally on this computer</span>
            <span className="small muted">
              Mock Dental keeps all practice data in a single file on this device and works
              fully offline — no internet connection or cloud account is required.
            </span>
            <dl className="kv" style={{ marginTop: 8 }}>
              <dt>Data location</dt>
              <dd className="mono small">{dataPath}</dd>
              <dt>Platform</dt>
              <dd className="small">{platform}</dd>
              <dt>App version</dt>
              <dd className="small">{version}</dd>
            </dl>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Backup & Restore" icon={<DatabaseBackup size={17} color="var(--brand-600)" />}>
        <div className="col gap-12">
          <div className="row between gap-12">
            <div className="grow">
              <div className="semibold small">Backup practice data</div>
              <div className="tiny muted">Export the entire database to a JSON file you control.</div>
            </div>
            <button className="btn btn-secondary" disabled={busy} onClick={doBackup}>
              <Download size={16} /> Backup
            </button>
          </div>
          <div className="divider" style={{ margin: '4px 0' }} />
          <div className="row between gap-12">
            <div className="grow">
              <div className="semibold small">Restore from backup</div>
              <div className="tiny muted">Replace all current data with a previously saved backup file.</div>
            </div>
            <button className="btn btn-secondary" disabled={busy} onClick={doRestore}>
              <Upload size={16} /> Restore
            </button>
          </div>
          <div className="divider" style={{ margin: '4px 0' }} />
          <div className="row between gap-12">
            <div className="grow">
              <div className="semibold small">Reset to demo data</div>
              <div className="tiny muted">Discard all changes and reload the original sample practice.</div>
            </div>
            <button
              className="btn btn-danger"
              disabled={!canEdit || busy}
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw size={16} /> Reset
            </button>
          </div>
        </div>
      </SectionCard>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset to demo data?"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
            <button className="btn btn-danger" onClick={doReset}>
              <RotateCcw size={16} /> Reset everything
            </button>
          </>
        }
      >
        <p className="small muted">
          This permanently discards all current patients, appointments, notes, and settings on
          this computer and reloads the original demo dataset. Consider taking a backup first.
          This cannot be undone.
        </p>
      </Modal>
    </>
  );
}

// ---------------------------------------------------------------------------
// 6. About
// ---------------------------------------------------------------------------

function AboutSection({ version }: { version: string }) {
  const built = [
    'Dashboard', 'Scheduling', 'Patient Records', 'Clinical Charting',
    'Reporting & Analytics', 'Inventory',
  ];
  const soon = [
    'Billing & Payments', 'Insurance', 'Communication', 'Staff & HR',
    'Compliance', 'Multi-location',
  ];

  return (
    <>
      <SectionCard title="About Mock Dental" icon={<Info size={17} color="var(--brand-600)" />}>
        <div className="row gap-12" style={{ marginBottom: 12 }}>
          <div className="dp-ico" style={{ width: 44, height: 44 }}>
            <Sparkles />
          </div>
          <div className="col">
            <span className="big bold">Mock Dental</span>
            <span className="small muted">Offline-first dental practice management · v{version}</span>
          </div>
        </div>
        <p className="small muted">
          Mock Dental is a demonstration practice management suite built with Electron, React,
          and TypeScript. It runs entirely on this computer with no servers or internet
          dependency, and supports clinics worldwide through configurable currency and locale.
        </p>
      </SectionCard>

      <SectionCard title="Modules" icon={<Check size={17} color="var(--brand-600)" />}>
        <div className="grid grid-2">
          <div className="col gap-8">
            <span className="eyebrow">Fully built</span>
            {built.map((m) => (
              <div key={m} className="row gap-8 small">
                <Check size={15} color="var(--success)" /> {m}
              </div>
            ))}
          </div>
          <div className="col gap-8">
            <span className="eyebrow">Coming soon</span>
            {soon.map((m) => (
              <div key={m} className="row between small">
                <span className="muted">{m}</span>
                <Badge variant="neutral">Planned</Badge>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>
    </>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ColorSwatch({
  color, onChange, readOnly = false,
}: {
  color: string;
  onChange: (color: string) => void;
  readOnly?: boolean;
}) {
  return (
    <span className={`swatch${readOnly ? ' readonly' : ''}`} style={{ background: color }} title={color}>
      {!readOnly && (
        <input
          type="color"
          value={normalizeHex(color)}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Pick color"
        />
      )}
    </span>
  );
}

/** The native color input only accepts #rrggbb; coerce anything else. */
function normalizeHex(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#0d9488';
}

function clampInt(raw: string, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** "48h before" or "2 days before" style label for a reminder offset. */
function formatHours(hours: number): string {
  if (hours % 24 === 0 && hours >= 24) {
    const d = hours / 24;
    return `${d} ${d === 1 ? 'day' : 'days'} before`;
  }
  return `${hours}h before`;
}
