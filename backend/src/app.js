import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRoutes } from './routes/auth.routes.js';
import { cycleRoutes } from './routes/cycle.routes.js';
import { logRoutes } from './routes/logs.routes.js';
import { menuRoutes } from './routes/menu.routes.js';
import { metaRoutes } from './routes/meta.routes.js';
import { planRoutes } from './routes/plans.routes.js';
import { profileRoutes } from './routes/profile.routes.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

function limiter(options) {
  return rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    message: { error: { message: 'Too many requests, please try again later' } },
    ...options,
  });
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',') }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', limiter({ windowMs: FIFTEEN_MINUTES, limit: 300 }));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  // Plan generation may call Bedrock, which is paid per token.
  const planLimiter = limiter({ windowMs: ONE_HOUR, limit: 20, keyGenerator: (req) => req.userId });
  // Menu analysis may ask Bedrock to estimate foods outside the catalogue.
  const analyzeLimiter = limiter({ windowMs: ONE_HOUR, limit: 120, keyGenerator: (req) => req.userId });
  // Each menu photo costs a Textract or Bedrock call.
  const scanLimiter = limiter({ windowMs: ONE_HOUR, limit: 30, keyGenerator: (req) => req.userId });

  app.use('/api/meta', metaRoutes());
  app.use('/api/auth', requireAuth, authRoutes());
  app.use('/api/profile', requireAuth, profileRoutes());
  app.use('/api/cycle', requireAuth, cycleRoutes());
  app.use('/api/logs', requireAuth, logRoutes());
  app.use('/api/menu', requireAuth, menuRoutes({ analyzeLimiter, scanLimiter }));
  app.use('/api/plans', requireAuth, planRoutes({ planLimiter }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
