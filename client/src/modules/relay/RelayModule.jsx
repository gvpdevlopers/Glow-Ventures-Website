import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/authSessionContext'
import { hasModule } from '../../utils/hubAccess'
import { relayPages } from './navigation'
import PageLoader from '../../components/PageLoader'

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
  const frame = useRef(null)
  const navigate = useNavigate()
  const current = `/m/relay${rest ? `/${rest.replace(/\/$/, '')}` : ''}`

  // The frame reports its screen (main.tsx, ReportPath); the hub address and tabs follow.
  // Replace, so Back steps through the frame's own history.
  useEffect(() => {
    const follow = (event) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return
      if (event.data?.type !== 'glow:relay-path' || typeof event.data.path !== 'string') return
      const next = relayPages.find((item) => item.hash === (event.data.path.replace(/\/+$/, '') || '/'))
      if (next && next.path !== current) navigate(next.path, { replace: true })
    }
    window.addEventListener('message', follow)
    return () => window.removeEventListener('message', follow)
  }, [navigate, current])

  if (!hasModule(user, 'relay')) return <Navigate to="/hub" replace />
  const page = relayPages.find((item) => item.hash === `/${rest}`)
  if (!page) return <Navigate to="/m/relay" replace />
  if (!hasModule(user, 'relay', page.level)) return <Navigate to="/m/relay" replace />

  // Fills the page area under the top bar (hub-bleed undoes the page padding; see hub-shell.css).
  return <div className="hub-bleed">
    {!loaded && <PageLoader overlay label="Loading SMM Support" />}
    <iframe
      ref={frame}
      title="SMM Support"
      src={`${import.meta.env.BASE_URL}hub-apps/relay.html#${page.hash}`}
      onLoad={() => setLoaded(true)}
      className="hub-frame"
    />
  </div>
}
