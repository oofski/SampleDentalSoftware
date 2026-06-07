import {
  LayoutDashboard,
  CalendarDays,
  Users,
  ClipboardList,
  ScanLine,
  CreditCard,
  ShieldCheck,
  MessageSquare,
  BarChart3,
  Package,
  UserCog,
  Lock,
  Building2,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleKey } from '@/auth/roles';

export interface NavItem {
  key: ModuleKey;
  label: string;
  path: string;
  icon: LucideIcon;
  /** Original module number from the product overview, for reference. */
  module: number;
  group: 'Overview' | 'Clinical' | 'Operations' | 'Practice';
  soon?: boolean;
}

export const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard, module: 0, group: 'Overview' },

  { key: 'scheduling', label: 'Scheduling', path: '/scheduling', icon: CalendarDays, module: 1, group: 'Clinical' },
  { key: 'patients', label: 'Patient Records', path: '/patients', icon: Users, module: 2, group: 'Clinical' },
  { key: 'treatment', label: 'Treatment Plans', path: '/treatment', icon: ClipboardList, module: 3, group: 'Clinical' },
  { key: 'imaging', label: 'Imaging', path: '/imaging', icon: ScanLine, module: 4, group: 'Clinical' },

  { key: 'billing', label: 'Billing & RCM', path: '/billing', icon: CreditCard, module: 5, group: 'Operations', soon: true },
  { key: 'insurance', label: 'Insurance', path: '/insurance', icon: ShieldCheck, module: 6, group: 'Operations', soon: true },
  { key: 'communication', label: 'Communication', path: '/communication', icon: MessageSquare, module: 7, group: 'Operations', soon: true },
  { key: 'reporting', label: 'Reports & Analytics', path: '/reporting', icon: BarChart3, module: 8, group: 'Operations' },
  { key: 'inventory', label: 'Inventory', path: '/inventory', icon: Package, module: 9, group: 'Operations' },

  { key: 'staff', label: 'Staff & HR', path: '/staff', icon: UserCog, module: 10, group: 'Practice', soon: true },
  { key: 'compliance', label: 'Compliance', path: '/compliance', icon: Lock, module: 11, group: 'Practice', soon: true },
  { key: 'locations', label: 'Multi-Location', path: '/locations', icon: Building2, module: 12, group: 'Practice', soon: true },
  { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, module: 0, group: 'Practice' },
];

export const NAV_BY_KEY: Record<string, NavItem> = Object.fromEntries(
  NAV.map((n) => [n.key, n]),
);

export const GROUP_ORDER: NavItem['group'][] = ['Overview', 'Clinical', 'Operations', 'Practice'];
