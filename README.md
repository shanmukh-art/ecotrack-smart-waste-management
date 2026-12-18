# EcoTrack – Smart Waste Management System

> **Smarter Waste Collection. Cleaner Cities. Greener Future.**

EcoTrack is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) Smart Waste Management platform built by **Gollavilli Shanmukh Vardhan Sai** for the **Frigga Cloud Software Developer Internship Assessment**. It connects **Citizens**, **Municipal Administrators**, and **Field Collection Workers** with validated workflows, Live GPS pickup pinning, live vehicle route tracking, simulated smart-bin monitoring, role-based Gemini AI assistants, and real-time operational analytics.

- **Live Web App (Vercel)**: https://ecotrack-smart-waste-management-fro.vercel.app/
- **GitHub Repository**: https://github.com/shanmukh-art/ecotrack-smart-waste-management
- **Full Project Document**: [PROJECT_SUBMISSION.md](./PROJECT_SUBMISSION.md)

---

## Table of Contents
- [Problem Statement & Objectives](#problem-statement--objectives)
- [Core Features & User Roles](#core-features--user-roles)
- [Technology Stack](#technology-stack)
- [Application Workflows](#application-workflows)
- [Database Schema & CSV Dataset](#database-schema--csv-dataset)
- [API Endpoints](#api-endpoints)
- [Project Folder Structure](#project-folder-structure)
- [Installation & Setup](#installation--setup)
- [Running the Application](#running-the-application)
- [Testing Instructions](#testing-instructions)
- [Demo Credentials (Development Only)](#demo-credentials-development-only)
- [Deployment Guide](#deployment-guide)
- [Screenshots](#screenshots)
- [AI Development Experience (Code0)](#ai-development-experience-code0)
- [Future Enhancements & Known Limitations](#future-enhancements--known-limitations)

---

## Problem Statement & Objectives

Municipal waste systems often suffer from fragmented citizen complaints, uncoordinated crew dispatching, overflowing neighborhood bins, and limited operational visibility. EcoTrack addresses these gaps by:
1. Providing citizens a geotagged waste reporting portal with photo uploads and real-time status tracking.
2. Giving administrators centralized dispatch, user/worker management, smart-bin telemetry simulation, and live Recharts analytics.
3. Empowering field workers with mobile-friendly task queues, pickup map coordinates, status transitions, and weight/disposal logging.
4. Enforcing strict status transitions, role-based access control (RBAC), and atomic multi-document database updates.

---

## Core Features & User Roles

### Public Portal
- Responsive SaaS **Landing Page**, **About EcoTrack**, **Contact**, **Citizen Registration**, and **Portal Login**.

### Citizen Dashboard (`/citizen`)
- KPI overview of submitted, active, and completed pickups + collected weight.
- Interactive **Submit Waste Request** form with Leaflet OpenStreetMap pin selection, area auto-centering, priority, and image upload.
- Filterable **My Requests** table with cancellation of eligible (`Pending` / `Assigned`) requests.
- Visual progress tracker on **Request Details**, live **Track Collection** map, **Collection History**, **Notifications**, and **Profile** management.

### Admin Dashboard (`/admin`)
- Municipal Command **Overview** with live KPIs, Leaflet smart-bin & pickup map, high-fill alert panel, and trend charts.
- **User Management** (search, role/status filters, activate/deactivate accounts).
- **Worker Management** (create worker accounts atomically, edit zones, vehicle info, capacity, availability).
- **Waste Requests & Assignments** (filter by category, priority, area, status; assign workers & schedule pickups; reject requests).
- **Smart Bins & Map** (register bins, 5-tier fill status, empty bins, trigger simulated sensor updates).
- **Collection Records**, **6-Chart Analytics Dashboard** (with date-range filter), and **CSV Reports Export**.

### Worker Dashboard (`/worker`)
- Availability toggle (`Available`, `Busy`, `Off Duty`) and live task queue.
- **Assigned Tasks** & **Task Details** with citizen info and map coordinates.
- Strict workflow actions: **Accept Assignment** -> **Start Collection** -> **Complete & Log Weight** (with disposal method, optional bin reference, and completion evidence photo).
- **Pickup Locations** map, **Completed Collections**, and **Work History**.

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router DOM v7, Axios, Recharts, React Icons, Leaflet & React-Leaflet (OpenStreetMap).
- **Backend**: Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcrypt`, `express-validator`, `helmet`, `cors`, `express-rate-limit`, `morgan`, `multer`, `cloudinary`, `csv-parse`.
- **Database**: MongoDB (Atlas or local MongoDB; `mongodb-memory-server` included for testing and zero-setup local dev fallback).
- **Testing & Tooling**: Jest, Supertest, Postman (`backend/postman_collection.json`).

---

## Application Workflows

```
Citizen submits waste request (Pending)
        │
        ▼
Admin reviews & assigns worker (Assigned) ──► Worker & Citizen notified
        │
        ▼
Worker accepts task (Accepted) ────────────► Citizen & Admin notified
        │
        ▼
Worker starts collection (In Progress) ────► Worker marked Busy; Citizen notified
        │
        ▼
Worker logs weight & completion (Completed)► Collection created; Stats & Analytics updated
```

---

## Database Schema & CSV Dataset

Seven Mongoose models stored in `backend/models/`:
1. **User** (`userId`, `name`, `email`, `password`, `phone`, `address`, `area`, `role`, `profileImage`, `isActive`)
2. **Worker** (`workerId`, `userId`, `employeeCode`, `assignedArea`, `vehicleNumber`, `vehicleType`, `availability`, `dailyCapacityKg`, `totalAssignments`, `completedAssignments`)
3. **WasteRequest** (`requestId`, `citizenId`, `wasteCategory`, `description`, `imageUrl`, `address`, `area`, `latitude`, `longitude`, `priority`, `status`, `scheduledDate`)
4. **WasteBin** (`binId`, `binCode`, `locationName`, `area`, `latitude`, `longitude`, `capacity`, `currentFillPercentage`, `wasteCategory`, `status` [`Normal`, `Moderate`, `Almost Full`, `Full`, `Overflowing`], `lastUpdated`)
5. **Assignment** (`assignmentId`, `requestId`, `workerId`, `assignedBy`, `assignedDate`, `scheduledDate`, `status`, `remarks`)
6. **Collection** (`collectionId`, `requestId`, `workerId`, `binId`, `wasteCategory`, `collectedWeight`, `disposalMethod`, `completionImage`, `collectionDate`, `remarks`)
7. **Notification** (`notificationId`, `userId`, `requestId`, `title`, `message`, `type`, `isRead`, `createdAt`)

### Integrated CSV Datasets (`backend/data/`, 1,940 total rows)
- `users.csv` (150), `workers.csv` (40), `waste_bins.csv` (150), `waste_requests.csv` (500), `assignments.csv` (350), `collections.csv` (250), `notifications.csv` (500).
- Synthetic CSV `password_hash` placeholders are strictly blocked from authentication; `npm run seed:demo` provisions valid `bcrypt` hashes for development testing.

---

## API Endpoints

| Group | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile` |
| Users (Admin) | `GET /api/users`, `GET /api/users/:id`, `PUT /api/users/:id`, `DELETE /api/users/:id` |
| Workers | `GET /api/workers`, `POST /api/workers`, `GET /api/workers/tasks`, `GET /api/workers/live-fleet`, `PUT /api/workers/location`, `GET /api/workers/:id`, `PUT /api/workers/:id` |
| Requests | `POST /api/requests`, `GET /api/requests`, `GET /api/requests/:id`, `PUT /api/requests/:id`, `PUT /api/requests/:id/status`, `DELETE /api/requests/:id` |
| Assignments | `POST /api/assignments`, `GET /api/assignments`, `GET /api/assignments/:id`, `PUT /api/assignments/:id` |
| Collections | `POST /api/collections`, `GET /api/collections`, `GET /api/collections/:id` |
| Smart Bins | `POST /api/bins`, `GET /api/bins`, `GET /api/bins/:id`, `PUT /api/bins/:id`, `DELETE /api/bins/:id`, `POST /api/bins/simulate` |
| Analytics (Admin) | `GET /api/analytics/overview`, `GET /api/analytics/waste-categories`, `GET /api/analytics/monthly`, `GET /api/analytics/areas`, `GET /api/analytics/workers` |
| Notifications | `GET /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all` |
| AI Chatbot (RBAC) | `GET /api/chat/capabilities`, `POST /api/chat` |

---

## Project Folder Structure

```
EcoTrack/
├── backend/
│   ├── config/          # env, MongoDB connection & transaction support, Cloudinary/upload helper
│   ├── controllers/     # Modular route handlers
│   ├── data/            # 7 synthetic CSV datasets + README.md
│   ├── middleware/      # JWT auth, RBAC, validator, multer, rate limiter, error handler
│   ├── models/          # 7 Mongoose schemas with indexes & validation
│   ├── routes/          # Express routers
│   ├── scripts/         # startWithMemoryDb.js local zero-config dev server
│   ├── seed/            # importData.js, seedDemo.js, resetDb.js
│   ├── services/        # transactionService, notificationService, binSimulationService, chatService
│   ├── tests/           # Jest + Supertest integration test suites
│   ├── utils/           # AppError, asyncHandler, idGenerator, pagination
│   ├── app.js
│   ├── server.js
│   ├── render.yaml
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/  # SmartBinMap, LiveFleetMapPanel, LiveStatusClock, EcoTrackChatbot, DataTable, etc.
│   │   ├── context/     # AuthContext, ToastContext
│   │   ├── hooks/       # useAuth, useToast
│   │   ├── layouts/     # PublicLayout, DashboardLayout
│   │   ├── pages/       # public/, citizen/, admin/, worker/, shared/
│   │   ├── services/    # Axios client & domain API modules
│   │   └── utils/       # Constants, formatters, CSV export
│   ├── vercel.json
│   └── .env.example
├── screenshots/
├── PROJECT_ARCHITECTURE.md
├── DEVELOPMENT_LOG.md
├── TESTING_REPORT.md
└── README.md
```

---

## Installation & Setup

### Prerequisites
- Node.js `>= 18` (verified on `v24.13.0`)
- MongoDB Atlas URI or local MongoDB (or use the included `dev:memory` script)

### 1. Configure Environment Variables
```bash
cd EcoTrack/backend
cp .env.example .env
# Edit .env with your MONGODB_URI, JWT_SECRET, and optional GEMINI_API_KEY for the AI Assistant

cd ../frontend
cp .env.example .env
```

### 2. Install Dependencies
```bash
cd EcoTrack/backend
npm install

cd ../frontend
npm install
```

### 3. Import CSV Datasets & Seed Development Demo Accounts
```bash
cd EcoTrack/backend
npm run seed         # Imports all 1,940 CSV records idempotently
npm run seed:demo    # Enables bcrypt login on demo accounts (development only)

# Optional reset (requires explicit confirmation, blocked in production):
npm run seed:reset -- --confirm
```

---

## Running the Application

### Option A: Using Your Configured MongoDB (`MONGODB_URI`)
```bash
# Terminal 1 (Backend)
cd EcoTrack/backend
npm run dev

# Terminal 2 (Frontend)
cd EcoTrack/frontend
npm run dev
```

### Option B: Zero-Setup Local Run (Embedded MongoDB + Auto-Seeded CSV Data)
If local `mongod` is not installed, boot a real embedded MongoDB server automatically seeded with all 1,940 CSV rows and demo accounts:
```bash
# Terminal 1 (Backend on http://localhost:5000)
cd EcoTrack/backend
npm run dev:memory

# Terminal 2 (Frontend on http://localhost:5173)
cd EcoTrack/frontend
npm run dev
```

---

## Testing Instructions

### Backend Automated Tests (Jest + Supertest)
```bash
cd EcoTrack/backend
npm test
```
Verified output: **5 test suites passed, 16 tests passed** covering auth, RBAC, workflows, CSV import, smart-bin simulation, analytics, live GPS & fleet tracking, and role-based AI chatbot endpoints.

### Frontend Production Build Check
```bash
cd EcoTrack/frontend
npm run build
```

### Postman Collection
Import `EcoTrack/backend/postman_collection.json` into Postman and set `{{token}}` from `POST /api/auth/login`.

---

## Demo Credentials (Development Only)

Available after running `npm run seed:demo` (or `npm run dev:memory`):

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@ecotrack.example.com` | `EcoTrack@Demo2026` |
| **Worker** | `usr0002@example.com` | `EcoTrack@Demo2026` |
| **Citizen** | `usr0042@example.com` | `EcoTrack@Demo2026` |

> Never enable `seed:demo` in production.

---

## Deployment Guide

- **Database (MongoDB Atlas)**: Create a free M0 cluster, whitelist Render egress IPs / network access, and copy the connection string into `MONGODB_URI`.
- **Backend (Render)**: Deploy `EcoTrack/backend` using `backend/render.yaml` (`npm install` / `npm start`, health check `/api/health`). Set `CLIENT_URL` to your deployed Vercel frontend URL and configure Cloudinary keys for persistent cloud image uploads.
- **Frontend (Vercel)**: Deploy `EcoTrack/frontend` with `VITE_API_URL=https://<your-render-service>.onrender.com/api`. `frontend/vercel.json` handles SPA client-side route rewrites.

---

## Screenshots

Live captures from the deployed production app (`https://ecotrack-smart-waste-management-fro.vercel.app/`):

- [Landing Page](./screenshots/01-landing-page.jpg)
- [Admin Command Overview & Live Route Map](./screenshots/02-admin-overview.jpg)
- [Admin Analytics Dashboard](./screenshots/03-admin-analytics.png)
- [Citizen Overview & EcoAssistant](./screenshots/04-citizen-overview.jpg)
- [Citizen Track Live Collection](./screenshots/05-citizen-track-collection.jpg)
- [Citizen Submit Request (Live GPS & Custom Area)](./screenshots/06-citizen-submit-request.jpg)
- [Worker Dispatch Portal](./screenshots/07-worker-overview.jpg)
- [Worker Assigned Tasks](./screenshots/08-worker-assigned-tasks.png)
- [Worker Live Pickup Locations](./screenshots/09-worker-pickup-locations.jpg)

---

## AI Development Experience (Code0)

See [PROJECT_SUBMISSION.md](./PROJECT_SUBMISSION.md#3-how-code0--ai-assisted-reviews-were-used) and [DEVELOPMENT_LOG.md](./DEVELOPMENT_LOG.md) for the documented Code0 / VS Code-assisted engineering reviews, independent Jest/build verifications, and source-level findings.

---

## Future Enhancements & Known Limitations

### Known Limitations
- **Smart-Bin Telemetry**: Uses a software simulation (`POST /api/bins/simulate` / optional interval tick) rather than physical IoT hardware sensors.
- **Image Upload Fallback**: When Cloudinary credentials are omitted in `.env`, uploaded images are stored locally under `backend/uploads/` (ephemeral on free PaaS dynos; configure Cloudinary for production).
- **Standalone MongoDB Transactions**: Multi-document operations use ACID sessions when connected to a MongoDB replica set (Atlas) and automatically fall back to sequential execution on standalone `mongod` instances.

### Future Enhancements
- Route optimization using road-network distance matrices (OSRM) for worker pickup stops.
- WebSocket / Server-Sent Events push for instant live bin & notification updates.
- Automated PDF compliance reports for municipal waste audits.
