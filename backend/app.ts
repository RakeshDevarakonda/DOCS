import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { config } from './config/index.js';
import type { QueryablePool } from './database/db.js';
import { AuthHandler } from './handlers/authHandler.js';
import { DocumentHandler } from './handlers/documentHandler.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { DocumentRepository } from './repositories/documentRepository.js';
import { SessionRepository } from './repositories/sessionRepository.js';
import { ShareRepository } from './repositories/shareRepository.js';
import { UserRepository } from './repositories/userRepository.js';
import { createAuthRouter } from './routes/auth.js';
import { createDocumentsRouter } from './routes/documents.js';
import { AuthService } from './services/authService.js';
import { DocumentService } from './services/documentService.js';
import { logger } from './utils/logger.js';

export function createApp(pool: QueryablePool) {
  const app = express();

  app.use(
    cors({
      origin: config.frontendUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(requestLogger);

  // Wire repositories -> services -> handlers -> routes
  const userRepo = new UserRepository(pool);
  const sessionRepo = new SessionRepository(pool);
  const documentRepo = new DocumentRepository(pool);
  const shareRepo = new ShareRepository(pool);

  const authService = new AuthService(userRepo, sessionRepo);
  const documentService = new DocumentService(documentRepo, shareRepo, userRepo);

  const authHandler = new AuthHandler(authService);
  const documentHandler = new DocumentHandler(documentService);
  const authMiddleware = createAuthMiddleware(sessionRepo);

  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ ok: true, database: 'postgres' });
    } catch (err) {
      logger.error('Healthcheck failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      res.status(503).json({ ok: false, error: 'Database unavailable' });
    }
  });

  app.use('/api/auth', createAuthRouter(authHandler, authMiddleware));
  app.use('/api/documents', createDocumentsRouter(documentHandler, authMiddleware));
  app.use('/api/*', notFoundHandler);

  // Serve built frontend in production if present
  const clientDist = path.resolve(process.cwd(), '..', 'frontend', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(errorHandler);

  return app;
}
