import {
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LineChart,
  Settings,
  ShieldCheck,
  User,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to?: string; // undefined → action (Department selector)
  icon: LucideIcon;
  adminOnly?: boolean;
  action?: 'departments';
  /** Sidebar group heading shown above the first item of each group. */
  section: 'Workspace' | 'Analytics' | 'Sales data' | 'Administration';
}

/** Every item opens an existing, working route — no placeholder modules. */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Department', icon: Building2, action: 'departments', section: 'Workspace' },
  { label: 'Dashboard Overview', to: '/overview', icon: LayoutDashboard, section: 'Analytics' },
  { label: 'Sales Analytics', to: '/dashboard', icon: BarChart3, section: 'Analytics' },
  { label: 'Monthly Performance', to: '/months', icon: CalendarDays, section: 'Analytics' },
  { label: 'Team Performance', to: '/performance', icon: UsersRound, section: 'Analytics' },
  { label: 'Client & Product Analytics', to: '/analytics', icon: LineChart, section: 'Analytics' },
  { label: 'Revenue Reports', to: '/reports', icon: FileText, section: 'Analytics' },
  { label: 'NPP Sales', to: '/sales', icon: ClipboardList, section: 'Sales data' },
  { label: 'Google Sheets Sync', to: '/sync', icon: FileSpreadsheet, section: 'Sales data' },
  { label: 'Audit Logs', to: '/audit', icon: ShieldCheck, section: 'Administration' },
  { label: 'User Management', to: '/users', icon: Users, adminOnly: true, section: 'Administration' },
  { label: 'Settings', to: '/settings', icon: Settings, section: 'Administration' },
  { label: 'Profile', to: '/profile', icon: User, section: 'Administration' },
];

export const PAGE_TITLES: Record<string, string> = {
  '/overview': 'Dashboard Overview',
  '/dashboard': 'Sales Analytics',
  '/months': 'Monthly Performance',
  '/departments': 'Departments',
  '/performance': 'Team Performance',
  '/sales': 'NPP Sales',
  '/sync': 'Google Sheets Sync',
  '/reports': 'Revenue Reports',
  '/analytics': 'Client & Product Analytics',
  '/audit': 'Audit Logs',
  '/users': 'User Management',
  '/settings': 'Settings',
  '/profile': 'Profile',
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface Crumb {
  label: string;
  to?: string;
}

/** Breadcrumb trail for the top bar, derived from the current path. */
export function breadcrumbsFor(pathname: string): Crumb[] {
  const parts = pathname.split('/').filter(Boolean);
  const section = `/${parts[0] ?? ''}`;
  const title = PAGE_TITLES[section] ?? 'Sales Tracker';
  if (section === '/months') {
    const ym = parts[1]?.match(/^(\d{4})-(\d{2})$/);
    const trail: Crumb[] = [{ label: 'Sales Analytics', to: '/dashboard' }];
    if (!ym) return [...trail, { label: 'Monthly Performance' }];
    return [...trail, { label: 'Monthly Performance', to: '/months' }, { label: `${MONTHS[Number(ym[2]) - 1]} ${ym[1]}` }];
  }
  if (section === '/performance' && parts[1]) {
    return [{ label: title, to: '/performance' }, { label: parts[1] === 'drill' ? 'Drill-down' : parts[1] === 'report' ? 'Monthly report' : parts[1] }];
  }
  if (section === '/departments' && parts[1]) return [{ label: 'Departments' }, { label: parts[1].toUpperCase() }];
  return [{ label: title }];
}
