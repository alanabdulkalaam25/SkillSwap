# SkillSwap — Agent Guide

Use this file as the repository-specific operating guide. `README.md` is the human-oriented project overview and local setup guide. When implementation details conflict with these notes, inspect the current source and package manifests; source code is authoritative.

## Product definition

**Project title:** SkillSwap — A College Student Skill Exchange Platform.

SkillSwap is a college-restricted peer learning platform. Students list skills they can teach and skills they want to learn. The app ranks complementary students, lets them send exchange/lesson requests, and reveals college email addresses only after the request is accepted.

### User roles and capabilities

- **Student:** register/login; maintain profile and academic details; add offered skills and wanted skills; discover and match with peers; create, accept, decline, or cancel exchange requests; view credits and accepted-peer contact information.
- **Administrator:** onboard an administrator profile; view campus metrics; search/activate/suspend students; manage the shared skill catalog; audit all exchanges read-only; edit administrator settings.
- Student registration is distinct from administrator provisioning. Do not add a public admin-registration path.

### Business rules — preserve these

- Registration and admin provisioning validate emails against `COLLEGE_EMAIL_DOMAINS` (comma-separated domains, no `@`).
- Matching supports **partial overlap**. One shared skill in each direction is enough for a mutual match; do not require full-set equality.
- A one-way lesson must not attach an offered skill that the recipient does not want. `ExchangeRequest.offeredSkillId` is nullable and should remain `null` when there is no relevant return skill.
- Mutual swaps cost 0 credits. A one-way lesson reserves 1 credit from the learner when proposed; decline, cancellation, and automatic closure refund it; acceptance pays it to the teacher.
- Students start with 1 Swap Credit. Credits are in-app lesson credits, not money. Accepted one-way lessons contribute to earned-credit/teaching history.
- Contact details unlock after acceptance.
- Suspended accounts must not authenticate or use protected API routes.

## Architecture and source map

This is a `pnpm` workspace; Node.js 20+ is expected.

- `frontend/`: React 18 + TypeScript + Vite + Tailwind CSS + React Router; Radix UI primitives and Lucide icons.
- `backend/`: TypeScript + Fastify 4; Prisma ORM, PostgreSQL, JWT, bcryptjs, Zod.
- `backend/prisma/schema.prisma`: source of truth for the database model.
- `backend/prisma/seed.ts`: full, **destructive** demo reset/seed.
- `backend/prisma/seed-admin.ts`: admin-only provisioning; requires four explicit `ADMIN_*` values and refuses duplicates.
- `backend/src/server.ts`: Fastify app, auth hook, health endpoint, route registration.
- `backend/src/routes/{auth,skills,profile,students,exchanges,admin}.ts`: API feature groups mounted under `/api/<group>`.
- `backend/src/utils/`: shared validation, match scoring, and backend helpers.
- `frontend/src/App.tsx`: routes and auth/theme providers.
- `frontend/src/pages/`: public, student, and admin screens. Admin subsections are in `frontend/src/pages/admin/`.
- `frontend/src/components/ui/`: shared controls/primitives. Prefer these instead of recreating controls.
- `frontend/src/components/layout/`: public/auth/student app chrome.
- `frontend/src/components/admin/`: admin shell/onboarding.
- `frontend/src/context/`: auth and theme state.
- `frontend/src/index.css`: design tokens, fluid text scale, layout/surface/control utilities, and motion utilities.
- `frontend/tailwind.config.js`: Tailwind theme extensions and keyframes.
- `frontend/vercel.json`: Vercel API rewrite and SPA fallback.
- `frontend/src/components/Navbar.tsx` is legacy/unused; the active student shell is `components/layout/AppLayout.tsx`.

### Data model summary

- `User`: student/admin identity, role, activation state, academic profile, optional admin profile, and integer credit balance.
- `Skill`: shared catalog item with category and optional description.
- `OfferedSkill`: user-to-skill relation with proficiency and optional teaching description; unique by user and skill.
- `WantedSkill`: user-to-skill relation with priority and optional notes; unique by user and skill.
- `ExchangeRequest`: sender/receiver, nullable offered skill, required wanted skill, message, status, reserved `creditAmount`, timestamps.
- Enums: `Role`, `ProficiencyLevel`, `PriorityLevel`, `ExchangeStatus`.

### API namespaces

- `GET /api/health`
- `/api/auth`: register, login, current session.
- `/api/skills`: catalog search/categories.
- `/api/profile`: current profile and skill CRUD.
- `/api/students`: directory/discovery, departments, public profile.
- `/api/exchanges`: create request, incoming/sent lists, status mutation, credit summary.
- `/api/admin`: admin profile/onboarding, stats, student moderation, skills, exchange audit.

Frontend local API calls use `/api`. Vite serves `5173` and proxies to `http://localhost:5000` unless `VITE_API_TARGET` is set. Backend port defaults to `5000`; health check is `/api/health`.

## Tooling and commands

Run commands from the repository root unless noted. Prefer pnpm; do not introduce npm/yarn lockfiles.

- `pnpm install` — install workspace dependencies.
- `pnpm dev` — starts both backend and frontend.
- `pnpm dev:frontend` / `pnpm dev:backend` — start one package.
- `pnpm build` — build backend and frontend; frontend build includes `tsc -b` then Vite production build.
- `pnpm db:start` / `pnpm db:stop` — Windows convenience scripts for local PostgreSQL 18 at the configured path/data directory; they are not portable DB provisioning scripts.
- `pnpm --filter skillswap-backend prisma:push` — push current Prisma schema to configured DB.
- `pnpm --filter skillswap-backend prisma:generate` — generate Prisma client.
- `pnpm --filter skillswap-backend seed` — run the full destructive local demo seed.
- `pnpm --filter skillswap-backend seed:admin` — create only an admin from explicit `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_ROLL_NUMBER` environment variables.
- `pnpm --filter skillswap-backend exec tsx src/test-phaseN.ts` — run an existing backend phase test (`N` 1–6) from the backend package.

### Local environment and data safety

- Backend reads `backend/.env`; template is `backend/.env.example`.
- Required/configurable values include `DATABASE_URL`, `JWT_SECRET`, `COLLEGE_EMAIL_DOMAINS`, `PORT`, and `NODE_ENV`.
- Set the actual institution’s allowed domain(s); the example domains are placeholders. The demo seeder currently generates student emails with `@msijanakpuri.com`.
- Current full-seed snapshot: 306 skills / 20 categories, 200 students, 1,400 offered skills, 1,000 wanted skills, no exchanges, and one admin. Treat counts as seed output, not a permanent schema guarantee.
- Seeded student password is `Password123!`. The full seed has local-only default admin values; override them for any environment you control. Never rely on demo credentials in production.
- **Never run the full seed against data that must be kept.** It deletes all exchange requests, users, and skills before rebuilding. It blocks non-local database URLs unless `SEED_ALLOW_REMOTE=1` is explicitly supplied. Do not set that override for a real deployment.
- Admin-only seeding requires all four `ADMIN_*` values, approved college domain, and a password of at least 12 characters; it hashes the password and refuses duplicate email/roll number.
- Backend phase tests create and clean fixture data. Use a disposable local database only; phases 5 and 6 explicitly refuse non-local DB URLs. Never direct test scripts at Neon/production.
- Never put real secrets, database URLs with passwords, or credentials in source/docs. `.env` files and local `backend/postgres_data/` are ignored.
- On Windows, `prisma generate` may fail with `EPERM` if a running backend process holds `query_engine-windows.dll.node`. Do not forcibly kill or restart user-owned processes; ask the user to stop the backend before retrying.

## UI and implementation rules

- This is a **fix/polish pass, not a redesign**. Preserve features, copy intent, route structure, and section order unless the task explicitly asks otherwise.
- Keep the existing near-monochrome tokens, `text-*` fluid type scale, spacing rhythm, and `ui/` primitives. Use `cn()` from `frontend/src/lib/utils.ts` for class merging.
- Keep layout stable during interactions: prefer updating existing results in place over replacing them with a skeleton; use fixed/overlay feedback rather than inserting banners that push content; reserve space for conditional helper text; constrain dynamic lists when appropriate.
- Motion should explain state. Prefer opacity/color/transform-only transitions; do not animate layout dimensions/positions. Avoid `transition-all`. Dialog entrances must preserve their positioning transforms—use opacity-only motion unless a transform animation explicitly composes with the centering transform.
- Preserve keyboard accessibility, labels, focus indicators, reduced-motion behavior, and responsive layouts.
- Use Lucide for icons. Follow existing icon sizing and semantic color conventions.
- Keep frontend and backend API types/contracts aligned. Keep Prisma schema changes and request/response behavior consistent.
- Read surrounding code before editing; do not replace unrelated files or silently remove user work.

## Deployment reference

Current components:

- Vercel frontend: <https://skillswap-rosy-ten.vercel.app/>
- Render backend: <https://skillswap-backend-caio.onrender.com>
- Neon PostgreSQL database.

`frontend/vercel.json` sends `/api/*` to the Render API and rewrites other paths to the SPA entry point. Production secrets/domain allowlists belong in provider environment settings, not the repository. Update this section and `README.md` together if deployment URLs or hosting change.

## Agent operating constraints

- **Do not start frontend or backend development servers.** The user starts and controls them.
- Do not perform destructive DB resets, remote seeding, broad file deletions, or resets of Git state without explicit user authorization.
- Do not assume database credentials or attempt to connect to production. Inspect and edit source safely; if a task requires a live DB, ask first.
- After code changes, run the narrowest appropriate checks; `pnpm build` is the standard full workspace build. Do not claim browser verification unless the UI was actually rendered/checked.
