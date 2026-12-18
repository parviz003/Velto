# Velto

**A B2B sales and distribution operations platform for distributors.**

Velto is being developed to connect field sales, order processing, inventory, payments, and operational reporting in one workflow. It is designed for distributor teams that need better visibility between sales representatives in the field and the office.

> **Project status:** Active development. The repository contains the API, web application, Telegram Mini App, and shared database package. The product scope below describes the intended workflow; not every capability should be considered production-ready.

## Product focus

- **Field sales:** customers, outlets, assigned sales representatives, visits, and routes.
- **Order operations:** order capture, order status tracking, and partial fulfilment workflows.
- **Inventory:** stock visibility, reservations, and warehouse operations.
- **Finance:** payments, receivables, and customer balance tracking.
- **Management:** operational dashboards, reports, and role-based access.
- **Field access:** a Telegram Mini App intended to reduce friction for sales representatives.
- **Accounting workflow:** integration with 1C is treated as an interoperability layer, not as a replacement for the accounting system.

The current MVP scope and release boundaries are documented in [VELTO-TZ.md](./VELTO-TZ.md).

## Repository architecture

This repository is organized as a pnpm workspace / Turborepo monorepo.

| Path | Responsibility | Main technologies |
| --- | --- | --- |
| `apps/api` | Backend API and business services | NestJS, TypeScript, Prisma, PostgreSQL, Redis, BullMQ |
| `apps/web` | Web workspace for company operations | Next.js, React, TypeScript |
| `apps/miniapp` | Telegram Mini App for field workflows | Next.js, React, TypeScript, Dexie |
| `packages/database` | Shared database schema and access package | Prisma, PostgreSQL |

### High-level architecture

```mermaid
flowchart LR
    Web[Web application] --> API[Backend API]
    MiniApp[Telegram Mini App] --> API
    API --> DB[(PostgreSQL)]
    API --> Queue[(Redis / BullMQ)]
    API --> Storage[(S3-compatible storage)]
```

## Technology stack

- **Language:** TypeScript
- **Backend:** Node.js, NestJS
- **Web applications:** Next.js, React
- **Database:** PostgreSQL, Prisma
- **Background jobs and cache:** Redis, BullMQ
- **Object storage:** S3-compatible storage; MinIO for local development
- **Validation and security:** Zod, class-validator, JWT, Argon2
- **Tooling:** pnpm workspaces, Turborepo, Docker Compose, Vitest

## Local development

### Requirements

- Node.js 22 or later
- pnpm 11.17.0
- Docker with Docker Compose

### Setup

```bash
git clone https://github.com/parviz003/Velto.git
cd Velto

corepack enable
corepack prepare pnpm@11.17.0 --activate
pnpm install

cp .env.example .env
docker compose up -d

pnpm db:generate
pnpm db:migrate
pnpm dev
```

Review `.env.example` and configure the local database, Redis, storage, application URLs, and development secrets before starting the applications. Do not use development credentials or secrets in a production environment.

### Useful commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Start workspace applications in development mode |
| `pnpm build` | Build workspace applications and packages |
| `pnpm lint` | Run lint checks |
| `pnpm typecheck` | Run TypeScript checks |
| `pnpm test` | Run available tests |
| `pnpm db:generate` | Generate the Prisma client |
| `pnpm db:migrate` | Apply local development migrations |
| `pnpm db:seed` | Seed development data |

## Engineering notes

- The monorepo separates the API, company-facing web app, field Mini App, and shared database package.
- The product is designed around distributor workflows rather than trying to replace an existing ERP/accounting system.
- Offline field work, data synchronization, access control, and financial correctness are important design constraints.
- The technical specification distinguishes MVP requirements from later roadmap items.

## Links

- [Repository](https://github.com/parviz003/Velto)
- [Product and technical specification](./VELTO-TZ.md)

---

Maintained by [Parviz Xolikov](https://github.com/parviz003).
