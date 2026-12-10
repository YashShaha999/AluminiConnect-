import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { sanitizeRequestMiddleware } from './utils/security.js';

import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import jobsRoutes from './routes/jobs.routes.js';
import mentorshipRoutes from './routes/mentorship.routes.js';
import eventsRoutes from './routes/events.routes.js';
import donationsRoutes from './routes/donations.routes.js';
import messagesRoutes from './routes/messages.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import adminRoutes from './routes/admin.routes.js';
import aiRoutes from './routes/ai.routes.js';

function buildCorsOptions() {
  const raw = String(process.env.CORS_ORIGIN || '').trim();
  if (!raw || raw === '*') {
    return {};
  }
  const allowedOrigins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error(`CORS origin denied: ${origin}`);
      err.status = 403;
      return callback(err);
    },
    credentials: true,
  };
}

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: '2mb' }));
  app.use(sanitizeRequestMiddleware);

  app.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'aluminiconnect-express-api',
      health: '/api/health',
    });
  });

  app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.json({
      status: dbReady ? 'ok' : 'degraded',
      service: 'aluminiconnect-express-api',
      database: dbReady ? 'mongodb-connected' : 'mongodb-disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/jobs', jobsRoutes);
  app.use('/api/mentorship', mentorshipRoutes);
  app.use('/api/events', eventsRoutes);
  app.use('/api/donations', donationsRoutes);
  app.use('/api/messages', messagesRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/ai', aiRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
  });

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    if (err.name === 'CastError') {
      return res.status(404).json({ error: 'Invalid or non-existent resource identifier.' });
    }
    const status = err.status || (err.name === 'ValidationError' ? 400 : 500);
    res.status(status).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
