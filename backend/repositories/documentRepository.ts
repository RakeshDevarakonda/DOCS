import type { QueryablePool } from '../database/db.js';
import type { DocumentDetail, DocumentListItem } from '../types/index.js';

export class DocumentRepository {
  constructor(private readonly pool: QueryablePool) {}

  async listForUser(userId: string): Promise<DocumentListItem[]> {
    const res = await this.pool.query(
      `SELECT
         d.id,
         d.title,
         d.content_text,
         d.owner_id,
         u.name AS owner_name,
         u.email AS owner_email,
         d.imported_from,
         d.created_at,
         d.updated_at,
         CASE
           WHEN d.owner_id = $1 THEN 'owner'
           ELSE ds.role
         END AS access_role,
         COALESCE(sc.share_count, 0) AS share_count
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN document_shares ds ON ds.document_id = d.id AND ds.user_id = $1
       LEFT JOIN (
         SELECT document_id, COUNT(*)::int AS share_count
         FROM document_shares
         GROUP BY document_id
       ) sc ON sc.document_id = d.id
       WHERE d.owner_id = $1 OR ds.user_id = $1
       ORDER BY d.updated_at DESC`,
      [userId]
    );
    return res.rows as DocumentListItem[];
  }

  async findOwnerId(documentId: string): Promise<string | null> {
    const res = await this.pool.query('SELECT owner_id FROM documents WHERE id = $1', [documentId]);
    return (res.rows[0]?.owner_id as string) ?? null;
  }

  async findById(documentId: string): Promise<Omit<DocumentDetail, 'access_role'> | null> {
    const res = await this.pool.query(
      `SELECT
         d.id, d.title, d.content_html, d.content_text, d.owner_id,
         u.name AS owner_name, u.email AS owner_email,
         d.imported_from, d.created_at, d.updated_at,
         COALESCE(sc.share_count, 0) AS share_count
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN (
         SELECT document_id, COUNT(*)::int AS share_count
         FROM document_shares
         GROUP BY document_id
       ) sc ON sc.document_id = d.id
       WHERE d.id = $1`,
      [documentId]
    );
    return (res.rows[0] as Omit<DocumentDetail, 'access_role'>) ?? null;
  }

  async create(params: {
    id: string;
    title: string;
    contentHtml: string;
    contentText: string;
    ownerId: string;
    importedFrom?: string | null;
  }): Promise<Omit<DocumentDetail, 'access_role'>> {
    await this.pool.query(
      `INSERT INTO documents (id, title, content_html, content_text, owner_id, imported_from)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        params.id,
        params.title,
        params.contentHtml,
        params.contentText,
        params.ownerId,
        params.importedFrom ?? null,
      ]
    );
    const created = await this.findById(params.id);
    if (!created) throw new Error('Failed to load newly created document');
    return created;
  }

  async update(
    documentId: string,
    title: string,
    contentHtml: string,
    contentText: string
  ): Promise<Omit<DocumentDetail, 'access_role'> | null> {
    await this.pool.query(
      `UPDATE documents
       SET title = $1, content_html = $2, content_text = $3, updated_at = NOW()
       WHERE id = $4`,
      [title, contentHtml, contentText, documentId]
    );
    return this.findById(documentId);
  }

  async delete(documentId: string): Promise<void> {
    await this.pool.query('DELETE FROM documents WHERE id = $1', [documentId]);
  }
}
