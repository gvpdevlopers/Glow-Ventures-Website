import { Archive, CircleGauge, Database, LayoutDashboard, ListChecks, Tags, UserPlus, Users } from 'lucide-react'
import { BHW_ENABLED, REDDIT_CTR_ENABLED } from './app/config/platforms.js'

// CTR Monitor screens in the hub sidebar. The frame keeps the old app's two
// sets of screens: managers see the admin ones (`admin` hash), everyone else
// the employee ones (`staff` hash). `level` is the hub level a page needs;
// `edit: true` hides it from people who can only view. Pages with a `group`
// share one tab with a menu (Analytics, Accounts); the frame shows them as sub-tabs.
export const ctrPages = [
  { path: '/m/ctr', title: 'Overview', icon: LayoutDashboard, level: 'view', admin: '/admin', staff: '/employee', subtitle: 'Accounts and CTR checks at a glance' },
  { path: '/m/ctr/instagram-ctr', title: 'Instagram CTR', group: 'Analytics', icon: CircleGauge, level: 'manage', admin: '/admin/instagram-ctr', subtitle: 'Instagram CTR checks' },
  ...(REDDIT_CTR_ENABLED ? [{ path: '/m/ctr/reddit-ctr', title: 'Reddit CTR', group: 'Analytics', icon: CircleGauge, level: 'manage', admin: '/admin/reddit-ctr', subtitle: 'Reddit CTR checks' }] : []),
  { path: '/m/ctr/quora-ctr', title: 'Quora CTR', group: 'Analytics', icon: CircleGauge, level: 'manage', admin: '/admin/quora-ctr', subtitle: 'Quora CTR checks' },
  ...(BHW_ENABLED ? [{ path: '/m/ctr/bhw-ctr', title: 'BHW CTR', group: 'Analytics', icon: CircleGauge, level: 'manage', admin: '/admin/bhw-ctr', subtitle: 'BlackHatWorld CTR checks' }] : []),
  { path: '/m/ctr/add-accounts', title: 'Add accounts', group: 'Accounts', icon: UserPlus, level: 'view', edit: true, admin: '/admin/add-accounts', staff: '/employee/add-accounts', subtitle: 'Add platform accounts one by one or in bulk' },
  { path: '/m/ctr/instagram', title: 'Instagram accounts', group: 'Accounts', icon: Database, level: 'view', admin: '/admin/instagram', staff: '/employee/instagram', subtitle: 'Shared Instagram accounts' },
  { path: '/m/ctr/reddit', title: 'Reddit accounts', group: 'Accounts', icon: Database, level: 'view', admin: '/admin/reddit', staff: '/employee/reddit', subtitle: 'Shared Reddit accounts' },
  { path: '/m/ctr/quora', title: 'Quora accounts', group: 'Accounts', icon: Database, level: 'view', admin: '/admin/quora', staff: '/employee/quora', subtitle: 'Shared Quora accounts' },
  ...(BHW_ENABLED ? [{ path: '/m/ctr/bhw', title: 'BHW accounts', group: 'Accounts', icon: Database, level: 'view', admin: '/admin/bhw', staff: '/employee/bhw', subtitle: 'Shared BlackHatWorld accounts' }] : []),
  { path: '/m/ctr/my-accounts', title: 'My accounts', group: 'Accounts', icon: Users, level: 'view', edit: true, staff: '/employee/accounts', subtitle: 'Platform accounts you added' },
  { path: '/m/ctr/tasks', title: 'Daily tasks', icon: ListChecks, level: 'view', admin: '/admin/tasks', staff: '/employee/tasks', subtitle: 'Today\'s CTR work, marked as done' },
  { path: '/m/ctr/keywords', title: 'Keywords', icon: Tags, level: 'view', admin: '/admin/keywords', staff: '/employee/keywords', subtitle: 'Keywords to search for' },
  { path: '/m/ctr/quora-archive', title: 'Archive', icon: Archive, level: 'view', admin: '/admin/quora-archive', staff: '/employee/quora-archive', subtitle: 'Archived and current Quora accounts' },
]

/** The frame's #hash for a page and a hub level, or null when the page is not for that level. */
export function ctrHash(page, level) {
  if (!level || !page) return null
  const rank = { view: 0, edit: 1, manage: 2 }
  if (rank[level] < rank[page.level]) return null
  if (page.edit && level === 'view') return null
  return (level === 'manage' ? page.admin : page.staff) || null
}

/** The hub's tab items: one tab per page, and one tab with a menu per group. */
export function ctrTabs(pages) {
  const items = []
  for (const page of pages) {
    const entry = { to: page.path, label: page.title, end: true }
    if (!page.group) { items.push(entry); continue }
    let tab = items.find((item) => item.label === page.group && item.menu)
    if (!tab) { tab = { to: page.path, label: page.group, end: true, also: [], menu: [] }; items.push(tab) }
    else tab.also.push(entry)
    tab.menu.push(entry)
  }
  return items
}
