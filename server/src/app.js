import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { pingDb } from './config/db.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import coursesRoutes from './modules/courses/courses.routes.js';
import { courseLessonsRouter, lessonsRouter } from './modules/lessons/lessons.routes.js';
import notesRoutes from './modules/notes/notes.routes.js';
import tagsRoutes from './modules/tags/tags.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import itemsRoutes from './modules/items/items.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin }));
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    if (await pingDb()) return res.json({ status: 'ok', db: true });
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Không kết nối được database' } });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/courses/:courseId/lessons', courseLessonsRouter);
  app.use('/api/courses', coursesRoutes);
  app.use('/api/lessons', lessonsRouter);
  app.use('/api/notes', notesRoutes);
  app.use('/api/tags', tagsRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/items', itemsRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
