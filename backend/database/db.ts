import crypto from 'node:crypto';
import { Pool } from 'pg';
import { config } from '../config/index.js';
import { extractPlainText, sanitizeDocumentHtml } from '../utils/sanitize.js';

export interface QueryablePool {
  query: (text: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount: number | null }>;
}

export function createPgPool(): Pool {
  if (config.databaseUrl) {
    const needsSsl =
      config.isProd ||
      config.databaseUrl.includes('sslmode=require') ||
      config.databaseUrl.includes('neon.tech') ||
      config.databaseUrl.includes('supabase.co') ||
      config.databaseUrl.includes('render.com');

    return new Pool({
      connectionString: config.databaseUrl,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }

  return new Pool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    ssl: config.isProd ? { rejectUnauthorized: false } : undefined,
  });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export const DEMO_PASSWORD = 'ajaia-demo-2026';

export async function ensureDatabaseExists(): Promise<void> {
  let dbName = config.db.database;
  let adminPool: Pool;

  if (config.databaseUrl) {
    const url = new URL(config.databaseUrl);
    dbName = url.pathname.replace(/^\//, '') || 'ajaia_docs';
    url.pathname = '/postgres';
    adminPool = new Pool({
      connectionString: url.toString(),
      ssl: config.isProd ? { rejectUnauthorized: false } : undefined,
    });
  } else {
    adminPool = new Pool({
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      password: config.db.password,
      database: 'postgres',
      ssl: config.isProd ? { rejectUnauthorized: false } : undefined,
    });
  }

  try {
    const res = await adminPool.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName]
    );
    if (res.rows.length === 0) {
      const safeName = dbName.replace(/[^a-zA-Z0-9_]/g, '');
      await adminPool.query(`CREATE DATABASE "${safeName}"`);
    }
  } finally {
    await adminPool.end();
  }
}

export async function initDb(pool: QueryablePool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content_html TEXT NOT NULL,
      content_text TEXT NOT NULL,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      imported_from TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS document_shares (
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (document_id, user_id)
    );
  `);

  const existing = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if ((existing.rows[0]?.count ?? 0) > 0) {
    return;
  }

  const demoUsers = [
    {
      id: 'user-maya',
      name: 'Maya Chen',
      email: 'maya@ajaia.test',
    },
    {
      id: 'user-dev',
      name: 'Dev Patel',
      email: 'dev@ajaia.test',
    },
    {
      id: 'user-elena',
      name: 'Elena Rodriguez',
      email: 'elena@ajaia.test',
    },
  ];

  const passwordHash = hashPassword(DEMO_PASSWORD);
  for (const user of demoUsers) {
    await pool.query(
      'INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4)',
      [user.id, user.name, user.email, passwordHash]
    );
  }

  const seedDocs = [
    {
      id: 'doc-q1-roadmap',
      title: 'Ajaia Q1 Product Roadmap',
      ownerId: 'user-maya',
      html: `
        <h1>Ajaia Q1 Product Roadmap</h1>
        <p>This document outlines our core priorities for <strong>internal productivity tooling</strong> across engineering, design, and product.</p>
        <h2>Key Objectives</h2>
        <ul>
          <li><strong>Fast document creation</strong> with clean rich-text formatting and reliable persistence.</li>
          <li><strong>Frictionless file import</strong> for <em>.txt</em>, <em>.md</em>, and <em>.docx</em> drafts.</li>
          <li><strong>Clear sharing boundaries</strong> between document owners, editors, and viewers.</li>
        </ul>
        <h2>Milestones</h2>
        <ol>
          <li>Ship core editor &amp; PostgreSQL persistence</li>
          <li>Validate sharing &amp; role enforcement</li>
          <li>Gather internal team feedback</li>
        </ol>
      `,
    },
    {
      id: 'doc-design-system',
      title: 'Editorial UI & Typography Notes',
      ownerId: 'user-elena',
      html: `
        <h1>Editorial UI &amp; Typography Notes</h1>
        <p>Our workspace should feel <u>calm, legible, and distraction-free</u>—closer to a clean sheet of paper than a cluttered toolbar.</p>
        <h2>Design Principles</h2>
        <ul>
          <li>Use generous line-height and comfortable reading measure (<code>720px–780px</code>).</li>
          <li>Keep primary actions obvious: <strong>New Document</strong>, <strong>Import File</strong>, and <strong>Share</strong>.</li>
          <li>Clearly distinguish <em>Owned</em> vs. <em>Shared with me</em> documents.</li>
        </ul>
      `,
    },
    {
      id: 'doc-api-rfc',
      title: 'RFC: Document Sharing & Access Control',
      ownerId: 'user-dev',
      html: `
        <h1>RFC: Document Sharing &amp; Access Control</h1>
        <p>Every document has a single <strong>owner</strong> and zero or more explicit collaborators.</p>
        <h2>Permission Matrix</h2>
        <ul>
          <li><strong>Owner:</strong> Read, edit, rename, manage shares, and delete.</li>
          <li><strong>Editor:</strong> Read, edit, and rename.</li>
          <li><strong>Viewer:</strong> Read-only access; all mutation endpoints return <code>403 Forbidden</code>.</li>
        </ul>
      `,
    },
  ];

  for (const doc of seedDocs) {
    const cleanHtml = sanitizeDocumentHtml(doc.html);
    const plainText = extractPlainText(cleanHtml);
    await pool.query(
      `INSERT INTO documents (id, title, content_html, content_text, owner_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [doc.id, doc.title, cleanHtml, plainText, doc.ownerId]
    );
  }

  // Share Maya's roadmap with Dev (editor) and Elena (viewer)
  await pool.query(
    `INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3), ($1, $4, $5)`,
    ['doc-q1-roadmap', 'user-dev', 'editor', 'user-elena', 'viewer']
  );

  // Share Elena's design notes with Maya (editor)
  await pool.query(
    `INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3)`,
    ['doc-design-system', 'user-maya', 'editor']
  );
}
