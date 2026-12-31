# Contributing to AURA

Thank you for your interest in contributing to **AURA**, the AI resume and
code review platform. This guide explains how to set the project up locally,
run it, verify your changes, and submit a pull request.

## Table of contents

- [What you will need](#what-you-will-need)
- [Project layout](#project-layout)
- [Setup](#setup)
  - [Client](#client)
  - [Server](#server)
- [Environment variables](#environment-variables)
- [Database](#database)
- [Running the app locally](#running-the-app-locally)
- [Code style](#code-style)
- [Verifying your changes](#verifying-your-changes)
- [Submitting a change](#submitting-a-change)
- [Reporting bugs](#reporting-bugs)
- [Licence](#licence)

## What you will need

- **Node.js** — use a current LTS release. The client is built with Vite 8 and
  TypeScript 6, and the server uses Express 5 and Prisma 7, so a recent LTS
  (Node 22 is a safe choice) is recommended. `npm` ships with Node.
- **Git**.
- **PostgreSQL** — the server talks to Postgres through Prisma's PostgreSQL
  adapter (`pg`).
- **Redis** (optional) — code reviews are processed by a background worker
  that only starts when a `REDIS_URL` is configured (see
  `server/src/index.ts`). The API itself runs without Redis.

## Project layout

The repository contains two independently installed packages:

```
client/              React 19 + TypeScript + Vite frontend
  src/
    api/              axios-based API clients (auth, resume, review, dashboard, notifications, admin)
    pages/            route pages: landing, auth, dashboard, resume, review, history, notifications, settings, admin
    store/            zustand stores (e.g. the auth store)
    App.tsx           route table plus guest, protected and admin route guards
    main.tsx          app bootstrap (React Query, router, toast notifications)
  index.html          document shell, fonts and metadata
server/               Express 5 + TypeScript backend
  src/
    index.ts          app entry: security and CORS middleware, routes, static client hosting
    routes/           auth, dashboard, resume, review, notification and admin routes
    middleware/       error handler and rate limiting
    workers/          code-review worker (started when REDIS_URL is set)
    prisma/           seed script (src/prisma/seed.ts)
```

Each package has its own `package.json` and `node_modules`, so every install
or script below is run inside `client/` or `server/`, never from the
repository root.

## Setup

Clone your fork and install dependencies in both packages:

```bash
git clone https://github.com/<your-username>/Code-Review-Platform---AURA.git
cd Code-Review-Platform---AURA

cd client && npm install
cd ../server && npm install
```

### Client

The client is a Vite + React 19 + TypeScript app styled with Tailwind CSS 4.
The shared axios instance lives in `client/src/api/` and backs every API
helper (`authApi`, `resumeApi`, `reviewApi`, `dashboardApi`,
`notificationApi`, `adminApi`). Available scripts:

| Command           | What it does                            |
| ----------------- | --------------------------------------- |
| `npm run dev`     | Start the Vite dev server (hot reload)  |
| `npm run build`   | Production build into `client/dist/`    |
| `npm run preview` | Serve the production build locally       |
| `npm run lint`    | Run ESLint over the client sources       |

### Server

The server is the Express 5 + TypeScript API. Available scripts:

| Command                   | What it does                                                |
| ------------------------- | ----------------------------------------------------------- |
| `npm run dev`             | Run `src/index.ts` with ts-node-dev (restarts on changes)    |
| `npm run build`           | Clean `dist/` and compile with `tsc`                         |
| `npm start`               | Run the compiled build (`node dist/index.js`)               |
| `npm run prisma:generate` | Generate the Prisma client                                   |
| `npm run prisma:migrate`  | Create or apply a development migration                      |
| `npm run prisma:studio`   | Browse the database in Prisma Studio                         |
| `npm run prisma:seed`     | Seed the database from `src/prisma/seed.ts`                 |

## Environment variables

The server loads a `.env` file via `dotenv` (see the top of
`server/src/index.ts`). Variables the entry point reads directly:

| Variable              | Purpose                                                             |
| --------------------- | ------------------------------------------------------------------- |
| `PORT`                | HTTP port for the API (defaults to `3000`)                          |
| `CLIENT_URL`          | Allowed CORS origin (defaults to `http://localhost:5173`)           |
| `SERVER_URL`          | Public URL of the API                                               |
| `REDIS_URL`           | Redis connection string; when set, the code-review worker starts    |
| `RENDER_EXTERNAL_URL` | Set by Render in deployment; enables `trust proxy` and URL defaults  |
| `NODE_ENV`            | Environment name reported at startup                                |

The server also reads configuration for the database, authentication, the
Gemini AI integration, email and object storage. To see the exact variables
it uses, search the `server/src` tree for `process.env.` — the README's setup
section walks through the values needed for a working local configuration.

## Database

The server uses Prisma against PostgreSQL. After installing dependencies:

```bash
cd server
npm run prisma:generate   # generate the Prisma client
npm run prisma:migrate    # apply migrations in development mode
npm run prisma:seed       # optional: seed the database
```

`npm run prisma:studio` opens Prisma Studio if you prefer to browse and edit
the data by hand.

## Running the app locally

Run the API and the client in two terminals:

```bash
# terminal 1 — API on http://localhost:3000
cd server
npm run dev

# terminal 2 — Vite dev server on http://localhost:5173
cd client
npm run dev
```

The API's CORS configuration allows `http://localhost:5173` by default, so
the Vite dev server can talk to it out of the box.

You can also run the app the way it is deployed: build the client once, then
let Express serve it. `server/src/index.ts` serves `client/dist` as static
files and falls back to `index.html` for any path outside `/api` and
`/uploads`, so the SPA and the API share a single origin:

```bash
cd client && npm run build
cd ../server && npm run dev        # or: npm run build && npm start
```

## Code style

- **Indentation:** two spaces, in both packages.
- **Quotes:** single quotes everywhere.
- **Semicolons:** the client sources omit them (see `client/src/main.tsx` or
  `client/src/App.tsx`); the server sources use them (see
  `server/src/index.ts`). Follow the style of the file you are editing.
- **Linting:** the client has an ESLint 9 flat config — run `npm run lint`
  inside `client/`. `client/README.md` explains how to extend it with
  type-aware rules. The server has no lint script; `npm run build` (which
  runs `tsc`) is its type check.

When in doubt, match the surrounding code instead of reformatting it, and
keep drive-by reformatting out of functional changes so the real diff stays
visible.

## Verifying your changes

Before opening a pull request, make sure the project still lints and builds:

```bash
# client — lint and production build
cd client
npm run lint
npm run build

# server — type-check and compile
cd ../server
npm run build
```

Pushes and pull requests are checked by the repository's GitHub Actions
workflow (see the **Actions** tab), which builds the project and runs its
checks — keep it green. The README additionally describes the browser smoke
tests used to verify the frontend end to end, with links to the CI runs that
exercise them.

## Submitting a change

1. **Fork** the repository and create a branch from `main`:

   ```bash
   git checkout -b my-change
   ```

2. **Make your change.** Keep it focused — one coherent change per pull
   request is far easier to review than a sweeping rewrite.

3. **Verify** it with the commands in
   [Verifying your changes](#verifying-your-changes).

4. **Commit with a conventional message.** The project history follows
   [Conventional Commits](https://www.conventionalcommits.org/) — `feat:`,
   `fix:`, `docs:`, `test:`, `ci:`, `chore:` — for example:
   `fix: reject empty titles when submitting a code review`.

5. **Push and open a pull request** against `main`. In the description, cover:
   - what changed and why,
   - how you verified it (the commands you ran, plus screenshots for UI
     changes),
   - anything you would like the reviewer to look at closely.

Small, well-described pull requests are reviewed and merged fastest.

## Reporting bugs

Please open a GitHub issue that includes:

- what you expected to happen and what happened instead,
- the steps to reproduce the problem,
- relevant environment details: browser, Node.js version, and any console or
  server errors.

## Licence

By contributing, you agree that your contributions will be licensed under
the repository's MIT licence.
