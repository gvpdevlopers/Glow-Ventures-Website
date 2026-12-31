import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import CustomSelect from '../components/CustomSelect'
import RankingHeader from '../components/RankingHeader'
import LoadFailed from '../components/LoadFailed'
import { Tag } from '../components/design'
import { RefreshButton } from '../../../components/dash'
import { api } from '../services/api'
import { useRankingAccess } from '../utils/access'
import { engineOf, errorMessage, marketShort } from '../utils/ranking'
import './tracking-history.css'
import { SkeletonLine, SkeletonTable } from '../../../components/dash/Skeleton'

const STATES = ['pending', 'running', 'completed', 'partial', 'failed']
const LABELS = { pending: 'Pending', running: 'Running', completed: 'Completed', partial: 'Partially completed', failed: 'Failed' }
const TONES = { pending: 'quiet', running: 'info', completed: 'success', partial: 'warning', failed: 'danger' }
const zone = { timeZone: 'Asia/Kolkata' }
const stamp = value => value ? new Intl.DateTimeFormat('en-IN', { ...zone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Not yet'
const timeOf = value => new Intl.DateTimeFormat('en-IN', { ...zone, hour: 'numeric', minute: '2-digit' }).format(new Date(value))
const dayKey = value => new Intl.DateTimeFormat('en-CA', { ...zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
const dayLabel = key => new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}T00:00:00Z`))
const count = value => Number.isFinite(value) ? value : 0
const when = job => job.startedAt || job.createdAt
function duration(job) {
  if (!job.startedAt || !job.completedAt) return job.status === 'running' ? 'Running' : '—'
  const seconds = Math.max(0, Math.round((Date.parse(job.completedAt) - Date.parse(job.startedAt)) / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  return minutes < 60 ? `${minutes}m ${seconds % 60}s` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}
const sourceName = job => job.jobType === 'search_console' ? 'Search Console' : 'YouTube API'

function JobDetails({ job }) {
  const total = count(job.totalKeywords)
  return <div className="history-detail" id={`job-${job._id}`}>
    <p className="history-detail__counts"><strong>{count(job.successfulCount)} successful</strong><span aria-hidden="true">|</span><strong className={job.failedCount ? 'history-failure' : ''}>{count(job.failedCount)} failed</strong>{job.skippedCount ? <><span aria-hidden="true">|</span><span>{count(job.skippedCount)} skipped</span></> : null}<span className="history-detail__of">of {total} keyword{total === 1 ? '' : 's'}</span></p>
    <dl className="history-detail__facts">
      <div><dt>Started</dt><dd>{stamp(job.startedAt)}</dd></div>
      <div><dt>Completed</dt><dd>{stamp(job.completedAt)}</dd></div>
      <div><dt>Records saved</dt><dd>{count(job.recordsSaved)}</dd></div>
      <div><dt>Without data</dt><dd>{count(job.noDataCount)}</dd></div>
      {job.latestAvailableDate && <div><dt>Latest reporting date</dt><dd>{job.latestAvailableDate}</dd></div>}
      <div><dt>Job ID</dt><dd><code>{job._id}</code></dd></div>
    </dl>
    {job.jobType === 'search_console' && <p className="history-detail__note">Successful checks can include keywords with no Search Console data.</p>}
    <div className="history-detail__errors"><h3>Errors</h3>{job.errors?.length ? <ul>{job.errors.map((message, index) => <li key={index}>{message}</li>)}</ul> : <p>No errors recorded.</p>}</div>
  </div>
}

function JobRow({ job, expanded, onToggle }) {
  return <>
    <tr className={expanded ? 'history-row-expanded' : ''}>
      <td className="history-time">{when(job) ? timeOf(when(job)) : '—'}</td>
      <td><strong>{sourceName(job)}</strong><small>{job.trigger === 'scheduled' ? 'Scheduled' : 'Manual'} · {engineOf(job.platform)}</small></td>
      <td><span className="history-market">{marketShort(job.platform)}</span></td>
      <td className="num">{count(job.totalKeywords)}</td>
      <td><Tag tone={TONES[job.status] || 'quiet'} dot>{LABELS[job.status] || job.status}</Tag></td>
      <td className="num history-duration">{duration(job)}</td>
      <td className="history-actions"><button type="button" className="history-details-button" onClick={onToggle} aria-expanded={expanded} aria-controls={`job-${job._id}`}>{expanded ? 'Hide details' : 'View details'}<ChevronDown size={15} aria-hidden="true" /></button></td>
    </tr>
    {expanded && <tr className="history-expanded-row"><td colSpan={7}><JobDetails job={job} /></td></tr>}
  </>
}

export default function TrackingHistory() {
  const { canEdit } = useRankingAccess()
  const [filters, setFilters] = useState({ from: '', to: '', source: 'all', country: 'all', status: 'all' })
  const [page, setPage] = useState(1), [version, setVersion] = useState(0), [expanded, setExpanded] = useState(null)
  const [state, setState] = useState({ loading: true, data: null, error: '' })
  const inFlight = useRef(false)
  const refresh = useCallback(() => setVersion(v => v + 1), [])
  useEffect(() => {
    const controller = new AbortController(); let active = true; inFlight.current = false
    async function load(initial = false) {
      if (inFlight.current) return
      inFlight.current = true
      if (initial) setState(old => ({ loading: true, data: old.data, error: '' }))
      try {
        const params = { page, source: filters.source, country: filters.country, status: filters.status, ...(filters.from ? { from: filters.from } : {}), ...(filters.to ? { to: filters.to } : {}) }
        const { data } = await api.get('/automation/jobs', { params, signal: controller.signal })
        if (active) setState({ loading: false, data, error: '' })
      } catch (error) { if (active && !controller.signal.aborted) setState(old => ({ loading: false, data: old.data, error: errorMessage(error) })) }
      finally { if (active) inFlight.current = false }
    }
    load(true)
    const timer = setInterval(() => load(false), 8000)
    return () => { active = false; controller.abort(); clearInterval(timer) }
  }, [page, filters, version])

  const jobs = state.data?.items || [], total = state.data?.total || 0, totalPages = state.data?.totalPages || 0
  const filtered = filters.from || filters.to || filters.source !== 'all' || filters.country !== 'all' || filters.status !== 'all'
  const change = (key, value) => { setFilters(old => ({ ...old, [key]: value })); setPage(1); setExpanded(null) }
  const groups = []
  for (const job of jobs) { const key = when(job) ? dayKey(when(job)) : 'unknown', last = groups.at(-1); if (last?.key === key) last.jobs.push(job); else groups.push({ key, jobs: [job] }) }

  return <div className="history-page">
    <RankingHeader actions={<div className="rk-actions"><RefreshButton auto={false} onClick={refresh} busy={state.loading} />{canEdit && <Link className="rk-primary" to="/m/ranking/automation"><Play size={16} aria-hidden="true" />Run tracking</Link>}</div>} />
    <div className="history-filters">
      <div className="rk-field"><span>Date range</span><div className="history-range"><input type="date" aria-label="From date" value={filters.from} max={filters.to || undefined} onChange={e => change('from', e.target.value)} /><span aria-hidden="true">–</span><input type="date" aria-label="To date" value={filters.to} min={filters.from || undefined} onChange={e => change('to', e.target.value)} /></div></div>
      <label className="rk-field"><span>Source</span><CustomSelect value={filters.source} onChange={e => change('source', e.target.value)}><option value="all">All sources</option><option value="search_console">Search Console</option><option value="youtube_tracking">YouTube API</option></CustomSelect></label>
      <label className="rk-field"><span>Market</span><CustomSelect value={filters.country} onChange={e => change('country', e.target.value)}><option value="all">All markets</option><option value="india">India</option><option value="usa">USA</option></CustomSelect></label>
      <label className="rk-field"><span>Status</span><CustomSelect value={filters.status} onChange={e => change('status', e.target.value)}><option value="all">All statuses</option>{STATES.map(s => <option key={s} value={s}>{LABELS[s]}</option>)}</CustomSelect></label>
      {filtered && <button type="button" className="history-clear" onClick={() => { setFilters({ from: '', to: '', source: 'all', country: 'all', status: 'all' }); setPage(1); setExpanded(null) }}>Clear filters</button>}
    </div>
    <section className="rk-panel history-panel" aria-label="Tracking runs">
      <div className="history-summary"><strong>{state.loading && !state.data ? <SkeletonLine label="Loading runs" width="5rem" /> : `${total} ${total === 1 ? 'run' : 'runs'}`}</strong><span>Times in India (IST)</span></div>
      {state.error && (state.data ? <div className="history-error" role="alert">Could not refresh. Showing the last loaded results. {state.error} <button type="button" onClick={refresh}>Try again</button></div> : <LoadFailed error={state.error} what="tracking history" onRetry={refresh} />)}
      {state.loading && !state.data ? <SkeletonTable rows={6} columns={5} label="Loading tracking history" />
        : !state.data ? null
          : !jobs.length ? <div className="history-empty"><strong>No runs found</strong><span>{filtered ? 'Try changing the filters.' : 'Runs appear here after the first automatic or manual check.'}</span></div>
            : <div className="history-table-wrap" role="region" aria-label="Tracking runs, scrollable table" tabIndex={0}>
              <table className="rk-table history-table">
                <thead><tr><th scope="col">Checked at</th><th scope="col">Source</th><th scope="col">Markets</th><th scope="col" className="num">Keywords checked</th><th scope="col">Result</th><th scope="col" className="num">Duration</th><th scope="col"><span className="sr-only">Details</span></th></tr></thead>
                <tbody>{groups.map(group => <Fragment key={group.key}>
                  <tr className="history-day"><th scope="rowgroup" colSpan={7}>{group.key === 'unknown' ? 'No date' : dayLabel(group.key)}</th></tr>
                  {group.jobs.map(job => <JobRow key={job._id} job={job} expanded={expanded === job._id} onToggle={() => setExpanded(expanded === job._id ? null : job._id)} />)}
                </Fragment>)}</tbody>
              </table>
            </div>}
      {totalPages > 1 && <div className="history-pagination"><span>Page {page} of {totalPages}</span><div><button type="button" className="rk-secondary" disabled={page <= 1 || state.loading} onClick={() => { setExpanded(null); setPage(p => p - 1) }}><ChevronLeft size={15} aria-hidden="true" />Previous</button><button type="button" className="rk-secondary" disabled={page >= totalPages || state.loading} onClick={() => { setExpanded(null); setPage(p => p + 1) }}>Next<ChevronRight size={15} aria-hidden="true" /></button></div></div>}
    </section>
  </div>
}
