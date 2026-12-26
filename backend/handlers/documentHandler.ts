import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { DocumentService } from '../services/documentService.js';
import {
  createDocumentSchema,
  shareDocumentSchema,
  updateDocumentSchema,
  updateShareSchema,
} from '../validators/index.js';

function param(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] ?? '' : val ?? '';
}

export class DocumentHandler {
  constructor(private readonly documentService: DocumentService) {}

  list = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const documents = await this.documentService.listForUser(req.user!.id, filter, q);
      res.json({ documents });
    } catch (err) {
      next(err);
    }
  };

  create = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = createDocumentSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
        return;
      }
      const document = await this.documentService.createBlank(
        req.user!.id,
        parsed.data.title,
        parsed.data.contentHtml
      );
      res.status(201).json({ document });
    } catch (err) {
      next(err);
    }
  };

  importFile = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please select a file to upload (.txt, .md, or .docx)' });
        return;
      }
      const document = await this.documentService.importFile(
        req.user!.id,
        req.file.buffer,
        req.file.originalname
      );
      res.status(201).json({ document });
    } catch (err) {
      next(err);
    }
  };

  getById = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const document = await this.documentService.getById(param(req.params.id), req.user!.id);
      res.json({ document });
    } catch (err) {
      next(err);
    }
  };

  update = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = updateDocumentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload' });
        return;
      }
      const document = await this.documentService.update(
        param(req.params.id),
        req.user!.id,
        parsed.data
      );
      res.json({ document });
    } catch (err) {
      next(err);
    }
  };

  remove = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      await this.documentService.remove(param(req.params.id), req.user!.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  };

  exportMarkdown = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { filename, markdown } = await this.documentService.exportMarkdown(
        param(req.params.id),
        req.user!.id
      );
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(markdown);
    } catch (err) {
      next(err);
    }
  };

  listShares = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const shares = await this.documentService.listShares(param(req.params.id), req.user!.id);
      res.json({ shares });
    } catch (err) {
      next(err);
    }
  };

  addShare = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = shareDocumentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid share request' });
        return;
      }
      const share = await this.documentService.addShare(
        param(req.params.id),
        req.user!.id,
        parsed.data.email,
        parsed.data.role
      );
      res.status(201).json({ share });
    } catch (err) {
      next(err);
    }
  };

  updateShareRole = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = updateShareSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid role' });
        return;
      }
      await this.documentService.updateShareRole(
        param(req.params.id),
        req.user!.id,
        param(req.params.userId),
        parsed.data.role
      );
      res.json({ ok: true, role: parsed.data.role });
    } catch (err) {
      next(err);
    }
  };

  revokeShare = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      await this.documentService.revokeShare(
        param(req.params.id),
        req.user!.id,
        param(req.params.userId)
      );
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  };
}
