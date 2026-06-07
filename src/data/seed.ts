/**
 * Deterministic demo-data generator.
 *
 * Rather than hand-listing hundreds of records, we generate a realistic
 * practice from a fixed RNG seed. Date-based data (schedule, ledger) is
 * anchored to "today" so the calendar and reports always look current on
 * first run. Everything here is synthetic — no real patient information.
 */

import type {
  Appointment,
  AppointmentType,
  BookingRequest,
  ClinicalNote,
  Database,
  Equipment,
  ImageRecord,
  InventoryItem,
  Patient,
  PerioExam,
  PerioToothData,
  PatientForm,
  ProcedureCode,
  Provider,
  PurchaseOrder,
  ReportTemplate,
  Supplier,
  ToothCondition,
  ToothConditionType,
  Transaction,
  TreatmentPlan,
  User,
  WaitlistEntry,
} from '@/types';
import { addDays, addMonths, parseISO, toISODate, todayISO } from '@/utils/dates';
import { uid } from '@/utils/id';

/** mulberry32 — tiny seeded PRNG for reproducible demo data. */
function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = makeRng(20260607);
const rand = (min: number, max: number) => min + rng() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));
const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
const chance = (p: number) => rng() < p;
function sample<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  return out;
}

// ---------------------------------------------------------------------------
// Static reference data
// ---------------------------------------------------------------------------

const PROVIDER_COLORS = ['#0d9488', '#6366f1', '#0ea5e9', '#8b5cf6', '#f59e0b'];

const FIRST_NAMES = [
  'Amara', 'Liam', 'Sofia', 'Noah', 'Aisha', 'Mateo', 'Priya', 'Lucas', 'Fatima',
  'Diego', 'Mei', 'Omar', 'Elena', 'Kwame', 'Yara', 'Hiro', 'Nadia', 'Carlos',
  'Leila', 'Tomas', 'Ines', 'Samuel', 'Zara', 'Daniel', 'Maya', 'Ethan', 'Sana',
  'Gabriel', 'Anika', 'Marcus', 'Ruth', 'Idris', 'Camila', 'Felix', 'Nia',
  'Rosa', 'Habib', 'Talia', 'Victor', 'Amina', 'Joseph', 'Lina', 'Andre',
  'Grace', 'Hassan', 'Beatriz', 'Kofi', 'Sara', 'Pedro', 'Mira',
];
const LAST_NAMES = [
  'Okafor', 'Mensah', 'Santos', 'Nguyen', 'Hassan', 'Garcia', 'Patel', 'Silva',
  'Khan', 'Mwangi', 'Reyes', 'Diallo', 'Costa', 'Ahmed', 'Lopez', 'Banda',
  'Rossi', 'Haddad', 'Mendez', 'Sharma', 'Owusu', 'Castro', 'Farah', 'Cruz',
  'Adeyemi', 'Morales', 'Dube', 'Ortiz', 'Bello', 'Flores', 'Tadesse', 'Ramos',
];
const CARRIERS = [
  'Delta Dental', 'MetLife', 'Cigna Dental', 'Aetna', 'Guardian', 'Humana',
];
const REFERRAL = [
  'Google Search', 'Existing Patient', 'Insurance Directory', 'Walk-in',
  'Community Clinic', 'Social Media', 'Local Pharmacy',
];
const ALLERGIES = ['Penicillin', 'Latex', 'Codeine', 'Sulfa', 'Aspirin', 'Local anesthetic'];
const MEDS = ['Lisinopril', 'Metformin', 'Atorvastatin', 'Amlodipine', 'Levothyroxine', 'Albuterol'];
const CONDITIONS = ['Hypertension', 'Type 2 Diabetes', 'Asthma', 'Pregnancy', 'Heart murmur', 'GERD'];
const ALERTS = ['Premedication required', 'Latex allergy', 'Anxious patient', 'Hard of hearing', 'Prefers morning'];
const STREETS = ['Market St', 'Acacia Rd', 'Riverside Ave', 'Unity Lane', 'Palm Crescent', 'Station Rd', 'Hilltop Way'];

const CDT: ProcedureCode[] = [
  { code: 'D0120', description: 'Periodic oral evaluation', category: 'Diagnostic', tier: 'preventive', fee: 55, defaultDuration: 20 },
  { code: 'D0150', description: 'Comprehensive oral evaluation', category: 'Diagnostic', tier: 'preventive', fee: 95, defaultDuration: 40 },
  { code: 'D0210', description: 'Intraoral radiographs — full series', category: 'Diagnostic', tier: 'preventive', fee: 140, defaultDuration: 30 },
  { code: 'D0274', description: 'Bitewings — four films', category: 'Diagnostic', tier: 'preventive', fee: 70, defaultDuration: 15 },
  { code: 'D0330', description: 'Panoramic radiograph', category: 'Diagnostic', tier: 'preventive', fee: 120, defaultDuration: 20 },
  { code: 'D1110', description: 'Prophylaxis — adult', category: 'Preventive', tier: 'preventive', fee: 105, defaultDuration: 50 },
  { code: 'D1120', description: 'Prophylaxis — child', category: 'Preventive', tier: 'preventive', fee: 80, defaultDuration: 40 },
  { code: 'D1206', description: 'Topical fluoride varnish', category: 'Preventive', tier: 'preventive', fee: 45, defaultDuration: 10 },
  { code: 'D1351', description: 'Sealant — per tooth', category: 'Preventive', tier: 'preventive', fee: 60, defaultDuration: 15 },
  { code: 'D2140', description: 'Amalgam — one surface', category: 'Restorative', tier: 'basic', fee: 165, defaultDuration: 40 },
  { code: 'D2330', description: 'Resin composite — one surface, anterior', category: 'Restorative', tier: 'basic', fee: 185, defaultDuration: 45 },
  { code: 'D2391', description: 'Resin composite — one surface, posterior', category: 'Restorative', tier: 'basic', fee: 210, defaultDuration: 50 },
  { code: 'D2392', description: 'Resin composite — two surfaces, posterior', category: 'Restorative', tier: 'basic', fee: 260, defaultDuration: 60 },
  { code: 'D2740', description: 'Crown — porcelain/ceramic', category: 'Prosthodontics', tier: 'major', fee: 1150, defaultDuration: 90 },
  { code: 'D2750', description: 'Crown — porcelain fused to metal', category: 'Prosthodontics', tier: 'major', fee: 1050, defaultDuration: 90 },
  { code: 'D2950', description: 'Core buildup, including pins', category: 'Restorative', tier: 'major', fee: 240, defaultDuration: 40 },
  { code: 'D3220', description: 'Therapeutic pulpotomy', category: 'Endodontics', tier: 'basic', fee: 210, defaultDuration: 50 },
  { code: 'D3310', description: 'Root canal — anterior', category: 'Endodontics', tier: 'major', fee: 750, defaultDuration: 90 },
  { code: 'D3330', description: 'Root canal — molar', category: 'Endodontics', tier: 'major', fee: 1100, defaultDuration: 120 },
  { code: 'D4341', description: 'Scaling & root planing — per quadrant', category: 'Periodontics', tier: 'basic', fee: 240, defaultDuration: 60 },
  { code: 'D4910', description: 'Periodontal maintenance', category: 'Periodontics', tier: 'basic', fee: 135, defaultDuration: 50 },
  { code: 'D5110', description: 'Complete denture — maxillary', category: 'Prosthodontics', tier: 'major', fee: 1450, defaultDuration: 90 },
  { code: 'D6010', description: 'Implant — endosteal', category: 'Oral Surgery', tier: 'major', fee: 1900, defaultDuration: 120 },
  { code: 'D7140', description: 'Extraction — erupted tooth', category: 'Oral Surgery', tier: 'basic', fee: 185, defaultDuration: 40 },
  { code: 'D7210', description: 'Surgical extraction — erupted tooth', category: 'Oral Surgery', tier: 'major', fee: 320, defaultDuration: 60 },
  { code: 'D7240', description: 'Removal of impacted tooth — full bony', category: 'Oral Surgery', tier: 'major', fee: 460, defaultDuration: 75 },
  { code: 'D9110', description: 'Palliative treatment — dental pain', category: 'Other', tier: 'basic', fee: 95, defaultDuration: 30 },
  { code: 'D9230', description: 'Nitrous oxide analgesia', category: 'Other', tier: 'basic', fee: 65, defaultDuration: 15 },
];

const procByCode = Object.fromEntries(CDT.map((p) => [p.code, p]));

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

function buildUsers(): User[] {
  return [
    { id: 'u_admin', name: 'Grace Okonkwo', role: 'admin', title: 'Practice Administrator', initials: 'GO', color: '#0d9488', pin: '0000' },
    { id: 'u_doc1', name: 'Dr. Amara Bello', role: 'doctor', title: 'Dentist', initials: 'AB', color: '#6366f1', pin: '1111' },
    { id: 'u_doc2', name: 'Dr. Idris Khan', role: 'doctor', title: 'Dentist', initials: 'IK', color: '#0ea5e9', pin: '2222' },
    { id: 'u_front', name: 'Lina Mendez', role: 'frontdesk', title: 'Front Desk Coordinator', initials: 'LM', color: '#f59e0b', pin: '3333' },
    { id: 'u_hyg', name: 'Talia Owusu, RDH', role: 'hygienist', title: 'Dental Hygienist', initials: 'TO', color: '#8b5cf6', pin: '4444' },
  ];
}

function buildProviders(): Provider[] {
  return [
    { id: 'p_doc1', name: 'Dr. Amara Bello', type: 'doctor', color: PROVIDER_COLORS[1], dailyGoal: 3200, monthlyGoal: 64000 },
    { id: 'p_doc2', name: 'Dr. Idris Khan', type: 'doctor', color: PROVIDER_COLORS[2], dailyGoal: 2800, monthlyGoal: 56000 },
    { id: 'p_hyg1', name: 'Talia Owusu, RDH', type: 'hygienist', color: PROVIDER_COLORS[3], dailyGoal: 1100, monthlyGoal: 22000 },
    { id: 'p_hyg2', name: 'Samuel Adeyemi, RDH', type: 'hygienist', color: PROVIDER_COLORS[4], dailyGoal: 1000, monthlyGoal: 20000 },
  ];
}

const OPERATORIES = [
  { id: 'op1', name: 'Operatory 1', shortName: 'OP-1' },
  { id: 'op2', name: 'Operatory 2', shortName: 'OP-2' },
  { id: 'op3', name: 'Operatory 3', shortName: 'OP-3' },
  { id: 'op4', name: 'Hygiene 1', shortName: 'HY-1' },
  { id: 'op5', name: 'Hygiene 2', shortName: 'HY-2' },
];

const APPT_TYPES: AppointmentType[] = [
  { id: 'at_new', name: 'New Patient Exam', color: '#6366f1', defaultDuration: 60 },
  { id: 'at_hyg', name: 'Hygiene / Recall', color: '#0ea5e9', defaultDuration: 50 },
  { id: 'at_rest', name: 'Restorative', color: '#0d9488', defaultDuration: 60 },
  { id: 'at_crown', name: 'Crown & Bridge', color: '#8b5cf6', defaultDuration: 90 },
  { id: 'at_endo', name: 'Endodontics', color: '#f43f5e', defaultDuration: 90 },
  { id: 'at_surg', name: 'Oral Surgery', color: '#f59e0b', defaultDuration: 60 },
  { id: 'at_perio', name: 'Periodontal', color: '#10b981', defaultDuration: 60 },
  { id: 'at_emerg', name: 'Emergency', color: '#dc2626', defaultDuration: 30 },
];

const TYPE_PROCEDURES: Record<string, string[]> = {
  at_new: ['D0150', 'D0210', 'D1110'],
  at_hyg: ['D0120', 'D1110', 'D1206'],
  at_rest: ['D2391', 'D2392'],
  at_crown: ['D2740', 'D2950'],
  at_endo: ['D3330'],
  at_surg: ['D7140'],
  at_perio: ['D4341', 'D4910'],
  at_emerg: ['D9110', 'D0120'],
};

function buildPatients(count: number): Patient[] {
  const patients: Patient[] = [];
  const providerIds = ['p_doc1', 'p_doc2'];
  for (let i = 0; i < count; i++) {
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length];
    const lastName = pick(LAST_NAMES);
    const age = randInt(6, 78);
    const birthYear = new Date().getFullYear() - age;
    const dob = toISODate(new Date(birthYear, randInt(0, 11), randInt(1, 28)));
    const hasInsurance = chance(0.72);
    const carrier = pick(CARRIERS);
    const interval = pick([6, 6, 6, 4, 12]) as RecallInterval;
    const lastVisitDays = randInt(10, 400);
    const lastVisit = addDays(todayISO(), -lastVisitDays);
    patients.push({
      id: `pat_${String(i + 1).padStart(3, '0')}`,
      firstName,
      lastName,
      preferredName: chance(0.15) ? firstName : undefined,
      dob,
      gender: pick(['M', 'F', 'F', 'M', 'Other']) as Patient['gender'],
      phone: `+1 (555) ${randInt(200, 989)}-${String(randInt(1000, 9999))}`,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`,
      address: `${randInt(1, 480)} ${pick(STREETS)}, Riverside`,
      avatarColor: pick(['#0d9488', '#6366f1', '#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#f43f5e', '#06b6d4']),
      status: lastVisitDays > 540 ? 'inactive' : 'active',
      balance: chance(0.45) ? Math.round(rand(0, 1400)) : 0,
      insurance: hasInsurance
        ? {
            carrier,
            memberId: `${carrier.slice(0, 3).toUpperCase()}${randInt(100000, 999999)}`,
            groupNumber: `GRP-${randInt(1000, 9999)}`,
            planName: pick(['PPO', 'DHMO', 'Premier PPO', 'Value Plan']),
            annualMax: pick([1000, 1500, 1500, 2000]),
            deductible: pick([50, 50, 75, 100]),
            deductibleMet: chance(0.5) ? pick([0, 25, 50]) : 0,
            benefitsUsed: Math.round(rand(0, 900)),
            coverage: { preventive: 100, basic: 80, major: 50 },
            renewalMonth: 1,
          }
        : null,
      alerts: chance(0.25) ? sample(ALERTS, randInt(1, 2)) : [],
      allergies: chance(0.3) ? sample(ALLERGIES, randInt(1, 2)) : [],
      medications: chance(0.4) ? sample(MEDS, randInt(1, 2)) : [],
      medicalConditions: chance(0.35) ? sample(CONDITIONS, randInt(1, 2)) : [],
      emergencyContact: {
        name: `${pick(FIRST_NAMES)} ${lastName}`,
        relationship: pick(['Spouse', 'Parent', 'Sibling', 'Friend', 'Child']),
        phone: `+1 (555) ${randInt(200, 989)}-${String(randInt(1000, 9999))}`,
      },
      preferredProviderId: pick(providerIds),
      referralSource: pick(REFERRAL),
      recall: {
        intervalMonths: interval,
        type: interval === 4 ? 'Perio Maintenance' : 'Prophy',
        lastVisit,
        nextDue: addMonths(lastVisit, interval),
      },
      comfortPreferences: chance(0.2) ? pick(['Prefers nitrous', 'Likes calm music', 'Blanket appreciated', 'Numbing gel before injection']) : undefined,
      lastVisit,
      createdAt: addDays(todayISO(), -randInt(30, 1500)),
    });
  }
  return patients;
}

type RecallInterval = 4 | 6 | 12;

// Odontogram conditions for a subset of patients.
function buildToothConditions(patients: Patient[]): ToothCondition[] {
  const out: ToothCondition[] = [];
  const existingTypes: ToothConditionType[] = ['filling', 'crown', 'rootcanal', 'implant', 'veneer', 'sealant'];
  for (const p of patients) {
    if (chance(0.2)) continue; // some patients have pristine charts
    const nConditions = randInt(1, 7);
    const usedTeeth = new Set<number>();
    for (let i = 0; i < nConditions; i++) {
      let tooth = randInt(1, 32);
      let guard = 0;
      while (usedTeeth.has(tooth) && guard++ < 5) tooth = randInt(1, 32);
      usedTeeth.add(tooth);
      const isPlanned = chance(0.3);
      const type: ToothConditionType = isPlanned
        ? pick(['caries', 'caries', 'crown', 'extraction', 'watch'])
        : pick(existingTypes);
      out.push({
        id: uid('tc'),
        patientId: p.id,
        tooth,
        type,
        surfaces: ['filling', 'caries'].includes(type) ? sample(['M', 'O', 'D', 'B', 'L'], randInt(1, 3)) : [],
        status: isPlanned ? 'planned' : 'existing',
        date: addDays(p.lastVisit ?? todayISO(), -randInt(0, 600)),
        providerId: p.preferredProviderId,
      });
    }
    // A couple of missing teeth (wisdom teeth) for some adults.
    if (chance(0.3)) {
      for (const t of sample([1, 16, 17, 32], randInt(1, 2))) {
        out.push({ id: uid('tc'), patientId: p.id, tooth: t, type: 'missing', surfaces: [], status: 'existing', date: p.createdAt });
      }
    }
  }
  return out;
}

function buildPerioExam(patient: Patient): PerioExam {
  const teeth: Record<number, PerioToothData> = {};
  let high = 0;
  for (let t = 1; t <= 32; t++) {
    if ([1, 16, 17, 32].includes(t) && chance(0.5)) continue;
    const base = randInt(1, 3);
    const pocketDepth = Array.from({ length: 6 }, () => {
      const v = base + (chance(0.18) ? randInt(1, 4) : 0);
      if (v >= 5) high++;
      return v;
    });
    teeth[t] = {
      pocketDepth,
      bleeding: pocketDepth.map((d) => d >= 4 && chance(0.5)),
      recession: pocketDepth.map(() => (chance(0.2) ? randInt(1, 2) : 0)),
      mobility: chance(0.12) ? randInt(1, 2) : 0,
      furcation: chance(0.08) ? 1 : 0,
    };
  }
  return {
    id: uid('perio'),
    patientId: patient.id,
    providerId: 'p_hyg1',
    date: addDays(patient.lastVisit ?? todayISO(), -randInt(0, 30)),
    teeth,
    riskClass: high > 16 ? 'High' : high > 6 ? 'Moderate' : 'Low',
    note: 'Generalized probing completed. Reinforced home care and interdental cleaning.',
  };
}

function buildClinicalNote(patient: Patient, provider: string): ClinicalNote {
  const tmpl = pick(['Recall / Prophy', 'Composite Restoration', 'Crown Prep', 'Limited Exam', 'Extraction']);
  const signed = chance(0.85);
  const date = addDays(patient.lastVisit ?? todayISO(), -randInt(0, 60));
  return {
    id: uid('note'),
    patientId: patient.id,
    providerId: provider,
    date,
    template: tmpl,
    subjective: 'Patient presents for ' + tmpl.toLowerCase() + '. No new complaints reported. Reviewed and updated medical history.',
    objective: 'Vitals within normal limits. Soft tissues WNL. ' + (tmpl.includes('Composite') ? 'Caries noted #19 occlusal.' : 'Oral hygiene fair.'),
    assessment: tmpl.includes('Crown') ? 'Fractured cusp #14, indicated for full coverage.' : tmpl.includes('Composite') ? 'Dental caries, #19-O.' : 'Healthy dentition, routine maintenance.',
    plan: tmpl.includes('Composite') ? 'Completed D2391 #19-O under local anesthesia. Post-op instructions given.' : 'Continue 6-month recall. Reappoint as needed.',
    codes: tmpl.includes('Composite') ? ['D2391'] : tmpl.includes('Crown') ? ['D2740', 'D2950'] : ['D0120', 'D1110'],
    signed,
    signedBy: signed ? provider : undefined,
    signedAt: signed ? date : undefined,
  };
}

function buildForms(patients: Patient[]): PatientForm[] {
  const out: PatientForm[] = [];
  const defs: Array<{ name: string; type: PatientForm['type'] }> = [
    { name: 'Medical History', type: 'health-history' },
    { name: 'HIPAA Privacy Acknowledgement', type: 'hipaa' },
    { name: 'Consent for Treatment', type: 'consent' },
    { name: 'Financial Policy', type: 'financial' },
  ];
  for (const p of patients) {
    for (const d of defs) {
      if (chance(0.2) && d.type !== 'hipaa') continue;
      const completed = chance(0.78);
      const sentAt = addDays(p.lastVisit ?? todayISO(), -randInt(1, 60));
      out.push({
        id: uid('form'),
        patientId: p.id,
        name: d.name,
        type: d.type,
        status: completed ? 'completed' : chance(0.5) ? 'sent' : 'pending',
        sentAt,
        completedAt: completed ? sentAt : undefined,
        signature: completed ? `${p.firstName} ${p.lastName}` : undefined,
      });
    }
  }
  return out;
}

function buildImages(patients: Patient[]): ImageRecord[] {
  const out: ImageRecord[] = [];
  const types: ImageRecord['type'][] = ['bitewing', 'periapical', 'pano', 'fmx', 'photo'];
  for (const p of patients) {
    if (chance(0.45)) continue;
    const n = randInt(1, 4);
    for (let i = 0; i < n; i++) {
      const type = pick(types);
      out.push({
        id: uid('img'),
        patientId: p.id,
        date: addDays(p.lastVisit ?? todayISO(), -randInt(0, 300)),
        type,
        label: type === 'bitewing' ? 'Bitewing — Right Posterior' : type === 'pano' ? 'Panoramic' : type === 'fmx' ? 'Full Mouth Series' : type === 'photo' ? 'Intraoral Photo' : 'Periapical #' + randInt(1, 32),
        tooth: type === 'periapical' ? randInt(1, 32) : undefined,
        providerId: p.preferredProviderId,
        seed: randInt(1, 99999),
        annotations: [],
        brightness: 100,
        contrast: 100,
      });
    }
  }
  return out;
}

// Treatment plans, with a mix of statuses to drive case-acceptance + unscheduled reports.
function buildTreatmentPlans(patients: Patient[]): TreatmentPlan[] {
  const out: TreatmentPlan[] = [];
  for (const p of patients) {
    if (chance(0.5)) continue;
    const provider = p.preferredProviderId;
    const planStatus = pick(['proposed', 'accepted', 'accepted', 'in-progress', 'completed', 'rejected']) as TreatmentPlan['status'];
    const phaseCount = randInt(1, 3);
    const phases: TreatmentPlan['phases'] = [];
    for (let ph = 0; ph < phaseCount; ph++) {
      const items: PlanItem[] = [];
      const itemCount = randInt(1, 3);
      for (let it = 0; it < itemCount; it++) {
        const proc = pick(CDT.filter((c) => c.tier !== 'preventive'));
        const cov = proc.tier === 'major' ? 0.5 : 0.8;
        const insEst = p.insurance ? Math.round(proc.fee * cov) : 0;
        let itemStatus = planStatus === 'completed' ? 'completed' : planStatus === 'rejected' ? 'rejected' : pick(['proposed', 'accepted', 'accepted', 'scheduled', 'in-progress']);
        if (planStatus === 'proposed') itemStatus = 'proposed';
        const accepted = ['accepted', 'scheduled', 'in-progress', 'completed'].includes(itemStatus);
        items.push({
          id: uid('pli'),
          code: proc.code,
          description: proc.description,
          tooth: ['Restorative', 'Endodontics', 'Prosthodontics', 'Oral Surgery'].includes(proc.category) ? randInt(2, 31) : undefined,
          surfaces: proc.category === 'Restorative' ? sample(['M', 'O', 'D'], randInt(1, 2)) : undefined,
          fee: proc.fee,
          insuranceEstimate: insEst,
          patientPortion: proc.fee - insEst,
          status: itemStatus as PlanItem['status'],
          assignedProviderId: proc.category === 'Periodontics' ? 'p_hyg1' : provider,
          acceptedDate: accepted ? addDays(todayISO(), -randInt(5, 110)) : undefined,
          scheduledDate: itemStatus === 'scheduled' ? addDays(todayISO(), randInt(1, 20)) : undefined,
        });
      }
      phases.push({ id: uid('ph'), name: ph === 0 ? 'Phase 1 — Disease Control' : ph === 1 ? 'Phase 2 — Restorative' : 'Phase 3 — Maintenance', priority: ph + 1, items });
    }
    out.push({
      id: uid('tp'),
      patientId: p.id,
      providerId: provider,
      name: pick(['Comprehensive Care Plan', 'Restorative Plan', 'Phased Treatment Plan']),
      createdAt: addDays(todayISO(), -randInt(5, 120)),
      status: planStatus,
      phases,
      note: 'Discussed options, sequencing, and estimated patient portion with patient.',
    });
  }
  return out;
}

// PlanItem type import alias (used above)
type PlanItem = TreatmentPlan['phases'][number]['items'][number];

// Appointments across a two-week-ish window centred on today.
function buildAppointments(patients: Patient[]): Appointment[] {
  const out: Appointment[] = [];
  const today = todayISO();
  const activePatients = patients.filter((p) => p.status === 'active');
  const docOps = [
    { provider: 'p_doc1', op: 'op1' },
    { provider: 'p_doc1', op: 'op2' },
    { provider: 'p_doc2', op: 'op3' },
    { provider: 'p_hyg1', op: 'op4' },
    { provider: 'p_hyg2', op: 'op5' },
  ];

  for (let dayOffset = -3; dayOffset <= 12; dayOffset++) {
    const date = addDays(today, dayOffset);
    const dow = parseISO(date).getDay();
    const isPast = dayOffset < 0;
    const isToday = dayOffset === 0;
    // Closed on Sundays — but always populate the current day so the demo
    // never opens to an empty schedule, whatever weekday it is launched on.
    if (dow === 0 && !isToday) continue;
    const saturday = dow === 6 && !isToday;

    for (const { provider, op } of docOps) {
      if (saturday && provider === 'p_doc2') continue; // lighter Saturday
      let cursor = 8 * 60; // 8:00 AM
      const endOfDay = saturday ? 13 * 60 : 17 * 60;
      // Provider lunch block.
      const lunchStart = 12 * 60 + (provider === 'p_doc2' ? 30 : 0);

      while (cursor < endOfDay) {
        if (cursor >= lunchStart && cursor < lunchStart + 60) {
          out.push({
            id: uid('apt'), patientId: null, providerId: provider, operatoryId: op,
            date, start: lunchStart, duration: 60, typeId: 'at_hyg', status: 'scheduled',
            reason: 'Lunch', reminderStatus: 'none', production: 0, procedures: [],
            isBlock: true, blockLabel: 'Lunch', createdAt: today,
          });
          cursor = lunchStart + 60;
          continue;
        }
        // ~78% of slots are filled.
        const isHyg = provider.startsWith('p_hyg');
        const fillProb = isPast ? 0.85 : isToday ? 0.82 : 0.6;
        if (!chance(fillProb)) {
          cursor += 30;
          continue;
        }
        const type = isHyg ? pick([APPT_TYPES[1], APPT_TYPES[1], APPT_TYPES[6]]) : pick(APPT_TYPES);
        const duration = type.defaultDuration;
        if (cursor + duration > endOfDay) break;
        const patient = pick(activePatients);
        const procedures = TYPE_PROCEDURES[type.id] ?? ['D0120'];
        const production = procedures.reduce((s, c) => s + (procByCode[c]?.fee ?? 0), 0);

        let status: Appointment['status'];
        if (isPast) status = chance(0.07) ? (chance(0.5) ? 'noshow' : 'cancelled') : 'completed';
        else if (isToday) status = cursor < 12 * 60 ? (chance(0.7) ? 'completed' : 'arrived') : pick(['confirmed', 'confirmed', 'scheduled']);
        else status = chance(0.55) ? 'confirmed' : 'scheduled';

        out.push({
          id: uid('apt'),
          patientId: patient.id,
          providerId: provider,
          operatoryId: op,
          date,
          start: cursor,
          duration,
          typeId: type.id,
          status,
          reason: type.name,
          reminderStatus: status === 'confirmed' ? 'confirmed' : isPast || isToday || chance(0.6) ? 'sent' : 'none',
          production: status === 'cancelled' || status === 'noshow' ? 0 : production,
          procedures,
          noShowRisk: !isPast ? randInt(5, 92) : undefined,
          createdAt: addDays(date, -randInt(2, 30)),
        });
        cursor += duration + (chance(0.3) ? 10 : 0);
      }
    }
  }
  return out;
}

// Financial ledger for the Reporting module (production, collections, AR aging).
function buildTransactions(patients: Patient[], appointments: Appointment[]): Transaction[] {
  const out: Transaction[] = [];
  const today = todayISO();
  const providers = ['p_doc1', 'p_doc2', 'p_hyg1', 'p_hyg2'];

  // Production from completed appointments in our window.
  for (const a of appointments) {
    if (a.status !== 'completed' || !a.patientId) continue;
    for (const code of a.procedures) {
      const proc = procByCode[code];
      if (!proc) continue;
      out.push({
        id: uid('txn'), patientId: a.patientId, providerId: a.providerId, date: a.date,
        type: 'production', amount: proc.fee, procedureCode: code, category: proc.category,
        agingDate: a.date, outstanding: 0,
      });
    }
  }

  // Historical ledger for the last ~120 days to give trends depth.
  for (let d = 120; d >= 4; d--) {
    const date = addDays(today, -d);
    const dow = parseISO(date).getDay();
    if (dow === 0) continue;
    for (const provider of providers) {
      const rows = randInt(2, 5);
      for (let i = 0; i < rows; i++) {
        const proc = pick(CDT);
        const patient = pick(patients);
        const outstanding = chance(0.2) ? proc.fee * pick([0.3, 0.5, 1]) : 0;
        out.push({
          id: uid('txn'), patientId: patient.id, providerId: provider, date,
          type: 'production', amount: proc.fee, procedureCode: proc.code, category: proc.category,
          agingDate: date, outstanding: Math.round(outstanding),
        });
        // Corresponding collections (most production gets paid, split payer).
        const collected = proc.fee - outstanding;
        if (collected > 0) {
          const insShare = patient.insurance ? collected * rand(0.4, 0.7) : 0;
          if (insShare > 0)
            out.push({ id: uid('txn'), patientId: patient.id, providerId: provider, date: addDays(date, randInt(2, 18)), type: 'insurance-payment', amount: -Math.round(insShare), payer: 'insurance' });
          out.push({ id: uid('txn'), patientId: patient.id, providerId: provider, date: addDays(date, randInt(0, 10)), type: 'patient-payment', amount: -Math.round(collected - insShare), payer: 'patient' });
        }
        if (chance(0.05)) out.push({ id: uid('txn'), patientId: patient.id, providerId: provider, date, type: 'writeoff', amount: -Math.round(proc.fee * 0.15), note: 'Contractual adjustment' });
      }
    }
  }
  return out;
}

function buildWaitlist(patients: Patient[]): WaitlistEntry[] {
  return sample(patients, 7).map((p) => ({
    id: uid('wl'),
    patientId: p.id,
    reason: pick(['Crown seat', 'Filling', 'Hygiene', 'Consultation', 'Emergency follow-up']),
    preferredDays: sample(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], randInt(1, 3)),
    preferredTime: pick(['am', 'pm', 'any']) as WaitlistEntry['preferredTime'],
    priority: pick(['high', 'normal', 'normal', 'low']) as WaitlistEntry['priority'],
    providerId: p.preferredProviderId,
    note: chance(0.4) ? 'Flexible — can come in on short notice.' : undefined,
    createdAt: addDays(todayISO(), -randInt(1, 20)),
  }));
}

function buildBookingRequests(patients: Patient[]): BookingRequest[] {
  const out: BookingRequest[] = [];
  for (let i = 0; i < 5; i++) {
    const isNew = chance(0.5);
    const p = isNew ? null : pick(patients);
    out.push({
      id: uid('br'),
      name: isNew ? `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}` : `${p!.firstName} ${p!.lastName}`,
      patientId: p?.id,
      phone: `+1 (555) ${randInt(200, 989)}-${String(randInt(1000, 9999))}`,
      email: 'requester@example.com',
      reason: pick(['Toothache', 'Cleaning', 'New patient exam', 'Broken filling', 'Whitening consult']),
      requestedDate: addDays(todayISO(), randInt(1, 10)),
      requestedTime: pick(['am', 'pm', 'any']) as BookingRequest['requestedTime'],
      isNewPatient: isNew,
      status: 'pending',
      createdAt: addDays(todayISO(), -randInt(0, 3)),
    });
  }
  return out;
}

const SUPPLIERS: Supplier[] = [
  { id: 'sup1', name: 'Henry Schein', accountNumber: 'HS-48201', phone: '+1 (800) 472-4346', email: 'orders@schein.example', categories: ['Restorative', 'Disposables', 'Instruments'] },
  { id: 'sup2', name: 'Patterson Dental', accountNumber: 'PD-90112', phone: '+1 (800) 873-7683', email: 'orders@patterson.example', categories: ['Equipment', 'Anesthetics', 'Disposables'] },
  { id: 'sup3', name: 'Benco Dental', accountNumber: 'BD-33027', phone: '+1 (800) 462-3626', email: 'orders@benco.example', categories: ['Disposables', 'PPE', 'Lab'] },
  { id: 'sup4', name: 'Darby Dental', accountNumber: 'DD-11984', phone: '+1 (800) 645-2310', email: 'orders@darby.example', categories: ['Preventive', 'Sundries'] },
];

function buildInventory(): InventoryItem[] {
  const items: Array<[string, string, number, string]> = [
    ['Composite Resin A2 (syringe)', 'Restorative', 38, 'sup1'],
    ['Composite Resin A3 (syringe)', 'Restorative', 38, 'sup1'],
    ['Dental Dam Sheets (box)', 'Disposables', 22, 'sup3'],
    ['Lidocaine 2% w/ Epi (box 50)', 'Anesthetics', 64, 'sup2'],
    ['Articaine 4% (box 50)', 'Anesthetics', 78, 'sup2'],
    ['Nitrile Gloves M (box)', 'PPE', 9, 'sup3'],
    ['Nitrile Gloves L (box)', 'PPE', 9, 'sup3'],
    ['Surgical Masks (box 50)', 'PPE', 12, 'sup3'],
    ['Prophy Paste Mint (box)', 'Preventive', 28, 'sup4'],
    ['Fluoride Varnish (box)', 'Preventive', 54, 'sup4'],
    ['Bonding Agent (bottle)', 'Restorative', 89, 'sup1'],
    ['Impression Material (kit)', 'Restorative', 120, 'sup1'],
    ['Gauze 2x2 (pack)', 'Disposables', 6, 'sup3'],
    ['Saliva Ejectors (bag)', 'Disposables', 7, 'sup3'],
    ['Prophy Angles (box)', 'Preventive', 31, 'sup4'],
    ['X-ray Sensor Sleeves (box)', 'Disposables', 18, 'sup1'],
    ['Sterilization Pouches (box)', 'Disposables', 15, 'sup3'],
    ['Cotton Rolls (box)', 'Disposables', 8, 'sup3'],
    ['Suture 4-0 (box)', 'Instruments', 42, 'sup1'],
    ['Glass Ionomer Cement (kit)', 'Restorative', 96, 'sup1'],
    ['Disposable Bibs (box)', 'Disposables', 11, 'sup3'],
    ['Etch Gel 37% (syringe)', 'Restorative', 14, 'sup1'],
    ['Temporary Crown Material', 'Restorative', 72, 'sup2'],
    ['Polishing Discs (pack)', 'Restorative', 26, 'sup1'],
  ];
  return items.map(([name, category, price, supplierId], i) => {
    const par = randInt(6, 24);
    const qty = chance(0.25) ? randInt(0, par - 1) : randInt(par, par * 2);
    const perishable = ['Anesthetics', 'Restorative', 'Preventive'].includes(category);
    return {
      id: `inv_${i + 1}`,
      name,
      category,
      sku: `${category.slice(0, 3).toUpperCase()}-${randInt(1000, 9999)}`,
      supplierId,
      unitPrice: price,
      quantity: qty,
      parLevel: par,
      reorderQty: par,
      location: chance(0.5) ? 'Main Supply' : 'Sterilization',
      expirationDate: perishable ? addDays(todayISO(), randInt(-20, 540)) : undefined,
      lot: perishable ? `LOT${randInt(10000, 99999)}` : undefined,
    };
  });
}

const EQUIPMENT: Equipment[] = [
  ['Autoclave Sterilizer', 'Sterilization', 'op1'],
  ['Dental Chair Unit 1', 'Operatory 1', 'op1'],
  ['Dental Chair Unit 2', 'Operatory 2', 'op2'],
  ['Intraoral X-ray Sensor', 'Operatory 1', 'op1'],
  ['Panoramic X-ray Unit', 'Imaging Room', 'pano'],
  ['Air Compressor', 'Mechanical Room', 'mech'],
  ['Vacuum Pump', 'Mechanical Room', 'mech'],
  ['Ultrasonic Scaler', 'Hygiene 1', 'op4'],
  ['Curing Light', 'Operatory 2', 'op2'],
  ['Amalgamator', 'Operatory 1', 'op1'],
].map(([name, location], i) => {
  const lastService = addDays(todayISO(), -randInt(20, 300));
  const nextService = addDays(lastService, 180);
  const due = parseISO(nextService).getTime() < Date.now();
  return {
    id: `eq_${i + 1}`,
    name,
    location,
    serialNumber: `SN-${randInt(100000, 999999)}`,
    purchaseDate: addDays(todayISO(), -randInt(400, 2200)),
    lastService,
    nextService,
    warrantyExpires: addDays(todayISO(), randInt(-200, 700)),
    status: due ? 'service-due' : 'operational',
  };
});

function buildPurchaseOrders(inventory: InventoryItem[]): PurchaseOrder[] {
  const out: PurchaseOrder[] = [];
  for (let i = 0; i < 4; i++) {
    const supplier = pick(SUPPLIERS);
    const lines = sample(inventory.filter((it) => it.supplierId === supplier.id), randInt(2, 4)).map((it) => ({
      itemId: it.id, name: it.name, qty: it.reorderQty, unitPrice: it.unitPrice,
    }));
    if (!lines.length) continue;
    const total = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
    out.push({
      id: uid('po'),
      number: `PO-${2026000 + i + 1}`,
      supplierId: supplier.id,
      createdAt: addDays(todayISO(), -randInt(1, 40)),
      status: pick(['received', 'received', 'submitted', 'draft']) as PurchaseOrder['status'],
      lines,
      total,
      createdBy: 'Grace Okonkwo',
    });
  }
  return out;
}

const REPORT_TEMPLATES: ReportTemplate[] = [
  { id: 'rt1', name: 'Daily Production by Provider', dataset: 'production', fields: ['Provider', 'Production', 'Collections', 'Adjustments'], createdBy: 'Grace Okonkwo', createdAt: addDays(todayISO(), -40), schedule: 'daily', recipients: 'admin@mockdental.example' },
  { id: 'rt2', name: 'AR Aging Summary', dataset: 'ar', fields: ['Bucket', 'Insurance AR', 'Patient AR', 'Total'], createdBy: 'Grace Okonkwo', createdAt: addDays(todayISO(), -30), schedule: 'weekly', recipients: 'billing@mockdental.example' },
  { id: 'rt3', name: 'Recall Compliance', dataset: 'clinical', fields: ['Provider', 'Due', 'Scheduled', 'Overdue', 'Compliance %'], createdBy: 'Talia Owusu, RDH', createdAt: addDays(todayISO(), -12), schedule: 'monthly' },
];

// ---------------------------------------------------------------------------
// Assemble the full database
// ---------------------------------------------------------------------------

export function createSeedDatabase(): Database {
  const users = buildUsers();
  const providers = buildProviders();
  const patients = buildPatients(52);
  const appointments = buildAppointments(patients);
  const toothConditions = buildToothConditions(patients);
  const transactions = buildTransactions(patients, appointments);
  const treatmentPlans = buildTreatmentPlans(patients);

  // Perio exams + notes for a representative subset.
  const perioExams: PerioExam[] = sample(patients, 18).map(buildPerioExam);
  const clinicalNotes: ClinicalNote[] = [];
  for (const p of patients) {
    const n = randInt(0, 3);
    for (let i = 0; i < n; i++) clinicalNotes.push(buildClinicalNote(p, p.preferredProviderId));
  }

  const inventory = buildInventory();

  return {
    meta: { version: 1, seededAt: new Date().toISOString() },
    settings: {
      practiceName: 'Mock Dental',
      tagline: 'Riverside Community Dental',
      address: '14 Market Street, Riverside',
      phone: '+1 (555) 240-7788',
      email: 'hello@mockdental.example',
      currency: { code: 'USD', symbol: '$', position: 'before' },
      locale: 'en-US',
      reminderCadenceHours: [168, 48, 24, 2],
      defaultRecallMonths: 6,
      collectionTarget: 0.98,
    },
    users,
    providers,
    operatories: OPERATORIES,
    appointmentTypes: APPT_TYPES,
    procedures: CDT,
    patients,
    appointments,
    toothConditions,
    perioExams,
    clinicalNotes,
    forms: buildForms(patients),
    images: buildImages(patients),
    treatmentPlans,
    transactions,
    waitlist: buildWaitlist(patients),
    bookingRequests: buildBookingRequests(patients),
    suppliers: SUPPLIERS,
    inventory,
    equipment: EQUIPMENT,
    purchaseOrders: buildPurchaseOrders(inventory),
    reportTemplates: REPORT_TEMPLATES,
  };
}
