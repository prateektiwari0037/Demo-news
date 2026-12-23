# ShabdBan (शब्दबाण) — MERN Stack MVP v1.0

**ShabdBan (शब्दबाण)** is a Hindi-first digital news publication and human-controlled newsroom management system built with **React.js, Vite, Tailwind CSS, Node.js, Express.js, and local MongoDB**.

## Architecture

- `client/` — React 18 + Vite + Tailwind CSS public newspaper & role-based dashboards (`READER`, `REPORTER`, `CO_ADMIN`, `ADMIN`)
- `server/` — Express ES Modules REST API (`/api/v1`), Mongoose models, JWT HttpOnly cookie auth with rotating refresh tokens + CSRF protection, Multer + Sharp media processing, Zod validation, and structured audit logging
- `docs/` — MongoDB local replica set, backup, and restore documentation

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+
- Local MongoDB Community Server (MongoDB 8.2 is detected on this machine at `C:\Program Files\MongoDB\Server\8.2`)
- Recommended: configure single-node replica set `rs0` for ACID multi-document transactions (see [`docs/mongodb-setup.md`](docs/mongodb-setup.md))

### 2. Environment Setup
Copy example env files (do not commit `.env`):
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```
Update `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `server\.env` with strong random strings.

### 3. Install Dependencies
```powershell
npm --prefix server install
npm --prefix client install
```

### 4. Seed Initial Data (Optional Demo Data)
Make sure MongoDB is running, then run:
```powershell
npm --prefix server run seed:demo
```
Local development demo accounts created by `seed:demo`:
- **Admin:** `admin@shabdban.local` / `Admin@ShabdBan123`
- **Co-Admin:** `coadmin@shabdban.local` / `CoAdmin@ShabdBan123`
- **Reporter:** `reporter@shabdban.local` / `Reporter@ShabdBan123`
- **Reader:** `reader@shabdban.local` / `Reader@ShabdBan123`

For a clean production-style initial Admin only:
```powershell
npm --prefix server run seed:init
```

### 5. Run Backend & Frontend
Terminal 1 (API on `http://localhost:5000`):
```powershell
npm --prefix server run dev
```
Terminal 2 (Frontend on `http://localhost:5173`):
```powershell
npm --prefix client run dev
```

### 6. Build & Test
```powershell
npm --prefix server test
npm --prefix client run build
```

## Key Editorial & Security Rules
- Public news endpoints **only** return `PUBLISHED` articles from immutable `publishedRevisionId` snapshots.
- Public registration strictly assigns the `READER` role.
- Reporters cannot publish or verify their own submissions.
- Readers can submit text, images, and videos to **Ek Vichaar**. Contributions and their media stay private until an Admin or a Co-Admin with article-review permission approves them; approved contributions appear on the homepage and `/ek-vichaar`.
- Co-Admins can use only the features explicitly granted by an Admin: article review, reporter management, categories/tags, complaints, analytics/reports, and ads/finance. Grants are enforced by the API and by dashboard navigation and route guards.
- Only `ADMIN` can publish verified articles, manage users/roles/permissions, change website settings, or access audit logs. Reporter applications can also be approved by Co-Admins granted reporter management.
- Private verification documents are stored outside the public `/media` folder. Access requires an Admin or a Co-Admin with reporter management permission.
- Ek Vichaar uploads are also stored privately until approved. Images are limited to 5 MB; video uploads are limited by `MAX_EK_VICHAAR_MEDIA_SIZE_MB` (50 MB by default).
- Auth tokens are stored in `HttpOnly` cookies (never `localStorage`) with double-submit CSRF validation and refresh token rotation/reuse detection.

## Co-Admin Feature Permissions

In **Admin → Users & Roles → Create Co-Admin**, select the allowed features before creating the account. Nothing is selected by default. **Select all** and **Clear all** are available; an empty selection creates an account with no staff features.

To change access later, open **Details & permissions** beside a Co-Admin, edit the checklist, and click **Save permissions**. Changes are audited and take effect on the next API request; the dashboard refreshes its access list on window focus. Role changes clear previous grants.

Existing accounts with empty or missing permissions receive no staff features until an Admin grants them here. No automatic full-access migration is performed. Newly created demo Co-Admins receive article review and reporter management; re-running the demo seed preserves existing accounts' grants.

## Personal News Setup

Every explicit login and registration opens `/welcome`. The animated flow asks for Hindi or English, an active state, a district within that state, and any number of favourite categories (including none). Returning users see their saved choices prefilled. After saving, everyone returns to ShabdBan's main news landing page at `/`.

Preferences are stored through `PUT /api/v1/reader/news-preferences`. The landing page uses `GET /api/v1/news/landing` to show all eligible published news, ranking favourite categories first, then nearby stories, then recency. Ranking happens before pagination; **Load more news** continues through the complete feed. There is no separate favourites dashboard. **Edit news preferences** on the landing page reopens setup. Role dashboards remain available from the website navigation.

English mode shows both Hindi and English articles in their original languages. Hindi mode uses original Hindi stories or complete published Hindi translations. No automatic translations are generated. Setup uses the site's active location and category catalog. The interface supports mobile, dark mode, keyboard controls, and reduced-motion preferences.
