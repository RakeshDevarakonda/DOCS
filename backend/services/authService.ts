import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { hashPassword, verifyPassword } from '../database/db.js';
import { SessionRepository } from '../repositories/sessionRepository.js';
import { UserRepository } from '../repositories/userRepository.js';
import type { PublicUser } from '../types/index.js';

export class ServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository
  ) {}

  async register(name: string, email: string, password: string) {
    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ServiceError(409, 'An account with this email already exists');
    }

    const id = `user-${crypto.randomUUID()}`;
    const passwordHash = hashPassword(password);
    const user = await this.users.create(id, name, email, passwordHash);
    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async login(email: string, password: string) {
    const userRow = await this.users.findByEmail(email);
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      throw new ServiceError(401, 'Invalid email or password');
    }

    const user: PublicUser = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
    };
    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async demoSwitch(email: string) {
    const user = await this.users.findPublicByEmail(email);
    if (!user) {
      throw new ServiceError(404, 'Demo user not found');
    }
    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new ServiceError(401, 'Refresh token required');
    }

    const found = await this.sessions.findUserByToken(refreshToken);
    if (!found) {
      throw new ServiceError(401, 'Invalid refresh token');
    }

    if (new Date(found.expiresAt).getTime() <= Date.now()) {
      await this.sessions.deleteByToken(refreshToken);
      throw new ServiceError(401, 'Refresh token expired');
    }

    // Rotate refresh token
    await this.sessions.deleteByToken(refreshToken);
    const tokens = await this.issueTokens(found.user);
    return { user: found.user, ...tokens };
  }

  async logout(refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await this.sessions.deleteByToken(refreshToken);
    }
  }

  async listTeammates(currentUserId: string): Promise<PublicUser[]> {
    return this.users.listOthers(currentUserId);
  }

  private async issueTokens(user: PublicUser) {
    const accessToken = jwt.sign(
      { sub: user.id, name: user.name, email: user.email },
      config.jwtSecret,
      { expiresIn: '15m' }
    );

    const refreshToken = crypto.randomBytes(32).toString('hex');
    const refreshExpiresAt = new Date(Date.now() + config.refreshTokenTtlMs);
    await this.sessions.create(refreshToken, user.id, refreshExpiresAt);

    return { accessToken, refreshToken, refreshExpiresAt };
  }
}
