import {
  CreditCard, ShieldCheck, MessageSquare, UserCog, Lock, Building2,
  Receipt, FileText, BadgeDollarSign, Banknote, AlertTriangle,
  CalendarRange, KeyRound, Clock, ScrollText, DatabaseBackup,
  Building, GitBranch, BarChartBig, MessageCircle, UserCheck, Globe,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleKey } from '@/auth/roles';

export interface SoonFeature {
  icon: LucideIcon;
  title: string;
  desc: string;
}

export interface SoonContent {
  module: number;
  icon: LucideIcon;
  title: string;
  tagline: string;
  description: string;
  features: SoonFeature[];
}

export const COMING_SOON_CONTENT: Record<string, SoonContent> = {
  billing: {
    module: 5,
    icon: CreditCard,
    title: 'Billing & Revenue Cycle Management',
    tagline: 'Charge capture to final collection',
    description:
      'End-to-end revenue cycle management: insurance claims, payment posting, AR follow-up, and financial reporting — the most financially impactful module in the suite.',
    features: [
      { icon: Receipt, title: 'Fee Schedule & Ledger', desc: 'Provider/insurance fee schedules, patient ledgers, and multi-plan coordination.' },
      { icon: FileText, title: 'Electronic Claims (837D)', desc: 'ADA-standard e-claims, clearinghouse connectivity, and attachments.' },
      { icon: Banknote, title: 'EOB & ERA Processing', desc: 'Auto-import remittances, post adjustments, and flag discrepancies.' },
      { icon: BadgeDollarSign, title: 'Patient Billing & Collections', desc: 'Statements, payment plans, and aging-bucket action queues.' },
      { icon: AlertTriangle, title: 'Denial Management', desc: 'Reason-code detection, appeal templates, and re-submission tracking.' },
    ],
  },
  insurance: {
    module: 6,
    icon: ShieldCheck,
    title: 'Insurance & Eligibility Verification',
    tagline: 'Real-time benefits, no day-of surprises',
    description:
      'Real-time eligibility checks, pre-authorization, and payer connectivity that prevent denials and give patients accurate estimates before treatment.',
    features: [
      { icon: ShieldCheck, title: 'Real-Time Eligibility (270/271)', desc: 'Automated batch checks for upcoming patients with benefit breakdowns.' },
      { icon: Building, title: 'Payer & Plan Management', desc: 'Pre-loaded plan library, in/out-of-network rates, and COB handling.' },
      { icon: FileText, title: 'Pre-Authorization Tracking', desc: 'Submit and track pre-auths through approval, attach to plans and claims.' },
    ],
  },
  communication: {
    module: 7,
    icon: MessageSquare,
    title: 'Patient Communication & Engagement',
    tagline: 'Turn patients into loyal, returning ones',
    description:
      'Two-way messaging, a patient portal, digital intake, and reputation management to reduce no-shows and drive recall compliance and loyalty.',
    features: [
      { icon: MessageCircle, title: 'Two-Way SMS & Email', desc: 'HIPAA-compliant messaging with a shared front-desk inbox and templates.' },
      { icon: Globe, title: 'Patient Portal', desc: 'Self-service appointments, forms, statements, and online payments.' },
      { icon: UserCheck, title: 'Digital Intake & Check-In', desc: 'Pre-visit forms, kiosk check-in, and e-signature consent.' },
      { icon: BarChartBig, title: 'Reputation Management', desc: 'Automated review requests and negative-feedback intercept.' },
    ],
  },
  staff: {
    module: 10,
    icon: UserCog,
    title: 'Staff & HR Management',
    tagline: 'Right access for every team member',
    description:
      'Staff scheduling, time tracking, and granular role-based access control. The role-based views you already use are the first step toward this module.',
    features: [
      { icon: CalendarRange, title: 'Staff Scheduling', desc: 'Shifts, PTO, coverage-gap detection, and shift-swap workflows.' },
      { icon: KeyRound, title: 'Role-Based Access Control', desc: 'Granular permissions, function-level access, audit logs, and MFA.' },
      { icon: Clock, title: 'Time Tracking & Payroll', desc: 'Digital time clock, overtime monitoring, and payroll integration.' },
    ],
  },
  compliance: {
    module: 11,
    icon: Lock,
    title: 'Compliance & Security (HIPAA)',
    tagline: 'Foundational, non-negotiable protection',
    description:
      'Encryption, audit trails, access controls, and disaster recovery. Mock Dental already stores data locally with one-click backups — this module formalizes the rest.',
    features: [
      { icon: Lock, title: 'Data Security Architecture', desc: 'AES-256 at rest, TLS 1.3 in transit, and end-to-end audit trails.' },
      { icon: DatabaseBackup, title: 'Backup & Disaster Recovery', desc: 'Automated encrypted backups, point-in-time recovery, and offline access.' },
      { icon: ScrollText, title: 'Compliance Management', desc: 'HIPAA training tracking, NPP management, and breach-notification workflow.' },
    ],
  },
  locations: {
    module: 12,
    icon: Building2,
    title: 'Multi-Location & DSO Tools',
    tagline: 'Scale without administrative overhead',
    description:
      'Centralized administration, consolidated reporting, and enterprise tooling for multi-location groups and Dental Service Organizations.',
    features: [
      { icon: Building2, title: 'Centralized Administration', desc: 'Single login across locations with per-location permissions and overrides.' },
      { icon: GitBranch, title: 'Central Billing Office', desc: 'Consolidated claims, AR, and payer contracting across all sites.' },
      { icon: BarChartBig, title: 'Enterprise Analytics', desc: 'Practice benchmarking, consolidated P&L, and location KPI scorecards.' },
    ],
  },
};

export function contentForModule(key: ModuleKey): SoonContent | undefined {
  return COMING_SOON_CONTENT[key];
}
