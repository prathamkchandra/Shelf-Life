# ShelfLife — Smart Pantry & Expiry Tracker

ShelfLife is a full-stack MERN application that helps a household keep track of what is in the pantry, what needs to be eaten first, and how much food has been saved from the bin.

It was built for the **MERN Stack Developer internship assignment** with a deliberate focus on clean architecture, readable code, and a verifiable test suite rather than feature bloat.

---

## 1. Overview & problem statement

Expiry dates live in too many places: printed on packaging, scribbled on labels, or remembered vaguely. The result is predictable — food gets pushed to the back of the shelf, rediscovered too late, and thrown away.

ShelfLife turns the pantry into a small, trustworthy system:

- Log an item once with its category, quantity, and expiry date.
- See the pantry sorted by **soonest expiry**, with an urgency badge for anything expired or due within three days.
- Resolve items as **consumed** or **wasted** with one click.
- Track a **Food Saved %** score so progress is visible.
- Search and filter without waiting for a page reload.

The backend is a REST API with Mongoose models, virtuals, a compound index, aggregation-based stats, and centralized error handling. The frontend is a responsive React + Tailwind interface with debounced search, explicit loading/empty/error states, and accessible controls.

### What the UI includes

- Dashboard summary: **Active Items**, **Expiring Soon**, **Food Saved %**
- Add-item form with client-side validation and submit/error states
- Urgency-aware item cards (red = expired, amber = expiring soon, emerald = fresh)
- Quick actions: **Consumed**, **Wasted**, **Delete**
- Debounced (200 ms) case-insensitive search, category pills, and an **Active Pantry / History** toggle
- Clean empty, loading, and API-error states with retry

---

## 2. Tech stack

| Layer | Tools |
| --- | --- |
| Backend | Node.js (ES Modules), Express 4, Mongoose 8, dotenv, CORS |
| Database | MongoDB (local or Atlas) |
| Testing | Jest 29 (native ESM), Supertest, `mongodb-memory-server` |
| Frontend | React 18, Vite 6, Tailwind CSS 3, native Fetch wrapper |
| Styling | Tailwind CSS, custom design tokens, Fraunces + Plus Jakarta Sans |
| Tooling | npm, Vite production build |

---

## 3. Folder structure

```text
Shelf_Life/
├── README.md
├── .gitignore
├── backend/
│   ├── app.js                    # Exported Express app (no listener)
│   ├── server.js                 # DB connection + HTTP listener + shutdown
│   ├── seed.js                   # 10 realistic demo items with relative dates
│   ├── jest.config.js            # Native ESM Jest configuration
│   ├── package.json
│   ├── .env.example
│   ├── config/
│   │   └── db.js                 # Mongoose connection helper
│   ├── models/
│   │   └── PantryItem.js         # Schema, compound index, virtuals
│   ├── controllers/
│   │   └── itemController.js     # CRUD + aggregation stats
│   ├── routes/
│   │   └── itemRoutes.js
│   ├── middleware/
│   │   ├── asyncHandler.js
│   │   └── errorHandler.js       # ValidationError / CastError / 500 boundary
│   ├── utils/
│   │   └── dates.js              # UTC-midnight date helpers
│   └── tests/
│       └── items.test.js         # 21 integration tests
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── .env.example
    └── src/
        ├── App.jsx               # Page state, filters, requests, feedback
        ├── main.jsx
        ├── index.css             # Tailwind layers + design tokens
        ├── constants.js
        ├── api/
        │   └── itemsApi.js       # Fetch wrapper, ApiError, endpoints
        ├── components/
        │   ├── StatsBar.jsx
        │   ├── ItemForm.jsx
        │   ├── ItemCard.jsx
        │   ├── CategoryFilter.jsx
        │   ├── ViewToggle.jsx
        │   ├── EmptyState.jsx
        │   └── icons.jsx
        └── utils/
            └── format.js         # Countdown, urgency fallback, date display
```

---

## 4. Local setup

### Prerequisites

- Node.js **18+** (verified on Node 24)
- npm 9+
- MongoDB running locally (or a MongoDB Atlas connection string)

### 4.1 Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run seed                # optional: load 10 demo pantry items
npm run dev                 # http://localhost:5000
```

Verify the API is alive:

```bash
curl http://localhost:5000/api/health
# {"status":"ok"}
```

Available backend scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API with Node's watch mode |
| `npm start` | Starts the API once |
| `npm run seed` | **Deletes existing items** and inserts 10 demo items |
| `npm test` | Runs the isolated Jest + Supertest suite |

> The seed script is intentionally destructive and idempotent: it clears the `pantryitems` collection before inserting fresh demo data.

### 4.2 Frontend

```bash
cd frontend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run dev                 # http://localhost:5173
```

The frontend falls back to `http://localhost:5000/api` if `VITE_API_URL` is not set, so the local setup works out of the box.

Production build check:

```bash
cd frontend
npm run build               # output in frontend/dist
npm run preview             # optional local preview
```

### 4.3 Run the test suite

```bash
cd backend
npm test
```

Jest starts `mongodb-memory-server`, connects Mongoose to that temporary instance, and tears everything down afterwards. **No local MongoDB is required, and no data is touched.** The first run may take a little longer while `mongodb-memory-server` downloads and caches a compatible MongoDB binary.

### 4.4 Environment variables

**`backend/.env`**

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | HTTP port |
| `MONGODB_URI` | Yes | — | MongoDB connection string |
| `CLIENT_ORIGIN` | No | `*` | Comma-separated allowed CORS origins |

**`frontend/.env`**

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | `http://localhost:5000/api` | Backend API base URL |

---

## 5. API reference

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Description | Input | Success |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | Liveness probe | — | `200 { "status": "ok" }` |
| `GET` | `/items` | List items, always sorted by `expiryDate` ascending | Query: `status`, `category`, `search` | `200` item array |
| `GET` | `/items/stats` | Aggregated dashboard counters | — | `200` stats object |
| `POST` | `/items` | Create an item | JSON body | `201` created item |
| `PATCH` | `/items/:id` | Update fields or status | Partial JSON body | `200` updated item |
| `DELETE` | `/items/:id` | Delete an item | — | `200 { message, item }` |

### `GET /api/items` query parameters

| Parameter | Values | Default | Behaviour |
| --- | --- | --- | --- |
| `status` | `active`, `consumed`, `wasted`, `all` | `active` | `all` disables the status filter |
| `category` | `Produce`, `Dairy`, `Grains`, `Proteins`, `Beverages`, `Other` | — | Exact category match |
| `search` | any string (max 100 chars) | — | Case-insensitive, regex-escaped `name` match |

Sorting is always `{ expiryDate: 1 }`, so the soonest expiry appears first.

### `POST /api/items` body

```json
{
  "name": "Greek Yogurt",
  "category": "Dairy",
  "quantity": 2,
  "unit": "tubs",
  "expiryDate": "2026-12-10"
}
```

Required: `name` (max 80 chars), `expiryDate`. Defaults: `category: "Other"`, `quantity: 1`, `unit: "pcs"`, `status: "active"`.

### Item response

Mongoose virtuals are enabled for both `toJSON` and `toObject`, so responses include derived fields:

```json
{
  "_id": "692f…",
  "name": "Greek Yogurt",
  "category": "Dairy",
  "quantity": 2,
  "unit": "tubs",
  "expiryDate": "2026-12-10T00:00:00.000Z",
  "status": "active",
  "createdAt": "2026-12-03T09:12:00.000Z",
  "updatedAt": "2026-12-03T09:12:00.000Z",
  "daysUntilExpiry": 7,
  "urgency": "fresh"
}
```

| Virtual | Rules |
| --- | --- |
| `daysUntilExpiry` | Whole days from today until expiry, normalized to UTC midnight. Negative when expired. |
| `urgency` | `archived` if status ≠ `active`; `expired` if days < 0; `expiring_soon` if days ≤ 3; otherwise `fresh`. |

### `GET /api/items/stats` response

```json
{
  "activeCount": 8,
  "consumedCount": 1,
  "wastedCount": 1,
  "expiringSoonCount": 4,
  "saveRate": 50
}
```

- `expiringSoonCount` counts **active** items that are expired or expire within the next 3 calendar days (UTC-midnight boundary).
- `saveRate = consumed / (consumed + wasted) * 100`, rounded to one decimal place.
- If no item has been resolved yet, `saveRate` defaults to `100`.

### Error format

Validation failures return a stable shape:

```json
{
  "message": "Validation failed",
  "details": [
    { "field": "name", "message": "Item name is required" }
  ]
}
```

| Status | When |
| --- | --- |
| `400` | Mongoose validation error, invalid ObjectId, invalid filter value, invalid JSON |
| `404` | Valid ObjectId but no matching item (or unknown route) |
| `500` | Unexpected server failure (generic message; details logged server-side) |

`PATCH` only accepts the whitelisted fields `name`, `category`, `quantity`, `unit`, `expiryDate`, and `status`. An empty update returns `400`.

---

## 6. QA test matrix

### 6.1 Automated tests — `backend/tests/items.test.js`

Run with `npm test` inside `backend/`. Current result: **21/21 passing** across one integration suite.

| ID | Requirement covered | Assertions |
| --- | --- | --- |
| AT-01 | Health probe | `GET /api/health` → `200 { status: "ok" }` |
| AT-02 | Create + `urgency` virtual | Expired date → `expired`; +3 days → `expiring_soon`; +10 days → `fresh`; `daysUntilExpiry` matches |
| AT-03 | Create defaults | Omitted category/quantity/unit/status receive expected defaults |
| AT-04 | Required validation | Missing `name` and `expiryDate` → `400` with a `details` array |
| AT-05 | Numeric/enum validation | `quantity: 0` and invalid category → `400` |
| AT-06 | Name length | 81-character name → `400` |
| AT-07 | Default list + sort | Only active items; `expiryDate` ascending |
| AT-08 | Category filter | `?category=Dairy` returns only dairy items |
| AT-09 | Search | `?search=MILK` is case-insensitive and sorted |
| AT-10 | Status filters | `status=all` includes archived; `status=consumed` isolates history |
| AT-11 | Invalid status | Unknown status filter → `400` |
| AT-12 | PATCH status | `consumed` update is persisted; `urgency` becomes `archived` |
| AT-13 | PATCH fields | Editable fields update with validators applied |
| AT-14 | PATCH bad ID | Malformed ObjectId → `400` |
| AT-15 | PATCH missing | Valid non-existent ObjectId → `404` |
| AT-16 | Stats math | Counts, `expiringSoonCount` boundary (+4 excluded), `saveRate: 50` |
| AT-17 | Stats default | Nothing resolved → `saveRate: 100` |
| AT-18 | Stats empty | Empty collection → all zeroes, `saveRate: 100` |
| AT-19 | DELETE | Item removed; second delete → `404` |
| AT-20 | DELETE bad ID | Malformed ObjectId → `400` |
| AT-21 | Test isolation | Entire suite runs against `mongodb-memory-server` |

Verified commands and results:

```text
backend  npm test        → 21 passed, 21 total (1 suite)
frontend npm run build   → Vite production build completed successfully
```

### 6.2 Manual QA cases

| ID | Area | Steps | Expected result |
| --- | --- | --- | --- |
| MQ-01 | Health | `GET /api/health` | `200 {"status":"ok"}` |
| MQ-02 | Add item | Fill every field and submit | `201`, form resets, item appears sorted by expiry |
| MQ-03 | Required validation | Submit with blank name / date | Inline field messages; no API call |
| MQ-04 | Quantity validation | Enter `0`, `-1`, or a decimal | Inline error; backend also rejects invalid values |
| MQ-05 | Name length | Type 81 characters | Input caps at 80; API rejects longer payloads |
| MQ-06 | Expired item | Add an item with yesterday's date | Red card, "Expired 1d ago", included in Expiring Soon |
| MQ-07 | Due soon | Add items due today and in 3 days | Amber card, "Expires today" / "Expires in 3d" |
| MQ-08 | Sort order | Add out-of-order expiry dates | Nearest expiry is always first |
| MQ-09 | Category filter | Select a category pill | Only that category is shown; pill shows pressed state |
| MQ-10 | Search | Type `mil` / `MILK` | Case-insensitive results after the 200 ms debounce |
| MQ-11 | Clear search | Click the search clear button | Full active list returns |
| MQ-12 | Consume | Click **Consumed** on an active item | Item leaves Active Pantry, appears in History, stats update |
| MQ-13 | Stats | Mark one consumed and one wasted | Food Saved shows `50%`; counts match list state |
| MQ-14 | History toggle | Switch to **History** | Only consumed/wasted items, with archived styling |
| MQ-15 | Delete | Click **Delete**, confirm; repeat and cancel | Confirm removes item; cancel keeps it |
| MQ-16 | Empty states | Clear data, filter with no matches, open empty History | Distinct empty messages; filters can be cleared |
| MQ-17 | API offline | Stop the backend and reload | Error banner with a working **Try again** action |
| MQ-18 | Seed | Run `npm run seed`, refresh the UI | 10 items, 4 expiring soon, 50% Food Saved |
| MQ-19 | Responsive | Test at 375 px, 768 px, 1280 px | No horizontal overflow; form and cards stack cleanly |
| MQ-20 | Accessibility | Keyboard-only navigation | Visible focus, labelled fields, pressed-state filters, live count updates |

---

## 7. Key architectural decisions

### 7.1 `app.js` and `server.js` are separate

`app.js` exports the configured Express application and never opens a port. `server.js` owns the database connection and the HTTP listener. This lets Supertest mount the app on an ephemeral port, avoids port collisions in CI, and keeps startup side effects out of the test process.

### 7.2 Urgency is a Mongoose virtual, not a stored field

`daysUntilExpiry` and `urgency` are derived from `status` and `expiryDate` at read time. Nothing can drift out of sync: changing the status to `consumed` immediately changes urgency to `archived`, and the next day's countdown is automatically correct. `toJSON`/`toObject` virtuals ensure the API returns both values without extra mapping code.

Date math normalizes **both** dates to UTC midnight. Expiry values are date-only, so this keeps `daysUntilExpiry` stable regardless of the server's locale or daylight-saving changes. The frontend formats dates in UTC for the same reason.

### 7.3 Compound index on `{ status: 1, expiryDate: 1 }`

The default list query filters by `status: "active"` and sorts by `expiryDate: 1`. The compound index matches that access pattern, so MongoDB can satisfy the filter and sort without an in-memory sort as the pantry grows. The same prefix helps the stats query select active records efficiently.

### 7.4 Stats use one aggregation pass

`GET /api/items/stats` uses a `$group` stage to compute active, consumed, wasted, and expiring-soon counts in a single round trip. `saveRate` is derived from those counts in the controller. Splitting this into four `countDocuments` calls would be slower and easier to make inconsistent.

### 7.5 Search is debounced and cancellable

The React UI waits **200 ms** after the last keystroke before updating the query, then uses `AbortController` to cancel superseded requests. This avoids firing a request per character and prevents a slower, older response from overwriting a newer one. The backend escapes regex metacharacters before applying a case-insensitive `$regex` on `name`.

### 7.6 Explicit UI states, not optimistic guessing

Items and stats are fetched independently so a stats failure does not blank the pantry. Loading states use skeletons only on the first load; refreshes dim the existing list instead of flashing. Empty states are contextual (empty pantry vs. no filter matches vs. empty history), and every error offers a retry.

History is fetched with `status=all` and filtered client-side to consumed/wasted items. At this scale that keeps the API surface smaller; the backend also supports `status=consumed` and `status=wasted` if a dedicated history endpoint is needed later.

### 7.7 Centralized error handling and validation

Mongoose `ValidationError`, `CastError`, and malformed JSON are translated in one error middleware. The frontend normalizes API failures into an `ApiError` with `status` and `details`, so form fields can display server validation messages while the page shows a general alert.

### 7.8 Isolated, meaningful tests

`mongodb-memory-server` provides a real MongoDB engine without requiring a local install. The suite covers the public HTTP contract (not internal functions), including the date boundaries that are easiest to get wrong: `-1`, `0`, `+3`, and `+4` days.

### 7.9 Seed data is relative to "today"

Relative dates (`-1`, `0`, `+2`, `+3`, `+240`, …) keep the demo meaningful whenever it is run. The mix of expired, expiring, fresh, consumed, and wasted items produces a realistic stats bar (8 active, 4 expiring soon, 50% saved) for a live walkthrough.

---

## 8. Accessibility & UX notes

- Semantic landmarks (`header`, `main`, `aside`, `section`, `footer`, `article`) and heading order.
- Every form control has a visible `<label>`; errors are linked via `aria-describedby` and marked with `aria-invalid`.
- Filter pills and view toggles expose `aria-pressed`; the result count is announced with `aria-live="polite"`.
- Urgency is communicated with **text and colour**, never colour alone. Badges use high-contrast text.
- Visible `:focus-visible` outlines, a “Skip to content” link, and 36 px minimum action targets on item cards.
- Loading skeletons are hidden from assistive technology; alerts use `role="alert"`; toasts use `role="status"`.
- `prefers-reduced-motion` disables animations and smooth scrolling.

---

## 9. Assumptions & limitations

- Single-household, single-user app; authentication and per-user data are intentionally out of scope.
- Expiry is date-only (no time-of-day or timezone per item). Dates are normalized to UTC midnight.
- The seed script erases the current `pantryitems` collection.
- `unit` is free text with suggestions; no unit conversion is performed.
- The list is not paginated. History fetches `status=all` and filters in the browser, which is appropriate for assignment-sized data.
- Delete uses the native confirmation dialog; a custom modal would be the next UX refinement.
- There are no frontend unit tests in the assignment scope. The UI is verified by the production build and the manual matrix above; backend behaviour has the automated suite.

### Possible next steps

Authentication, per-household pantries, barcode scanning, email/push expiry reminders, pagination, and charting the Food Saved score over time.

---

## 10. Commands cheat sheet

```bash
# Backend
cd backend
npm install
npm run seed
npm run dev          # API on http://localhost:5000
npm test             # isolated integration tests

# Frontend
cd frontend
npm install
npm run dev          # UI on http://localhost:5173
npm run build        # production build check
npm run preview      # serve dist locally
```

**Last verified:** 3 December 2026 — backend `21/21` tests passing; frontend production build successful.
