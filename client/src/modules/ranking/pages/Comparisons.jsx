import CustomSelect from '../components/CustomSelect'
import RankingHeader from '../components/RankingHeader'
import { useState } from 'react'
import PlatformPage from './PlatformPage'
import { platformOptions } from '../utils/ranking'
import './rankings.css'
export default function Comparisons(){
 const [platform,setPlatform]=useState('google_india')
 return <div><RankingHeader title="Comparisons" description="Pick a platform, then the source, measurement and comparison. Different sources and measurements stay separate."/><div className="ranking-filters"><label>Platform<CustomSelect value={platform} onChange={e=>setPlatform(e.target.value)}>{platformOptions.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</CustomSelect></label></div><PlatformPage key={platform} platform={platform} comparisonOnly/></div>
}
