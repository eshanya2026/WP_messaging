import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { ENV } from './config/env.js';
import { connectDB } from './config/db.js';
import apiRoutes from './routes/apiRoutes.js';
import { RetryService } from './services/retryService.js';
import { VaatiReplyService } from './services/vaatiReplyService.js';
import { VaatiService } from './services/vaatiService.js';
import { handleShortlinkRedirect } from './controllers/shortlinkController.js';
import { warmLiveDeliveryCache, initSystemModeState, initUserPasswordsState } from './controllers/apiController.js';

const app = express();

// Security and utility middleware
app.use(helmet());
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(morgan('dev'));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'HEALTHY',
    service: 'APH Connect API - Employee Communication Platform (MAPIMS Hospitals)',
    tagline: 'One Platform. Every Employee. Connected.',
    time: new Date().toISOString(),
    env: ENV.NODE_ENV,
  });
});

// Public shortlink redirection route (no authentication required)
app.get('/shortlinks/:alias', handleShortlinkRedirect);
app.get('/s/:alias', handleShortlinkRedirect);

// Mount modular API routes
app.use('/api', apiRoutes);

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('[Global Error]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// Start listening
async function startServer() {
  await connectDB();
  await VaatiService.initPersistedState();
  await initSystemModeState();
  await initUserPasswordsState();
  RetryService.init();
  VaatiReplyService.initAutoSync();
  app.listen(ENV.PORT, () => {
    console.log(`[APH Connect Backend] Server running on http://localhost:${ENV.PORT}`);
    console.log(`[APH Connect Backend] Health endpoint available at http://localhost:${ENV.PORT}/api/health`);
    warmLiveDeliveryCache();
  });
}

startServer();
