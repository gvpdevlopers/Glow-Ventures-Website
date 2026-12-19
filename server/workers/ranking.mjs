// Glow Hub worker: Ranking's scheduled Search Console (09:15 IST) and YouTube
// (10:00 IST) checks. Runs as its own process so a long check never slows the
// API. Database locks in the module stop two workers running the same job.
//
//   node workers/ranking.mjs
import dotenv from 'dotenv'
import { connectRanking, startRankingSchedulers } from '../modules/ranking/index.js'

dotenv.config({ path: process.env.ENV_FILE || '.env', quiet: true })

const uri = process.env.MONGODB_URI_RANKING
if (!uri) {
  console.error('Ranking worker: MONGODB_URI_RANKING is not set.')
  process.exit(1)
}
if (!(await connectRanking(uri))) process.exit(1)
startRankingSchedulers()
console.log('Ranking worker: schedulers started.')
