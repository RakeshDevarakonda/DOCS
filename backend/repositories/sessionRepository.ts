import type { QueryablePool } from '../database/db.js';
import type { PublicUser } from '../types/index.js';

export class SessionRepository {
  constructor(private readonly pool: QueryablePool) {}

  async create(token: string, userId: string, expiresAt: Date): Promise<void> {
    await this.pool.query(
      'INSERT INTO refresh_tokens (token, user_id, expires_at) VALUES ($1, $2, $3)',
      [token, userId, expiresAt.toISOString()]
    );
  }

  async findUserByToken(
    token: string
  ): Promise<{ user: PublicUser; expiresAt: string } | null> {
    const res = await this.pool.query(
      `SELECT u.id, u.name, u.email, rt.expires_at
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       WHERE rt.token = $1`,
      [token]
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      user: { id: row.id, name: row.name, email: row.email },
      expiresAt: row.expires_at,
    };
  }

  async deleteByToken(token: string): Promise<void> {
    await this.pool.query('DELETE FROM refresh_tokens WHERE token = $1', [token]);
  }
}
