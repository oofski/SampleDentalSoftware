/**
 * Role definitions and access control.
 *
 * Module 10 (Staff & HR) ships as a placeholder, but the *concept* of
 * role-based access control is demonstrated here: each role sees a tailored
 * set of modules and is granted a focused set of capabilities. Switching the
 * signed-in user reshapes the entire navigation and the available actions.
 */

import type { Role } from '@/types';

export type ModuleKey =
  | 'dashboard'
  | 'scheduling'
  | 'patients'
  | 'treatment'
  | 'imaging'
  | 'billing'
  | 'insurance'
  | 'communication'
  | 'reporting'
  | 'inventory'
  | 'staff'
  | 'compliance'
  | 'locations'
  | 'settings';

export interface Permissions {
  modules: ModuleKey[];
  /** Edit odontogram, perio charting, and clinical notes. */
  editClinical: boolean;
  /** Create / reschedule appointments and manage the schedule. */
  editSchedule: boolean;
  /** Edit estimates, ledgers, and other financial figures. */
  editFinancial: boolean;
  /** Adjust stock, create purchase orders. */
  manageInventory: boolean;
  /** Practice configuration. */
  manageSettings: boolean;
  /** See the Reporting & Analytics module. */
  viewReports: boolean;
}

const CLINICAL: ModuleKey[] = ['dashboard', 'scheduling', 'patients', 'treatment', 'imaging'];

export const ROLE_PERMISSIONS: Record<Role, Permissions> = {
  admin: {
    modules: [
      'dashboard', 'scheduling', 'patients', 'treatment', 'imaging', 'billing',
      'insurance', 'communication', 'reporting', 'inventory', 'staff',
      'compliance', 'locations', 'settings',
    ],
    editClinical: true,
    editSchedule: true,
    editFinancial: true,
    manageInventory: true,
    manageSettings: true,
    viewReports: true,
  },
  doctor: {
    modules: [
      ...CLINICAL, 'billing', 'insurance', 'communication', 'reporting',
      'inventory', 'compliance',
    ],
    editClinical: true,
    editSchedule: true,
    editFinancial: false,
    manageInventory: false,
    manageSettings: false,
    viewReports: true,
  },
  frontdesk: {
    modules: [
      'dashboard', 'scheduling', 'patients', 'treatment', 'billing', 'insurance',
      'communication', 'reporting', 'inventory',
    ],
    editClinical: false,
    editSchedule: true,
    editFinancial: true,
    manageInventory: false,
    manageSettings: false,
    viewReports: true,
  },
  hygienist: {
    modules: [
      ...CLINICAL, 'communication', 'reporting', 'inventory',
    ],
    editClinical: true,
    editSchedule: true,
    editFinancial: false,
    manageInventory: true,
    manageSettings: false,
    viewReports: true,
  },
};

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrator',
  doctor: 'Doctor',
  frontdesk: 'Front Desk',
  hygienist: 'Hygienist',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: 'Full access to every module, reporting, and practice configuration.',
  doctor: 'Clinical charting, treatment planning, imaging, and production analytics.',
  frontdesk: 'Scheduling, patient intake, billing, insurance, and communication.',
  hygienist: 'Hygiene schedule, periodontal charting, recalls, and supplies.',
};

export const ROLE_COLORS: Record<Role, string> = {
  admin: '#0d9488',
  doctor: '#6366f1',
  frontdesk: '#f59e0b',
  hygienist: '#8b5cf6',
};

export function permissionsFor(role: Role): Permissions {
  return ROLE_PERMISSIONS[role];
}

export function canAccess(role: Role, module: ModuleKey): boolean {
  return ROLE_PERMISSIONS[role].modules.includes(module);
}

/** Modules 5,6,7,10,11,12 are intentionally not built yet. */
export const COMING_SOON: ModuleKey[] = [
  'billing', 'insurance', 'communication', 'staff', 'compliance', 'locations',
];
