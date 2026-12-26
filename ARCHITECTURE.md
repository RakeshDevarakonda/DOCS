# Architecture Note — Ajaia Docs

## Product & Engineering Priorities
Given the 4–6 hour timebox, I prioritized **depth in the core document lifecycle** (create, rich-text edit, persist, import, share) over breadth:
1. **Layered Backend (`backend/`):** Separated `routes/`, `handlers/`, `services/`, `repositories/`, `middleware/`, `database/`, `validators/`, and `utils/` for clear separation of concerns and maintainability.
2. **Real Backend Authorization:** Sharing (`owner`, `editor`, `viewer`) is enforced on every Express route, not just hidden in the UI. Viewers receive `403 Forbidden` on `PATCH`/`DELETE`/share endpoints and see a read-only Jodit canvas.
3. **PostgreSQL Persistence:** Relational tables (`users`, `refresh_tokens`, `documents`, `document_shares`) with foreign keys and `ON DELETE CASCADE`. On startup, `ensureDatabaseExists()` and `initDb()` automatically create the database, tables, and demo seed data.
4. **Access + Refresh Token Auth:** Short-lived HS256 JWT access tokens (`15m`) paired with rotated refresh tokens (`7d`) stored in PostgreSQL and `HttpOnly` cookies.
5. **Safe File Import:** `.txt`, `.md`, and `.docx` uploads are parsed in memory (5 MB cap) and sanitized server-side with `sanitize-html` to prevent stored XSS.

## Key Tradeoffs
- **Jodit HTML vs. Custom CRDT JSON:** Storing sanitized HTML directly matches Jodit's native format, simplifies `.docx`/`.md` import and `.md` export, and avoids CRDT complexity. The tradeoff is no live multi-cursor conflict resolution.
- **Redux Toolkit + Component State:** Global auth and UI/toast state live in `frontend/store/`, while editor draft state stays local to `DocumentEditor.tsx` for responsive typing and debounced auto-save.
