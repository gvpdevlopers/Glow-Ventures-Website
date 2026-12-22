import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/authSessionContext'
import { hasModule } from '../../utils/hubAccess'
import { relayPages } from './navigation'

// Relay Desk's screens are built as their own page (hub-apps/relay.html) and run
// in a frame, so their Tailwind theme never mixes with the hub's. The frame reads
// these settings from this page; the hub sidebar picks the screen with the #hash.
window.__GLOW_RELAY__ = {
  api: `${import.meta.env.VITE_API_URL || '/api'}/m/relay`,
  onUnauthorized: () => window.dispatchEvent(new Event('content-dashboard:unauthorized')),
}

export default function RelayModule() {
  const { user } = useAuth()
  const { '*': rest = '' } = useParams()
  const [loaded, setLoaded] = useState(false)
  if (!hasModule(user, 'relay')) return <Navigate to="/hub" replace />
  const page = relayPages.find((item) => item.hash === `/${rest}`)
  if (!page) return <Navigate to="/m/relay" replace />
  if (!hasModule(user, 'relay', page.level)) return <Navigate to="/m/relay" replace />

  // Fills the page area under the top bar (hub-bleed undoes the page padding; see hub-shell.css).
  return <div className="hub-bleed">
    {!loaded && <p className="absolute inset-x-0 top-10 text-center text-sm text-zinc-500" role="status">Loading Relay Desk…</p>}
    <iframe
      title="Relay Desk"
      src={`${import.meta.env.BASE_URL}hub-apps/relay.html#${page.hash}`}
      onLoad={() => setLoaded(true)}
      className="hub-frame"
    />
  </div>
}
