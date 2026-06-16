# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project context

This is a school exam project ("LPW 2026", see `EXAMEN.md` and the grading rubric `GE.md`). It is a todo-list app ("My awesome todo") made of two independent projects:

- `api/` — REST API, Node.js (ESM) + Express 5 + Prisma 7 + MariaDB
- `client/` — SPA, React 19 + Vite

The exam requires, in order: (1) finding and fixing two intentional bugs that break the app at startup, each in its own `fix:` commit, (2) adding ESLint to `api/` (config at `api/` root, `lint` script, fix existing lint errors) in one `chore:` commit, (3) implementing exactly one of three features (status filter, sorting, or title search) spanning both `api/` and `client/`. Git requirements: branches named `feature/<name>` or `fix/<name>`, atomic conventional commits (`feat:`/`fix:`/`chore:`/`refactor:`) in a single language, one PR per feature/fix.

## Commands

### API (`api/`)
- `npm run dev` — start server with nodemon (auto-reload), port from `PORT` env var (default 3000)
- `npm start` — start without reload
- `npx prisma generate` — regenerate Prisma client into `src/generated/prisma/` after schema changes
- `npx prisma migrate dev --name <name>` — create + apply a new migration
- `npx prisma migrate deploy` — apply existing migrations without creating new ones
- `docker compose up -d` / `docker compose down` — MariaDB (port 3306) + phpMyAdmin (port 8080)
- No test suite and no ESLint config currently exist in `api/` — both are exam tasks to be added.

### Client (`client/`)
- `npm run dev` — Vite dev server with HMR on port 5173
- `npm run build` — production build
- `npm run preview` — preview production build
- `npm run lint` — ESLint (flat config already present: `client/eslint.config.js`)

Startup order matters: start `api/` (with its DB) before `client/`.

## Architecture

### API (`api/src/`)
Layered Express structure: `routes/` → `middlewares/validation.middleware.js` (Zod `safeParse`, only validates `req.body`) → `controllers/` → Prisma (`db.js`) → `middlewares/error.middleware.js` (global error handler registered last in `server.js`).

- `db.js` exports a singleton `prisma` client built with `PrismaMariaDb` adapter (config from `process.env`, loaded via `dotenv/config`) and re-exports `Prisma` (used by the error middleware to detect `PrismaClientKnownRequestError`).
- Prisma client is generated into `src/generated/prisma/` (gitignored, regenerate with `npx prisma generate` after any `prisma/schema.prisma` change). Schema uses MySQL provider (MariaDB has no dedicated Prisma provider) and `prisma.config.ts` (not `schema.prisma`) holds the datasource `url` for the CLI.
- `types/StatusTask.enum.js` is a hand-maintained JS mirror of the `TaskStatus` enum in `prisma/schema.prisma` — keep both in sync when touching task status.
- `validations/task.validations.js` defines one Zod schema per route (create/update/get/delete); `getTaskSchema`/`deleteTaskSchema` only validate `id` as a non-empty string even though that value actually comes from `req.params`, not `req.body` — the validation middleware only ever reads `req.body`, so route params are effectively unvalidated today.
- Controllers (`controllers/tasks.controller.js`) are thin: parse params, call `prisma.task.*`, catch and `next(_error)`. `findUnique` returns `null` on miss (manual 404); `update`/`delete` throw Prisma error code `P2025` on miss, translated to 404 by the error middleware.
- `config/environment.config.js` centralizes env var access (currently just `port`).

### Client (`client/src/`)
Single-page app, no router. `App.jsx` owns all state (`tasks`, `task` being edited, `loading`, `error`) and fetches on mount via `useEffect`; CRUD operations call `services/tasks.service.js` (plain `fetch` wrappers, no axios) and update local state directly rather than refetching.

- `services/tasks.service.js` builds API URLs from a Vite env var and throws `Error` on non-ok responses; API validation errors are surfaced via `error.path[0]`/`error.message` from the Zod issue JSON returned by the API's error middleware.
- `components/`: `TaskForm` (create/edit, controlled by the `task` prop — `null` means "create mode"), `TaskList` (pure layout wrapper), `TaskItem` (row with edit/delete actions). Each component has a co-located CSS module (`*.module.css`); `App.module.css` + `App.css` style the root.
- Env vars are read through `import.meta.env` (Vite convention, `VITE_`-prefixed).

## Database

`prisma/schema.prisma` defines a single `Task` model (`id`, `title`, `description`, `status: TaskStatus` enum `todo|pending|done|cancelled`, `createdAt`, `updatedAt`) — no `User` model despite the schema/tutorial notes in `api/README.md`/`api/TUTORIAL.md` referencing one; don't assume a `userId` field exists on `Task`. Migrations live in `api/prisma/migrations/`; the enum value `cancelled` was added in a later migration (`20260613141047_add_status_enum_value`) after the seed `todo`/`pending`/`done`/`cancelled` set was first introduced — when adding new statuses, add a migration rather than hand-editing existing ones.
