# SkillSwap — A College Student Skill Exchange Platform

SkillSwap helps students at the same college teach one another. Each student lists skills they can teach and skills they want to learn. The app finds complementary peers, ranks them by compatibility, and lets students arrange an exchange through requests. Contact details are shown only after a request is accepted.

## How an exchange works

1. A student registers with an approved college email and a unique roll number.
2. They complete their profile and list skills they can teach and want to learn.
3. Discover ranks peers by skill compatibility, including mutual and one-way opportunities. Filters include search, department, semester, skill, and mutual-only matches.
4. A student proposes an exchange. The other student accepts, declines, or the sender cancels.
5. After acceptance, the students can see one another’s college email addresses.

### Mutual swaps and Swap Credits

- A mutual swap means both students have a skill the other wants. It does not cost credits.
- A one-way lesson is requested when the learner has no offered skill that the teacher wants in return. The learner requests a skill the teacher offers, and no irrelevant return skill is attached.
- Each student starts with one Swap Credit. A one-way request reserves one credit; it is returned if the request is declined, canceled, or automatically closed. When accepted, the teacher receives the credit.
- Swap Credits are in-app lesson credits, not money.

## Main features

### Student workspace

- College-email registration, login, and persistent JWT sessions.
- Student profile with department, semester, roll number, bio, and profile-readiness indicator.
- Offered skills with proficiency and optional descriptions.
- Wanted skills with priority and optional notes.
- Searchable campus skill catalog and custom skill entry.
- Peer discovery with compatibility scores, match explanations, filters, sorting, and profile details.
- Incoming and sent exchange requests, status actions, contact reveal after acceptance, and Swap Credit balance/history.

### College administration

- Separate administrator role and first-visit profile onboarding.
- Campus overview and activity metrics.
- Student roster search and account activation/suspension.
- System-wide skill catalog management.
- Read-only campus exchange audit.
- Editable administrator profile and workspace preferences.

## Technology and architecture

This repository is a `pnpm` workspace with separate frontend and backend packages.

| Part | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Radix UI, Lucide icons |
| Backend | Node.js, TypeScript, Fastify 4, JWT authentication, bcrypt password hashing, Zod validation |
| Database | PostgreSQL with Prisma ORM |
| Hosting | Frontend on Vercel, API on Render, PostgreSQL on Neon |

The frontend is in `frontend/`; the Fastify API and Prisma schema are in `backend/`. In local development, Vite serves the frontend on port `5173` and proxies `/api` to the backend on port `5000` by default. Set `VITE_API_TARGET` to use a different local API URL. The API health check is `GET /api/health`.

### API areas

- `/api/auth` — registration, login, and current session.
- `/api/skills` — searchable catalog and categories.
- `/api/profile` — the current student profile and offered/wanted skills.
- `/api/students` — discovery, departments, and public student profiles.
- `/api/exchanges` — create/list/update requests and credit summaries.
- `/api/admin` — administrator profile, metrics, students, skills, and exchange audit.

## Run locally

### Requirements

- Node.js 20 or newer.
- pnpm 12 (the repository declares `pnpm@12.16.1`).
- PostgreSQL. The Windows convenience scripts expect PostgreSQL 18 at `C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe` and a local data directory at `backend/postgres_data`.

### Install and configure

From the repository root:

```powershell
pnpm install
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` before running the API:

- `DATABASE_URL` — PostgreSQL connection string. The example uses `localhost:5432` and database `skillswap`.
- `JWT_SECRET` — replace the example value with a long random secret; never use the example secret in production.
- `COLLEGE_EMAIL_DOMAINS` — comma-separated approved email domains without `@`. Configure the real college domain(s) for registration and administrator provisioning.
- `PORT` — API port; defaults to `5000`.
- `NODE_ENV` — use `development` locally and `production` when deployed.

The backend loads `backend/.env`. Do not commit `.env` files or put database passwords in documentation.

### Prepare a local database and demo data

On the configured Windows workstation, the root scripts start and stop the local PostgreSQL cluster:

```powershell
pnpm db:start
# when finished:
pnpm db:stop
```

If you use another PostgreSQL installation, create a database and set `DATABASE_URL` in `backend/.env` instead. Apply the Prisma schema and generate the client as needed:

```powershell
pnpm --filter skillswap-backend prisma:push
pnpm --filter skillswap-backend prisma:generate
```

Load the demo dataset:

```powershell
pnpm --filter skillswap-backend seed
```

The current seed creates 200 students, a 306-skill catalog across 20 categories, 1,400 offered skills, 1,000 learning goals, an administrator, and no exchange requests. The sample student password is `Password123!`. Seed accounts use the domain configured in `backend/prisma/seed.ts`; make sure that domain is included in `COLLEGE_EMAIL_DOMAINS` if you need to register additional accounts with it.

> **Data safety:** `seed` is destructive. It deletes all exchange requests, accounts, and catalog skills in its target database before rebuilding demo data. It refuses non-local database URLs unless `SEED_ALLOW_REMOTE=1` is set. Do not set that override for a database with real data. The local demo administrator uses seed defaults unless the `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_ROLL_NUMBER` environment variables are supplied; use custom credentials outside a disposable local database.

To provision only an administrator without resetting the dataset, set all four `ADMIN_*` values and run:

```powershell
$env:ADMIN_NAME = "College Administrator"
$env:ADMIN_EMAIL = "admin@your-college.edu"
$env:ADMIN_PASSWORD = Read-Host "Admin password (12+ characters)"
$env:ADMIN_ROLL_NUMBER = "ADMIN-001"
pnpm --filter skillswap-backend seed:admin
```

The admin-only provisioner requires an approved college email domain and a password of at least 12 characters. It hashes the password and refuses to overwrite an account with the same email or roll number. The environment variables apply only to the current PowerShell session.

### Start the application

```powershell
pnpm dev
```

Open <http://localhost:5173>. The API listens at <http://localhost:5000> by default. To run one package only:

```powershell
pnpm dev:frontend
pnpm dev:backend
```

The frontend’s Vite proxy uses `http://localhost:5000` unless `VITE_API_TARGET` is set.

## Build and verification

Build both packages from the repository root:

```powershell
pnpm build
```

The frontend build runs TypeScript project checks and Vite production bundling. Backend phase tests are in `backend/src/test-phase1.ts` through `test-phase6.ts`; run them only against a disposable local database because they create fixture users and some phases clean up test data. For example:

```powershell
pnpm --filter skillswap-backend exec tsx src/test-phase5.ts
pnpm --filter skillswap-backend exec tsx src/test-phase6.ts
```

Phases 5 and 6 explicitly refuse non-local `DATABASE_URL` values. Do not point tests at Neon or any database containing user data.

## Deployment

The app is deployed as three connected services:

- Frontend: <https://skillswap-rosy-ten.vercel.app/>
- Backend: <https://skillswap-backend-caio.onrender.com>
- Database: Neon PostgreSQL

`frontend/vercel.json` rewrites `/api/*` to the Render API and serves the React application for other routes. Configure production environment variables in the hosting providers, keep secrets out of the repository, and ensure the backend’s `COLLEGE_EMAIL_DOMAINS` matches the institution. Never run the destructive demo seed against production data.

## Repository map

```text
frontend/
  src/pages/                 Student, public, and admin screens
  src/components/ui/         Shared Radix/Tailwind UI primitives
  src/components/layout/     Public, auth, and student application shells
  src/components/admin/      Admin shell and onboarding
  src/context/               Authentication and theme state
  src/index.css              Design tokens and shared layout styles
backend/
  src/routes/                Fastify API route groups
  src/utils/                 Validation, matching, and shared backend logic
  prisma/schema.prisma       PostgreSQL data model
  prisma/seed.ts             Destructive local demo dataset seeder
  prisma/seed-admin.ts       Admin-only provisioning command
```
