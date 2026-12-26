import type { QueryablePool } from '../database/db.js';
import type { PublicUser, UserRow } from '../types/index.js';

export class UserRepository {
  constructor(private readonly pool: QueryablePool) {}

  async findByEmail(email: string): Promise<UserRow | null> {
    const res = await this.pool.query(
      'SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1',
      [email]
    );
    return (res.rows[0] as UserRow) ?? null;
  }

  async findPublicByEmail(email: string): Promise<PublicUser | null> {
    const res = await this.pool.query(
      'SELECT id, name, email FROM users WHERE email = $1',
      [email]
    );
    return (res.rows[0] as PublicUser) ?? null;
  }

  async create(id: string, name: string, email: string, passwordHash: string): Promise<PublicUser> {
    await this.pool.query(
      'INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4)',
      [id, name, email, passwordHash]
    );
    return { id, name, email };
  }

  async listOthers(excludeUserId: string): Promise<PublicUser[]> {
    const res = await this.pool.query(
      'SELECT id, name, email FROM users WHERE id <> $1 ORDER BY name ASC',
      [excludeUserId]
    );
    return res.rows as PublicUser[];
  }
}
