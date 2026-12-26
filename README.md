# Ajaia Docs

A lightweight collaborative document editor built for **Ajaia LLC**, featuring rich-text editing (Jodit), PostgreSQL persistence, `.txt` / `.md` / `.docx` file import, and role-based document sharing.

## Live Deployment
- **Frontend:** https://docs-six-ebon-96.vercel.app
- **Backend API:** https://docs-gc3p.onrender.com

## Project Structure
- `backend/` — Express + TypeScript + PostgreSQL (`routes/`, `handlers/`, `services/`, `repositories/`, `middleware/`, `database/`, `config/`, `validators/`, `utils/`)
- `frontend/` — React + TypeScript + Redux Toolkit + Tailwind CSS + Jodit Rich Text Editor (`store/`, `components/`, `services/`, `utils/`, `types/`)

## Local Setup & Run Instructions

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 14+ (with a database named `ajaia_docs`)

### 2. Backend Setup
```bash
cd backend
cp .env.example .env   # Update DATABASE_URL with your Postgres credentials
npm install
npm run dev
```
Backend runs on `http://localhost:3001`.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

## Demo Accounts (Seeded Automatically)
| Name | Email | Password | Role |
| :--- | :--- | :--- | :--- |
| Maya Chen | `maya@ajaia.test` | `ajaia-demo-2026` | Product Lead |
| Dev Patel | `dev@ajaia.test` | `ajaia-demo-2026` | Engineering |
| Elena Rodriguez | `elena@ajaia.test` | `ajaia-demo-2026` | Design |

You can also use the **1-Click Demo Account Switcher** on the login screen and in the dashboard header.

## Supported File Import Formats
- **`.txt`** — Plain text converted into paragraphs
- **`.md`** — Markdown parsed into semantic HTML
- **`.docx`** — Word documents converted via `mammoth`
- **Max size:** 5 MB. All imported HTML is sanitized server-side with `sanitize-html`.
