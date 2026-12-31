import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/authSessionContext'
import { hasModule } from '../../utils/hubAccess'
import NotFound from './pages/NotFound'
import NoAccess from './pages/NoAccess'
import { levelFor, pageFor } from './utils/navigation'
import { SkeletonPage } from '../../components/dash/Skeleton'
import './index.css'
import './control-states.css'
import './ui-scale.css'
import './design.css'

const Overview = lazy(() => import('./pages/Overview'))
const Keywords = lazy(() => import('./pages/Keywords'))
const ImportPage = lazy(() => import('./pages/ImportPage'))
const ManualTracking = lazy(() => import('./pages/ManualTracking'))
const PlatformPage = lazy(() => import('./pages/PlatformPage'))
const Analytics = lazy(() => import('./pages/Analytics'))
const SearchConsole = lazy(() => import('./pages/SearchConsole'))
const Automation = lazy(() => import('./pages/Automation'))
const TrackingHistory = lazy(() => import('./pages/TrackingHistory'))
const Comparisons = lazy(() => import('./pages/Comparisons'))
const YouTubeHistory = lazy(() => import('./pages/YouTubeHistory'))
const RankingTracker = lazy(() => import('./pages/RankingTracker'))

const platformPaths = { 'india-google': 'google_india', 'india-youtube': 'youtube_india', 'usa-google': 'google_usa', 'usa-youtube': 'youtube_usa' }
const screens = {
  '': <Overview />,
  'ranking-tracker': <RankingTracker />,
  'tracking-history': <TrackingHistory />,
  keywords: <Keywords />,
  'import-export': <ImportPage />,
  'manual-tracking': <ManualTracking />,
  analytics: <Analytics />,
  automation: <Automation />,
  comparisons: <Comparisons />,
  'search-console': <SearchConsole />,
  ...Object.fromEntries(Object.entries(platformPaths).map(([path, platform]) => [path, <PlatformPage key={path} platform={platform} />])),
}

const loading = <SkeletonPage />

// Everything under /m/ranking. Paths here are relative to that prefix.
export default function RankingModule() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  if (!hasModule(user, 'ranking')) return <Navigate to="/hub" replace />
  // A screen that needs more than the person's level explains why instead of failing on save.
  const level = levelFor(pageFor(pathname))
  if (!hasModule(user, 'ranking', level)) return <div className="ranking-module"><NoAccess level={level}/></div>
  // Each screen fades in when you move between them, as the hub's own pages do.
  return <div className="ranking-module">
    <div key={pathname} className="hub-enter"><Suspense fallback={loading}>
      <Routes>
        {Object.entries(screens).map(([path, element]) => path
          ? <Route key={path} path={path} element={element} />
          : <Route key="overview" index element={element} />)}
        <Route path="youtube-history/:platform/:keywordId/:videoId" element={<YouTubeHistory />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense></div>
  </div>
}

