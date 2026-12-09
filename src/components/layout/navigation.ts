import {
  BarChart3,
  FileText,
  HelpCircle,
  History,
  LayoutDashboard,
  MapPin,
  ScanText,
  Settings,
  ShieldCheck,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import type { AppPage } from '../../types/landRecord'

export type NavItemConfig = {
  id: AppPage
  label: string
  group: 'Workspace' | 'Intelligence' | 'System'
  icon: LucideIcon
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'overview',
    label: 'Overview',
    group: 'Workspace',
    icon: LayoutDashboard,
  },
  {
    id: 'records',
    label: 'Land Records',
    group: 'Workspace',
    icon: FileText,
  },
  {
    id: 'upload',
    label: 'Document Upload',
    group: 'Workspace',
    icon: Upload,
  },
  {
    id: 'ocr',
    label: 'OCR Processing',
    group: 'Workspace',
    icon: ScanText,
  },
  {
    id: 'verification',
    label: 'Verification Center',
    group: 'Workspace',
    icon: ShieldCheck,
  },
  {
    id: 'map',
    label: 'Interactive Map',
    group: 'Workspace',
    icon: MapPin,
  },
  {
    id: 'analytics',
    label: 'Analytics & Reports',
    group: 'Intelligence',
    icon: BarChart3,
  },
  {
    id: 'activity',
    label: 'Activity History',
    group: 'Intelligence',
    icon: History,
  },
  {
    id: 'settings',
    label: 'Settings',
    group: 'System',
    icon: Settings,
  },
  {
    id: 'help',
    label: 'Help & Support',
    group: 'System',
    icon: HelpCircle,
  },
]

export const NAV_GROUPS: Array<NavItemConfig['group']> = [
  'Workspace',
  'Intelligence',
  'System',
]

export function getNavItem(page: AppPage): NavItemConfig {
  return NAV_ITEMS.find((item) => item.id === page) || NAV_ITEMS[0]
}
