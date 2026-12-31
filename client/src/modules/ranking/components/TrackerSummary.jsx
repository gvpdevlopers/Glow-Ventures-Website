import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, RefreshCw, Search, TableProperties } from 'lucide-react'
import CustomSelect from './CustomSelect'
import RankingHeader from './RankingHeader'
import LoadFailed from './LoadFailed'
import { api } from '../services/api'
import { errorMessage } from '../utils/ranking'
import { SkeletonLine } from '../../../components/dash/Skeleton'

const dateLabel = value => value ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : '—'
const SOURCES = [['manual', 'Manual'], ['google_search_console', 'Search Console'], ['youtube_api', 'YouTube API']]

/** Position and change for one market. A keyword not tracked there shows a dash; "NF" when not found. */
function Rank({ cell }) {
  if (!cell) return <span className="ts-none" aria-label="Not tracked">—</span>
  if (cell.position == null) return <span className="ts-none" title={cell.status === 'not_found_within_depth' ? 'Not found within the checked depth' : 'No position yet'}>{cell.status === 'not_found_within_depth' ? 'NF' : '—'}</span>
  return <strong className="ts-rank">{cell.position}</strong>
}
function Change({ cell }) {
  const value = cell?.change
  if (value == null) return <span className="ts-none" aria-label="No comparison">—</span>
  if (value === 0) return <span className="ts-none" aria-label="No change">—</span>
  const up = value > 0
  return <span className={`ts-change ${up ? 'ts-change--up' : 'ts-change--down'}`} aria-label={`${up ? 'Up' : 'Down'} ${Math.abs(value)}`}>{up ? <ArrowUp size={15} aria-hidden="true" /> : <ArrowDown size={15} aria-hidden="true" />}{Math.round(Math.abs(value) * 100) / 100}</span>
}

/** A small line of positions over the range, best at the top. Green when the range ended better than it began. */
function Sparkline({ points, from, to }) {
  if (!points?.length) return <span className="ts-none">No checks</span>
  const w = 150, h = 34, start = Date.parse(`${from}T00:00:00Z`), span = Math.max(1, Date.parse(`${to}T00:00:00Z`) - start)
  const values = points.map(p => p.position), min = Math.min(...values), max = Math.max(...values), range = Math.max(1, max - min)
  const xy = points.map(p => [((Date.parse(`${p.date}T00:00:00Z`) - start) / span) * (w - 4) + 2, ((p.position - min) / range) * (h - 8) + 4])
  const moved = values[0] - values.at(-1), tone = moved > 0 ? 'up' : moved < 0 ? 'down' : 'flat'
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${xy[0][0].toFixed(1)},${h} ${line} ${xy.at(-1)[0].toFixed(1)},${h}`
  return <svg className={`ts-spark ts-spark--${tone}`} width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${points.length} checks, from ${values[0]} to ${values.at(-1)}`}>
    {xy.length > 1 && <polygon points={area} className="ts-spark__fill" />}
    {xy.length > 1 ? <polyline points={line} className="ts-spark__line" /> : <circle cx={xy[0][0]} cy={xy[0][1]} r="2.5" className="ts-spark__dot" />}
  </svg>
}

/**
 * The Ranking tracker's summary (Dec 2026 design): one row per keyword and search engine with the latest
 * India and USA positions, their change and a 30-day line. Daily entry is the grid behind `onDaily`.
 */
export default function TrackerSummary({ onDaily, canEdit }) {
  const [params] = useSearchParams(), start = params.get('platform') || ''
  const [country, setCountry] = useState(start.endsWith('_usa') ? 'usa' : start.endsWith('_india') ? 'india' : 'all')
  const [platform, setPlatform] = useState(start.startsWith('youtube') ? 'youtube' : start.startsWith('google') ? 'google' : 'all')
  const [source, setSource] = useState('manual'), [search, setSearch] = useState(''), [sort, setSort] = useState({ key: 'keyword', dir: 1 })
  const [size, setSize] = useState(10), [page, setPage] = useState(1), [retry, setRetry] = useState(0)
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    const c = new AbortController(), timer = setTimeout(() => {
      setState(s => ({ ...s, loading: true, error: '' }))
      api.get('/rankings/summary', { params: { source, platform, country, search, days: 30 }, signal: c.signal })
        .then(({ data }) => setState({ loading: false, data })).catch(e => { if (!c.signal.aborted) setState({ loading: false, error: errorMessage(e) }) })
    }, search ? 250 : 0)
    return () => { clearTimeout(timer); c.abort() }
  }, [source, platform, country, search, retry])
  // Search Console reads Google only and the YouTube API YouTube only, so the platform follows the source.
  function changeSource(value) { setSource(value); if (value === 'google_search_console') setPlatform('google'); if (value === 'youtube_api') setPlatform('youtube'); setPage(1) }
  const rows = useMemo(() => {
    const list = [...(state.data?.rows || [])], rank = (row, c) => row.markets[c]?.position ?? Infinity
    return list.sort((a, b) => sort.key === 'keyword' ? a.keyword.localeCompare(b.keyword, undefined, { sensitivity: 'base' }) * sort.dir : (rank(a, sort.key) - rank(b, sort.key)) * sort.dir || a.keyword.localeCompare(b.keyword))
  }, [state.data, sort])
  const pages = Math.max(1, Math.ceil(rows.length / size)), current = Math.min(page, pages), shown = rows.slice((current - 1) * size, current * size)
  const last = rows.map(r => r.lastChecked).filter(Boolean).sort().at(-1)
  const sortBy = key => { setSort(s => ({ key, dir: s.key === key ? -s.dir : 1 })); setPage(1) }
  const ariaSort = key => sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'
  function download() {
    const cell = (row, c) => row.markets[c] ? [row.markets[c].position ?? (row.markets[c].status === 'not_found_within_depth' ? 'NF' : ''), row.markets[c].change ?? ''] : ['', '']
    const lines = [['Keyword', 'Platform', 'India rank', 'India change', 'USA rank', 'USA change', 'Last checked'], ...rows.map(r => [r.keyword, r.engine === 'youtube' ? 'YouTube' : 'Google', ...cell(r, 'india'), ...cell(r, 'usa'), r.lastChecked || ''])]
    const csv = lines.map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), a = document.createElement('a')
    a.href = url; a.download = `ranking-summary-${state.data?.to || 'today'}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const pageList = Array.from({ length: pages }, (_, i) => i + 1).filter(n => pages <= 7 || n === 1 || n === pages || Math.abs(n - current) <= 1)

  return <div className="tracker ts">
    <RankingHeader actions={<div className="rk-actions ts-head">
      <span className="ts-last">Last checked: {last ? dateLabel(last) : '—'}</span>
      <button type="button" className="rk-icon-btn" onClick={() => setRetry(x => x + 1)} aria-label="Refresh" title="Refresh"><RefreshCw size={17} aria-hidden="true" className={state.loading ? 'ts-spin' : ''} /></button>
      <button type="button" className="rk-icon-btn" onClick={download} disabled={!rows.length} aria-label="Download as CSV" title="Download as CSV"><Download size={17} aria-hidden="true" /></button>
      <button type="button" className="rk-primary" onClick={onDaily}><TableProperties size={17} aria-hidden="true" />{canEdit ? 'Enter daily positions' : 'Daily positions'}</button>
    </div>} />
    <div className="ts-filters">
      <label className="rk-field"><span>Market</span><CustomSelect value={country} onChange={e => { setCountry(e.target.value); setPage(1) }}><option value="all">All</option><option value="india">India</option><option value="usa">USA</option></CustomSelect></label>
      <label className="rk-field"><span>Source</span><CustomSelect value={source} onChange={e => changeSource(e.target.value)}>{SOURCES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</CustomSelect></label>
      <label className="rk-field"><span>Platform</span><CustomSelect value={platform} onChange={e => { setPlatform(e.target.value); setPage(1) }}><option value="all" disabled={source !== 'manual'}>All platforms</option><option value="google" disabled={source === 'youtube_api'}>Google</option><option value="youtube" disabled={source === 'google_search_console'}>YouTube</option></CustomSelect></label>
      <label className="ts-search"><Search size={17} aria-hidden="true" /><span className="sr-only">Search keyword</span><input value={search} placeholder="Search keyword" onChange={e => { setSearch(e.target.value); setPage(1) }} /></label>
    </div>
    {state.error ? <LoadFailed error={state.error} what="the ranking summary" onRetry={() => setRetry(x => x + 1)} /> : <section className="rk-panel ts-panel" aria-label="Keyword positions">
      <div className="ts-panel__top"><strong>{state.loading && !state.data ? <SkeletonLine label="Loading keywords" width="6rem" /> : `${rows.length} ${rows.length === 1 ? 'keyword' : 'keywords'}`}</strong><span>Lower position is better</span></div>
      {!state.loading && !rows.length ? <p className="rk-empty">{search ? 'No keywords match this search.' : 'No active keywords are tracked for these filters.'}</p> : <div className="ts-table-wrap" tabIndex={0} role="region" aria-label="Keyword positions, scrollable table"><table className="rk-table ts-table">
        <thead><tr>
          <th aria-sort={ariaSort('keyword')}><button type="button" onClick={() => sortBy('keyword')}>Keyword</button></th><th>Platform</th>
          <th className="num" aria-sort={ariaSort('india')}><button type="button" onClick={() => sortBy('india')}>India rank<span>(position)</span></button></th><th className="num">Change<span>(IN)</span></th>
          <th className="num" aria-sort={ariaSort('usa')}><button type="button" onClick={() => sortBy('usa')}>USA rank<span>(position)</span></button></th><th className="num">Change<span>(US)</span></th>
          <th>Trend (last 30 days)</th><th>Last checked</th><th><span className="sr-only">Open</span></th>
        </tr></thead>
        <tbody>{shown.map(row => {
          const trend = row.markets[country === 'usa' ? 'usa' : 'india']?.trend?.length ? row.markets[country === 'usa' ? 'usa' : 'india'].trend : row.markets.usa?.trend
          return <tr key={`${row.keywordId}-${row.engine}`}>
            <td className="rk-keyword" title={row.keyword}>{row.keyword}</td><td>{row.engine === 'youtube' ? 'YouTube' : 'Google'}</td>
            <td className="num"><Rank cell={row.markets.india} /></td><td className="num"><Change cell={row.markets.india} /></td>
            <td className="num"><Rank cell={row.markets.usa} /></td><td className="num"><Change cell={row.markets.usa} /></td>
            <td><Sparkline points={trend} from={state.data.from} to={state.data.to} /></td>
            <td className="ts-date">{dateLabel(row.lastChecked)}</td>
            <td><button type="button" className="ts-open" onClick={() => onDaily({ keyword: row.keyword, platform: `${row.engine}_${row.markets.india ? 'india' : 'usa'}` })} aria-label={`Open daily positions for ${row.keyword}`}><ChevronRight size={18} aria-hidden="true" /></button></td>
          </tr>
        })}</tbody>
      </table></div>}
      {rows.length > 0 && <div className="ts-foot">
        <span>Showing {(current - 1) * size + 1}–{Math.min(rows.length, current * size)} of {rows.length} keywords</span>
        <div className="ts-foot__right">
          <label className="rk-field rk-field--inline"><span>Rows per page</span><CustomSelect value={String(size)} onChange={e => { setSize(Number(e.target.value)); setPage(1) }}>{[10, 25, 50].map(n => <option key={n} value={n}>{n}</option>)}</CustomSelect></label>
          <nav className="ts-pager" aria-label="Pages">
            <button type="button" className="rk-icon-btn" disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Previous page"><ChevronLeft size={17} aria-hidden="true" /></button>
            {pageList.map((n, i) => <span key={n} className="ts-pager__item">{i > 0 && n - pageList[i - 1] > 1 && <span className="ts-gap" aria-hidden="true">…</span>}<button type="button" className={`rk-icon-btn${n === current ? ' is-current' : ''}`} aria-current={n === current ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button></span>)}
            <button type="button" className="rk-icon-btn" disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Next page"><ChevronRight size={17} aria-hidden="true" /></button>
          </nav>
        </div>
      </div>}
    </section>}
  </div>
}
