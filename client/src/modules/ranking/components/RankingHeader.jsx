import { useLocation } from 'react-router-dom'
import { CompactBand } from '../../../components/dash'
import { pageFor } from '../utils/navigation'

/**
 * The light page head every Ranking screen opens with (Dec 2026 design): a big title, one line under it,
 * the page's actions on the right and, when given, a strip of figures. Title and line come from the nav
 * unless given; `heading` in the nav is the longer page title ("Ranking overview" for the Overview tab).
 */
export default function RankingHeader({ title, description, actions, figures, loading = false, children }) {
  const { pathname } = useLocation()
  const page = pageFor(pathname)
  return <>
    <CompactBand start title={title ?? page?.heading ?? page?.title ?? 'Rankings'} line={description === null ? undefined : description ?? page?.description}
      actions={actions} figures={figures} loading={loading} placeholders={figures?.length || 4} />
    {children}
  </>
}
