import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/authSessionContext'
import { hasModule } from '../../utils/hubAccess'

// Cash Book keeps its own screen (public/hub-apps/cashbook.html, built from the
// old app) and runs in a frame on the hub's own address. The frame reads these
// settings from this page: where the API is, and what to do when the hub
// session ends. It uses the hub login cookie; it has no login of its own.
const API = `${import.meta.env.VITE_API_URL || '/api'}/m/cashbook`
const FRAME_SRC = '/hub-apps/cashbook.html'

// Set when this file loads (only on /m/cashbook), so it exists before the frame's script runs.
window.__GLOW_CASHBOOK__ = {
  api: API,
  onUnauthorized: () => window.dispatchEvent(new Event('content-dashboard:unauthorized')),
}

export default function CashbookModule() {
  const { user } = useAuth()
  const [loaded, setLoaded] = useState(false)

  if (!hasModule(user, 'cashbook')) return <Navigate to="/hub" replace />

  // Fills the page area under the header: the negative margins undo <main>'s padding.
  return <div className="relative -mx-5 -mb-10 -mt-8 lg:-mx-8 xl:-mx-10">
    {!loaded && <p className="absolute inset-x-0 top-10 text-center text-sm text-zinc-500" role="status">Loading the Cash Book…</p>}
    <iframe
      title="Cash Book"
      src={FRAME_SRC}
      onLoad={() => setLoaded(true)}
      className="block h-[calc(100dvh-4rem)] w-full border-0 lg:h-[calc(100dvh-5rem)]"
    />
  </div>
}
