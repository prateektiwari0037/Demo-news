# ShabdBan (शब्दबाण) — News CMS Phase Completion Report

## Section A — Executive Summary
- **Phase Objective:** Build a complete News Content Management System (CMS) on top of the existing ShabdBan MERN application without duplicating auth, users, locations, categories, notifications, or audit logs.
- **Status:** COMPLETED AND VERIFIED (Local MVP Scope)

## Section B — Database
- **Extended Models (Reused Existing):**
  - `Article.js`: Added `subheadline`, `language` (`hi`/`en`), `articleType` (11 enums), `eventDate`, `subcategoryId`, `secondaryCategoryIds`, `tagIds`, `coAuthorIds`, `seo` metadata object, `flags`, `copyrightDeclared`, `copyrightDeclaredAt`, `wordCount`, `readingTimeMinutes`, `contentHash`, `version` (optimistic concurrency control), `deletedAt`, `deletedBy`.
  - `ArticleRevision.js`: Added `subheadline`, `contentJson`, `plainText`, `wordCount`, `readingTimeMinutes`, `language`, `articleType`, `changedFields`, `changeReason`, `editorRole`, `previousStatus`.
  - `MediaAsset.js`: Added `mediaType` (`IMAGE`/`VIDEO`/`DOCUMENT`), `storageProvider`, `durationSeconds`, `copyrightInfo`, `checksum`, `visibility` (`PUBLIC`/`PRIVATE`/`EDITORIAL`/`EVIDENCE`), `processingStatus`, `derivatives`, `failureReason`, `deletedAt`.
  - `ArticleStatusHistory.js`: Added `actorRole`.
- **New Models Added:**
  - `Tag.js` (unique normalized Hindi/English tags)
  - `ArticleSource.js` (structured sources with `sourceType`, `confidentialityLevel`, `verificationNotes` excluded by default, evidence links)
  - `MediaJob.js` (persistent local media processing job records)
- **Seed Script:** `server/src/scripts/seedCategories.js` — idempotently seeded all **19 default PRD categories** (10 newly created, 9 already existed).

## Section C — Backend APIs (`/api/v1`)
- Mounted via `server/src/routes/cmsRoutes.js`:
  - **Dashboard:** `GET /newsroom/dashboard`, `GET /newsroom/recent-activity`
  - **Tags:** `GET /tags`, `POST /tags`, `PATCH /tags/:id`, `POST /tags/:id/merge`, `DELETE /tags/:id`
  - **Media Library:** `POST /media/upload/image`, `POST /media/upload/video`, `POST /media/upload/document`, `GET /media`, `GET /media/:id/file`, `PATCH /media/:id`, `DELETE /media/:id` (blocks deletion when referenced by articles)
  - **Articles CMS:** `GET /articles`, `GET /articles/my`, `GET /articles/trash`, `POST /articles/check-duplicate`, `PATCH /articles/:id/autosave` (optimistic concurrency version check → `409`), `GET /articles/:id/preview` (`no-store`, `noindex`, excludes confidential notes), `POST /articles/:id/validate`, `POST /articles/:id/duplicate`, `DELETE /articles/:id` (soft-delete), `POST /articles/:id/restore`, `GET /articles/:id/status-history`
  - **Sources:** `GET /articles/:id/sources`, `POST /articles/:id/sources`, `DELETE /articles/:id/sources/:sourceId`
  - **Revisions:** `GET /articles/:id/revisions`, `POST /articles/:id/revisions/:revisionId/restore` (creates a new revision preserving history)

## Section D — Frontend (`client/`)
- **Enhanced Reporter Editor** (`client/src/pages/reporter/ReporterPages.jsx`):
  - TipTap editor with Headings H2/H3, Bold, Italic, Lists, Blockquote, Horizontal Rule, Undo/Redo
  - Live word count, character count, reading time
  - Fullscreen distraction-free writing mode
  - Debounced autosave (~10s) with version conflict handling & timestamp indicator
  - Duplicate headline check warning
  - SEO metadata fields (SEO title, meta description)
  - Copyright declaration checkbox required before submission
  - Structured **Source Manager** panel & **Revision History** panel (with one-click restore)
- **New CMS Pages (`client/src/pages/cms/`):**
  - `MediaLibraryPage.jsx` (`/reporter/media`, `/admin/media`)
  - `TrashPage.jsx` (`/reporter/trash`)
  - `TagsManagementPage.jsx` (`/admin/tags`)
  - `ArticlePreviewPage.jsx` (`/reporter/articles/:id/preview` — Desktop/Tablet/Mobile viewport toggle)

## Section E — Security & Confidentiality
- Readers are strictly blocked (`401`/`403`) from all CMS endpoints.
- Ownership checks enforce reporters can only edit/delete/restore their own drafts and media.
- Confidential `verificationNotes` and `confidentialNotes` are excluded by default and stripped from previews.
- Magic-byte signature validation enforced for images (`JPEG`/`PNG`/`WebP`), videos (`MP4`/`WebM`), and documents (`PDF`/Images).

## Section F — Known Limitations (Local Environment)
- **FFmpeg** is not installed on this local machine, so video uploads validate MP4/WebM magic bytes and persist safely with a `MediaJob` note indicating local thumbnail transcoding requires FFmpeg.
- Local malware scanning (e.g., ClamAV) is deferred for production infrastructure.
