// Test harness only: the module router on its own, at /api, with full access.
// The hub mounts the same router at /api/m/ranking behind its login.
import express from 'express'
import { createRankingRouter } from './index.js'

const app = express()
app.use('/api', createRankingRouter({ canManage: () => true }))
export default app
