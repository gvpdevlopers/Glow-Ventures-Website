// Ranking module for Glow Hub. The hub mounts createRankingRouter() at
// /api/m/ranking behind its login and module check (server/server.js).
// Scheduled checks run in the worker process (server/workers/ranking.mjs).
import express from 'express'
import security from '../../middleware/security.js'
const { rejectUnsafeKeys } = security
import mongoose from './db/mongoose.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'
import keywordRoutes from './routes/keywords.js'
import importRoutes from './routes/imports.js'
import rankingRoutes from './routes/rankings.js'
import analyticsRoutes from './routes/analytics.js'
import searchConsoleRoutes from './routes/searchConsole.js'
import youtubeRoutes from './routes/youtube.js'
import automationRoutes from './routes/automation.js'
import overviewRoutes from './routes/overview.js'
import { connectDatabase, connectionHelp } from './config/db.js'
import { startSearchConsoleScheduler } from './services/searchConsoleScheduler.js'
import { startYouTubeScheduler } from './services/youtube.js'

const READ = new Set(['GET', 'HEAD', 'OPTIONS'])

// Settings and imports change how the whole module behaves, so they need
// "manage". Everyday tracking, keywords and "run a check now" need "edit";
// reading needs "view" (both checked by the hub before this router runs).
const MANAGE_PREFIXES = ['/automation/settings', '/search-console/settings', '/search-console/test', '/imports']

const needsManage = (method, path) => !READ.has(method) &&
  MANAGE_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`))

const databaseReady = (req, res, next) => mongoose.connection.readyState === 1
  ? next()
  : res.status(503).json({ error: 'The Ranking database is unavailable. Try again shortly.' })

/**
 * @param {{ canManage: (req) => boolean }} options  canManage decides "manage"
 *   access from the hub user on req.user.
 */
export function createRankingRouter({ canManage }) {
  const router = express.Router()
  router.use(express.json({ limit: '1mb' }), rejectUnsafeKeys)
  router.use((req, res, next) => {
    if (needsManage(req.method, req.path) && !canManage(req)) {
      return res.status(403).json({ error: "This needs manage access to Ranking. Ask an owner." })
    }
    return next()
  })
  router.get('/health', (req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))
  router.use('/keywords', databaseReady, keywordRoutes)
  router.use('/imports', importRoutes)
  router.use('/rankings', databaseReady, rankingRoutes)
  router.use('/analytics', databaseReady, analyticsRoutes)
  router.use('/search-console', databaseReady, searchConsoleRoutes)
  router.use('/youtube', databaseReady, youtubeRoutes)
  router.use('/automation', databaseReady, automationRoutes)
  router.use('/overview', databaseReady, overviewRoutes)
  router.use(notFound)
  router.use(errorHandler)
  return router
}

/** Connects the Ranking database. Never throws: the routes answer 503 until it works. */
export async function connectRanking(uri) {
  if (!uri) {
    console.warn('Ranking: MONGODB_URI_RANKING is not set; the module stays offline.')
    return false
  }
  try {
    await connectDatabase(uri)
    return true
  } catch (error) {
    console.error('Ranking: MongoDB connection failed:', connectionHelp(error))
    return false
  }
}

/** Starts the Search Console and YouTube schedulers. Call from the worker only. */
export function startRankingSchedulers() {
  startSearchConsoleScheduler()
  startYouTubeScheduler()
}

export const _test = { needsManage }
