import DateField from '../../../components/dash/DateField'
import ChartTooltip from '../components/ChartTooltip'
import CustomSelect from '../components/CustomSelect'
import RankingHeader from '../components/RankingHeader'
import { Panel, Delta } from '../components/design'
import { useRankingAccess } from '../utils/access'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { LineChart, Line, ResponsiveContainer, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts'
import { api } from '../services/api'
import { defaultMetric, metricLabel, metricOptions, sourceOptions, sourceLabel, platformLabel, statusLabel, dateLabel, errorMessage } from '../utils/ranking'
import './rankings.css'
import YouTubeTracking from './YouTubeTracking'
import LoadFailed from '../components/LoadFailed'
import { SkeletonTable } from '../../../components/dash/Skeleton'

const TINT = 'var(--tint-m-ranking)'
const CHECKED = ['ranked', 'available', 'not_found_within_depth']

/** A position, or a quiet word when there is none: "Not in top 100" reads better than a status column. */
function Position({ record }) {
  if (record?.position != null) return record.position
  if (record?.status === 'not_found_within_depth') return <span className="pf-quiet">{record.metadata?.maxRankDepth ? `Not in top ${record.metadata.maxRankDepth}` : 'Not found'}</span>
  if (record?.status === 'error') return <span className="pf-error">Check failed</span>
  return <span className="pf-quiet" title={record ? statusLabel(record.status) : 'No measurement'}>—</span>
}

function Pager({ page, pages, onPage, label }) {
  if (pages <= 1) return null
  return <nav className="pf-pager" aria-label={label}>
    <button type="button" className="rk-secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
    <span>Page {page} of {pages}</span>
    <button type="button" className="rk-secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
  </nav>
}

function History({ platform, source, metric, keyword, onClose }) {
  const [retry, setRetry] = useState(0)
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [page, setPage] = useState(1), [state, setState] = useState({ loading: true }), [chart, setChart] = useState([])
  const panel = useRef(null)
  useEffect(() => { panel.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [])
  useEffect(() => {
    const c = new AbortController(); setState({ loading: true })
    const params = { platform, source, metricType: metric, from, to, page, limit: 10 }
    Promise.all([
      api.get(`/rankings/history/${keyword._id}`, { params, signal: c.signal }),
      api.get(`/rankings/history/${keyword._id}`, { params: { ...params, page: 1, limit: 100 }, signal: c.signal }),
    ]).then(([table, trend]) => { setState({ ...table.data, loading: false }); setChart([...trend.data.items].reverse()) })
      .catch(e => { if (!c.signal.aborted) setState({ loading: false, error: errorMessage(e) }) })
    return () => c.abort()
  }, [platform, source, metric, keyword._id, from, to, page, retry])
  // A new target video starts a new line, so the chart never joins two different videos.
  const points = chart.flatMap((r, i) => source === 'youtube_api' && i > 0 && chart[i - 1].metadata?.videoId !== r.metadata?.videoId ? [{ date: r.date, position: null }, r] : [r])
  const titleId = `history-${keyword._id}`
  return <div ref={panel} className="pf-history" id="keyword-history">
    <Panel titleId={titleId} title={keyword.keyword} action={<button type="button" className="rk-secondary" onClick={onClose}><X size={15} aria-hidden="true" />Close</button>}>
      <p className="pf-sub">{sourceLabel(source)} · {metricLabel(metric)}</p>
      <div className="pf-filters">
        <label className="rk-field rk-field--inline"><span>From</span><DateField max={to || undefined} value={from} onChange={e => { setFrom(e.target.value); setPage(1) }} /></label>
        <label className="rk-field rk-field--inline"><span>To</span><DateField min={from || undefined} value={to} onChange={e => { setTo(e.target.value); setPage(1) }} /></label>
      </div>
      {state.error ? <LoadFailed error={state.error} what="the history" onRetry={() => setRetry(x => x + 1)} />
        : state.loading ? <SkeletonTable bare rows={5} columns={2} label="Loading history" />
        : <>
          {chart.some(r => typeof r.position === 'number')
            ? <div className="pf-chart" role="img" aria-label={`${keyword.keyword}: position over time. The table below lists every check.`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--color-border-soft)" />
                  <XAxis dataKey="date" tickFormatter={dateLabel} minTickGap={24} axisLine={false} tickLine={false} tickMargin={9} tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} />
                  <YAxis reversed domain={['auto', 'auto']} allowDecimals={false} width={38} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} />
                  <Tooltip cursor={{ stroke: 'var(--color-text-muted)', strokeDasharray: '3 3' }} content={<ChartTooltip labelFormatter={dateLabel} />} />
                  <Line type="linear" dataKey="position" name="Position" stroke={TINT} strokeWidth={2} connectNulls={false} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            : <p className="rk-empty">No positions in this date range.</p>}
          {state.items?.length ? <div className="rk-table-wrap" tabIndex={0} role="region" aria-label={`${keyword.keyword} history`}>
            <table className="rk-table">
              <thead><tr><th scope="col">Date</th><th scope="col" className="num">Position</th>{source === 'youtube_api' && <th scope="col">Video</th>}</tr></thead>
              <tbody>{state.items.map(r => <tr key={r._id}>
                <td>{dateLabel(r.date)}</td>
                <td className="num"><Position record={r} /></td>
                {source === 'youtube_api' && <td className="pf-quiet">{r.metadata?.videoId || '—'}</td>}
              </tr>)}</tbody>
            </table>
          </div> : <p className="rk-empty">No checks in this date range.</p>}
          <Pager page={page} pages={state.totalPages || 0} onPage={setPage} label="History pages" />
        </>}
    </Panel>
  </div>
}

export default function PlatformPage({ platform, comparisonOnly = false }) {
  const [retry, setRetry] = useState(0)
  const { canEdit } = useRankingAccess()
  const [source, setSource] = useState('manual'), picked = useRef(false), [metric, setMetric] = useState(defaultMetric(platform)), [comparison, setComparison] = useState('available'), [search, setSearch] = useState(''), [page, setPage] = useState(1), [state, setState] = useState({ loading: true }), [selected, setSelected] = useState(null)
  useEffect(() => { picked.current = false; setSource('manual'); setMetric(defaultMetric(platform)); setSearch(''); setPage(1); setSelected(null) }, [platform])
  useEffect(() => {
    const c = new AbortController()
    const timer = setTimeout(() => {
      setState(s => ({ ...s, loading: true, error: '' }))
      api.get('/rankings/platform', { params: { platform, source, metricType: metric, comparison, search, page, limit: 20 }, signal: c.signal }).then(({ data }) => {
        // Nothing entered by hand yet: show the imported positions instead of an empty table.
        if (!picked.current && source === 'manual' && !search && page === 1 && data.total > 0 && data.items.every(item => !item.current)) { picked.current = true; setSource('excel_import'); return }
        setState({ ...data, loading: false })
      }).catch(e => { if (!c.signal.aborted) setState({ loading: false, error: errorMessage(e) }) })
    }, search ? 250 : 0)
    return () => { clearTimeout(timer); c.abort() }
  }, [platform, source, metric, comparison, search, page, retry])
  function reset(fn, value) { fn(value); setPage(1); setSelected(null) }
  const google = platform.startsWith('google')
  const sources = sourceOptions(platform), metrics = metricOptions(platform)
  const items = state.items || []
  return <div className="rankings-page pf-page">
    {!comparisonOnly && <RankingHeader title={platformLabel(platform)}
      description={google ? 'Positions compared with the previous check. Exact positions and Search Console averages are kept apart.' : 'Positions compared with the previous check. Channel videos and fixed target videos are kept apart.'}
      actions={canEdit && <Link to="/m/ranking/manual-tracking" className="rk-primary">Add rankings</Link>} />}
    {!comparisonOnly && !google && <YouTubeTracking key={platform} platform={platform} />}
    <Panel titleId="positions-title" title="Keyword positions" action={state.total > 0 && <span className="pf-count">{state.total} {state.total === 1 ? 'keyword' : 'keywords'}</span>}>
      <div className="pf-filters">
        {sources.length > 1 && <label className="rk-field rk-field--inline"><span>Source</span><CustomSelect aria-label="Source" value={source} onChange={e => { picked.current = true; reset(setSource, e.target.value) }}>{sources.map(s => <option key={s} value={s}>{sourceLabel(s)}</option>)}</CustomSelect></label>}
        {metrics.length > 1 && <label className="rk-field rk-field--inline"><span>Measure</span><CustomSelect aria-label="Measurement" value={metric} onChange={e => reset(setMetric, e.target.value)}>{metrics.map(m => <option key={m} value={m}>{metricLabel(m)}</option>)}</CustomSelect></label>}
        <label className="rk-field rk-field--inline"><span>Compare with</span><CustomSelect aria-label="Compare with" value={comparison} onChange={e => reset(setComparison, e.target.value)}><option value="available">Previous check</option><option value="calendar">The day before</option></CustomSelect></label>
        <label className="pf-search"><Search size={16} aria-hidden="true" /><input type="search" value={search} aria-label="Search keywords" placeholder="Search keywords" onChange={e => reset(setSearch, e.target.value)} /></label>
      </div>
      {state.error ? <LoadFailed error={state.error} what="the positions" onRetry={() => setRetry(x => x + 1)} />
        : state.loading && !items.length ? <SkeletonTable bare rows={8} columns={5} label="Loading positions" />
        : !items.length ? <p className="rk-empty">{search ? `No keywords match “${search}”.` : 'No keywords yet. Add keywords to start tracking.'}</p>
        : <>
          {items.every(item => !item.current && !item.previous) && <p className="pf-sub pf-sub--note">No {sourceLabel(source).toLowerCase()} positions recorded for these keywords yet.</p>}
          <div className="rk-table-wrap" tabIndex={0} role="region" aria-label="Keyword positions table" aria-busy={state.loading || undefined}>
            <table className="rk-table">
              <thead><tr><th scope="col">Keyword</th><th scope="col" className="num">Current</th><th scope="col" className="num">Previous</th><th scope="col" className="num">Change</th><th scope="col">Last checked</th></tr></thead>
              <tbody>{items.map(({ keyword, current, previous, change }) => <tr key={keyword._id} className={selected?._id === keyword._id ? 'is-selected' : undefined}>
                <td className="rk-keyword"><button type="button" className="pf-keyword" aria-label={`${keyword.keyword}, show history`} aria-pressed={selected?._id === keyword._id} onClick={() => setSelected(s => s?._id === keyword._id ? null : keyword)}>{keyword.keyword}</button>{!keyword.isActive && <span className="pf-quiet"> · paused</span>}</td>
                <td className="num"><Position record={current} /></td>
                <td className="num"><Position record={previous} /></td>
                <td className="num"><Delta value={change} /></td>
                <td className="pf-quiet">{current && CHECKED.includes(current.status) ? dateLabel(current.date) : '—'}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <Pager page={page} pages={state.totalPages || 0} onPage={setPage} label="Keyword pages" />
        </>}
    </Panel>
    {selected && <History key={`${selected._id}-${platform}-${source}-${metric}`} platform={platform} source={source} metric={metric} keyword={selected} onClose={() => setSelected(null)} />}
  </div>
}
