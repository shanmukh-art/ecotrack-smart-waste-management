# EcoTrack – Development Log (AI-Assisted Workflow & Verification)

> **Note for Internship Submission**: This log documents the core engineering activities completed during the EcoTrack MERN build, including independent verification and test execution. If you perform additional refactoring or debugging sessions using the **Code0 VS Code Extension** inside VS Code, append your specific Code0 prompt notes before submitting.

---

## Activity 1: Project Architecture, CSV Dataset Validation & MongoDB Schema Design
- **Problem / Task**: Inspect the seven synthetic CSV datasets (`users.csv`, `workers.csv`, `waste_bins.csv`, `waste_requests.csv`, `assignments.csv`, `collections.csv`, `notifications.csv`), validate schema integrity and foreign keys, and design normalized Mongoose models.
- **Approach & Tooling**: Used AI-assisted analysis to cross-check all 1,940 CSV rows and draft `PROJECT_ARCHITECTURE.md` alongside seven Mongoose schemas (`User`, `Worker`, `WasteRequest`, `WasteBin`, `Assignment`, `Collection`, `Notification`).
- **Files Created / Modified**:
  - `PROJECT_ARCHITECTURE.md`
  - `backend/models/User.js`, `Worker.js`, `WasteRequest.js`, `WasteBin.js`, `Assignment.js`, `Collection.js`, `Notification.js`
- **Independent Verification Performed**:
  - Executed a Node.js validation script across all 7 CSV files confirming `0` duplicate primary keys, `0` missing foreign keys, `0` invalid dates, and identifying 29 bins in `50–69%` fill range labeled `Normal` in raw CSV.
  - Added `computeBinStatus()` pre-save normalization and blocked synthetic placeholder hashes (`SYNTHETIC_PLACEHOLDER_HASH`) from login.
- **Outcome**: Clean, indexed MongoDB data layer verified before writing API routes.

---

## Activity 2: CSV Dataset Importer & Development-Only Seeding (`importData.js`, `seedDemo.js`, `resetDb.js`)
- **Problem / Task**: Import 1,940 string-encoded CSV rows in strict dependency order while preserving IDs, converting types, avoiding duplicates, and keeping synthetic password hashes non-loginable.
- **Files Created / Modified**:
  - `backend/seed/importData.js`
  - `backend/seed/seedDemo.js`
  - `backend/seed/resetDb.js`
- **Independent Verification & Tests Executed**:
  - Ran Jest test `seedAndBins.test.js` verifying exact counts (`150` users, `40` workers, `150` bins, `500` requests, `350` assignments, `250` collections, `500` notifications), `0` invalid rows, idempotent second run (`skippedDuplicate`), rejection of placeholder hash login, and `--confirm` enforcement on `resetDatabase`.
- **Outcome**: Reliable, idempotent data ingestion pipeline passing automated tests.

---

## Activity 3: Express REST API, RBAC Security & Atomic Collection Workflows
- **Problem / Task**: Implement modular Express controllers, validation, rate limiting, JWT authentication, RBAC guards, atomic multi-document workflows, smart-bin simulation, and MongoDB analytics aggregations.
- **Files Created / Modified**:
  - `backend/controllers/*.js` (9 controllers)
  - `backend/routes/*.js` (9 route modules)
  - `backend/middleware/*.js` (`auth.js`, `validate.js`, `rateLimiter.js`, `upload.js`, `errorHandler.js`)
  - `backend/services/*.js` (`transactionService.js`, `notificationService.js`, `binSimulationService.js`)
- **Independent Verification & Tests Executed**:
  - Executed `npm test` (`auth.test.js`, `workflow.test.js`, `apiCoverage.test.js`) covering registration, login, deactivated account rejection, cross-worker task isolation (`403`), invalid status transitions (`400`), notification creation, and all 5 analytics endpoints.
- **Outcome**: All 4 Jest suites (11 tests) passed against real MongoDB (`mongodb-memory-server`).

---

## Activity 4: React + Tailwind SaaS Frontend, Leaflet Maps & Recharts Analytics
- **Problem / Task**: Build a multi-role SaaS UI (`Public`, `Citizen`, `Admin`, `Worker`) with Forest/Emerald Green styling, Axios service layer, AuthContext, interactive Leaflet OpenStreetMap views, and 6 Recharts visualizations.
- **Files Created / Modified**:
  - `frontend/src/context/AuthContext.jsx`, `ToastContext.jsx`
  - `frontend/src/services/api.js`, `index.js`
  - `frontend/src/components/` (`SmartBinMap.jsx`, `DataTable.jsx`, `CompleteCollectionModal.jsx`, `StatCard.jsx`, `Modal.jsx`, `StatusBadge.jsx`, `ProtectedRoute.jsx`)
  - `frontend/src/pages/` (Public, Citizen, Admin, Worker, Shared views)
- **Independent Verification & Fixes**:
  - Resolved `postcss` peer dependency mismatch (`^8.4.49`) during `npm install`.
  - Fixed `ContactPage.jsx` relative import path caught by `npm run build` (`vite build` succeeded across 605 modules).
- **Outcome**: Complete, responsive multi-role React frontend compiled cleanly and verified against live backend endpoints (`http://localhost:5000` + `http://localhost:5173`).

---

## Activity 5: Security Review, Deployment Config & Final Verification
- **Problem / Task**: Audit authentication/authorization boundaries, configure production deployment files (Vercel + Render + MongoDB Atlas), and document known limitations honestly.
- **Files Created / Modified**:
  - `frontend/vercel.json`, `backend/render.yaml`, `backend/postman_collection.json`
  - `.gitignore`, `backend/.env.example`, `frontend/.env.example`
  - `TESTING_REPORT.md`, `README.md`
- **Independent Verification**:
  - Re-ran full Jest suite (`4/4` suites, `11/11` tests passing) and `vite build` (`dist/` compiled) after final edits.
  - Verified live `/api/health`, `/api/auth/login`, `/api/analytics/overview`, and `/api/bins` responses against running servers.
- **Outcome**: Production-ready MERN repository with zero hardcoded secrets and complete documentation.

---

## Activity 6: VS Code-Assisted Code0-Style Reviews (December 17, 2026)

> **Environment note**: The Code0 extension was checked in the VS Code extension registry and was not loaded. The following prompts were run as VS Code-assisted workspace reviews (not fabricated Code0 outputs). The repository contains no Code0 chat transcript or integration, so this log distinguishes AI suggestions from independently verified results.

### Task 1 - RBAC audit for `chatService.js`
- **Prompt run**: “Audit the role-based tool declarations and executeTool switch in `backend/services/chatService.js`. Identify any citizen, worker, or admin action that can escape the role allowlist or ownership checks; do not modify code.”
- **Suggestion/Findings**: The review confirmed the global allowlist is enforced before every tool switch and that citizen request cancellation/details, worker assignments, and self-deactivation guard ownership. Tests already exercise cross-citizen, cross-worker, and cross-role boundaries.
- **Independent Verification**: Added no RBAC change; ran `chat.test.js`, and all 4 chatbot tests passed, including the cross-citizen cancellation and cross-worker acceptance cases.

### Task 2 - Live GPS validation in `requestRoutes.js`
- **Prompt run**: “Review the live GPS request route and controller in `backend/routes/requestRoutes.js` and `backend/controllers/requestController.js`. Check coordinate bounds, source metadata, timestamp format, and whether invalid API input can reach MongoDB.”
- **Suggestion/Findings**: Latitude/longitude bounds and source/accuracy metadata were present, but `gpsPinnedAt` had no route-level ISO 8601 validation.
- **Independent Verification & Fix**: Added `body('gpsPinnedAt').optional().isISO8601()` to the POST route and added an invalid-timestamp regression assertion to `apiCoverage.test.js`.

### Task 3 - Live fleet map review
- **Prompt run**: “Review `frontend/src/components/LiveFleetMapPanel.jsx` for stale state, route filtering, coordinate invalidation, polling cleanup, and React render issues. Suggest only focused fixes.”
- **Suggestion/Findings**: Polling cleanup is correct (`clearInterval`), route and vehicle filters are memoized, and `isValidCoordinate` is reused before rendering routes/markers. The review found no blocking defect; the component should continue to depend on `SmartBinMap` for fallback-centering and invalid-point filtering.
- **Independent Verification**: Inspected `SmartBinMap.jsx`; `isValidCoordinate` checks finite values and latitude/longitude ranges, and `MapRecenter` validates its center. `npm run build` compiled 614 modules successfully.

### Task 4 - Submit request refactor/review
- **Prompt run**: “Refactor-review `frontend/src/pages/citizen/SubmitRequest.jsx` for GPS state consistency, form validation, object cleanup, and duplicate profile-update behavior; preserve existing UI and API contracts.”
- **Suggestion/Findings**: Coordinate bounds, live/watch GPS handling, map selection, and file-size checks are aligned with backend validation. One cleanup improvement would revoke preview `URL.createObjectURL` values on replacement/unmount; this is non-blocking and was not applied because no reported leak or test failure requires it.
- **Independent Verification**: Confirmed frontend submission sends all GPS fields and the backend route/ controller persist `locationSource`, `gpsAccuracyMeters`, and `gpsPinnedAt`. Frontend build passed.

### Task 5 - Jest test coverage review
- **Prompt run**: “Review `backend/tests/chat.test.js`, `apiCoverage.test.js`, and `workflow.test.js`. Identify missing edge cases for RBAC, GPS validation, and request lifecycle, and add only high-value assertions.”
- **Suggestion/Findings**: Existing suites cover role tool scoping, cross-user cancellation/assignment, full collection lifecycle, invalid coordinates, live GPS, and worker GPS. The missing high-value assertion is rejection of a malformed GPS timestamp.
- **Independent Verification**: Added that assertion; re-ran all 5 Jest suites and obtained 16/16 passing tests.

### Final Independent Verification
- Backend: `npm test` — 5 suites passed, 16 tests passed.
- Frontend: `npm run build` — Vite build completed successfully (614 modules transformed).
