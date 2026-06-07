/**
 * Mock Dental — domain model.
 *
 * Every entity the application stores lives here. The whole object graph is
 * serialised to a single JSON document (see `data/persistence.ts`), so types
 * favour plain, serialisable shapes (strings/numbers/arrays) over classes.
 */

// ---------------------------------------------------------------------------
// People & access
// ---------------------------------------------------------------------------

export type Role = 'admin' | 'doctor' | 'frontdesk' | 'hygienist';

export interface User {
  id: string;
  name: string;
  role: Role;
  title: string;
  initials: string;
  color: string;
  /** Demo PIN — illustrates access control without real authentication. */
  pin: string;
}

/** A provider who appears as a column on the schedule and owns production. */
export interface Provider {
  id: string;
  name: string;
  type: 'doctor' | 'hygienist';
  color: string;
  dailyGoal: number;
  monthlyGoal: number;
}

/** A treatment room / chair. */
export interface Operatory {
  id: string;
  name: string;
  shortName: string;
}

// ---------------------------------------------------------------------------
// Patients & clinical record
// ---------------------------------------------------------------------------

export interface InsurancePlan {
  carrier: string;
  memberId: string;
  groupNumber: string;
  planName: string;
  annualMax: number;
  deductible: number;
  deductibleMet: number;
  benefitsUsed: number;
  /** Coverage percentages by procedure tier. */
  coverage: { preventive: number; basic: number; major: number };
  renewalMonth: number; // 1-12
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export interface RecallInfo {
  intervalMonths: number;
  type: 'Prophy' | 'Perio Maintenance' | 'Periodic Exam';
  lastVisit: string | null; // ISO date
  nextDue: string | null; // ISO date
}

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  preferredName?: string;
  dob: string; // ISO date
  gender: 'M' | 'F' | 'Other';
  phone: string;
  email: string;
  address: string;
  avatarColor: string;
  status: 'active' | 'inactive';
  balance: number;
  insurance: InsurancePlan | null;
  alerts: string[];
  allergies: string[];
  medications: string[];
  medicalConditions: string[];
  emergencyContact: EmergencyContact;
  preferredProviderId: string;
  referralSource: string;
  recall: RecallInfo;
  comfortPreferences?: string;
  lastVisit: string | null;
  createdAt: string;
}

export type ToothStatus = 'existing' | 'planned' | 'in-progress' | 'completed';

export type ToothConditionType =
  | 'caries'
  | 'filling'
  | 'crown'
  | 'bridge'
  | 'implant'
  | 'rootcanal'
  | 'veneer'
  | 'sealant'
  | 'extraction'
  | 'missing'
  | 'fracture'
  | 'watch';

/** A single charted finding on one tooth (the odontogram is a list of these). */
export interface ToothCondition {
  id: string;
  patientId: string;
  tooth: number; // Universal numbering 1-32
  type: ToothConditionType;
  surfaces: string[]; // any of M, O, D, B, L (or F)
  status: ToothStatus;
  note?: string;
  date: string;
  providerId?: string;
}

/** Six-site measurements for a tooth, ordered buccal MB-B-DB, lingual ML-L-DL. */
export interface PerioToothData {
  pocketDepth: number[]; // length 6
  bleeding: boolean[]; // length 6
  recession: number[]; // length 6
  mobility: number; // 0-3
  furcation: number; // 0-3
}

export interface PerioExam {
  id: string;
  patientId: string;
  providerId: string;
  date: string;
  teeth: Record<number, PerioToothData>;
  riskClass: 'Low' | 'Moderate' | 'High';
  note?: string;
}

export interface ClinicalNote {
  id: string;
  patientId: string;
  providerId: string;
  date: string;
  template: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  codes: string[];
  signed: boolean;
  signedBy?: string;
  signedAt?: string;
}

export type FormType = 'health-history' | 'consent' | 'hipaa' | 'financial' | 'update';

export interface PatientForm {
  id: string;
  patientId: string;
  name: string;
  type: FormType;
  status: 'sent' | 'pending' | 'completed';
  sentAt: string;
  completedAt?: string;
  signature?: string; // typed signature text for the demo
}

export type ImageType = 'bitewing' | 'periapical' | 'pano' | 'fmx' | 'photo' | 'cbct';

export interface ImageAnnotation {
  id: string;
  kind: 'arrow' | 'text' | 'circle' | 'measure';
  x: number; // 0-100 (% of image)
  y: number;
  x2?: number;
  y2?: number;
  text?: string;
  color: string;
}

export interface ImageRecord {
  id: string;
  patientId: string;
  date: string;
  type: ImageType;
  label: string;
  tooth?: number;
  providerId?: string;
  /** Deterministic seed used to render a mock radiograph in the viewer. */
  seed: number;
  annotations: ImageAnnotation[];
  brightness: number; // 100 = default
  contrast: number; // 100 = default
}

// ---------------------------------------------------------------------------
// Scheduling
// ---------------------------------------------------------------------------

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'arrived'
  | 'completed'
  | 'cancelled'
  | 'noshow';

export interface AppointmentType {
  id: string;
  name: string;
  color: string;
  defaultDuration: number; // minutes
}

export interface Appointment {
  id: string;
  patientId: string | null; // null for block time
  providerId: string;
  operatoryId: string;
  date: string; // ISO date (no time)
  start: number; // minutes from midnight
  duration: number; // minutes
  typeId: string;
  status: AppointmentStatus;
  reason: string;
  notes?: string;
  reminderStatus: 'none' | 'sent' | 'confirmed';
  production: number;
  procedures: string[]; // CDT codes
  isBlock?: boolean;
  blockLabel?: string;
  /** Predictive no-show risk 0-100 (illustrative analytics field). */
  noShowRisk?: number;
  createdAt: string;
}

export interface WaitlistEntry {
  id: string;
  patientId: string;
  reason: string;
  preferredDays: string[];
  preferredTime: 'am' | 'pm' | 'any';
  priority: 'high' | 'normal' | 'low';
  providerId?: string;
  note?: string;
  createdAt: string;
}

export interface BookingRequest {
  id: string;
  name: string;
  patientId?: string;
  phone: string;
  email: string;
  reason: string;
  requestedDate: string;
  requestedTime: 'am' | 'pm' | 'any';
  isNewPatient: boolean;
  status: 'pending' | 'approved' | 'declined';
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Treatment planning
// ---------------------------------------------------------------------------

export type PlanItemStatus =
  | 'proposed'
  | 'accepted'
  | 'scheduled'
  | 'in-progress'
  | 'completed'
  | 'rejected';

export interface PlanItem {
  id: string;
  code: string;
  description: string;
  tooth?: number;
  surfaces?: string[];
  fee: number;
  insuranceEstimate: number;
  patientPortion: number;
  status: PlanItemStatus;
  isAlternative?: boolean;
  assignedProviderId?: string;
  acceptedDate?: string;
  scheduledDate?: string;
}

export interface TreatmentPhase {
  id: string;
  name: string;
  priority: number;
  items: PlanItem[];
}

export interface TreatmentPlan {
  id: string;
  patientId: string;
  providerId: string;
  name: string;
  createdAt: string;
  status: 'proposed' | 'accepted' | 'in-progress' | 'completed' | 'rejected';
  phases: TreatmentPhase[];
  note?: string;
}

// ---------------------------------------------------------------------------
// Procedure catalog & financial ledger (drives Reporting)
// ---------------------------------------------------------------------------

export type ProcedureCategory =
  | 'Diagnostic'
  | 'Preventive'
  | 'Restorative'
  | 'Endodontics'
  | 'Periodontics'
  | 'Prosthodontics'
  | 'Oral Surgery'
  | 'Other';

export interface ProcedureCode {
  code: string; // CDT, e.g. D0120
  description: string;
  category: ProcedureCategory;
  tier: 'preventive' | 'basic' | 'major';
  fee: number;
  defaultDuration: number;
}

export type TransactionType =
  | 'production'
  | 'patient-payment'
  | 'insurance-payment'
  | 'adjustment'
  | 'writeoff';

export interface Transaction {
  id: string;
  patientId: string;
  providerId: string;
  date: string;
  type: TransactionType;
  amount: number; // production positive; payments/adjustments negative against balance
  procedureCode?: string;
  category?: ProcedureCategory;
  payer?: 'patient' | 'insurance';
  /** For outstanding production: when it was billed, for AR aging. */
  agingDate?: string;
  outstanding?: number; // unpaid portion still in AR
  note?: string;
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------

export interface Supplier {
  id: string;
  name: string;
  accountNumber: string;
  phone: string;
  email: string;
  categories: string[];
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  sku: string;
  supplierId: string;
  unitPrice: number;
  quantity: number;
  parLevel: number;
  reorderQty: number;
  location: string;
  expirationDate?: string;
  lot?: string;
}

export interface Equipment {
  id: string;
  name: string;
  location: string;
  serialNumber: string;
  purchaseDate: string;
  lastService: string;
  nextService: string;
  warrantyExpires: string;
  status: 'operational' | 'service-due' | 'out-of-service';
}

export interface PurchaseOrderLine {
  itemId: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface PurchaseOrder {
  id: string;
  number: string;
  supplierId: string;
  createdAt: string;
  status: 'draft' | 'submitted' | 'received';
  lines: PurchaseOrderLine[];
  total: number;
  createdBy: string;
}

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

export interface ReportTemplate {
  id: string;
  name: string;
  dataset: 'production' | 'ar' | 'clinical' | 'operational';
  fields: string[];
  createdBy: string;
  createdAt: string;
  schedule?: 'none' | 'daily' | 'weekly' | 'monthly';
  recipients?: string;
}

// ---------------------------------------------------------------------------
// Settings & root document
// ---------------------------------------------------------------------------

export interface CurrencySettings {
  code: string;
  symbol: string;
  position: 'before' | 'after';
}

export interface PracticeSettings {
  practiceName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  currency: CurrencySettings;
  locale: string;
  reminderCadenceHours: number[];
  defaultRecallMonths: number;
  collectionTarget: number; // e.g. 0.98
}

/** The complete persisted document. */
export interface Database {
  meta: { version: number; seededAt: string };
  settings: PracticeSettings;
  users: User[];
  providers: Provider[];
  operatories: Operatory[];
  appointmentTypes: AppointmentType[];
  procedures: ProcedureCode[];
  patients: Patient[];
  appointments: Appointment[];
  toothConditions: ToothCondition[];
  perioExams: PerioExam[];
  clinicalNotes: ClinicalNote[];
  forms: PatientForm[];
  images: ImageRecord[];
  treatmentPlans: TreatmentPlan[];
  transactions: Transaction[];
  waitlist: WaitlistEntry[];
  bookingRequests: BookingRequest[];
  suppliers: Supplier[];
  inventory: InventoryItem[];
  equipment: Equipment[];
  purchaseOrders: PurchaseOrder[];
  reportTemplates: ReportTemplate[];
}
