import crypto from 'node:crypto';
import { convertUploadedFileToHtml, UnsupportedFileError } from '../utils/importer.js';
import { DocumentRepository } from '../repositories/documentRepository.js';
import { ShareRepository } from '../repositories/shareRepository.js';
import { UserRepository } from '../repositories/userRepository.js';
import { extractPlainText, htmlToMarkdown, sanitizeDocumentHtml } from '../utils/sanitize.js';
import type { AccessRole, DocumentDetail, DocumentListItem, ShareRole } from '../types/index.js';
import { ServiceError } from './authService.js';

export class DocumentService {
  constructor(
    private readonly documents: DocumentRepository,
    private readonly shares: ShareRepository,
    private readonly users: UserRepository
  ) {}

  private async getAccess(
    documentId: string,
    userId: string
  ): Promise<{ exists: boolean; role: AccessRole | null }> {
    const ownerId = await this.documents.findOwnerId(documentId);
    if (!ownerId) return { exists: false, role: null };
    if (ownerId === userId) return { exists: true, role: 'owner' };
    const role = await this.shares.findRole(documentId, userId);
    return { exists: true, role };
  }

  async listForUser(
    userId: string,
    filter: string,
    queryText: string
  ): Promise<DocumentListItem[]> {
    let docs = await this.documents.listForUser(userId);
    if (filter === 'owned') {
      docs = docs.filter((d) => d.access_role === 'owner');
    } else if (filter === 'shared') {
      docs = docs.filter((d) => d.access_role !== 'owner');
    }

    const q = queryText.trim().toLowerCase();
    if (q) {
      docs = docs.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.content_text.toLowerCase().includes(q) ||
          d.owner_name.toLowerCase().includes(q)
      );
    }
    return docs;
  }

  async createBlank(
    userId: string,
    title?: string,
    contentHtml?: string
  ): Promise<DocumentDetail> {
    const id = crypto.randomUUID();
    const cleanHtml = sanitizeDocumentHtml(contentHtml || '<p></p>');
    const doc = await this.documents.create({
      id,
      title: title || 'Untitled Document',
      contentHtml: cleanHtml,
      contentText: extractPlainText(cleanHtml),
      ownerId: userId,
    });
    return { ...doc, access_role: 'owner' };
  }

  async importFile(
    userId: string,
    buffer: Buffer,
    originalName: string
  ): Promise<DocumentDetail> {
    try {
      const { title, contentHtml } = await convertUploadedFileToHtml(buffer, originalName);
      const doc = await this.documents.create({
        id: crypto.randomUUID(),
        title,
        contentHtml,
        contentText: extractPlainText(contentHtml),
        ownerId: userId,
        importedFrom: originalName,
      });
      return { ...doc, access_role: 'owner' };
    } catch (err) {
      if (err instanceof UnsupportedFileError) {
        throw new ServiceError(400, err.message);
      }
      throw err;
    }
  }

  async getById(documentId: string, userId: string): Promise<DocumentDetail> {
    const access = await this.getAccess(documentId, userId);
    if (!access.exists) throw new ServiceError(404, 'Document not found');
    if (!access.role) throw new ServiceError(403, 'You do not have access to this document');

    const doc = await this.documents.findById(documentId);
    if (!doc) throw new ServiceError(404, 'Document not found');
    return { ...doc, access_role: access.role };
  }

  async update(
    documentId: string,
    userId: string,
    payload: { title?: string; contentHtml?: string }
  ): Promise<DocumentDetail> {
    const access = await this.getAccess(documentId, userId);
    if (!access.exists) throw new ServiceError(404, 'Document not found');
    if (access.role !== 'owner' && access.role !== 'editor') {
      throw new ServiceError(403, 'Viewers cannot edit this document');
    }

    const current = await this.documents.findById(documentId);
    if (!current) throw new ServiceError(404, 'Document not found');

    const nextTitle = payload.title ?? current.title;
    const nextHtml =
      payload.contentHtml !== undefined
        ? sanitizeDocumentHtml(payload.contentHtml)
        : current.content_html;
    const nextText = extractPlainText(nextHtml);

    const updated = await this.documents.update(documentId, nextTitle, nextHtml, nextText);
    if (!updated) throw new ServiceError(404, 'Document not found');
    return { ...updated, access_role: access.role };
  }

  async remove(documentId: string, userId: string): Promise<void> {
    const access = await this.getAccess(documentId, userId);
    if (!access.exists) throw new ServiceError(404, 'Document not found');
    if (access.role !== 'owner') {
      throw new ServiceError(403, 'Only the document owner can delete this document');
    }
    await this.documents.delete(documentId);
  }

  async exportMarkdown(
    documentId: string,
    userId: string
  ): Promise<{ filename: string; markdown: string }> {
    const doc = await this.getById(documentId, userId);
    const safeFilename = doc.title.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'document';
    return {
      filename: `${safeFilename}.md`,
      markdown: htmlToMarkdown(doc.content_html),
    };
  }

  async listShares(documentId: string, userId: string) {
    const access = await this.getAccess(documentId, userId);
    if (!access.exists) throw new ServiceError(404, 'Document not found');
    if (!access.role) throw new ServiceError(403, 'You do not have access to this document');
    return this.shares.listByDocument(documentId);
  }

  async addShare(documentId: string, userId: string, email: string, role: ShareRole) {
    const access = await this.getAccess(documentId, userId);
    if (!access.exists) throw new ServiceError(404, 'Document not found');
    if (access.role !== 'owner') {
      throw new ServiceError(403, 'Only the document owner can manage sharing');
    }

    const target = await this.users.findPublicByEmail(email);
    if (!target) throw new ServiceError(404, `No user found with email ${email}`);
    if (target.id === userId) throw new ServiceError(400, 'You already own this document');

    await this.shares.upsert(documentId, target.id, role);
    return {
      user_id: target.id,
      name: target.name,
      email: target.email,
      role,
    };
  }

  async updateShareRole(
    documentId: string,
    userId: string,
    targetUserId: string,
    role: ShareRole
  ): Promise<void> {
    const access = await this.getAccess(documentId, userId);
    if (!access.exists) throw new ServiceError(404, 'Document not found');
    if (access.role !== 'owner') {
      throw new ServiceError(403, 'Only the document owner can update sharing roles');
    }

    const updated = await this.shares.updateRole(documentId, targetUserId, role);
    if (!updated) throw new ServiceError(404, 'Share entry not found');
  }

  async revokeShare(
    documentId: string,
    userId: string,
    targetUserId: string
  ): Promise<void> {
    const access = await this.getAccess(documentId, userId);
    if (!access.exists) throw new ServiceError(404, 'Document not found');
    if (access.role !== 'owner') {
      throw new ServiceError(403, 'Only the document owner can revoke access');
    }
    await this.shares.revoke(documentId, targetUserId);
  }
}
