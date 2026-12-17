# EcoTrack – Smart Waste Management System: Project Architecture

## 1. Project Overview

**EcoTrack** (*Smarter Waste Collection. Cleaner Cities. Greener Future.*) is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) Smart Waste Management platform built for the **Frigga Cloud Software Developer Internship Assessment**.

EcoTrack digitizes and coordinates the end-to-end urban waste management lifecycle across three user roles—**Citizens**, **Municipal Administrators**, and **Field Collection Workers**—while providing simulated smart-bin telemetry, interactive geospatial mapping (Leaflet + OpenStreetMap), real-time MongoDB-backed notifications, and live operational analytics (Recharts).

---

## 2. Problem Statement

Urban municipalities frequently struggle with:
- Uncoordinated citizen waste reporting lacking geolocation, priority tagging, and photographic evidence.
- Manual, opaque worker dispatch with no visibility into worker availability, vehicle capacity, or task acceptance.
- Overflowing public waste bins due to static collection schedules rather than fill-level monitoring.
- Lack of centralized operational metrics (waste weight by category, area hotspots, worker completion rates, and monthly trends).

EcoTrack solves these challenges through a unified, role-based, database-backed web platform with strict status-transition enforcement, atomic multi-document workflows, and data-driven dashboards.

---

## 3. Initial Workspace & CSV Dataset Validation Summary

### Workspace Inspection
- Initial inspection of `c:\Frigga Cloud assrssment` showed an empty workspace prior to project scaffolding.
- All seven synthetic datasets (`users.csv`, `workers.csv`, `waste_bins.csv`, `waste_requests.csv`, `assignments.csv`, `collections.csv`, `notifications.csv`) and the dataset README were inspected and stored in `EcoTrack/backend/data/`.

### Dataset Validation Results (1,940 Total Data Rows)
| Dataset | Rows | Primary Key | Duplicates | Missing FKs | Key Observations & Normalization Rules |
|---|---|---|---|---|---|
| `users.csv` | 150 | `user_id` | 0 | N/A | 1 `admin`, 40 `worker`, 109 `citizen`; 144 `active`, 6 `inactive`; unique emails (150); `password_hash` contains synthetic placeholder `$2b$12$SYNTHETIC_DEMO_HASH_NOT_VALID_FOR_LOGIN` (blocked from login). Roles normalized to `ADMIN`, `WORKER`, `CITIZEN`; `account_status` mapped to `isActive` boolean. |
| `workers.csv` | 40 | `worker_id` | 0 | 0 | All 40 `user_id` references match `worker`-role users in `users.csv`. Availability: 15 `Available`, 12 `Busy`, 13 `Off Duty`. |
| `waste_bins.csv` | 150 | `bin_id` | 0 | N/A | Valid Vijayawada coordinates (`lat` ~16.45–16.54, `lng` ~80.60–80.72). Note: 29 bins with `current_fill_percentage` between `50` and `69` are labeled `Normal` in the raw CSV; the importer normalizes status to the 5-tier system (`0–49 Normal`, `50–69 Moderate`, `70–84 Almost Full`, `85–94 Full`, `95–100 Overflowing`). |
| `waste_requests.csv` | 500 | `request_id` | 0 | 0 | All 500 `user_id` references map to `citizen` users. Statuses: 250 `Completed`, 130 `Pending`, 50 `In Progress`, 30 `Accepted`, 20 `Assigned`, 20 `Cancelled`. `image_url` is intentionally blank (500). |
| `assignments.csv` | 350 | `assignment_id` | 0 | 0 | All `request_id`, `worker_id`, and `assigned_by` (`USR0001`) references are valid. Statuses: 250 `Completed`, 50 `In Progress`, 30 `Accepted`, 20 `Assigned`. |
| `collections.csv` | 250 | `collection_id` | 0 | 0 | All `request_id` and `worker_id` references are valid. 53 rows have blank `bin_id` (treated as `null`, no specific bin recorded); `completion_image_url` is blank (250). |
| `notifications.csv` | 500 | `notification_id` | 0 | 0 | All `user_id` and `request_id` references are valid. `is_read`: 250 `true`, 250 `false` (parsed to booleans). Types: `Alert` (133), `Assignment` (128), `Collection` (124), `Request` (115). |

---

## 4. High-Level Application Architecture

```
+-------------------------------------------------------------------+
|                        React.js Frontend                          |
|  Vite + Tailwind CSS + React Router + Axios + Recharts + Leaflet  |
|  - Public Pages (Landing, Login, Register, About, Contact)        |
|  - Role Dashboards (Citizen, Admin, Worker)                       |
|  - AuthContext + Notification Polling / Refresh + Toast Feedback  |
+---------------------------------+---------------------------------+
                                  | HTTPS / REST JSON (+ Bearer JWT)
                                  v
+-------------------------------------------------------------------+
|                      Express.js Backend API                       |
|  Helmet + CORS + Rate Limiter + Morgan + Multer + Validator       |
|  - Routes -> Middleware (Auth/RBAC/Validation) -> Controllers     |
|  - Services (Transaction Helper, Notification, Bin Simulator)     |
|  - Mongoose ODM -> Models & Aggregation Pipelines                 |
+---------------------------------+---------------------------------+
                                  |
          +-----------------------+-----------------------+
          v                                               v
+-------------------------+                   +-------------------------+
|    MongoDB Database     |                   | Cloudinary / Local Disk |
|  (Atlas / Local / Test) |                   |   Waste & Proof Photos  |
|  7 Normalized Models    |                   +-------------------------+
+-------------------------+
```

---

## 5. Frontend Architecture (`EcoTrack/frontend`)

- **`src/context/AuthContext.jsx`**: Holds authenticated user state, JWT token persistence (`localStorage`), `login`, `register`, `logout`, `refreshProfile`, and `updateProfile`.
- **`src/services/api.js` & domain services (`authService.js`, `requestService.js`, `workerService.js`, `assignmentService.js`, `collectionService.js`, `binService.js`, `analyticsService.js`, `notificationService.js`, `userService.js`)**: Centralized Axios client with request interceptor attaching `Authorization: Bearer <token>` and response interceptor handling `401` token expiration.
- **`src/layouts/`**:
  - `PublicLayout.jsx`: Responsive top navbar & footer for Landing, About, Contact, Login, and Register pages.
  - `DashboardLayout.jsx`: Collapsible Forest/Emerald Green SaaS sidebar, top bar with search, unread notification bell & dropdown, user badge, and mobile drawer.
- **`src/components/`**:
  - `ProtectedRoute.jsx`: Enforces authentication and role-based route authorization (`ADMIN`, `CITIZEN`, `WORKER`).
  - `StatCard.jsx`, `DataTable.jsx`, `StatusBadge.jsx`, `Modal.jsx`, `SkeletonLoader.jsx`, `EmptyState.jsx`, `ErrorState.jsx`, `ToastContainer.jsx`.
  - `SmartBinMap.jsx`: Interactive Leaflet + OpenStreetMap component displaying color-coded smart bins and waste pickup markers with coordinate validation.
  - `EcoTrackChatbot.jsx`: Right-side Role-Based AI Assistant panel mounted on `CitizenOverview`, `WorkerOverview`, and `AdminOverview`, wired to `/api/chat` and `/api/chat/capabilities` with auto-refresh of dashboard metrics on mutating tool calls.
- **`src/pages/`**:
  - `public/`: `LandingPage`, `LoginPage`, `RegisterPage`, `AboutPage`, `ContactPage`
  - `citizen/`: `CitizenOverview`, `SubmitRequest`, `MyRequests`, `RequestDetails`, `TrackCollection`, `CollectionHistory`, `CitizenNotifications`, `ProfilePage`
  - `admin/`: `AdminOverview`, `UserManagement`, `WorkerManagement`, `AdminRequests`, `AdminAssignments`, `SmartBinsPage`, `AdminCollections`, `AnalyticsPage`, `ReportsPage`, `ProfilePage`
  - `worker/`: `WorkerOverview`, `AssignedTasks`, `TaskDetails`, `PickupLocations`, `CompletedCollections`, `WorkHistory`, `ProfilePage`

---

## 6. Backend Architecture (`EcoTrack/backend`)

- **`src/config/`**: `db.js` (MongoDB connection + transaction capability detection), `env.js` (validated environment config), `cloudinary.js` (Cloudinary setup with safe local-disk upload fallback when Cloudinary credentials are absent in development).
- **`src/models/`**: Seven Mongoose schemas (`User`, `Worker`, `WasteRequest`, `WasteBin`, `Assignment`, `Collection`, `Notification`) with strict validation, enums, unique & compound indexes, and `timestamps`.
- **`src/middleware/`**:
  - `auth.js`: JWT verification, active-account check (`isActive`), and `authorize(...roles)` RBAC guard.
  - `rateLimiter.js`: Dedicated strict rate limiter on `/api/auth/login` and `/api/auth/register` plus general API limiter.
  - `validate.js`: `express-validator` error formatter.
  - `upload.js`: `multer` upload middleware enforcing MIME type (`image/jpeg`, `image/png`, `image/webp`) and file size limits (5 MB).
  - `errorHandler.js`: Centralized error normalization (Mongoose `CastError`, duplicate key `11000`, `ValidationError`, JWT errors).
- **`src/services/`**:
  - `transactionService.js`: Runs multi-document operations inside a MongoDB session/transaction when supported (replica set / Atlas) and cleanly falls back to sequential compensated operations on standalone `mongod` instances.
  - `notificationService.js`: Creates persisted MongoDB notifications for request submission, assignment, acceptance, start, completion, cancellation, rejection, and bin overflow.
  - `binSimulationService.js`: Computes 5-tier fill status (`Normal`, `Moderate`, `Almost Full`, `Full`, `Overflowing`), runs simulated sensor ticks, triggers admin overflow alerts, and supports scheduled interval simulation.
  - `chatService.js`: Gemini REST function-calling assistant (`gemini-3.5-flash-lite` with fallback) strictly scoped by RBAC (`getToolsForRole`, `executeTool`) so Citizens, Workers, and Admins only inspect and mutate MongoDB records allowed for their role.
- **`src/controllers/` & `src/routes/`**: Modular controllers & Express routers for `/api/health`, `/api/auth`, `/api/users`, `/api/workers`, `/api/requests`, `/api/assignments`, `/api/collections`, `/api/bins`, `/api/analytics`, `/api/notifications`, and `/api/chat`.
- **`src/seed/`**: `importData.js` (ordered CSV validation & idempotent import), `seedDemo.js` (development-only bcrypt demo accounts), `resetDb.js` (explicit `--confirm` + non-production guard).
- **`tests/`**: Jest + Supertest integration test suites using `mongodb-memory-server`.

---

## 7. Database Architecture & Relationships

```
User (userId, email, role: ADMIN|CITIZEN|WORKER, isActive, area, address)
  │
  ├──< 1:1 >── Worker (workerId, userId -> User, employeeCode, assignedArea, vehicleNumber, vehicleType, availability, dailyCapacityKg, totalAssignments, completedAssignments)
  │                │
  │                ├──< 1:N >── Assignment (assignmentId, requestId -> WasteRequest, workerId -> Worker, assignedBy -> User, scheduledDate, status)
  │                │
  │                └──< 1:N >── Collection (collectionId, requestId -> WasteRequest, workerId -> Worker, binId -> WasteBin?, collectedWeight, disposalMethod, completionImage, collectionDate)
  │
  ├──< 1:N >── WasteRequest (requestId, citizenId -> User, wasteCategory, description, imageUrl, address, area, latitude, longitude, priority, status, scheduledDate)
  │
  └──< 1:N >── Notification (notificationId, userId -> User, requestId -> WasteRequest?, title, message, type, isRead)

WasteBin (binId, binCode, locationName, area, address, latitude, longitude, capacity, currentFillPercentage, wasteCategory, status, lastUpdated)
```

- **No password exposure**: `User.password` has `select: false`, and `toJSON` strips password hashes.
- **Placeholder protection**: Accounts with `$2b$12$SYNTHETIC_DEMO_HASH_NOT_VALID_FOR_LOGIN` are flagged/rejected during authentication; `bcrypt.compare` also rejects invalid hashes.

---

## 8. API Communication & Authentication Workflow

1. **Registration / Login**:
   - Citizen registers via `POST /api/auth/register` (hashes password with `bcrypt`, assigns `CITIZEN` role, returns JWT + sanitized user).
   - Admin, Worker, or Citizen logs in via `POST /api/auth/login` (rate-limited, validates `email` + `password`, blocks inactive users and synthetic placeholder hashes, returns signed JWT).
2. **Authenticated Requests**:
   - Frontend attaches `Authorization: Bearer <jwt>` via Axios interceptor.
   - `protect` middleware verifies JWT, fetches active user from MongoDB, and attaches `req.user`.
   - `authorize('ADMIN')`, `authorize('WORKER')`, `authorize('CITIZEN')` enforce endpoint-level RBAC.
   - Resource ownership checks ensure citizens only cancel/view their own requests (unless Admin) and workers only access/update tasks assigned to their `Worker` profile.

---

## 9. Main Application Workflows

### A. End-to-End Waste Collection Workflow
1. **Citizen submits request** (`POST /api/requests`): Status set to `Pending`, unique `REQxxxxx` generated, citizen + admin notification persisted.
2. **Admin assigns worker** (`POST /api/assignments`): Atomic transaction updates `WasteRequest.status -> Assigned` (+ `scheduledDate`), creates `Assignment`, increments `Worker.totalAssignments`, updates worker availability if needed, and creates notifications for worker & citizen.
3. **Worker accepts task** (`PUT /api/assignments/:id` or `PUT /api/requests/:id/status`): Enforces valid transition `Assigned -> Accepted`, notifies citizen & admin.
4. **Worker starts collection** (`PUT /api/requests/:id/status`): Enforces `Accepted -> In Progress`, notifies citizen.
5. **Worker completes collection** (`POST /api/collections`): Atomic transaction creates `Collection` record (weight, disposal method, optional binId, proof image), updates `WasteRequest.status -> Completed`, `Assignment.status -> Completed`, increments `Worker.completedAssignments`, updates bin fill level if `binId` linked, and notifies citizen & admin.
6. **Admin Analytics update live**: MongoDB aggregation pipelines reflect updated totals, category weights, monthly trends, and worker performance immediately.

### B. Smart Bin Monitoring Simulation
- Bins have `capacity` (kg), `currentFillPercentage` (0–100%), coordinates, and computed 5-tier status (`Normal`, `Moderate`, `Almost Full`, `Full`, `Overflowing`).
- Admin can trigger `POST /api/bins/simulate` (or run periodic server-side simulation when enabled) to advance fill levels realistically, empty overflowing bins on collection, and auto-generate `Alert` notifications in MongoDB whenever a bin reaches `>= 95%` (`Overflowing`).
