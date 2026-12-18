# EcoTrack – Smart Waste Management System

> **Smarter Waste Collection. Cleaner Cities. Greener Future.**

- **Author**: Gollavilli Shanmukh Vardhan Sai
- **Assessment**: Frigga Cloud Software Developer Internship Technical Assessment
- **Live Website URL**: https://ecotrack-smart-waste-management-fro.vercel.app/
- **GitHub Repository URL**: https://github.com/shanmukh-art/ecotrack-smart-waste-management

---

## 1. Project Idea & Problem Statement

### The Problem
Urban municipal waste collection relies heavily on fragmented citizen complaints, manual spreadsheet dispatching, and reactive truck scheduling. Residents lack visibility into when waste will be cleared, dispatchers lack real-time visibility into overflowing bins and crew locations, and municipalities lack unified analytics on waste categories and collection efficiency.

### The EcoTrack Solution
**EcoTrack** is a full-stack **MERN** smart waste operations platform built around three role-scoped portals (**Citizen**, **Municipal Admin**, and **Field Worker**) connected to a live **MongoDB Atlas** database:

1. **Citizens (`/citizen`)**:
   - Report pickups with waste category (`Organic`, `Plastic`, `Paper`, `E-waste`, `Hazardous`, `General`), priority, optional photo proof, default/saved address, and **custom or preset Area/Locality**.
   - Pin exact pickup coordinates using **Browser Live GPS** (`Pin My Live GPS` / `Watch Live GPS` with accuracy radius & capture timestamp) or by clicking directly on an interactive **Leaflet OpenStreetMap** map.
   - Track live request stages (`Pending → Assigned → Accepted → In Progress → Completed`) and view assigned collection vehicles & routes on **Track Live Collection**.
2. **Municipal Administrators (`/admin`)**:
   - Monitor live city KPIs (`109+` citizens, `40` field workers, `150` smart bins, `500+` requests, verified collected weight in kg) and real-time **Route Overview + Live Vehicle Tracking**.
   - Assign workers atomically (using MongoDB transactions with standalone fallback), simulate 5-tier smart-bin telemetry (`Normal`, `Moderate`, `Almost Full`, `Full`, `Overflowing`), inspect 6 live **Recharts** analytics charts, and export CSV reports.
3. **Field Collection Workers (`/worker`)**:
   - Manage availability (`Available`, `Busy`, `Off Duty`), broadcast live vehicle GPS coordinates (`PUT /api/workers/location`), accept tasks, start collections, and log verified collection weights and disposal methods.
4. **Role-Based AI Assistant (`EcoTrackChatbot`)**:
   - Embedded on the right side of the Citizen, Worker, and Admin Overview dashboards (`POST /api/chat`), powered by **Gemini** (`gemini-3.5-flash-lite`) via server-side function calling strictly scoped by RBAC (`9` Citizen tools, `11` Worker tools, `18` Admin tools) so every role can query and trigger only authorized MongoDB operations.

---

## 2. Technology Stack

| Layer | Technologies Used | Hosting / Role |
|---|---|---|
| **Frontend** | React 18, Vite 7, Tailwind CSS, React Router DOM v7, Axios, Recharts, React Icons, Leaflet & React-Leaflet (OpenStreetMap), Browser Geolocation API, Open-Meteo Live Weather | **Vercel** |
| **Backend** | Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcrypt`, `express-validator`, `helmet`, `cors`, `express-rate-limit`, `morgan`, `multer`, Cloudinary (with local upload fallback), `csv-parse`, Gemini REST Function-Calling Service | **Render** |
| **Database** | MongoDB Atlas (`M0` cluster, 7 normalized Mongoose schemas seeded from 1,940 CSV records across 7 datasets) | **MongoDB Atlas** |
| **Testing & QA** | Jest `29.7.0`, Supertest `7.0.0`, `mongodb-memory-server` (`5/5` test suites, `16/16` tests passing), Postman | Local CI / Verification |

---

## 3. How Code0 & AI-Assisted Reviews Were Used

Detailed engineering logs are maintained in [DEVELOPMENT_LOG.md](./DEVELOPMENT_LOG.md). During development and final review (with `code0.code0-custom-0.1.0` installed in VS Code), structured AI-assisted Code0 review workflows were used across **5 targeted tasks**, with every output independently verified through code inspection, Jest tests, and Vite builds:

1. **RBAC Security Audit (`backend/services/chatService.js`)**:
   - *Task*: Audited role-based tool allowlists (`getToolsForRole`) and `executeTool` ownership guards across `CITIZEN`, `WORKER`, and `ADMIN`.
   - *Independent Verification*: Verified allowlist enforcement before every tool switch and passed all 4 chatbot RBAC & lifecycle tests in `chat.test.js`.
2. **Live GPS Route & Timestamp Validation (`backend/routes/requestRoutes.js`)**:
   - *Task*: Audited coordinate bounds, `locationSource`, `gpsAccuracyMeters`, and `gpsPinnedAt` handling.
   - *Fix & Verification*: Added route-level ISO 8601 validation (`body('gpsPinnedAt').optional().isISO8601()`) and a regression test in `apiCoverage.test.js` rejecting malformed timestamps with HTTP `400`.
3. **Live Fleet Map Component Review (`frontend/src/components/LiveFleetMapPanel.jsx`)**:
   - *Task*: Reviewed route/vehicle memoized filtering, polling cleanup (`clearInterval`), and invalid-coordinate filtering (`isValidCoordinate` in `SmartBinMap.jsx`).
   - *Verification*: Confirmed clean cleanup and `npm run build` (`614` modules transformed).
4. **Citizen Request Form Review (`frontend/src/pages/citizen/SubmitRequest.jsx`)**:
   - *Task*: Audited GPS watch cleanup, coordinate bounds validation, default address updates, and `FormData` contract alignment with the backend controller.
   - *Verification*: Verified end-to-end persistence of custom areas, default profile addresses, `locationSource`, `gpsAccuracyMeters`, and `gpsPinnedAt`.
5. **Automated Test Coverage Audit (`chat.test.js`, `apiCoverage.test.js`, `workflow.test.js`)**:
   - *Task*: Identified missing validation edge cases and verified end-to-end workflows across all 3 roles.
   - *Verification*: Executed `npm test` across all **5 Jest suites (`16/16` tests passing)** and `npm run build` (`614` modules).

---

## 4. Live Application Screenshots (`ecotrack-smart-waste-management-fro.vercel.app`)

### Public Landing Page
![EcoTrack Landing Page](./screenshots/01-landing-page.jpg)

### Admin Command Overview (Live Route Map, Vehicle Tracking & Municipal Command AI)
![Admin Overview](./screenshots/02-admin-overview.jpg)

### Admin Analytics Dashboard (Recharts & MongoDB Aggregations)
![Admin Analytics](./screenshots/03-admin-analytics.png)

### Citizen Overview & Citizen EcoAssistant
![Citizen Overview](./screenshots/04-citizen-overview.jpg)

### Citizen Submit Waste Pickup Request (Live GPS Pin, Timestamp, Custom Area & Default Address)
![Citizen Submit Request](./screenshots/06-citizen-submit-request.jpg)

### Citizen Track Live Collection
![Citizen Track Collection](./screenshots/05-citizen-track-collection.jpg)

### Worker Dispatch Portal & Field Crew Assistant
![Worker Overview](./screenshots/07-worker-overview.jpg)

### Worker Assigned Tasks Queue
![Worker Assigned Tasks](./screenshots/08-worker-assigned-tasks.png)

### Worker Live Pickup Locations & Vehicle GPS Broadcast
![Worker Pickup Locations](./screenshots/09-worker-pickup-locations.jpg)

---

## 5. Verification & Demo Access

- **Automated Backend Suite (`npm test`)**: **5 passed / 5 suites, 16 passed / 16 tests** (covering authentication, RBAC, CSV seeding of 1,940 records, atomic collection lifecycle, smart-bin overflow simulation, analytics aggregations, live GPS endpoints, and role-based AI chatbot execution).
- **Production Frontend Build (`npm run build`)**: **614 modules** bundled cleanly via Vite.

### Demo Credentials (Seeded on Live Atlas Deployment)
| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@ecotrack.example.com` | `EcoTrack@Demo2026` |
| **Worker** | `usr0002@example.com` | `EcoTrack@Demo2026` |
| **Citizen** | `usr0042@example.com` | `EcoTrack@Demo2026` |
