# Velto

Sales & distribution management platform for Uzbekistan distributors — full spec in
[`VELTO-TZ.md`](./VELTO-TZ.md). This repo is the v1.0 MVP build, started from scratch
(it does **not** share code or history with any other Velto project).

## Stack

Turborepo + pnpm monorepo · NestJS 10 API · Next.js 15 web · PostgreSQL 16 (RLS) ·
Prisma · Redis · BullMQ · Tailwind + shadcn/ui · next-intl (uz/ru/en).

## Repo layout

```
apps/
  api/            NestJS backend
  web/            Next.js web app (owner/office/warehouse/cashier/accountant UI)
packages/
  database/       Prisma schema, migrations, tenant-context client, seed
```

`apps/miniapp` (Telegram Mini App, sales agents) and `apps/worker` (BullMQ) land
alongside the sales/field modules — not created yet, see Status below.

## Setup

Prereqs: Node 22+, pnpm, and either Docker (`docker-compose up -d`) or a local
PostgreSQL 16+ and Redis.

```bash
pnpm install
cp .env.example .env

# One-time, per database — must be run by a Postgres superuser, not the app
# role. Creates the BYPASSRLS `velto_system` role used only for login-by-phone
# and cross-tenant background jobs (see the file for why).
psql "$DATABASE_URL" -f packages/database/scripts/provision-roles.sql

pnpm db:migrate    # prisma migrate dev
pnpm db:seed       # demo tenant "Demo Distribution" — refuses to run if NODE_ENV=production

pnpm dev           # turbo run dev (all apps)
```

`apps/api` reads `API_PORT` (default 3001), `apps/web` reads `WEB_PORT` (default
3000) — override in `.env` if those collide with something else already running
on your machine.

## Tenant isolation (read before touching the schema)

Every tenant-scoped table has Postgres RLS **and** `FORCE ROW LEVEL SECURITY`
(migration `20260730161500_rls_and_audit_lock`), so even the owning DB role is
subject to it. All application code must go through
`withTenant(companyId, fn)` (`packages/database/src/client.ts`) — it opens a
transaction and does `SET LOCAL app.current_company_id` via `set_config`,
which is what makes the RLS policies pass. A bare `prisma.customer.findMany()`
outside of that will return nothing (or occasionally throw — see the comment
in `tenant-isolation.test.ts`), never another tenant's rows.

Adding a new tenant-scoped table requires: the `companyId` column (or a
subquery policy against its parent, for line-item/join tables — see the
migration for examples of both), an RLS policy in a new migration, and a case
added to `packages/database/src/__tests__/tenant-isolation.test.ts`. This is
non-negotiable per VELTO-TZ.md 6.10 / SEC-001..005.

## Status

Built so far (Sprint Week 1 scope, VELTO-TZ.md 11.3):

- [x] Monorepo skeleton, Prisma schema (section 6, full), migrations, RLS +
      audit append-only trigger, seed (11.5), cross-tenant isolation tests, CI
- [x] `apps/api`: boots, config validation, tenant-context plumbing, global
      exception filter (7.1 trilingual error contract), `/health`
- [x] `apps/web`: Next.js + Tailwind + shadcn/ui primitives + next-intl
      (uz/ru/en) foundation — no feature screens yet (see below)

Not built yet (next sprints, same doc): auth (`/auth/login`, JWT, RBAC guards
— Week 2), the actual `/login` → `/` → module screens in 9.2 (each ships with
full UI states once its backend exists — 9.1 forbids UI-only stubs), catalog/
customer/stock/sales/finance modules (Weeks 3–7), the Telegram Mini App
(Week 8), offline sync (Week 9), dashboard/reports/1C export (Week 10).
# VeltoAi
