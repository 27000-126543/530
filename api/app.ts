/**
 * This is a API server
 */

import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { loggerMiddleware } from './middleware/logger.js'
import authRoutes from './routes/auth.js'
import campaignRoutes from './routes/campaigns.js'
import channelRoutes from './routes/channels.js'
import templateRoutes from './routes/templates.js'
import audienceRoutes from './routes/audiences.js'
import analyticsRoutes from './routes/analytics.js'
import approvalRoutes from './routes/approvals.js'
import permissionRoutes from './routes/permissions.js'
import schedulerRoutes from './routes/scheduler.js'
import monitorRoutes from './routes/monitor.js'
import { initDb } from './db/index.js'

// for esm mode
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// load env
dotenv.config()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))
app.use(loggerMiddleware)

// Initialize database
initDb().catch(console.error)

/**
 * API Routes
 */
app.use('/api/auth', authRoutes)
app.use('/api/campaigns', campaignRoutes)
app.use('/api/channels', channelRoutes)
app.use('/api/templates', templateRoutes)
app.use('/api/audiences', audienceRoutes)
app.use('/api/analytics', analyticsRoutes)
app.use('/api/approvals', approvalRoutes)
app.use('/api/permissions', permissionRoutes)
app.use('/api/scheduler', schedulerRoutes)
app.use('/api/monitor', monitorRoutes)

/**
 * health
 */
app.use(
  '/api/health',
  (req: Request, res: Response, next: NextFunction): void => {
    res.status(200).json({
      success: true,
      message: 'ok',
    })
  },
)

/**
 * error handler middleware
 */
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  res.status(500).json({
    success: false,
    error: 'Server internal error',
  })
})

/**
 * 404 handler
 */
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
  })
})

export default app
