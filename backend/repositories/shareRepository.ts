import type { QueryablePool } from '../database/db.js';
import type { DocumentShareItem, ShareRole } from '../types/index.js';

export class ShareRepository {
  constructor(private readonly pool: QueryablePool) {}

  async findRole(documentId: string, userId: string): Promise<ShareRole | null> {
    const res = await this.pool.query(
      'SELECT role FROM document_shares WHERE document_id = $1 AND user_id = $2',
      [documentId, userId]
    );
    return (res.rows[0]?.role as ShareRole) ?? null;
  }

  async listByDocument(documentId: string): Promise<DocumentShareItem[]> {
    const res = await this.pool.query(
      `SELECT ds.user_id, u.name, u.email, ds.role, ds.created_at
       FROM document_shares ds
       JOIN users u ON u.id = ds.user_id
       WHERE ds.document_id = $1
       ORDER BY ds.created_at ASC`,
      [documentId]
    );
    return res.rows as DocumentShareItem[];
  }

  async upsert(documentId: string, userId: string, role: ShareRole): Promise<void> {
    await this.pool.query(
      `INSERT INTO document_shares (document_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (document_id, user_id)
       DO UPDATE SET role = EXCLUDED.role`,
      [documentId, userId, role]
    );
  }

  async updateRole(documentId: string, userId: string, role: ShareRole): Promise<boolean> {
    const res = await this.pool.query(
      `UPDATE document_shares
       SET role = $1
       WHERE document_id = $2 AND user_id = $3`,
      [role, documentId, userId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async revoke(documentId: string, userId: string): Promise<void> {
    await this.pool.query(
      'DELETE FROM document_shares WHERE document_id = $1 AND user_id = $2',
      [documentId, userId]
    );
  }
}
