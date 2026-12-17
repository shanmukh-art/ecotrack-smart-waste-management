# EcoTrack – Testing & Debugging Report

## 1. Test Environment
- **Backend Test Runner**: Jest `29.7.0` + Supertest `7.0.0`
- **Database for Tests**: `mongodb-memory-server` `10.1.4` (real `mongod` instance)
- **Frontend Build Verification**: Vite `7.3.8` (`npm run build`)
- **Live Full-Stack Smoke Check**: `http://localhost:5000/api` + `http://localhost:5173/`

---

## 2. Backend Automated Test Results (`npm test` in `EcoTrack/backend`)

All **5 test suites** and **16 test cases** passed on the final run (`36.841s`):

| # | Test Suite & Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| 1 | `GET /api/health` returns connected status | HTTP `200`, `database: "connected"` | HTTP `200`, `database: "connected"` | PASS |
| 2 | Citizen registration hashes password & issues JWT | HTTP `201`, bcrypt hash stored, password omitted from JSON | HTTP `201`, password omitted, `$2` bcrypt stored | PASS |
| 3 | Login rejects invalid credentials & synthetic placeholder hashes | HTTP `401` on wrong password or placeholder hash; `200` on valid bcrypt account | HTTP `401` / `200` as expected | PASS |
| 4 | Protected routes reject missing/invalid JWT & block citizens from admin endpoints | HTTP `401` for missing/bad token; `403` on `/api/users` and `/api/analytics/overview` | HTTP `401` and `403` enforced | PASS |
| 5 | Deactivated user cannot log in | HTTP `403` on login | HTTP `403` returned | PASS |
| 6 | Full workflow: Citizen submits -> Admin assigns -> Worker accepts/starts/completes -> Notifications & Analytics update | Atomic status transitions, worker isolation (`403` cross-worker access), `400` invalid status jump, notifications created, analytics totals updated | All assertions passed (`42.5 kg` logged, `100%` completion) | PASS |
| 7 | Citizen can cancel own Pending request & cannot cancel another citizen's request | HTTP `403` for other citizen, `200` (`Cancelled`) for owner | HTTP `403` and `200` returned | PASS |
| 8 | CSV dataset import (`1,940` rows) & duplicate prevention, `seed:demo`, `seed:reset` confirmation | `150` users, `40` workers, `150` bins, `500` requests, `350` assignments, `250` collections, `500` notifications; `0` invalid; re-run skips duplicates; reset requires confirm | Exact counts verified; `0` invalid rows; re-run skipped all duplicates | PASS |
| 9 | Smart bin status computation, simulation tick, overflow alert, empty bin, invalid coordinates | `92%` -> `Full`; `98%` -> `Overflowing` + `Alert` notification; `emptyBin: true` -> `0% Normal`; lat `120` -> `400` | All assertions passed | PASS |
| 10 | Request validation rejects invalid category and out-of-range coordinates | HTTP `400` on invalid enum / latitude `999` | HTTP `400` returned | PASS |
| 11 | Admin user management, profile update, and all 5 analytics endpoints against CSV dataset | `500` requests, `250` collections, `150` bins (`8` overflowing), `6` categories, `12` areas, `40` workers | All 5 analytics endpoints returned exact CSV totals | PASS |
| 12 | `GET /api/chat/capabilities` requires JWT and scopes tools per role | HTTP `401` unauthenticated; scoped tools returned (`CITIZEN`, `WORKER`, `ADMIN`) | `ADMIN` > `CITIZEN` tool count; cross-role tools excluded | PASS |
| 13 | `POST /api/chat` validates auth and message payload | HTTP `401` unauthenticated; `400` on blank message | HTTP `401` and `400` returned | PASS |
| 14 | `executeTool` enforces RBAC boundaries across Citizen, Worker, and Admin | Citizen/Worker blocked (`403`) from admin/other-user/other-worker tools | All cross-role & cross-owner boundaries rejected (`403`) | PASS |
| 15 | `executeTool` completes full Citizen -> Admin -> Worker -> Collection lifecycle | Request -> Assignment -> Acceptance -> In Progress -> `18.5 kg` Collection + bin tick + notifications read | All MongoDB records created/updated accurately | PASS |
| 16 | Customer Live GPS request pinning & Worker live GPS fleet tracking | `POST /api/requests` persists `Live GPS`, accuracy & timestamp; Worker updates `PUT /api/workers/location` (`403` for Citizen); `GET /api/workers/live-fleet` role-scoped | `locationSource: "Live GPS"`, `gpsAccuracyMeters: 12`, worker GPS synced & scoped cleanly (`1` self vs `38` active fleet) | PASS |

---

## 3. Frontend Build & Live HTTP Smoke Verification

| Check | Expected Result | Actual Result | Status |
|---|---|---|---|
| `cd frontend && npm run build` | Clean production bundle in `dist/` with zero module resolution errors | Built `613` modules cleanly in `12.30s` (`dist/index.html`, CSS, JS) | PASS |
| Live backend (`npm run dev:memory`) + Vite (`npm run dev`) HTTP check | `/api/health` returns `ok`, `/` returns `200`, Admin login succeeds, `/api/analytics/overview` & `/api/workers/live-fleet` succeed | Confirmed `200 OK`, `WRK0001` live GPS synced, `38` active fleet vehicles returned | PASS |
| Live `/api/chat` RBAC & Gemini tool-calling check | `ADMIN` (`18` tools), `WORKER` (`11` tools), `CITIZEN` (`9` tools) execute real MongoDB queries via `gemini-3.5-flash-lite` | Admin ran `get_analytics_overview` + `get_smart_bins` (`500` requests, `8` overflowing); Worker ran `get_my_tasks` (`7` tasks); Citizen ran `get_my_requests` | PASS |
| Interactive Chrome DevTools browser walkthrough & screenshot capture | Capture 8 screenshots across Citizen, Admin, and Worker portals | **Blocked** in this environment because Chrome remote debugging (`DevToolsActivePort`) was not active on the host | BLOCKED (User Action Needed) |

---

## 4. Bugs Identified & Fixes Applied

1. **CSV Row Identifier Typo (`ASN00020`)**:
   - *Issue*: While transferring `assignments.csv`, row 20 was initially written as `ASN0020` instead of `ASN00020`.
   - *Fix*: Corrected to `ASN00020` and verified all 350 primary keys with Node validation.
2. **Smart Bin Threshold Discrepancy in CSV (`50–69%`)**:
   - *Issue*: `waste_bins.csv` marks 29 bins with `current_fill_percentage` between `50` and `69` as `Normal`, whereas EcoTrack's 5-tier telemetry rule classifies `50–69%` as `Moderate`.
   - *Fix*: Implemented `computeBinStatus(fillPercentage)` in `backend/models/WasteBin.js` and normalized bin statuses during `importData.js` import while reporting `statusNormalized: 29` in the import summary.
3. **Frontend `postcss` Version Resolution (`ERESOLVE`)**:
   - *Issue*: `frontend/package.json` initially specified `postcss: "^10.4.20"` instead of `^8.4.49`, causing `npm install` peer dependency resolution to fail with `autoprefixer@10.7.1`.
   - *Fix*: Updated `postcss` to `^8.4.49`; `npm install` succeeded cleanly (`197 packages`).
4. **Relative Import Path in `ContactPage.jsx`**:
   - *Issue*: `vite build` failed because `src/pages/public/ContactPage.jsx` imported `../hooks/useToast` instead of `../../hooks/useToast`.
   - *Fix*: Fixed import path to `../../hooks/useToast`; subsequent `vite build` succeeded cleanly.
5. **Area Analytics Count Expectation in `apiCoverage.test.js`**:
   - *Issue*: Initial test expected `10` Vijayawada localities, whereas the CSV dataset spans `12` localities (`Labbipet`, `Benz Circle`, `Moghalrajpuram`, `Governorpet`, `Suryaraopet`, `Patamata`, `Gunadala`, `Bhavanipuram`, `Auto Nagar`, `Kanuru`, `Poranki`, `Penamaluru`).
   - *Fix*: Updated assertion to `12` and verified all 12 areas in MongoDB aggregation output.
6. **White Screen on Frontend Load (`Missing vite.config.js`)**:
   - *Issue*: `frontend/vite.config.js` was missing, so Vite did not load `@vitejs/plugin-react` and defaulted to classic JSX (`React.createElement`), causing a blank page (`React is not defined`) in the browser.
   - *Fix*: Created `frontend/vite.config.js` enabling `@vitejs/plugin-react` automatic `jsxDEV`/`react/jsx-runtime` transform and restarted Vite (`http://localhost:5173/`).
