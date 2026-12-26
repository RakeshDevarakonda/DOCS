import { Router, type RequestHandler } from 'express';
import { AuthHandler } from '../handlers/authHandler.js';

export function createAuthRouter(handler: AuthHandler, authMiddleware: RequestHandler): Router {
  const router = Router();

  router.post('/register', handler.register);
  router.post('/login', handler.login);
  router.post('/demo-switch', handler.demoSwitch);
  router.post('/refresh', handler.refresh);
  router.post('/logout', authMiddleware, handler.logout);
  router.get('/me', authMiddleware, handler.me);
  router.get('/users', authMiddleware, handler.listUsers);

  return router;
}
