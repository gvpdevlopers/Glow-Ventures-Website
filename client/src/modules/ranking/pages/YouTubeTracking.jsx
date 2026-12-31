import { useCallback, useEffect, useState } from 'react'
import { Play, Save, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'
import { dateLabel, errorMessage, plainTitle } from '../utils/ranking'
import './rankings.css'
import './search-console.css'
import { useRankingAccess } from '../utils/access'
import { useConfirm } from '../../../components/confirmContext'
import { Panel, Delta, Tag } from '../components/design'
import LoadFailed from '../components/LoadFailed'

const empty = { keywordId: '', videoId: '', title: '', isActive: true }
const JOB = { pending: ['Waiting', 'quiet'], running: ['Running', 'info'], completed: ['Done', 'success'], partial: ['Partly done', 'warning'], failed: ['Failed', 'danger'] }
const startedAt = value => new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

function Position({ record }) {
  if (record?.position != null) return record.position
  if (record?.status === 'not_found_within_depth') return <span className="pf-quiet">{record.metadata?.maxRankDepth ? `Not in top ${record.metadata.maxRankDepth}` : 'Not found'}</span>
  if (record?.status === 'error') return <span className="pf-error">Check failed</span>
  return <span className="pf-quiet">—</span>
}

export default function YouTubeTracking({ platform }) {
  const { canEdit } = useRankingAccess()
  const confirm = useConfirm()
  const [data, setData] = useState(null), [status, setStatus] = useState(null), [form, setForm] = useState(empty), [page, setPage] = useState(1), [search, setSearch] = useState(''), [selected, setSelected] = useState([]), [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const load = useCallback(async () => { try { const [list, stats] = await Promise.all([api.get('/youtube/videos', { params: { platform, page, search } }), api.get('/youtube/status')]); setData(list.data); setStatus(stats.data); setError('') } catch (e) { setError(errorMessage(e)) } }, [platform, page, search])
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t) }, [load])
  useEffect(() => { setForm(empty); setSelected([]); setPage(1) }, [platform])
  const country = platform === 'youtube_india' ? 'India' : 'USA'
  const config = status?.configs?.find(x => x.platform === platform), enabled = config?.enabled
  async function action(kind) {
    setBusy(kind); setError(''); setNotice('')
    try {
      if (kind === 'save') { await api.put('/youtube/videos', { ...form, platform }); setNotice('Target video saved.'); setForm(empty) }
      else if (kind === 'run') {
        const { data: overview } = await api.get('/automation/overview')
        const item = overview.items.find(x => x.platform === platform)
        const count = selected.length ? (item.keywordIds === null ? selected.length : selected.filter(id => item.keywordIds.includes(id)).length) : item.totalKeywords
        if (!count) throw new Error('No selected keywords are eligible for this run.')
        if (!(await confirm({ title: `Check ${country} YouTube now?`, description: `This checks ${count} ${count === 1 ? 'keyword' : 'keywords'} and uses YouTube API quota.`, confirmLabel: 'Check now' }))) return
        await api.post('/youtube/run', { platform, ...(selected.length ? { keywordIds: selected } : {}) })
        setNotice('Check started. Progress shows under Recent checks.')
      } else { await api.put('/youtube/schedule', { platform, enabled: !config?.enabled }); setNotice(config?.enabled ? 'Daily check turned off.' : 'Daily check turned on.') }
      await load()
    } catch (e) { setError(e.message === 'No selected keywords are eligible for this run.' ? e.message : errorMessage(e)) } finally { setBusy('') }
  }
  const jobs = (status?.jobs || []).filter(job => job.platform === platform)
  const running = jobs.some(j => j.status === 'running' || j.status === 'pending')
  const channelMode = data?.channelMode
  const items = data?.items || []
  const toggle = (id, on) => setSelected(s => on ? [...s, id] : s.filter(x => x !== id))
  const schedule = `${config?.frequency === 'weekly' ? 'Weekly on Monday' : 'Daily'} at 10:00 IST`

  return <>
    <Panel titleId="yt-title" title={channelMode ? 'Channel videos' : 'Target videos'}
      action={canEdit && <div className="rk-actions">
        <button type="button" className="rk-secondary" disabled={!!busy || !status} onClick={() => action('schedule')}>{enabled ? 'Turn off daily check' : 'Turn on daily check'}</button>
        <button type="button" className="rk-primary" disabled={!!busy || running || !status?.keyConfigured} onClick={() => action('run')}><Play size={15} aria-hidden="true" />{busy === 'run' ? 'Starting…' : running ? 'Checking…' : `Check now${selected.length ? ` (${selected.length})` : ''}`}</button>
      </div>}>
      <p className="pf-sub">
        {enabled ? schedule : 'Daily check is off'}
        {status?.quota && <> · API quota {status.quota.used} of {status.quota.limit} used today</>}
        {status?.schedulerEnabled === false && <> · the scheduler is off on the server</>}
        {channelMode && <> · first video from {data.channelIds.length} {data.channelIds.length === 1 ? 'channel' : 'channels'}{canEdit && <>, <Link className="rk-link" to="/m/ranking/automation">change channels</Link></>}</>}
      </p>
      {status && !status.keyConfigured && <p className="pf-warn" role="note">The YouTube API key isn’t set on the server, so checks can’t run.</p>}
      {error && (data ? <p className="ranking-error" role="alert">{error}</p> : <LoadFailed error={error} what="YouTube tracking" onRetry={load} />)}
      {notice && <p className="ranking-result" role="status">{notice}</p>}
      <div className="pf-filters">
        {canEdit && <span className="pf-hint">{selected.length ? `${selected.length} selected. Check now runs only these.` : 'Tick keywords to check only those.'}</span>}
        <label className="pf-search"><Search size={16} aria-hidden="true" /><input type="search" value={search} aria-label="Search keywords" placeholder="Search keywords" onChange={e => { setSearch(e.target.value); setPage(1) }} /></label>
      </div>
      {data && !items.length ? <p className="rk-empty">{search ? `No keywords match “${search}”.` : 'No keywords for YouTube yet.'}</p>
        : <div className="rk-table-wrap" tabIndex={0} role="region" aria-label={channelMode ? 'Channel videos table' : 'Target videos table'}>
          <table className="rk-table">
            <thead><tr>
              {canEdit && <th scope="col"><span className="sr-only">Select</span></th>}
              <th scope="col">Keyword</th><th scope="col">{channelMode ? 'Video found' : 'Target video'}</th>
              <th scope="col" className="num">Current</th><th scope="col" className="num">Previous</th><th scope="col" className="num">Change</th><th scope="col">Last checked</th>
              {!channelMode && <th scope="col"><span className="sr-only">Actions</span></th>}
            </tr></thead>
            <tbody>{items.map(({ keyword, video, current, previous, change }) => {
              const matched = current?.metadata
              return <tr key={keyword._id}>
                {canEdit && <td><input aria-label={`Select ${keyword.keyword}`} type="checkbox" checked={selected.includes(keyword._id)} disabled={(!channelMode && !video?.isActive) || !keyword.isActive} onChange={e => toggle(keyword._id, e.target.checked)} /></td>}
                <td className="rk-keyword">{keyword.keyword}{!keyword.isActive && <span className="pf-quiet"> · paused</span>}</td>
                <td className="pf-video">{channelMode
                  ? (matched?.videoUrl ? <a href={matched.videoUrl} target="_blank" rel="noreferrer">{plainTitle(matched.title) || matched.videoId}</a> : <span className="pf-quiet">None found</span>)
                  : video ? <><a href={video.videoUrl} target="_blank" rel="noreferrer">{plainTitle(video.title) || video.videoId}</a>{!video.isActive && <span className="pf-quiet"> · paused</span>}</> : <span className="pf-quiet">Not set</span>}</td>
                <td className="num"><Position record={current} /></td>
                <td className="num"><Position record={previous} /></td>
                <td className="num"><Delta value={change} /></td>
                <td className="pf-quiet">{current ? dateLabel(current.date) : '—'}</td>
                {!channelMode && <td className="pf-row-actions">
                  {canEdit && <button type="button" className="rk-link" onClick={() => setForm({ keywordId: keyword._id, videoId: video?.videoId || '', title: plainTitle(video?.title), isActive: video?.isActive ?? true })}>{video ? 'Edit' : 'Set video'}</button>}
                  {video && <Link className="rk-link" to={`/m/ranking/youtube-history/${platform}/${keyword._id}/${video.videoId}`}>History</Link>}
                </td>}
              </tr>
            })}</tbody>
          </table>
        </div>}
      {(data?.totalPages || 0) > 1 && <nav className="pf-pager" aria-label="Video pages">
        <button type="button" className="rk-secondary" disabled={page <= 1} onClick={() => setPage(x => x - 1)}>Previous</button>
        <span>Page {page} of {data.totalPages}</span>
        <button type="button" className="rk-secondary" disabled={page >= data.totalPages} onClick={() => setPage(x => x + 1)}>Next</button>
      </nav>}
      {form.keywordId && <form className="pf-target" onSubmit={e => { e.preventDefault(); action('save') }}>
        <h3>Target video for {items.find(x => x.keyword._id === form.keywordId)?.keyword.keyword || 'this keyword'}</h3>
        <div className="pf-filters">
          <label className="rk-field"><span>Video ID</span><input value={form.videoId} onChange={e => setForm({ ...form, videoId: e.target.value.trim() })} placeholder="11 characters, from the video link" maxLength={11} required /></label>
          <label className="rk-field"><span>Title (optional)</span><input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} maxLength={300} /></label>
        </div>
        <label className="pf-check"><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} /> Check this video</label>
        <div className="rk-actions">
          <button type="submit" className="rk-primary" disabled={!!busy || running}><Save size={15} aria-hidden="true" />Save video</button>
          <button type="button" className="rk-secondary" onClick={() => setForm(empty)}>Cancel</button>
        </div>
      </form>}
    </Panel>

    {jobs.length > 0 && <Panel titleId="yt-runs" title="Recent checks">
      <div className="rk-table-wrap" tabIndex={0} role="region" aria-label="Recent checks table">
        <table className="rk-table">
          <thead><tr><th scope="col">Started</th><th scope="col">Status</th><th scope="col" className="num">Checked</th><th scope="col" className="num">Skipped</th><th scope="col" className="num">Failed</th><th scope="col">Errors</th></tr></thead>
          <tbody>{jobs.slice(0, 8).map(job => {
            const [label, tone] = JOB[job.status] || [job.status, 'quiet']
            return <tr key={job._id}>
              <td className="pf-nowrap">{startedAt(job.createdAt)}{job.trigger === 'scheduled' && <span className="pf-quiet"> · daily</span>}</td>
              <td><Tag tone={tone}>{label}</Tag></td>
              <td className="num">{job.successfulCount}</td>
              <td className="num">{job.skippedCount || <span className="pf-quiet">0</span>}</td>
              <td className="num">{job.failedCount || <span className="pf-quiet">0</span>}</td>
              <td>{job.errors?.length ? <details className="pf-errors"><summary>{job.errors.length} {job.errors.length === 1 ? 'error' : 'errors'}</summary>{job.errors.map((s, i) => <p key={i}>{s}</p>)}</details> : <span className="pf-quiet">—</span>}</td>
            </tr>
          })}</tbody>
        </table>
      </div>
      <p className="pf-sub pf-sub--end">Already checked today or paused targets count as skipped.</p>
    </Panel>}
  </>
}
