export interface NavItemConfig {
  href: string;
  label: string;
  description: string;
  group: 'workspace' | 'channels' | 'system';
  iconKey: 'overview' | 'drafts' | 'media' | 'accounts' | 'brand' | 'audit' | 'settings';
}

export const NAV_GROUPS: ReadonlyArray<{
  id: NavItemConfig['group'];
  label: string;
}> = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'channels', label: 'Channels & Brand' },
  { id: 'system', label: 'System' },
];

export const NAV_ITEMS: ReadonlyArray<NavItemConfig> = [
  {
    href: '/',
    label: 'Overview',
    description: 'Workspace readiness, platforms, and recent activity',
    group: 'workspace',
    iconKey: 'overview',
  },
  {
    href: '/drafts',
    label: 'Content Drafts',
    description: 'Draft workspace and multi-platform preview interface',
    group: 'workspace',
    iconKey: 'drafts',
  },
  {
    href: '/media',
    label: 'Media Library',
    description: 'Asset organization and upload area interface',
    group: 'workspace',
    iconKey: 'media',
  },
  {
    href: '/accounts',
    label: 'Social Accounts',
    description: 'Connection slots for Instagram, Facebook, YouTube, and WhatsApp Channel',
    group: 'channels',
    iconKey: 'accounts',
  },
  {
    href: '/brand',
    label: 'Brand Profile',
    description: 'Voice, locale, colors, and default content guidelines',
    group: 'channels',
    iconKey: 'brand',
  },
  {
    href: '/audit',
    label: 'Activity Log',
    description: 'Authentication and configuration event history',
    group: 'system',
    iconKey: 'audit',
  },
  {
    href: '/settings',
    label: 'Settings',
    description: 'Appearance, active session, and system health',
    group: 'system',
    iconKey: 'settings',
  },
];

export function resolveNavItem(pathname: string): NavItemConfig {
  const exact = NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) return exact;
  const matched = NAV_ITEMS.find((item) => item.href !== '/' && pathname.startsWith(item.href));
  return matched ?? NAV_ITEMS[0]!;
}
