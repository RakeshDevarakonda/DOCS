# AI-Native Workflow Note

## AI Tools Used
- **Antigravity (AI Coding Assistant):** Used for architecture planning, scaffolding the layered Express + PostgreSQL backend, building the React + Redux Toolkit + Jodit frontend, and structuring error handling/logging.

## Where AI Materially Sped Up Work
- **Backend Scaffolding:** Quickly generated the `repositories/` → `services/` → `handlers/` → `routes/` layers, Zod validation schemas, and `scrypt` + JWT/refresh token auth flow.
- **Frontend & Styling:** Rapidly built the dashboard, modals (`ImportModal`, `ShareModal`, `ConfirmModal`), and Jodit editor integration.

## What I Changed or Rejected
- **Folder & State Architecture:** Enforced strict separation between `backend/` and `frontend/` (each with its own `package.json`), introduced Redux Toolkit (`frontend/store/`) for auth/UI state, and switched to **Jodit** (`jodit-react`) for reliable HTML editing.
- **Database & Auth Upgrades:** Moved from a single session token to a **JWT access token + rotated PostgreSQL refresh token** flow, and added `ensureDatabaseExists()` so local setup requires zero manual SQL.
- **Scope Discipline:** Intentionally deprioritized WebSockets/CRDTs and inline comments to keep the core product slice rock-solid.

## Verification
- Ran `npm run typecheck` in both `backend/` and `frontend/` (0 errors).
- Verified `ensureDatabaseExists()`, `initDb()`, and centralized `errorHandler` / `requestLogger`.
