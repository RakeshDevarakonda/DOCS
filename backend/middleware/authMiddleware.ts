import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { SessionRepository } from '../repositories/sessionRepository.js';
import type { PublicUser } from '../types/index.js';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

interface AccessTokenPayload {
  sub: string;
  name: string;
  email: string;
}

function extractAccessToken(req: Request): string | null {
  const cookieToken = req.cookies?.[config.accessCookieName];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function createAuthMiddleware(_sessions: SessionRepository) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const token = extractAccessToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret) as AccessTokenPayload;
      req.user = {
        id: decoded.sub,
        name: decoded.name,
        email: decoded.email,
      };
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired access token' });
    }
  };
}
