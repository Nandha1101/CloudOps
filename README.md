# CloudOps — Incident Management Platform

**Repository:** https://github.com/Nandha1101/CloudOps

CloudOps is a full-stack MERN (MongoDB, Express, React, Node.js) incident management platform for reporting, assigning, tracking, and discussing operational incidents. It provides dedicated **Admin** and **Responder** workflows backed by server-enforced authentication, role-based access control (RBAC), Zod request validation, and an embedded activity audit trail.

---

## Problem Statement & Purpose

Operational teams often lose track of incident ownership, status transitions, and historical context when issues are managed across ad-hoc chats or spreadsheets. CloudOps centralizes incident operations into a single workspace that:

- Routes incidents exclusively to **active teams** and **active responders** who belong to the assigned team.
- Enforces **least-privilege visibility** on the server so responders only see and act on incidents assigned to them and teams they belong to.
- Preserves a **chronological activity history and comment thread** on every incident, recording entity names at the time of each assignment, reassignment, or unassignment.
- Surfaces **role-scoped dashboard statistics** so admins see organization-wide totals while responders see their own workload.

---

## Key Features & Role Breakdown

### Admin Capabilities
- **Dashboard Overview**: Organization-wide counts for total incidents, incidents by status (`open`, `acknowledged`, `in_progress`, `resolved`, `closed`), `critical`/`high` priority incidents, total teams, and total users.
- **Incident Management**: Create incidents, edit title/description/priority/status, search by title or description, filter by status and priority, and assign/reassign/unassign active teams and eligible team responders.
- **Team Management**: Create teams, edit team name and description (with live saving/saved feedback), activate or deactivate teams, and add/remove active responder members.
- **User Management**: Create responder accounts (with temporary 12+ character passwords), view all users, and activate or deactivate responder accounts (automatically invalidating active tokens and removing deactivated responders from teams).
- **Collaboration**: View full activity history and post comments on any incident.

### Responder Capabilities
- **Scoped Dashboard Overview**: Counts for incidents assigned to the responder and active teams they belong to.
- **Assigned Incidents**: View only incidents where `assignedResponder` matches the authenticated responder, update incident status, and post comments.
- **Assigned Teams**: View active teams the responder belongs to (read-only).

> **Security boundary**: Hiding admin controls in the React UI is strictly for usability; all role restrictions and resource scoping are enforced by Express middleware and service-layer queries.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, React Router DOM 6, Vite 6, Tailwind CSS 4 |
| **Backend** | Node.js (ES Modules), Express 4, CORS |
| **Database** | MongoDB, Mongoose 9 |
| **Validation & Security** | Zod 4, `jsonwebtoken` (HS256), `bcryptjs` (cost 12), IP-based login rate limiter |
| **Testing** | Node.js built-in test runner (`node --test`), Supertest 7, `mongodb-memory-server` 12 |

---

## Application Architecture

### A. High-Level System Architecture

![CloudOps High-Level System Architecture](docs/architecture/system-architecture.svg)

```mermaid
flowchart LR
    Admin["Admin User"] --> ReactApp
    Responder["Responder User"] --> ReactApp

    subgraph Client["React 19 + Vite 6 Frontend"]
        ReactApp["App Router & ProtectedRoute"]
        AuthCtx["AuthContext (In-Memory JWT)"]
        ApiHelper["apiRequest (fetch + cloudops:api-write)"]
        Views["LoginPage, DashboardPage, DashboardStats, IncidentsSection, TeamsSection, UsersSection"]
        ReactApp --> AuthCtx
        ReactApp --> Views
        Views --> ApiHelper
    end

    ApiHelper -->|"HTTP/JSON (/api/* + Bearer JWT)"| ExpressApp

    subgraph Server["Node.js / Express 4 Backend"]
        ExpressApp["app.js (CORS + express.json)"]
        Middleware["authenticate, adminOnly, loginRateLimit, validate (Zod), errorHandler"]
        subgraph Modules["Feature Modules"]
            AuthMod["auth (login, me, logout)"]
            UserMod["users (responder CRUD & status)"]
            TeamMod["teams (CRUD, status, members)"]
            IncidentMod["incidents (CRUD, status, comments, activities)"]
            DashMod["dashboard (role-scoped stats)"]
            HealthMod["health (GET /api/health)"]
        end
        ExpressApp --> Middleware --> Modules
    end

    Modules -->|"Mongoose 9"| MongoDB[("MongoDB\n(users, teams, incidents)")]
```

### B. Backend Request Flow

![CloudOps Backend Request Flow](docs/architecture/request-flow.svg)

```mermaid
flowchart TD
    Req["Client Request (apiRequest)"] --> App["Express App (cors + express.json)"]
    App --> Route{"Route Match (/api/*)"}
    Route -->|"No match"| NotFound["notFound Middleware (404)"]
    Route -->|"POST /api/auth/login"| RateLimit["loginRateLimit (10 attempts / 15m)"]
    Route -->|"Protected route"| Auth["authenticate (Verify HS256 JWT, User.isActive, tokenVersion)"]
    RateLimit --> Validate
    Auth -->|"401 Unauthorized"| ErrHandler
    Auth --> RoleCheck{"adminOnly Required?"}
    RoleCheck -->|"Non-admin (403)"| ErrHandler
    RoleCheck -->|"Authorized"| Validate["validate (Zod body / params / query)"]
    Validate -->|"ZodError (400)"| ErrHandler
    Validate --> Controller["Controller (asyncHandler)"]
    Controller --> Service["Service Layer (Domain & Assignment Rules)"]
    Service --> DB[("MongoDB via Mongoose")]
    DB --> Service
    Service -->|"AppError / Mongoose Error"| ErrHandler["errorHandler ({ success: false, message })"]
    NotFound --> ErrHandler
    Service -->|"Success"| Res["JSON Response ({ success: true, data })"]
```

---

## Folder Structure

```text
CloudOps/
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── app/
│       │   └── App.jsx                  # BrowserRouter, AuthProvider, ProtectedRoute
│       ├── components/
│       │   ├── feedback/
│       │   │   └── Alert.jsx            # Standardized error/success/info banners
│       │   └── ui/
│       │       ├── Badge.jsx            # Status/priority/state pills
│       │       ├── Button.jsx           # Primary, secondary, outline-cyan, danger, ghost
│       │       ├── FormControls.jsx     # Input, Textarea, Select
│       │       └── SectionCard.jsx      # SectionCard & SectionHeader
│       ├── features/
│       │   ├── auth/                    # AuthContext, LoginPage, ProtectedRoute, DashboardPage, DashboardStats
│       │   ├── incidents/               # IncidentsSection (list, filters, create/edit, details, comments, activity)
│       │   ├── teams/                   # TeamsSection (create/edit, activate/deactivate, membership)
│       │   └── users/                   # UsersSection (admin responder creation & status toggle)
│       ├── lib/
│       │   └── api.js                   # Fetch wrapper, in-memory token, cloudops:api-write event
│       └── styles/
│           └── index.css                # Tailwind CSS v4 entry & dark color-scheme
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js                       # Express setup, CORS, JSON parser, /api routes, error handler
│       ├── server.js                    # MongoDB connection and HTTP listener
│       ├── config/
│       │   ├── database.js              # Mongoose connection helper
│       │   └── env.js                   # Zod-validated environment configuration
│       ├── middleware/
│       │   ├── authenticate.js          # JWT verification, active check, tokenVersion check
│       │   ├── authorize.js             # adminOnly / responderOnly role guards
│       │   ├── errorHandler.js          # Safe error formatting & 500 redaction
│       │   ├── loginRateLimit.js        # Per-IP login throttling (10/15m)
│       │   ├── notFound.js              # 404 handler for /api/*
│       │   └── validate.js              # Zod schema validator for body/params/query
│       ├── modules/
│       │   ├── auth/                    # auth.routes, auth.controller, auth.service, auth.validation
│       │   ├── dashboard/               # dashboard.routes, dashboard.controller, dashboard.service
│       │   ├── incidents/               # incident.model, routes, controller, service, validation
│       │   ├── teams/                   # team.model, routes, controller, service, validation
│       │   └── users/                   # user.model, routes, controller, service, validation
│       ├── routes/
│       │   └── health.routes.js         # GET /api/health
│       ├── scripts/
│       │   └── seedAdmin.js             # Idempotent initial admin seeder
│       ├── test/integration/
│       │   └── auth.test.js             # 22 API integration tests
│       └── utils/
│           ├── AppError.js              # Operational error class with HTTP statusCode
│           └── asyncHandler.js          # Async route wrapper
└── docs/
    ├── architecture/                    # Editable Mermaid (.mmd) diagrams
    └── screenshots/                     # Genuine application screenshots
```

---

## Authentication & Authorization Flow

1. **Login (`POST /api/auth/login`)**: Protected by `loginRateLimit` (10 failed attempts per 15 minutes per IP) and Zod email/password validation. `auth.service.js` performs a `bcryptjs` comparison (or dummy comparison when the email does not exist to avoid timing leaks), verifies `user.isActive`, and signs an `HS256` JWT containing `{ sub, role, tokenVersion }`.
2. **In-Memory Token Storage**: [client/src/lib/api.js](client/src/lib/api.js) holds the JWT in memory (`let accessToken = null`) rather than `localStorage`, and `ProtectedRoute` redirects unauthenticated users to `/login`.
3. **Request Authentication (`authenticate.js`)**: Extracts the `Bearer` token, verifies the signature with `JWT_SECRET`, loads the user (`+tokenVersion`), and rejects tokens if the user is missing, inactive, or `payload.tokenVersion !== user.tokenVersion`.
4. **Session Revocation**: Both `POST /api/auth/logout` and `PATCH /api/users/:id/status` (on user status change) increment `tokenVersion` in MongoDB, immediately invalidating existing tokens.
5. **Role-Based Access Control**: `adminOnly` restricts user management, team creation/editing/membership, and incident creation/editing. Responders are scoped at the service layer (`assignedResponder: user._id` for incidents; `members: user._id, isActive: true` for teams).

---

## API Overview

All routes are prefixed with `/api`. Protected routes require `Authorization: Bearer <access-token>`.

| Area | Method & Route | Access | Notes |
| --- | --- | --- | --- |
| Health | `GET /api/health` | Public | Returns service health status |
| Auth | `POST /auth/login` | Public (Rate-limited) | Returns `{ token, user }` |
| Auth | `GET /auth/me` | Authenticated | Returns current user |
| Auth | `POST /auth/logout` | Authenticated | Increments `tokenVersion` |
| Users | `POST /users` | Admin | Creates a `responder` account (12+ char password) |
| Users | `GET /users`, `GET /users/:id` | Admin | Lists/gets users (omits password hash & tokenVersion) |
| Users | `PATCH /users/:id/status` | Admin | Activates/deactivates responder (blocks self-deactivation) |
| Teams | `GET /teams` | Authenticated | Admin sees all; responder sees own active teams |
| Teams | `POST /teams`, `PATCH /teams/:id`, `PATCH /teams/:id/status` | Admin | Create, edit name/description, activate/deactivate |
| Teams | `POST /teams/:id/members`, `DELETE /teams/:id/members/:userId` | Admin | Syncs `Team.members` and `User.teamIds` for active responders |
| Incidents | `GET /incidents`, `GET /incidents/:id` | Authenticated | Supports `search`, `status`, `priority`, `page`, `limit` |
| Incidents | `POST /incidents`, `PATCH /incidents/:id` | Admin | Creates/updates incident & validates active team/responder |
| Incidents | `PATCH /incidents/:id/status` | Admin / Assigned Responder | Updates status & logs `status_changed` |
| Comments | `POST /incidents/:id/comments` | Admin / Assigned Responder | Appends comment & logs `comment_added` |
| Dashboard | `GET /dashboard/stats` | Authenticated | Global totals for admin; scoped totals for responder |

---

## MongoDB Models & Relationships

![CloudOps MongoDB Entity Relationship Diagram](docs/architecture/entity-relationship.svg)

```mermaid
erDiagram
    USER {
        ObjectId _id PK
        string name
        string email UK
        string password "select: false (bcrypt)"
        string role "admin | responder"
        boolean isActive
        number tokenVersion "select: false"
        ObjectId[] teamIds FK "ref Team"
    }

    TEAM {
        ObjectId _id PK
        string name UK
        string description
        ObjectId[] members FK "ref User"
        boolean isActive
    }

    INCIDENT {
        ObjectId _id PK
        string title
        string description
        string priority "low | medium | high | critical"
        string status "open | acknowledged | in_progress | resolved | closed"
        ObjectId reporter FK "ref User"
        ObjectId assignedTeam FK "ref Team (nullable)"
        ObjectId assignedResponder FK "ref User (nullable)"
        Comment[] comments "Embedded subdocuments"
        Activity[] activities "Embedded subdocuments"
    }

    COMMENT {
        ObjectId _id
        ObjectId author FK "ref User"
        string content
        date createdAt
        date updatedAt
    }

    ACTIVITY {
        ObjectId _id
        ObjectId incident FK "ref Incident"
        ObjectId actor FK "ref User"
        string action
        string description
        mixed metadata "from, to, fromName, toName"
        date createdAt
        date updatedAt
    }

    USER }o--o{ TEAM : "members / teamIds (ObjectId refs)"
    USER ||--o{ INCIDENT : "reports (reporter ObjectId)"
    USER ||--o{ INCIDENT : "assignedResponder (ObjectId)"
    TEAM ||--o{ INCIDENT : "assignedTeam (ObjectId)"
    INCIDENT ||--o{ COMMENT : "embeds (subdocuments)"
    INCIDENT ||--o{ ACTIVITY : "embeds (subdocuments)"
    USER ||--o{ COMMENT : "author (ObjectId)"
    USER ||--o{ ACTIVITY : "actor (ObjectId)"
```

- **ObjectId References**: `Team.members` ↔ `User.teamIds` are synchronized bidirectional ObjectId references; `Incident.reporter`, `Incident.assignedTeam`, `Incident.assignedResponder`, `Comment.author`, and `Activity.actor` reference `User` or `Team` documents and are populated on read.
- **Embedded Subdocuments**: `comments` and `activities` are embedded arrays inside each `Incident` document with Mongoose `timestamps: true`.
- **Indexes**: Partial unique index enforcing a single `admin` user (`User`), unique `email` (`User`), unique `name` (`Team`), and compound incident indexes `{ assignedResponder: 1, updatedAt: -1 }` and `{ status: 1, priority: 1, createdAt: -1 }`.

---

## Incident Lifecycle, Assignment & Audit Logging

![CloudOps Incident Lifecycle Diagram](docs/architecture/incident-lifecycle.svg)

```mermaid
flowchart TD
    Create["Admin: POST /api/incidents\n(Creates incident in 'open' status)\nLogs: incident_created"] --> AssignTeam["Optional/Subsequent Assignment\nTeam assigned: &lt;Team Name&gt;\nLogs: team_assigned / team_reassigned / team_unassigned"]
    AssignTeam --> AssignResp["Responder Assignment (Active member of assigned team)\nResponder assigned: &lt;Responder Name&gt;\nLogs: responder_assigned / responder_reassigned / responder_unassigned"]

    subgraph Lifecycle["Status Transitions (PATCH /api/incidents/:id/status or PATCH /api/incidents/:id)"]
        Open["open"] --> Ack["acknowledged"]
        Ack --> InProg["in_progress"]
        InProg --> Resolved["resolved"]
        Resolved --> Closed["closed"]
    end

    AssignResp --> Open
    Lifecycle -->|"Logs: status_changed"| Audit["Embedded Activity History\n(chronological, stores actor, action, description, metadata)"]
    Comments["Admin or Assigned Responder:\nPOST /api/incidents/:id/comments\nLogs: comment_added"] --> Audit
```

### Activity History & Audit Logging
Every incident records chronological `activities` entries with `actor`, `action`, `description`, and `metadata`:
- `incident_created`: `"Incident created"`
- `team_assigned` / `team_reassigned` / `team_unassigned`: e.g. `"Team assigned: Infrastructure Support"`, `"Team reassigned from Team A to Team B"`, `"Team unassigned: Team B"` (storing `from`, `to`, `fromName`, `toName` in `metadata` so historical names remain accurate even if a team is later renamed).
- `responder_assigned` / `responder_reassigned` / `responder_unassigned`: same pattern with responder names and IDs.
- `status_changed`: ``"Status changed from <old> to <new>"``
- `comment_added`: `"Comment added"` with `{ commentId }`.

---

## Error Handling & Validation

- **Request Validation (`validate.js`)**: Parses `req.body`, `req.params`, and `req.query` using Zod schemas; invalid ObjectIds, empty/overlong strings, or invalid enums throw `ZodError` and map to `400 "Invalid request data"`.
- **Assignment Integrity (`incident.service.js`)**: Rejects inactive teams (`400 "Assigned team must be active"`), responder assignments without an active team, or responders who are inactive or not members of the assigned team.
- **Centralized Error Handler (`errorHandler.js`)**: Maps MongoDB duplicate-key errors (`11000`) to `409`, preserves safe `4xx` `AppError` messages, and redacts `5xx` error details unless `NODE_ENV === "development"`.

---

## Installation & Local Setup

### Prerequisites
- Node.js 22+ and npm
- A running MongoDB instance (local or remote URI)

### 1. Install dependencies
From the repository root:

```sh
npm install
npm --prefix client install
npm --prefix server install
```

### 2. Configure environment variables
Copy `server/.env.example` to `server/.env`:

```sh
cp server/.env.example server/.env
```

Update `server/.env` with your local `MONGODB_URI` and a private random `JWT_SECRET` (minimum 32 characters; `env.js` rejects the placeholder secret when `NODE_ENV=production`).

| Variable | Default (`server/.env.example`) | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | Express API port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/cloudops` | MongoDB connection string |
| `JWT_SECRET` | *(replace placeholder)* | HS256 signing secret (32+ chars) |
| `JWT_EXPIRES_IN` | `1h` | Access token lifetime |
| `ADMIN_NAME` | — | Used by `seedAdmin.js` |
| `ADMIN_EMAIL` | — | Used by `seedAdmin.js` |
| `ADMIN_PASSWORD` | — | Used by `seedAdmin.js` (12+ chars) |

Set `VITE_API_URL` in `client/.env` only if the backend is not running at `http://localhost:5000/api`. Never commit `.env` files or real secrets.

### 3. Seed the initial admin account
With `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` set in `server/.env`, run from the repository root:

```sh
node server/src/scripts/seedAdmin.js
```

This creates the single admin account only if none exists.

### 4. Start backend and frontend
Run each command in its own terminal from the repository root:

```sh
npm run start:server
npm run start:client
```

- Backend API: `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`)
- Frontend dev server: `http://localhost:5173`

---

## Testing & Production Build

Run the backend integration test suite and frontend production build from the repository root:

```sh
npm --prefix server test
npm run build
```

- **Backend Integration Suite (`npm --prefix server test`)**: Runs `node --test` against `mongodb-memory-server` and Supertest — **22/22 tests passed** (covering env validation, auth/JWT/rate-limiting, user management, team CRUD & membership sync, incident CRUD/status/comments/activity audit history, and dashboard stats).
- **Frontend Production Build (`npm run build`)**: Runs `npm --prefix client run build` (`vite build`) — **47 modules transformed** cleanly into `client/dist/`.

---

## Application Screenshots

Genuine screenshots captured from the running CloudOps application are stored in [docs/screenshots/](docs/screenshots/):

### Admin Dashboard & Overview
![Admin Dashboard and Overview](docs/screenshots/admin-dashboard.png)

### Incident Creation, Assignment & Listing
![Incident Creation, Assignment, and Listing](docs/screenshots/incidents-create-and-list.png)

### Team Management & Membership
![Team Management and Membership](docs/screenshots/team-management.png)

### User / Responder Management
![User and Responder Management](docs/screenshots/user-management.png)

**Screenshots not yet captured** (no synthetic substitutes were generated):
- `login-page.png` — Login page (`/login`)
- `incident-details-activity-comments.png` — Incident details panel showing chronological activity history and comments
- `responder-dashboard.png` — Responder-scoped dashboard view

---

## Known Limitations

- **In-memory JWT session**: Refreshing the browser clears the in-memory `accessToken` and requires signing in again (no refresh-token cookie flow).
- **No automated client E2E tests**: Frontend behavior is verified through `vite build` and manual testing rather than Playwright/Cypress browser tests.
- **No public self-registration**: Responder accounts must be created by an admin, and the initial admin is created via `seedAdmin.js`.

---

## Development Workflow & Repository

- Default branch: `main`
- Development branch: `code0/initialize-cloudops-mvp-foundation`
- Feature work was developed incrementally across foundation, authentication, team management, incident/audit workflows, dashboard integration, bug fixes, and UI design-system standardization.

---

## Assessment Documentation (Code0 / CodeZero)

| Development Activity | How Code0 Assisted | Independent Review & Verification | Outcome |
| --- | --- | --- | --- |
| **1. Project foundation & auth** | Scaffolded Vite/React + Express structure, Zod env validation, JWT auth, `loginRateLimit`, and `seedAdmin.js`. | Reviewed `env.js`, `authenticate.js`, and `errorHandler.js`; verified `22` backend tests including invalid tokens, rate limits, and inactive-account rejection. | Secure auth baseline with `tokenVersion` revocation. |
| **2. Team & user management** | Implemented `/api/teams` and `/api/users` endpoints, synchronized `Team.members` / `User.teamIds`, and built `TeamsSection` / `UsersSection`. | Tested live UI flows; caught and fixed missing `Save` feedback, missing team `Activate` button, and stale responder dropdowns via `cloudops:api-write`. | Consistent admin CRUD and membership sync. |
| **3. Incident lifecycle & audit history** | Built `/api/incidents` CRUD, status transitions, comments, and embedded `activities` tracking. | Audited assignment behavior and noticed generic `"Team assigned"` / `"Responder assigned"` strings; directed the fix to store resolved entity names and `fromName`/`toName` metadata, plus integration tests. | Human-readable, historically accurate audit log. |
| **4. UI consistency standardization** | Audited inline Tailwind styles and extracted shared `Button`, `FormControls`, `Badge`, `SectionCard`, and `Alert` primitives with active sidebar navigation. | Verified dark slate/cyan consistency across all sections, refined the `×` member-removal pill button for focus/hit-area accessibility, and ran `vite build`. | Unified UI without altering business logic. |
| **5. End-to-end quality audit** | Checked edge cases across API parsing, inactive team edits, and form cancellation. | Confirmed fixes for safe JSON error parsing (`api.js`), inactive-team handling in `startEdit()`, and create-mode **Cancel** reset, followed by full test and build runs. | All 22 backend tests and Vite build pass. |

### Key Technical Challenges Resolved
1. **Cross-section state synchronization**: Creating a team or responder in one dashboard section initially left dropdowns stale in `IncidentsSection` and `TeamsSection`; resolved by subscribing admin sections to the `cloudops:api-write` event emitted by `apiRequest`.
2. **Historical accuracy in incident audit logs**: Assignment activities initially stored only generic descriptions and raw ObjectIds; resolved by returning validated entities from `validateAssignments`, looking up previous entity names on changes, and storing `fromName`/`toName` in `metadata`.
3. **Editing incidents with deactivated teams**: Opening an edit form on an incident whose assigned team was later deactivated caused a mismatch between the UI (`No team assigned`) and form state; resolved by clearing inactive references in `startEdit()`.
