# CloudOps

CloudOps is a MERN incident management platform MVP for reporting, assigning,
tracking, and discussing operational incidents. It provides separate admin and
responder workflows with server-enforced access controls.

## Objectives

- Give operations teams a shared place to track incident status and priority.
- Route incidents to active teams and their responders.
- Keep incident discussion and a timestamped activity history with each incident.
- Provide role-appropriate dashboards without exposing unrelated responder work.

## Features and roles

**Admins** can create and manage responder accounts and teams; create, assign,
edit, and view all incidents; update incident status; and comment on incidents.

**Responders** can view incidents assigned to them, update their assigned
incidents' status, comment on accessible incidents, and view their own teams.
The backend enforces these permissions; hiding a UI control is not the security
boundary.

The dashboard includes incident totals by status and high/critical priority,
incident search and filters, team membership management, user status controls,
comments, and activity history.

## Technology

- **Client:** React 19, Vite 6, Tailwind CSS 4
- **Server:** Node.js (ES modules), Express 4
- **Database:** MongoDB with Mongoose 9
- **Validation:** Zod 4
- **Authentication:** JWT access tokens and bcryptjs password hashing
- **Tests:** Node.js built-in test runner, Supertest, and MongoDB Memory Server

## Architecture

The client uses feature-oriented React components and a shared in-memory
authentication context/API helper. The Express server mounts feature routers
under `/api`; each backend feature groups its Mongoose model, validation,
service, controller, and routes. Shared middleware handles authentication,
authorization, request validation, and errors.

```text
client/
  src/
    app/                 App entry and route composition
    features/
      auth/              Login, auth context, protected dashboard
      incidents/         Incident list, filters, details, comments/activity
      teams/             Team management and responder team view
      users/             Admin responder management
    lib/                 Shared API request helper
    styles/              Tailwind entry stylesheet
server/
  src/
    config/              Environment parsing and MongoDB connection
    middleware/          Auth, roles, validation, rate limiting, errors
    modules/
      auth/               Login, current-user, logout
      dashboard/          Role-scoped statistics
      incidents/          Incident API and domain logic
      teams/              Team API and membership
      users/              Admin user-management API
    routes/               Health endpoint
    scripts/              Initial admin seed script
    test/integration/     API integration tests
```

## Requirements and local setup

Use Node.js 22 and npm. A local MongoDB instance or an accessible MongoDB URI is
required for the server. From the repository root:

```sh
npm install
npm --prefix client install
npm --prefix server install
```

Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and a private
random `JWT_SECRET` of at least 32 characters. The example JWT secret is only a
placeholder and must be replaced. `PORT`, `CLIENT_ORIGIN`, and
`JWT_EXPIRES_IN` have local defaults shown in the example. Set
`VITE_API_URL` in `client/.env` only when the API is not at its local default.

Never commit `.env` files or real secrets. The repository `.gitignore` excludes
environment files.

### Start the applications

Run each command in its own terminal from the repository root:

```sh
npm run start:server
npm run start:client
```

The API defaults to `http://localhost:5000`; Vite defaults to
`http://localhost:5173`. Check server readiness at
`GET http://localhost:5000/api/health`.

### Create the first admin

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `server/.env`, then run
from the repository root:

```sh
node server/src/scripts/seedAdmin.js
```

The seed script creates an admin only if one does not already exist. It does
not provide public admin registration.

## API overview

All routes are prefixed with `/api`. Protected routes require
`Authorization: Bearer <access-token>`.

| Area | Routes | Access |
| --- | --- | --- |
| Health | `GET /health` | Public |
| Authentication | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | Login is public; `me` and logout require a token |
| Users | `POST /users`, `GET /users`, `GET /users/:id`, `PATCH /users/:id/status` | Admin |
| Teams | `GET /teams` | Admin sees all; responder sees own active teams |
| Teams | `POST /teams`, `PATCH /teams/:id`, `PATCH /teams/:id/status`, `POST /teams/:id/members`, `DELETE /teams/:id/members/:userId` | Admin |
| Incidents | `GET /incidents`, `GET /incidents/:id` | Admin sees all; responder sees assigned incidents |
| Incidents | `POST /incidents`, `PATCH /incidents/:id` | Admin |
| Incidents | `PATCH /incidents/:id/status` | Admin or assigned responder |
| Comments | `POST /incidents/:id/comments` | Admin or user authorized to view that incident |
| Dashboard | `GET /dashboard/stats` | Admin receives global stats; responder receives scoped incident/team stats |

Incident listing accepts `search`, `status`, `priority`, `page`, and `limit`
query parameters. Request validation uses Zod; errors use a consistent JSON
response envelope.

## Testing and production build

Run backend integration tests and create the frontend production bundle:

```sh
npm --prefix server test
npm run build
```

Dependency audits can be run with:

```sh
npm audit --prefix server
npm audit --omit=dev --prefix server
```

## Screenshots

Add genuine application screenshots here when available; no screenshots are
included in this repository yet.

- Dashboard: _placeholder — add an actual screenshot_
- Incident details: _placeholder — add an actual screenshot_
- Team management: _placeholder — add an actual screenshot_

## AI / CodeZero development experience

| Task | What CodeZero helped implement | Independent verification performed | Outcome |
| --- | --- | --- | --- |
| Project foundation | Vite/React and Express setup, health endpoint, environment examples, and run scripts | Checked the frontend production build and exercised the health endpoint during foundation setup | Client and API foundation was available for later feature work |
| Authentication | JWT login/session checks, password hashing, admin responder management, and role-protected APIs | Backend integration tests cover bad credentials/tokens, inactive accounts, role restrictions, hash omission, and logout revocation | Authentication and authorization cases are covered by the backend suite |
| Team management | Team APIs and synchronized memberships restricted to active responders | Integration tests exercise role restrictions, invalid members, duplicate prevention, and membership synchronization | Team operations are covered by the backend suite |
| Incident and collaboration features | Incident assignment and visibility, status changes, comments, and activity history | Integration tests exercise access rules, assignments, comment authorization, and recorded activity | Incident and collaboration behavior is covered by the backend suite |
| Dashboard readiness | Role-scoped statistics, admin user controls, and project documentation | For this submission, separately ran the full backend suite (20 tests passed) and Vite production build (29 modules transformed) | The documented source state passed those checks |

These are local code and build checks; they do not claim a cloud deployment or
hosted service.
