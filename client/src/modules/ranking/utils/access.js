import { useAuth } from '../../../context/authSessionContext'
import { hasModule } from '../../../utils/hubAccess'

/** What the signed-in person may do in Ranking. The server enforces the same rules; this only hides what would be refused. */
export function useRankingAccess() {
  const { user } = useAuth()
  return { canEdit: hasModule(user, 'ranking', 'edit'), canManage: hasModule(user, 'ranking', 'manage') }
}
