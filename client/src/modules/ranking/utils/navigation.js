import { LayoutDashboard, KeyRound, Table2, History, ChartNoAxesCombined, Clock3, FileUp } from 'lucide-react'

// Ranking's screens, shown as a section of the Glow Hub sidebar.
// `level` hides screens that need more than view access.
// `also` lists screens that are not in the sidebar but belong to an item: the
// top bar names them and the sidebar highlights their parent.
export const groups = [
  { label: 'Workspace', items: [
    {path:'/m/ranking', title:'Overview', heading:'Ranking overview', icon:LayoutDashboard, description:'India and United States'},
    {path:'/m/ranking/ranking-tracker', title:'Ranking tracker', icon:Table2, description:'Track keyword rank positions across markets and platforms.', also:[
      {path:'/m/ranking/india-google', title:'India Google'},
      {path:'/m/ranking/india-youtube', title:'India YouTube'},
      {path:'/m/ranking/usa-google', title:'USA Google'},
      {path:'/m/ranking/usa-youtube', title:'USA YouTube'},
      {path:'/m/ranking/youtube-history', title:'Video history'},
      {path:'/m/ranking/manual-tracking', title:'Manual tracking', level:'edit'},
      {path:'/m/ranking/comparisons', title:'Comparisons'},
    ]},
    {path:'/m/ranking/keywords', title:'Keywords', icon:KeyRound, description:'The keywords we track, and where each one is checked.'},
  ]},
  { label: 'Insights', items: [
    {path:'/m/ranking/analytics', title:'Analytics', heading:'Ranking analytics', icon:ChartNoAxesCombined, description:'Trends, averages and position bands over any date range.'},
    {path:'/m/ranking/tracking-history', title:'Tracking history', icon:History, description:'Every automatic check: when it ran and what it found.'},
  ]},
  { label: 'Settings', items: [
    {path:'/m/ranking/automation', title:'Automation', icon:Clock3, description:'Schedule and manage the automatic ranking checks.', level:'edit', also:[
      {path:'/m/ranking/search-console', title:'Search Console'},
    ]},
    {path:'/m/ranking/import-export', title:'Import and export', icon:FileUp, description:'Bring in ranking history from Excel, or download it.', level:'manage'},
  ]},
]
export const pages = groups.flatMap(group => group.items)

/** The access level a nav entry (or a screen it holds) needs. */
export const levelFor = page => page?.level ?? page?.parent?.level ?? 'view'

/** The nav entry for a ranking address (sidebar items first, then the screens they hold). */
export function pageFor(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const under = to => path === to || path.startsWith(`${to}/`)
  const direct = pages.filter(page => page.path === '/m/ranking' ? path === page.path : under(page.path))
  if (direct.length) return direct.sort((a, b) => b.path.length - a.path.length)[0]
  for (const page of pages) {
    const extra = page.also?.find(item => under(item.path))
    if (extra) return { ...extra, parent: page }
  }
  return null
}
