import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/authSessionContext'
import { hasModule, moduleLevel } from '../../utils/hubAccess'
import { cashbookPages } from './navigation'
import { SkeletonPage } from '../../components/dash/Skeleton'

// Cash Book keeps its own screen (public/hub-apps/cashbook.html, built from the
// old app) and runs in a frame on the hub's own address. The frame reads these
// settings from this page: where the API is, and what to do when the hub
// session ends. It uses the hub login cookie; it has no login of its own.
// The hub sidebar picks the screen with the frame's #hash, and the frame calls
// onNavigate when someone moves to another screen from inside it.
const API = `${import.meta.env.VITE_API_URL || '/api'}/m/cashbook`
// Follows the build's base: /hub-apps/ in dev, /dashboard-app/hub-apps/ in the dashboard build.
const FRAME_SRC = `${import.meta.env.BASE_URL}hub-apps/cashbook.html`

// Set when this file loads (only on /m/cashbook), so it exists before the frame's script runs.
const settings = window.__GLOW_CASHBOOK__ = {
  api: API,
  onUnauthorized: () => window.dispatchEvent(new Event('content-dashboard:unauthorized')),
  onNavigate: () => {},
}

export default function CashbookModule() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { '*': rest = '' } = useParams()
  // The hub's loader stays until the frame has drawn its first screen (it posts glow:cashbook-ready),
  // not just until the page file has loaded; a timeout after load stops it from hanging.
  const [loaded, setLoaded] = useState(false)
  const frame = useRef(null)
  useEffect(() => {
    const ready = (event) => {
      if (event.origin === window.location.origin && event.source === frame.current?.contentWindow && event.data?.type === 'glow:cashbook-ready') setLoaded(true)
    }
    window.addEventListener('message', ready)
    return () => window.removeEventListener('message', ready)
  }, [])
  const pages = cashbookPages(moduleLevel(user, 'cashbook'))
  const path = rest ? `/m/cashbook/${rest.replace(/\/$/, '')}` : '/m/cashbook'
  const page = pages.find((item) => item.path === path)

  useEffect(() => {
    settings.onNavigate = (tab) => {
      const next = pages.find((item) => item.tab === tab)
      if (next && next.path !== window.location.pathname) navigate(next.path)
    }
    return () => { settings.onNavigate = () => {} }
  }, [navigate, pages])

  if (!hasModule(user, 'cashbook')) return <Navigate to="/hub" replace />
  if (!page) return <Navigate to="/m/cashbook" replace />

  // Fills the page area under the top bar (hub-bleed undoes the page padding; see hub-shell.css).
  return <div className="hub-bleed">
    {!loaded && <SkeletonPage overlay label="Loading the Cash Book" />}
    <iframe
      title="Cash Book"
      src={`${FRAME_SRC}#${page.tab}`}
      ref={frame}
      onLoad={() => window.setTimeout(() => setLoaded(true), 12000)}
      className="hub-frame"
    />
  </div>
}
