import path from 'node:path';
import mammoth from 'mammoth';
import { marked } from 'marked';
import { sanitizeDocumentHtml } from '../utils/sanitize.js';

export const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.docx'] as const;

export class UnsupportedFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedFileError';
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function convertUploadedFileToHtml(
  buffer: Buffer,
  originalName: string
): Promise<{ title: string; contentHtml: string }> {
  const ext = path.extname(originalName).toLowerCase();
  const baseName = path.basename(originalName, ext).trim() || 'Imported Document';

  if (!SUPPORTED_EXTENSIONS.includes(ext as (typeof SUPPORTED_EXTENSIONS)[number])) {
    throw new UnsupportedFileError(
      `Unsupported file type "${ext || 'unknown'}". Supported formats: .txt, .md, .docx`
    );
  }

  let rawHtml = '';

  if (ext === '.txt') {
    const text = buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
    if (!text) {
      rawHtml = '<p></p>';
    } else {
      rawHtml = text
        .split(/\n{2,}/)
        .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br />')}</p>`)
        .join('');
    }
  } else if (ext === '.md') {
    const markdown = buffer.toString('utf8');
    rawHtml = await marked.parse(markdown, { async: true });
  } else if (ext === '.docx') {
    const result = await mammoth.convertToHtml({ buffer });
    rawHtml = result.value;
  }

  return {
    title: baseName.slice(0, 120),
    contentHtml: sanitizeDocumentHtml(rawHtml),
  };
}
