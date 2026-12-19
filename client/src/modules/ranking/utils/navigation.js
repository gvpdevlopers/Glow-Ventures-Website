import { LayoutDashboard, KeyRound, Table2, History, ChartNoAxesCombined, Clock3, FileUp } from 'lucide-react'

// Ranking's screens, shown as a section of the Glow Hub sidebar.
// `level` hides screens that need more than view access.
export const groups = [
  { label: 'Workspace', items: [
    {path:'/m/ranking', title:'Overview', icon:LayoutDashboard, description:'A clear view of your search performance across markets.'},
    {path:'/m/ranking/ranking-tracker', title:'Ranking Tracker', icon:Table2},
    {path:'/m/ranking/keywords', title:'Keywords', icon:KeyRound, description:'Your central list of tracked keywords.'},
  ]},
  { label: 'Insights', items: [
    {path:'/m/ranking/analytics', title:'Analytics', icon:ChartNoAxesCombined, description:'Explore ranking trends and historical performance.'},
    {path:'/m/ranking/tracking-history', title:'Tracking History', icon:History},
  ]},
  { label: 'Settings', items: [
    {path:'/m/ranking/automation', title:'Automation', icon:Clock3, description:'Manage tracking schedules and job history.', level:'edit'},
    {path:'/m/ranking/import-export', title:'Import / Export', icon:FileUp, description:'Bring historical ranking data into your workspace.', level:'manage'},
  ]},
]
export const pages = groups.flatMap(group => group.items)
