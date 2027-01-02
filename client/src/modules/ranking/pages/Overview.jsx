import CustomSelect from '../components/CustomSelect'
import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowDown,ArrowRight,ArrowUp,CircleCheck,TriangleAlert} from 'lucide-react'
import {CartesianGrid,Legend,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {api} from '../services/api'
import {fetchOverview} from '../services/overview'
import {buildTrendGaps} from '../utils/trendGaps'
import { Skeleton, SkeletonTable, SkeletonText } from '../../../components/dash/Skeleton'
import {Delta,Panel,PanelLink} from '../components/design'
import RankingHeader from '../components/RankingHeader'
import {today,marketOf,engineOf} from '../utils/ranking'
import { useRankingAccess } from '../utils/access'
import './overview.css'
import LoadFailed from '../components/LoadFailed'
import { EmptyState } from '../../../components/dash'

// Ink for Google, grey for YouTube; India solid, USA dashed. Names sit at the line ends, so colour
// never carries identity; the module tint marks only the market someone picks out.
const platforms=[{id:'google_india',label:'India Google',stroke:'var(--color-text-primary)'},{id:'youtube_india',label:'India YouTube',stroke:'var(--color-text-subtle)'},{id:'google_usa',label:'USA Google',stroke:'var(--color-text-primary)',dash:'6 4'},{id:'youtube_usa',label:'USA YouTube',stroke:'var(--color-text-subtle)',dash:'6 4'}]
const TINT='var(--tint-m-ranking)'
// Round position steps: 1, 10, 20, 30, 40 (or 1, 2, 4, 6 for a short range).
function positionTicks(max){const step=[1,2,5,10,20,25,50,100].find(s=>Math.ceil(max/s)<=4)||Math.ceil(max/400)*100;if(step===1)return Array.from({length:Math.max(2,max)},(_,i)=>i+1);const top=Math.ceil(max/step)*step;return [1,...Array.from({length:top/step},(_,i)=>(i+1)*step)]}
// Each line's name at its last point, nudged apart when two lines end close together.
function endLabels(series,points,top){const plot=223,unit=plot/Math.max(1,top-1),ends=[];for(const s of series){let index=-1;points.forEach((row,i)=>{if(typeof row[s.key]==='number')index=i});if(index>=0)ends.push({key:s.key,index,y:(points[index][s.key]-1)*unit})}ends.sort((a,b)=>a.y-b.y);let last=-Infinity;const out={};for(const e of ends){const y=Math.max(e.y,last+15);out[e.key]={index:e.index,dy:y-e.y};last=y}return out}
const platformLabel=id=>platforms.find(p=>p.id===id)?.label||id
const sourceLabel=id=>({manual:'Manual',excel_import:'Manual history',youtube_api:'YouTube API',google_search_console:'Search Console'})[id]||id
const metricLabel=id=>({exact_rank:'Website position',channel_video_rank:'First channel video',video_rank:'Target video',average_position:'Average position'})[id]||id
const dateLabel=value=>value?new Intl.DateTimeFormat('en-IN',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(value)):'—'
const dateFull=value=>value?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value)):'—'
const valid=r=>typeof r.position==='number'&&Number.isFinite(r.position)&&r.position>0&&['ranked','available'].includes(r.status)
const keyFor=r=>`${r.platform}|${r.source}|${r.metricType}|${r.source==='youtube_api'?(r.metricType==='channel_video_rank'?(r.metadata?.channelSetKey||'unknown channels'):(r.metadata?.videoId||'unknown target')):''}`

function ChartTooltip({active,label,payload,keyword}){if(!active||!payload?.length)return null;const rows=payload.filter(x=>typeof x.value==='number'&&!String(x.dataKey).startsWith('__gap_'));if(!rows.length)return null;return <div className="ov-tooltip"><strong>{dateFull(label)}</strong><small>{keyword}</small>{rows.map(row=><div key={row.dataKey}><span style={{background:row.color}}/><span>{row.name}</span><b>{row.value}</b></div>)}</div>}

// Five keywords: where each stands now and how far it moved since its previous check.
function KeywordList({title,items,loading,error,platform}){const to=platform==='all'?'/m/ranking/ranking-tracker':`/m/ranking/ranking-tracker?platform=${platform}`;return <Panel title={title} action={<PanelLink to={to}>View tracker</PanelLink>}>{loading?<SkeletonTable bare rows={5} columns={3} label="Loading rankings"/>:error?<p className="rk-empty">Ranking data is unavailable.</p>:items.length?<div className="rk-table-wrap" tabIndex={0} role="region" aria-label={`${title}, scrollable table`}><table className="rk-table"><thead><tr><th>Keyword</th><th>Market</th><th>Platform</th><th className="num">Rank</th><th className="num">Change</th></tr></thead><tbody>{items.map(item=><tr key={`${item.keywordId}-${item.platform}`}><td className="rk-keyword" title={`${item.keyword} · ${sourceLabel(item.source)} · ${metricLabel(item.metricType)} · ${dateFull(item.date)}`}>{item.keyword}</td><td>{marketOf(item.platform)}</td><td>{engineOf(item.platform)}</td><td className="num">{item.position}</td><td className="num"><Delta value={item.change}/></td></tr>)}</tbody></table></div>:<p className="rk-empty">No ranked keywords in this period.</p>}</Panel>}

const daysAgo=value=>Math.round((Date.parse(today()+'T00:00:00Z')-Date.parse(String(value).slice(0,10)+'T00:00:00Z'))/86400000)
const agoLabel=days=>days<=0?'Today':days===1?'Yesterday':`${days} days ago`

/** The headline numbers for the chosen platform and range. Top-3 and top-10 count keyword positions (one per market), so their note says of how many. */
function headline(data){
 const s=data?.summary,d=data?.distribution,checks=Object.values(data?.platforms||{}).map(p=>p.lastChecked).filter(Boolean).sort(),last=checks.at(-1),of=d?`of ${d.total} ${d.total===1?'position':'positions'}`:undefined
 const markets=Object.values(data?.platforms||{}).filter(p=>p.tracked>0).length
 return [
  {key:'tracked',value:s?s.tracked:'—',label:'keywords tracked',note:s&&s.tracked!==s.active?`of ${s.active} active`:s?.positions&&s.positions!==s.tracked?`${s.positions} positions${markets>1?` in ${markets} markets`:''}`:markets>1?`in ${markets} markets`:undefined},
  {key:'top10',value:s?.top10??0,label:'in top 10',note:of},
  {key:'improved',value:s?.improved??'—',label:'improved',note:s?.improved==null?'Needs two checks to compare':`${s.declined} declined`},
  {key:'last',value:last?dateLabel(last):'—',label:'last check',note:last?agoLabel(daysAgo(last)):'Nothing in this range'},
 ]
}

const day=value=>String(value||'').slice(0,10)
const listNames=names=>names.length<3?names.join(' and '):`${names.slice(0,-1).join(', ')} and ${names.at(-1)}`

/**
 * At most four grouped lines: markets not checked lately, automatic checks that failed and were not
 * followed by a later check, keywords that fell five or more places, and positions not found.
 */
function attentionLines(data,canEdit){
 const a=data?.attention;if(!a)return []
 const lines=[],stale=a.overdue.filter(o=>o.lastChecked)
 if(stale.length===1)lines.push({key:'overdue',text:<><strong>{platformLabel(stale[0].platform)}</strong> was last checked {agoLabel(daysAgo(stale[0].lastChecked)).toLowerCase()}</>,to:canEdit?'/m/ranking/automation':'/m/ranking/tracking-history'})
 else if(stale.length)lines.push({key:'overdue',text:<><strong>{listNames(stale.map(o=>platformLabel(o.platform)))}</strong> haven't been checked in over 3 days</>,to:canEdit?'/m/ranking/automation':'/m/ranking/tracking-history'})
 const open=a.failedJobs.filter(j=>{const last=data.platforms?.[j.platform]?.lastChecked;return !last||day(j.createdAt)>=day(last)})
 const failedMarkets=[...new Set(open.map(j=>j.platform))]
 if(open.length===1){const j=open[0];lines.push({key:'jobs',text:<><strong>{platformLabel(j.platform)}</strong> check {j.status==='failed'?'failed':`missed ${j.failedCount} keyword${j.failedCount===1?'':'s'}`} on {dateFull(j.createdAt)}</>,to:'/m/ranking/tracking-history'})}
 else if(open.length)lines.push({key:'jobs',text:<><strong>{open.length} automatic checks</strong> had problems on {listNames(failedMarkets.map(platformLabel))}</>,to:'/m/ranking/tracking-history'})
 // A line that covers several markets opens the all-markets summary; one market opens that market's grid.
 const linkFor=list=>{const markets=[...new Set(list.map(x=>x.platform))];return markets.length===1&&list.length?`/m/ranking/ranking-tracker?platform=${markets[0]}`:'/m/ranking/ranking-tracker?view=summary'}
 const drop=a.declines[0]
 if(drop)lines.push({key:'drops',text:a.declineTotal===1?<><strong>{drop.keyword}</strong> fell from {drop.previousPosition} to {drop.currentPosition} on {platformLabel(drop.platform)}</>:<><strong>{a.declineTotal} positions fell 5 or more places.</strong> Biggest: {drop.keyword}, {drop.previousPosition} to {drop.currentPosition} on {platformLabel(drop.platform)}</>,to:a.declineTotal===1?`/m/ranking/ranking-tracker?platform=${drop.platform}`:linkFor(a.declines.length>=a.declineTotal?a.declines:[...a.declines,{platform:'*'}])})
 if(a.notFoundTotal)lines.push({key:'nf',text:<><strong>{a.notFoundTotal} {a.notFoundTotal===1?'position':'positions'}</strong> not found on {a.notFoundTotal===1?'its':'their'} latest check</>,to:linkFor(a.notFound.length>=a.notFoundTotal?a.notFound:[...a.notFound,{platform:'*'}])})
 return lines
}

// Positions in four bands; each bar is that band's share of the keyword positions counted.
function Distribution({data,loading}){const d=data?.distribution,bands=d?[['Top 3',d.top3],['4–10',d.top10],['11–20',d.top20],['21+',d.top50+d.outside]]:[],most=Math.max(1,...bands.map(b=>b[1]));return <Panel title="Ranking distribution" className="ov-dist">{loading?<SkeletonText lines={5} label="Loading distribution"/>:d?<><ul className="ov-bands">{bands.map(([label,value],i)=><li key={label}><span>{label}</span><span className="ov-band__track" aria-hidden="true"><span className={`ov-band__bar ov-band__bar--${i}`} style={{width:`${(value/most)*100}%`,animationDelay:`${i*70}ms`}}/></span><b>{value}</b></li>)}</ul><p className="ov-dist__note">{d.total} keyword {d.total===1?'position':'positions'} on their latest check</p></>:<p className="rk-empty">No exact positions in this range yet.</p>}</Panel>}


function Attention({data,loading,canEdit}){
 const lines=attentionLines(data,canEdit)
 if(loading)return null
 if(!lines.length)return <p className="ov-clear ov-rise" role="status"><CircleCheck size={16} aria-hidden="true"/>All clear. Checks are current and no keyword fell 5 or more places.</p>
 return <Panel title="Needs attention" titleId="ov-attention-title" className="ov-attention ov-rise">{lines.length?<ul>{lines.map(item=><li key={item.key}><Link to={item.to}><TriangleAlert size={15} aria-hidden="true"/><span>{item.text}</span><ArrowRight size={14} aria-hidden="true"/></Link></li>)}</ul>:null}</Panel>
}

/** Each market's keywords, moves since the previous check and when it was last checked. */
function Markets({data,loading}){
 const rows=platforms.filter(p=>data?.platforms?.[p.id]?.tracked).map(p=>({...data.platforms[p.id],...p}))
 return <Panel title="Markets" className="ov-markets">{loading?<SkeletonTable bare rows={4} columns={3} label="Loading markets"/>:rows.length?<ul>{rows.map(r=><li key={r.id}><Link to={`/m/ranking/ranking-tracker?platform=${r.id}`}><span className="ov-market"><strong>{r.label}</strong><small>{r.tracked} {r.tracked===1?'keyword':'keywords'}, {r.lastChecked?`checked ${agoLabel(daysAgo(r.lastChecked)).toLowerCase()}`:'not checked yet'}</small></span>{r.comparable?<span className="ov-moves" aria-label={`${r.improved} improved, ${r.declined} declined`}><span className={`ov-moves__up${r.improved?'':' is-zero'}`} aria-hidden="true"><ArrowUp size={13}/>{r.improved}</span><span className={`ov-moves__down${r.declined?'':' is-zero'}`} aria-hidden="true"><ArrowDown size={13}/>{r.declined}</span></span>:<span className="ov-moves ov-moves--none">No comparison</span>}<ArrowRight size={14} aria-hidden="true"/></Link></li>)}</ul>:<p className="rk-empty">No markets checked in this range.</p>}</Panel>
}

const REDUCED=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function Overview(){const [retry,setRetry]=useState(0);
 const {canEdit}=useRankingAccess()
 const [range,setRange]=useState('30'),[platform,setPlatform]=useState('all'),[source,setSource]=useState('manual'),[keyword,setKeyword]=useState(''),[visible,setVisible]=useState(()=>Object.fromEntries(platforms.map(p=>[p.id,true]))),[state,setState]=useState({loading:true}),[trend,setTrend]=useState({loading:false}),[focus,setFocus]=useState(null)
 useEffect(()=>{const c=new AbortController();setState({loading:true});fetchOverview({days:range,platform:'all',country:'all',platformId:platform},c.signal).then(({data})=>{if(!Array.isArray(data.top)||!Array.isArray(data.bottom)){setState({loading:false,error:'The backend is running an older version. Restart the backend to load ranking data.'});return}setState({loading:false,data})}).catch(()=>{if(!c.signal.aborted)setState({loading:false,error:'Could not load rankings. Check the server and database connection.'})});return()=>c.abort()},[range,platform,retry])
 const keywordOptions=state.data?.keywords||[],chosenKeyword=keywordOptions.some(k=>String(k._id)===keyword)?keyword:String(keywordOptions[0]?._id||'')
 useEffect(()=>{if(!chosenKeyword){setTrend({loading:false,records:[],for:''});return}const c=new AbortController();setTrend({loading:true});api.get('/overview/trend',{params:{days:range,keywordId:chosenKeyword},signal:c.signal}).then(({data})=>setTrend({loading:false,records:data.records,for:chosenKeyword})).catch(error=>{if(!c.signal.aborted)setTrend({loading:false,error:error.response?.status===404?'The backend is running an older version. Restart the backend to load the ranking trend.':'Could not load the ranking trend.'})});return()=>c.abort()},[range,chosenKeyword])
 const chart=useMemo(()=>{const all=(trend.records||[]).filter(r=>(platform==='all'||r.platform===platform)&&(source==='manual'?['manual','excel_import'].includes(r.source):r.source===source)),available=new Set(all.map(r=>r.platform)),records=all.filter(r=>visible[r.platform]);const groups=new Map(),rows=new Map();for(const r of records){const key=keyFor(r);if(!groups.has(key)){const p=platforms.find(x=>x.id===r.platform);const twin=[...groups.values()].filter(g=>g.platform===r.platform).length;groups.set(key,{key,platform:r.platform,color:p?.stroke||'var(--color-text-subtle)',dash:twin?'2 3':p?.dash,short:`${p?.label||platformLabel(r.platform)}${twin?` ${twin+1}`:''}`,name:`${platformLabel(r.platform)} · ${sourceLabel(r.source)} · ${metricLabel(r.metricType)}${r.source==='youtube_api'?` · ${r.metricType==='channel_video_rank'?'Channel group':r.metadata?.videoId||'unknown target'}`:''}`})}const date=r.date.slice(0,10),row=rows.get(date)||{date};row[key]=valid(r)?r.position:null;rows.set(date,row)}const sorted=[...rows.values()].sort((a,b)=>a.date.localeCompare(b.date));if(!sorted.length)return {series:[...groups.values()],points:[],gaps:[],available};const byDate=new Map(sorted.map(row=>[row.date,row]));const points=[];for(let day=Date.parse(`${sorted[0].date}T00:00:00Z`),end=Date.parse(`${sorted[sorted.length-1].date}T00:00:00Z`);day<=end;day+=86400000){const date=new Date(day).toISOString().slice(0,10);points.push({...byDate.get(date),date:day})}const series=[...groups.values()];return {series,points,gaps:buildTrendGaps(points,series),available}},[trend.records,platform,visible,source])
 // No keywords at all: one clear step instead of six empty panels.
 const noKeywords=!state.loading&&!state.error&&Boolean(state.data)&&!keywordOptions.length
 const chartHasData=chart.points.some(row=>chart.series.some(s=>typeof row[s.key]==='number'))
 const maxPosition=Math.max(2,...chart.points.flatMap(row=>chart.series.map(s=>typeof row[s.key]==='number'?row[s.key]:0))),ticks=positionTicks(maxPosition),picked=platform!=='all'?platform:focus,ends=endLabels(chart.series,chart.points,ticks[ticks.length-1])
 return <div className="ov"><RankingHeader loading={state.loading&&!state.data} figures={state.error?[]:headline(state.data)} actions={<div className="rk-actions"><CustomSelect aria-label="Platform" value={platform} onChange={e=>setPlatform(e.target.value)}><option value="all">All platforms</option>{platforms.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</CustomSelect><CustomSelect aria-label="Date range" value={range} onChange={e=>setRange(e.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></CustomSelect><Link className="rk-primary" to="/m/ranking/ranking-tracker">Open ranking tracker</Link></div>}/>
 {noKeywords?<section className="rk-panel" aria-label="No keywords yet"><EmptyState title="No keywords tracked yet" description={canEdit?'Add the keywords to follow. Positions, trends and markets fill in here after their first check.':'Keywords the team adds show up here after their first check.'} action={canEdit&&<Link to="/m/ranking/keywords" className="dashboard-action dashboard-action--secondary">Add keywords</Link>}/></section>:<>
 {state.error?<LoadFailed error={state.error} what="the overview" onRetry={()=>setRetry(x=>x+1)}/>:<Attention data={state.data} loading={state.loading} canEdit={canEdit}/>}
 <div className="rk-grid rk-grid--wide-left"><section className="rk-panel ov-chart-panel" aria-labelledby="ov-trend-title"><div className="rk-panel__head"><h2 id="ov-trend-title">Rank-position trend</h2><div className="ov-chart-filters"><label className="rk-field rk-field--inline"><span>Source</span><CustomSelect aria-label="Ranking source" value={source} onChange={e=>setSource(e.target.value)}><option value="manual">Manual</option><option value="google_search_console">Google Search Console</option><option value="youtube_api">YouTube API</option></CustomSelect></label><label className="rk-field rk-field--inline ov-keyword"><span>Keyword</span><CustomSelect aria-label="Keyword" value={chosenKeyword} disabled={!keywordOptions.length} onChange={e=>setKeyword(e.target.value)}>{!keywordOptions.length&&<option value="">No keywords</option>}{keywordOptions.map(k=><option key={k._id} value={k._id}>{k.keyword}</option>)}</CustomSelect></label></div></div>
 <div className="ov-legend" role="group" aria-label="Markets shown" onMouseLeave={()=>setFocus(null)}>{chart.available?.size>0&&<>{platforms.filter(p=>chart.available.has(p.id)).map(p=><label key={p.id} data-picked={picked===p.id||undefined} onMouseEnter={()=>setFocus(p.id)} onFocus={()=>setFocus(p.id)} onBlur={()=>setFocus(null)}><input type="checkbox" checked={visible[p.id]} onChange={e=>setVisible(x=>({...x,[p.id]:e.target.checked}))}/><svg className="ov-legend-mark" width="18" height="6" aria-hidden="true"><line x1="1" y1="3" x2="17" y2="3" stroke={visible[p.id]?(picked===p.id?TINT:p.stroke):'var(--color-border-strong)'} strokeWidth="2" strokeDasharray={p.dash?'4 3':undefined}/></svg><span>{p.label}</span></label>)}</>}</div>
 {trend.loading||state.loading||(trend.for!==chosenKeyword&&!trend.error)?<><div className="ov-chart" role="status" aria-label="Loading trend"><Skeleton className="sk-chart" height="100%"/></div><p className="ov-chart-note" aria-hidden="true">&nbsp;</p></>:state.error?<div className="ov-chart-empty ov-chart-empty--compact">Ranking trend is unavailable.</div>:trend.error?<div className="ov-error" role="alert">{trend.error}</div>:chartHasData?<><div className="ov-chart ov-rise"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart.points} margin={{top:12,right:48,bottom:0,left:0}}><CartesianGrid stroke="var(--color-border-soft)" vertical={false}/><XAxis dataKey="date" type="number" scale="time" domain={['dataMin','dataMax']} tickFormatter={dateLabel} minTickGap={25} axisLine={false} tickLine={false} tickMargin={9} tick={{fontSize:12,fill:'var(--color-text-muted)'}}/><YAxis reversed domain={[1,ticks[ticks.length-1]]} ticks={ticks} allowDataOverflow width={38} axisLine={false} tickLine={false} tick={{fontSize:12,fill:'var(--color-text-muted)'}} label={{value:'Position',angle:-90,position:'insideLeft',style:{fontSize:12,fill:'var(--color-text-muted)'}}}/><Tooltip cursor={{stroke:'var(--color-border-strong)',strokeDasharray:'3 3'}} content={<ChartTooltip keyword={keywordOptions.find(k=>String(k._id)===chosenKeyword)?.keyword}/>}/><Legend content={()=>null}/>{chart.gaps.map(g=><Line key={g.key} dataKey={g.key} stroke={picked===g.platform?TINT:g.color} strokeOpacity={picked&&picked!==g.platform?.3:.7} strokeWidth={1.5} strokeDasharray="2 4" type="linear" dot={false} activeDot={false} legendType="none" tooltipType="none" isAnimationActive={false} connectNulls/>)}{chart.series.map(s=>{const on=picked===s.platform,dim=picked&&!on,end=ends[s.key];return <Line key={s.key} dataKey={s.key} name={s.name} stroke={on?TINT:s.color} strokeOpacity={dim?.3:1} strokeWidth={on?2.5:2} strokeDasharray={s.dash} type="linear" isAnimationActive={!REDUCED} animationDuration={700} animationEasing="ease-out" dot={{r:2.5,strokeOpacity:dim?.3:1,fillOpacity:dim?.3:1}} activeDot={{r:4}} connectNulls={false} label={({x,y,index,value})=>{if(!end||index!==end.index)return null;const text=String(value),w=12+text.length*8,solid=!s.dash;return <g opacity={dim?.45:1} aria-label={`${s.short}: ${text}`}><rect x={x+10} y={y+end.dy-11} width={w} height={22} rx={4} fill={solid?'var(--color-text-primary)':'var(--color-text-muted)'}/><text x={x+10+w/2} y={y+end.dy} dy={4} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--color-surface)">{text}</text></g>}}/>})}</LineChart></ResponsiveContainer></div><p className="ov-chart-note">Position 1 is best. Dotted stretches bridge missing dates. Point at a market to pick it out.</p></>:<div className="ov-chart-empty ov-chart-empty--compact"><span>{keywordOptions.length?'No ranking history for this selection.':'No keywords tracked yet.'}</span>{!keywordOptions.length&&canEdit&&<Link to="/m/ranking/keywords">Add keywords <ArrowRight size={13}/></Link>}</div>}</section>
 <div className="ov-side"><Distribution data={state.data} loading={state.loading}/>{!state.error&&<Markets data={state.data} loading={state.loading}/>}</div></div>
 <div className="rk-grid rk-grid--halves"><KeywordList title="Best positions" items={state.data?.top||[]} loading={state.loading} error={state.error} platform={platform}/><KeywordList title="Positions to review" items={state.data?.bottom||[]} loading={state.loading} error={state.error} platform={platform}/></div></>}</div>
}
