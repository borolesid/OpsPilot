# OpsPilot — Intelligent IT Operations & Incident Response Platform

OpsPilot is a full-stack **MERN** web application that proactively monitors websites and APIs, automatically detects repeated failures, creates non-duplicate incidents, analyzes errors with the **Gemini API** (plus a clearly labeled rule-based fallback), notifies engineers in-app, and visualizes uptime and reliability metrics.

---

## Core Modules

1. **System Health Monitoring** — Register/edit/pause endpoints, run scheduled (`node-cron`) or on-demand HTTP checks, measure response latency, track Online / Degraded / Offline status and uptime %.
2. **Automatic Incident Detection** — Failure threshold prevents flapping, rule-based severity assignment (`Critical`, `High`, `Medium`, `Low`), deduplication during ongoing outages, and automatic recovery detection.
3. **AI-Powered Incident Analysis** — Uses Gemini REST API (`x-goog-api-key` header) on demand with structured root-cause output, paired with similar historical incidents and matching Knowledge Base articles. Falls back honestly to **clearly labeled rule-based suggestions** if the API is unavailable.
4. **Incident Management** — Assign to engineers, update status (`Open` → `In Progress` → `Resolved` → `Closed`) and priority, add investigation notes, save resolutions, and track audit history.
5. **Notifications** — In-app notification bell with unread counter, critical incident highlighting, assignment alerts, recovery alerts, and mark-as-read persistence.
6. **Analytics & Reporting** — Live MongoDB aggregation metrics (availability %, avg response time, MTTR) and interactive Recharts visualizations (`24h` / `7d` / `30d`).

---

## Prerequisites

- **Node.js** v18+ (tested on v24.14.1)
- **MongoDB Atlas** free M0 cluster (or local MongoDB instance)
- **Gemini API Key** *(optional — fallback mode activates automatically if omitted)*

---

## Quick Start

### 1. Backend Setup (`server/`)

```bash
cd server
npm install
copy .env.example .env
```

Edit `server/.env` and configure:
- `MONGODB_URI` — your MongoDB Atlas connection string
- `JWT_SECRET` — any long random string
- `GEMINI_API_KEY` — *(optional)* your Google AI Studio Gemini API key

### 2. Optional Seed Script (Admin, Engineers & Starter KB Articles)

```bash
cd server
copy .env.example .env
npm run seed
```

Before running the seed script, set `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and
`SEED_ENGINEER_PASSWORD` in `server/.env` to values you choose. The script does not
provide default credentials. It skips existing users and does not change their
accounts or passwords.

Creates:
- **1 Admin:** configured by `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`
- **2 Engineers:** `ravi.engineer@opspilot.local`, `ananya.engineer@opspilot.local`, using `SEED_ENGINEER_PASSWORD`
- **6 Starter Knowledge Base articles** tagged as starter guides (`isDemoData: true`)
- *Does not create fake incidents or fake analytics metrics.*

### 3. Run Backend & Frontend

Terminal 1 (Backend — port `5000`):
```bash
cd server
npm run dev
```

Terminal 2 (Frontend — port `5173`):
```bash
cd client
copy .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Demonstrating Online → Offline → Incident → Auto-Recovery (Dev Only)

When `NODE_ENV` is not `production`, OpsPilot exposes a clearly labeled development/testing endpoint at `http://localhost:5000/api/demo-target`:

1. Sign in as **Admin**.
2. Go to **Services → Register Service** and add:
   - Name: `Demo Payment API`
   - URL: `http://localhost:5000/api/demo-target`
   - Criticality: `critical`
   - Check Interval: `15` seconds
   - Failure Threshold: `2`
3. Click **Check** → service shows **Online** (200 OK).
4. On **Dashboard**, click **Set Offline (503)** in the **DEV / DEMO TARGET SIMULATOR** box.
5. Run **Check** twice (or wait 30s) → service flips to **Offline**, **auto-creates a Critical incident**, and fires an in-app notification!
6. Run **Check** a 3rd time → **duplicate prevented** (`occurrenceCount` increments on the existing incident).
7. Open the incident and click **Analyze with AI** (Gemini or clearly labeled fallback).
8. Switch Demo Target back to **Set Online (200)** and run **Check** → service returns **Online**, incident shows **Service Automatically Recovered**, and a recovery notification is sent.

> **Security Note:** `/api/demo-target` is automatically disabled when `NODE_ENV=production`. Never commit `.env` files to GitHub.

---

## Production Build Check

```bash
cd client
npm run build
```
