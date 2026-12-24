import { SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import RankingHeader from '../components/RankingHeader'

/** Any Ranking address that has no screen. */
export default function NotFound() {
  return <>
    <RankingHeader title="Page not found" description="There is no Ranking page at this address."/>
    <section className="placeholder-panel">
      <div className="placeholder-icon"><SearchX size={25} strokeWidth={1.6} aria-hidden="true"/></div>
      <h2>This page doesn't exist</h2>
      <p>The link may be old, or the address has a typo.</p>
      <Link to="/m/ranking" className="button button-secondary">Back to overview</Link>
    </section>
  </>
}
