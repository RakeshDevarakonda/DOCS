import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 3001,
  databaseUrl: process.env.DATABASE_URL || '',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'ajaia_docs',
  },
  isProd: process.env.NODE_ENV === 'production',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'ajaia-dev-jwt-secret-change-in-prod',
  accessTokenTtl: '15m',
  accessTokenMaxAgeMs: 15 * 60 * 1000, // 15 minutes
  refreshTokenTtlMs: 7 * 24 * 60 * 60 * 1000, // 7 days
  accessCookieName: 'ajaia_access',
  refreshCookieName: 'ajaia_refresh',
  maxUploadBytes: 5 * 1024 * 1024, // 5 MB
};
