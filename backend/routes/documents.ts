import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { config } from '../config/index.js';
import { DocumentHandler } from '../handlers/documentHandler.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes },
});

export function createDocumentsRouter(
  handler: DocumentHandler,
  authMiddleware: RequestHandler
): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get('/', handler.list);
  router.post('/', handler.create);
  router.post('/import', upload.single('file'), handler.importFile);
  router.get('/:id', handler.getById);
  router.patch('/:id', handler.update);
  router.delete('/:id', handler.remove);
  router.get('/:id/export', handler.exportMarkdown);
  router.get('/:id/shares', handler.listShares);
  router.post('/:id/shares', handler.addShare);
  router.patch('/:id/shares/:userId', handler.updateShareRole);
  router.delete('/:id/shares/:userId', handler.revokeShare);

  return router;
}
