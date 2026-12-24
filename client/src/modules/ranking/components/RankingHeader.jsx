import { useLocation } from 'react-router-dom'
import { PageHeader } from '../../../components/dash'
import { pageFor } from '../utils/navigation'

/** The page title every Ranking screen opens with. Title and description come from the nav unless given. */
export default function RankingHeader({ title, description, actions, children }) {
  const { pathname } = useLocation()
  const page = pageFor(pathname)
  return <PageHeader title={title ?? page?.title ?? 'Ranking'} description={description ?? page?.description} actions={actions}>{children}</PageHeader>
}
