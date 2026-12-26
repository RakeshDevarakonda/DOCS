import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/index.js';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AuthService } from '../services/authService.js';
import { demoSwitchSchema, loginSchema, registerSchema } from '../validators/index.js';

function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  refreshExpiresAt: Date
): void {
  const sameSite = config.isProd ? ('none' as const) : ('lax' as const);

  res.cookie(config.accessCookieName, accessToken, {
    httpOnly: true,
    sameSite,
    secure: config.isProd,
    maxAge: config.accessTokenMaxAgeMs,
    path: '/',
  });
  res.cookie(config.refreshCookieName, refreshToken, {
    httpOnly: true,
    sameSite,
    secure: config.isProd,
    expires: refreshExpiresAt,
    path: '/',
  });
}

function clearAuthCookies(res: Response): void {
  const sameSite = config.isProd ? ('none' as const) : ('lax' as const);

  res.clearCookie(config.accessCookieName, {
    httpOnly: true,
    sameSite,
    secure: config.isProd,
    path: '/',
  });
  res.clearCookie(config.refreshCookieName, {
    httpOnly: true,
    sameSite,
    secure: config.isProd,
    path: '/',
  });
}

export class AuthHandler {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
        return;
      }
      const { name, email, password } = parsed.data;
      const result = await this.authService.register(name, email, password);
      setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshExpiresAt);
      res.status(201).json({
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials' });
        return;
      }
      const result = await this.authService.login(parsed.data.email, parsed.data.password);
      setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshExpiresAt);
      res.json({
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
    } catch (err) {
      next(err);
    }
  };

  demoSwitch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = demoSwitchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Valid demo email is required' });
        return;
      }
      const result = await this.authService.demoSwitch(parsed.data.email);
      setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshExpiresAt);
      res.json({
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
    } catch (err) {
      next(err);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const refreshToken =
        (req.cookies?.[config.refreshCookieName] as string | undefined) ||
        (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '');
      const result = await this.authService.refresh(refreshToken);
      setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshExpiresAt);
      res.json({
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
    } catch (err) {
      next(err);
    }
  };

  logout = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const refreshToken = req.cookies?.[config.refreshCookieName] as string | undefined;
      await this.authService.logout(refreshToken);
      clearAuthCookies(res);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  };

  me = (req: AuthenticatedRequest, res: Response): void => {
    res.json({ user: req.user });
  };

  listUsers = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const users = await this.authService.listTeammates(req.user!.id);
      res.json({ users });
    } catch (err) {
      next(err);
    }
  };
}
