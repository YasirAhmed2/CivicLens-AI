# CivicLens AI

> *Turning citizen evidence into intelligent civic action.*

CivicLens AI is a Gemini-powered civic intelligence platform that transforms citizen-submitted photographs, voice recordings (Urdu & English), and text descriptions into structured, categorized, deduplicated, and provisionally prioritized civic complaints.

---

## Architecture Overview

- **`backend/`** — Node.js + Express + TypeScript + SQLite (`better-sqlite3`) + Multer + Zod + Google Gen AI SDK (`@google/genai`).
  - `src/config/env.ts` — Zod-validated environment configuration (`GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL`, `DUPLICATE_SIMILARITY_THRESHOLD`, `DUPLICATE_GEO_RADIUS_KM`, upload limits, AI timeouts). Never exposes API keys.
  - `src/services/geminiService.ts` — Real multimodal `@google/genai` integration for image analysis, Urdu/English audio understanding, combined complaint triage, executive intelligence briefings, and database-grounded AI assistant chat.
  - `src/services/embeddingService.ts` & `src/services/duplicateService.ts` — Gemini embeddings stored in SQLite (`complaint_embeddings`) with cosine similarity, category matching, and Haversine geographic proximity scoring. Never auto-merges; administrators confirm duplicates, link related issues, or keep separate.
  - `src/services/priorityService.ts` & `src/services/riskAssessment.ts` — Transparent priority engine scoring physical danger, related reports (capped so report volume alone never proves danger), accessibility impact, infrastructure damage, citizen urgency, and visual confidence.
  - `src/services/routingService.ts` — Configurable SQLite department routing rules (`departments` table) with administrator confirm/override support.
  - `src/services/clusteringService.ts` — Real-records-only clustering (`is_sample = 0`) for repeated areas, most reported categories, similar issue groups, and top departments.
- **`frontend/`** — React + Vite + TypeScript + Tailwind CSS + React Router + Recharts + Leaflet (OpenStreetMap) + jsPDF + Lucide React.
  - **7 Pages**: Dashboard (`/`), Report a Civic Issue (`/report`), Issue Management (`/issues`), Issue Details (`/issues/:id`), Civic Intelligence (`/intelligence`), AI Assistant (`/assistant`), and Settings (`/settings`).

---

## SQLite Database Tables

Initialized automatically in `backend/src/db/database.ts` with foreign keys, timestamps, and indexes:
- `complaints`
- `complaint_evidence`
- `complaint_embeddings`
- `duplicate_links`
- `departments`
- `status_history`
- `audit_logs`
- `app_settings`

---

## API Endpoints

### Authentication & Role-Based Access Control
- `POST /api/auth/register` — Public citizen registration (`role = 'CITIZEN'` enforced server-side, bcryptjs hashing, HTTP-only session cookie)
- `POST /api/auth/login` — Rate-limited credential login with optional `remember_me`
- `POST /api/auth/logout` — Revokes SQLite session and clears HTTP-only cookie
- `GET /api/auth/me` — Returns authenticated user identity (`CITIZEN` or `ADMIN`)

### AI Endpoints
- `GET /api/ai/health` (`?probe=true` optional)
- `POST /api/ai/analyze-image`
- `POST /api/ai/analyze-audio`
- `POST /api/ai/analyze-complaint`
- `POST /api/ai/intelligence-brief`
- `POST /api/ai/assistant`

### Civic Intelligence Endpoints
- `POST /api/intelligence/duplicates` — Detect candidate duplicate/related complaints above threshold
- `PATCH /api/intelligence/duplicates/:linkId` — Confirm duplicate, link related issue, or dismiss
- `POST /api/intelligence/priority` — Evaluate transparent priority breakdown
- `POST /api/intelligence/route` — Recommend, confirm, or override department routing
- `GET /api/intelligence/summary` — Real-records-only clustering & department rule summary
- `GET /api/intelligence/departments` & `PATCH /api/intelligence/departments/:id`

### CivicLens Copilot & Automation
- `POST /api/ai/assistant` — Grounded Gemini function-calling Copilot executing Zod-validated SQLite tools (`getComplaintStatistics`, `getHighPriorityComplaints`, `getDepartmentWorkload`, `getRecurringIssues`, `getUnresolvedComplaints`, `generateDailyBriefing`)
- `GET /api/automation/notifications` & `PATCH /api/automation/notifications/:id/acknowledge` — Priority review alerts, duplicate warnings, and pending department routing notifications
- `GET /api/automation/daily-briefing` & `POST /api/automation/daily-briefing` — Grounded daily civic operations briefing

### Administrative Dashboard & Complaints
- `GET /api/dashboard/analytics` — Real SQLite KPIs, average resolution time (calculated only when ≥2 timestamped resolutions exist), and category/department/status/priority breakdowns
- `GET /api/dashboard/map` — Citizen-provided coordinate markers and unlocated complaint list (`Location unavailable`)
- `GET /api/complaints` (with search, filters, sorting, and pagination), `GET /api/complaints/:id`, `PATCH /api/complaints/:id/status` (`Submitted → Under Review → Assigned → In Progress → Resolved` + `Rejected` with reason), `POST /api/complaints`, `PATCH /api/complaints/:id`, `POST /api/complaints/:id/reanalyze`, `DELETE /api/complaints/:id`
- `GET /api/settings`, `PATCH /api/settings`, `POST /api/settings/sample-data/reset`, `DELETE /api/settings/sample-data`

---

## Setup & Run Instructions

### 1. Install Dependencies

```bash
cd backend
npm install
```

```bash
cd frontend
npm install
```

### 2. Configure Environment Variables

Create `backend/.env` from `backend/.env.example`:

```bash
cp backend/.env.example backend/.env
```

Set your Gemini API key and models in `backend/.env`:

```env
PORT=4000
CORS_ORIGIN=http://localhost:5173
# Authentication & Admin Provisioning
SESSION_TTL_HOURS=24
SESSION_REMEMBER_DAYS=30
ADMIN_NAME=CivicLens Administrator
ADMIN_EMAIL=
ADMIN_PASSWORD=

GEMINI_API_KEY=your_real_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
DUPLICATE_SIMILARITY_THRESHOLD=0.75
DUPLICATE_GEO_RADIUS_KM=1.5
AI_TIMEOUT_MS=45000
MAX_FILE_SIZE_MB=10
```

### 3. Provision an Administrator Account (Optional CLI)

You can seed the first `ADMIN` via `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env`, or create additional administrators via CLI:

```bash
cd backend
npm run create-admin -- --email admin@city.gov --name "City Admin" --password "StrongPassword123"
```

### 4. Run Development Servers

Terminal 1 (Backend):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`.

---

## Hackathon Demo Scenarios (`demo-assets/`)

Three ready-to-run civic complaint scenarios are stored in `demo-assets/`:

1. **Road Pothole (`demo-assets/pothole.jpg`)**
   - Description: *"Deep asphalt pothole on main commuter lane causing vehicles to swerve."*
   - Location: `Jinnah Avenue near Sector G-9` (`33.6938, 73.0335`)
   - Expected Category / Department: `Road Infrastructure` → `Road Maintenance`
2. **Overflowing Garbage (`demo-assets/garbage.jpg`)**
   - Description: *"Municipal waste dumpster overflowing onto the pedestrian sidewalk."*
   - Location: `Melody Market Service Lane, G-6` (`33.7145, 73.0811`)
   - Expected Category / Department: `Waste Management` → `Sanitation Department`
3. **Water Leakage (`demo-assets/water_leak.jpg`)**
   - Description: *"Pressurized clean water gushing from damaged underground pipe on road edge."*
   - Location: `Street 14, Sector F-8/3` (`33.7082, 73.0462`)
   - Expected Category / Department: `Water Supply` → `Water Management`

---

## Deployment & Persistent SQLite Considerations

Because SQLite stores all complaints, embeddings, duplicate links, department rules, and audit logs in a local database file (`DATABASE_PATH`) alongside uploaded citizen media (`UPLOAD_DIR`), **never deploy the backend to an ephemeral filesystem without a persistent volume**.

- **Docker Compose (`docker-compose.yml`)**: Pre-configured with named persistent volumes `civiclens_db` (`/data`) and `civiclens_uploads` (`/uploads`).
  ```bash
  docker compose up --build -d
  ```
- **Managed PaaS (Render / Railway / Fly.io)**:
  - Deploy `backend/` using `backend/Dockerfile` or `npm run build && npm start`.
  - Mount a persistent disk at `/data` and `/uploads`, and set `DATABASE_PATH=/data/civiclens.db`, `UPLOAD_DIR=/uploads`, `CORS_ORIGIN=https://<your-frontend-domain>`, `GEMINI_API_KEY`, and `GEMINI_MODEL=gemini-3.5-flash-lite`.
- **Frontend (`frontend/`)**:
  - Deploy to Vercel (`frontend/vercel.json` handles SPA routing) or Netlify with build command `npm run build`, output directory `dist`, and environment variable `VITE_API_BASE_URL=https://<your-backend-domain>`.
