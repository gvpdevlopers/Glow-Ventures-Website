import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/authSessionContext'
import { hasModule, moduleLevel } from '../../utils/hubAccess'
import { ctrHash, ctrPages } from './navigation'

// CTR Monitor's screens are built as their own page (hub-apps/ctr.html) and run
// in a frame, so their styles never mix with the hub's. The frame reads these
// settings from this page; the hub sidebar picks the screen with the #hash.
window.__GLOW_CTR__ = {
  api: `${import.meta.env.VITE_API_URL || '/api'}/m/ctr`,
  onUnauthorized: () => window.dispatchEvent(new Event('content-dashboard:unauthorized')),
}

export default function CtrModule() {
  const { user } = useAuth()
  const { '*': rest = '' } = useParams()
  const [loaded, setLoaded] = useState(false)
  if (!hasModule(user, 'ctr')) return <Navigate to="/hub" replace />
  const path = rest ? `/m/ctr/${rest.replace(/\/$/, '')}` : '/m/ctr'
  const hash = ctrHash(ctrPages.find((page) => page.path === path), moduleLevel(user, 'ctr'))
  if (!hash) return <Navigate to="/m/ctr" replace />

  // Fills the page area under the top bar (hub-bleed undoes the page padding; see hub-shell.css).
  return <div className="hub-bleed">
    {!loaded && <p className="absolute inset-x-0 top-10 text-center text-sm text-zinc-500" role="status">Loading CTR Monitor…</p>}
    <iframe
      title="CTR Monitor"
      src={`${import.meta.env.BASE_URL}hub-apps/ctr.html#${hash}`}
      onLoad={() => setLoaded(true)}
      className="hub-frame"
    />
  </div>
}
