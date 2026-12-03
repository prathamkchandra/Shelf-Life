# ShelfLife — Smart Pantry & Expiry Tracker

ShelfLife is a production-quality MERN application for tracking household pantry items, expiry windows, and food-waste outcomes. It supports per-household collaboration, JWT authentication, expiry drill-downs, analytics, reminders, and automated tests.

## Overview

**Problem:** Households lose track of what they already have, what expires soon, and what gets wasted.

**Solution:** ShelfLife provides a shared pantry with urgency cues, quick consumed/wasted actions, expiry-window filtering, pagination, a 30-day Food Saved trend chart, and reminder workflows.

## Tech Stack

| Layer | Tools |
|---|---|
| Backend | Node.js (ES Modules), Express, Mongoose, JWT (`jsonwebtoken`), bcryptjs, node-cron, nodemailer |
| Database | MongoDB |
| Testing | Jest, Supertest, mongodb-memory-server |
| Frontend | Vite, React, Tailwind CSS, Recharts, Fetch wrapper |

## Folder Structure

```text
Shelf_Life/
├── README.md
├── .gitignore
├── backend/
│   ├── app.js
│   ├── server.js
│   ├── seed.js
│   ├── jest.config.js
│   ├── .env.example
│   ├── config/db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   └── itemController.js
│   ├── jobs/expiryCron.js
│   ├── middleware/
│   │   ├── asyncHandler.js
│   │   ├── auth.js
│   │   └── errorHandler.js
│   ├── models/
│   │   ├── Household.js
│   │   ├── PantryItem.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── itemRoutes.js
│   │   └── reminderRoutes.js
│   ├── services/reminderService.js
│   ├── tests/
│   │   ├── auth.test.js
│   │   └── items.test.js
│   └── utils/dates.js
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── api/ (client.js, authApi.js, itemsApi.js)
        ├── components/ (AuthView, StatsBar, FoodSavedChart, ItemForm, ItemCard, Pagination, etc.)
        ├── utils/format.js
        ├── App.jsx
        └── main.jsx
```

## Local Setup

### Prerequisites
- Node.js 18+ (tested on Node 24)
- npm
- MongoDB running locally, or a MongoDB Atlas URI

### 1) Backend

```bash
cd backend
npm install
cp .env.example .env   # Windows PowerShell: Copy-Item .env.example .env
```

Edit `backend/.env` as needed:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/shelflife
JWT_SECRET=replace-with-a-long-random-secret
# Optional SMTP (if omitted, reminder emails use a safe console/stream transport)
# SMTP_HOST=smtp.example.com
# SMTP_PORT=587
# SMTP_SECURE=false
# SMTP_USER=...
# SMTP_PASS=...
# SMTP_FROM="ShelfLife <no-reply@shelflife.app>"
```

Seed demo data (creates demo household/user and 27 items with history):

```bash
npm run seed
```

Start API:

```bash
npm run dev
# http://localhost:5000
```

### 2) Frontend

```bash
cd frontend
npm install
cp .env.example .env   # optional; defaults to http://localhost:5000/api
npm run dev
# http://localhost:5173
```

### 3) Tests & Build

```bash
# Backend tests (isolated, no local MongoDB required)
cd backend
npm test

# Frontend production build
cd frontend
npm run build
```

## Demo Credentials

After `npm run seed` in `backend/`:

- **Email:** `demo@shelflife.app`
- **Password:** `Password123!`
- **Household:** ShelfLife Demo Household
- **Invite code:** `DEMO01`

The frontend login screen also includes a **"Use Demo Account"** quick-fill button.

## API Reference

Base URL: `http://localhost:5000/api`

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---:|---|
| POST | `/auth/register` | No | Create account and household (`householdName`, defaults to `"<Name>'s Pantry"`). Returns `{ token, user, household }` |
| POST | `/auth/login` | No | Login. Returns `{ token, user, household }` |
| GET | `/auth/me` | Yes | Current user, household, notification preferences |
| PATCH | `/auth/preferences` | Yes | Update `notificationPreferences.emailEnabled` / `reminderDaysBefore` |

### Items (all protected, scoped to `req.user.householdId`)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/items` | List items with filters + pagination. Query: `status` (`active` default, `consumed`, `wasted`, `all`), `category`, `search`, `expiryWindow` (`all`, `expired`, `today`, `tomorrow`, `expiring_soon`), `page` (1), `limit` (10, max 50). `expiring_soon` means today through next 3 days and excludes already-expired items. Returns `{ data, pagination: { total, page, limit, totalPages } }` |
| GET | `/items/stats` | Returns `activeCount, consumedCount, wastedCount, expiredCount, expiringTodayCount, expiringTomorrowCount, expiringSoonCount, saveRate`. `expiringSoonCount` excludes already-expired items. |
| GET | `/items/stats/history` | Last 30 days, grouped by `resolvedAt`: `[{ date, consumed, wasted, saveRate }]` |
| POST | `/items` | Create item (server sets `householdId`, `addedBy`) |
| PATCH | `/items/:id` | Update item; sets `resolvedAt` when consumed/wasted, clears on active |
| DELETE | `/items/:id` | Delete household-scoped item |

### Reminders & Health

| Method | Endpoint | Auth | Description |
|---|---|---:|---|
| POST | `/reminders/trigger` | Yes | Run reminder check on demand for current household; returns summary |
| GET | `/health` | No | `{ status: "ok" }` |

## Key Features

- **Auth & households:** Register/create household; JWT-protected API; household-isolated data.
- **Pantry management:** Add/edit status/delete items; urgency virtuals (`expired`, `expiring_soon`, `fresh`, `archived`).
- **Expiry drill-down:** Interactive stat cards; Expiring Soon opens tabs for **Expired / Today / Tomorrow / Next 3 Days** with live counts. Next 3 Days excludes expired items.
- **Pagination & filters:** Debounced search, category pills, expiry window, server-side pagination.
- **Trend analytics:** Recharts area chart showing 30-day Food Saved % with consumed/wasted tooltip.
- **Reminders:** Daily cron at 08:00 (disabled in tests), on-demand trigger endpoint, SMTP or safe console/stream fallback when SMTP is not configured.
- **Browser notifications:** Opt-in Web Notification alert on login/stats refresh when items expire today/tomorrow.
- **Frontend resilience:** JWT attached on requests; 401 clears auth and returns to login. Loading/empty/error states included.

## QA Test Matrix

### Automated (Jest + Supertest + mongodb-memory-server)

| Area | Coverage |
|---|---|
| Auth | Register create/join household, login, invalid login, 401 unauthenticated, `/me`, preference updates |
| Household isolation | Household A cannot read/modify/delete Household B items |
| Item CRUD | Create with urgency virtuals, validation errors, patch status sets `resolvedAt`/archived, malformed/missing IDs, delete |
| Filtering/pagination | Category/search/sort, `expiryWindow` (`today`, `tomorrow`, `expired`), pagination metadata |
| Stats/analytics | `/items/stats` counts including today/tomorrow/expired/expiringSoon/saveRate; `/items/stats/history` 30-day shape and saveRate |

Run: `cd backend && npm test`

### Manual Smoke

| Case | Expected |
|---|---|
| Register new household | Receives token and household is created |
| Expiring soon window | Excludes expired items; expired appears only in Expired tab/count |
| Login/logout/session expiry | 401 redirects to auth view |
| Active Items card | Clears expiry drill-down/filters to active pantry |
| Expiring Soon drill-down | Tabs query `expiryWindow` and show matching items/counts |
| Pagination | Previous/Next/Page X of Y; resets on filter/search change |
| Mark consumed/wasted | Item moves to history, stats and chart refresh |
| Browser alerts toggle | Permission prompt; notification when today/tomorrow items exist |
| Email reminder toggle + Test Reminder | Preference persisted; trigger returns summary |
| Seed + chart | History chart shows 30-day data; pantry has expired/today/tomorrow/fresh/history items |

## Verification (latest run)

- `backend npm test`: **2 suites passed, 18 tests passed**
- `frontend npm run build`: **passed** (Vite production build; chunk-size warning only from Recharts bundle)

## Architecture Notes

- **`app.js` / `server.js` split:** tests import app without opening ports or cron jobs.
- **Household scoping:** every item query/mutation includes `householdId: req.user.householdId`; indexes support household+status+expiry access.
- **Derived urgency:** computed by model virtuals from status/expiry; `resolvedAt` stored for history analytics.
- **Safe reminders:** cron runs only outside tests; nodemailer uses SMTP when configured, otherwise a stream/console transport for local demos.
- **UTC date normalization:** expiry windows and day math use UTC-midnight boundaries to avoid timezone drift.
- **Compatibility:** `GET /api/items` returns `{ data, pagination }`; frontend also tolerates array responses defensively.