import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/authSessionContext'
import { hasModule, moduleLevel } from '../../utils/hubAccess'
import { ctrHash, ctrPages } from './navigation'
import { SkeletonPage } from '../../components/dash/Skeleton'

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
  const frame = useRef(null)
  const navigate = useNavigate()
  const path = rest ? `/m/ctr/${rest.replace(/\/$/, '')}` : '/m/ctr'

  // A link clicked inside the frame changes only its #hash. The frame reports
  // its screen (app/App.jsx, ReportPath) and the hub address, breadcrumb and
  // sidebar follow. Replace, so Back steps through the frame's own history.
  useEffect(() => {
    const follow = (event) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return
      if (event.data?.type !== 'glow:ctr-path' || typeof event.data.path !== 'string') return
      const framePath = event.data.path.replace(/\/+$/, '') || '/'
      const page = ctrPages.find((entry) => entry.admin === framePath || entry.staff === framePath)
      if (page && page.path !== path) navigate(page.path, { replace: true })
    }
    window.addEventListener('message', follow)
    return () => window.removeEventListener('message', follow)
  }, [navigate, path])

  if (!hasModule(user, 'ctr')) return <Navigate to="/hub" replace />
  const hash = ctrHash(ctrPages.find((page) => page.path === path), moduleLevel(user, 'ctr'))
  if (!hash) return <Navigate to="/m/ctr" replace />

  // Fills the page area under the top bar (hub-bleed undoes the page padding; see hub-shell.css).
  return <div className="hub-bleed">
    {!loaded && <SkeletonPage overlay label="Loading CTR Monitor" />}
    <iframe
      ref={frame}
      title="CTR Monitor"
      src={`${import.meta.env.BASE_URL}hub-apps/ctr.html#${hash}`}
      onLoad={() => setLoaded(true)}
      className="hub-frame"
    />
  </div>
}
