import { Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import RankingHeader from '../components/RankingHeader'

/** Shown instead of a screen that needs more Ranking access than the person has. */
export default function NoAccess({ level }) {
  return <>
    <RankingHeader/>
    <section className="placeholder-panel" role="status">
      <div className="placeholder-icon"><Lock size={25} strokeWidth={1.6} aria-hidden="true"/></div>
      <h2>You can't open this page</h2>
      <p>It needs {level === 'manage' ? 'manage' : 'edit'} access to Rankings. Ask an owner if you need it.</p>
      <Link to="/m/ranking" className="button button-secondary">Back to overview</Link>
    </section>
  </>
}
