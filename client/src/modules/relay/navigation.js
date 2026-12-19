import { Activity, Boxes, Inbox, UserCog } from 'lucide-react'

// Relay Desk screens in the hub sidebar. `hash` is the screen inside the frame.
export const relayPages = [
  { path: '/m/relay', hash: '/', title: 'Requests', icon: Inbox, level: 'view', subtitle: 'SMM order issues and follow-ups' },
  { path: '/m/relay/services', hash: '/services', title: 'Services', icon: Boxes, level: 'manage', subtitle: 'Services people can pick for a request' },
  { path: '/m/relay/activity', hash: '/activity', title: 'Team activity', icon: Activity, level: 'manage', subtitle: 'Workload and recent actions' },
  { path: '/m/relay/team', hash: '/team', title: 'Team roles', icon: UserCog, level: 'manage', subtitle: 'Who acts as Team or Senior' },
]
