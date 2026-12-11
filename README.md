# BioTrakr: medical equipment management for hospitals

A register of a hospital's medical devices and everything done to them
(PM, calibration, electrical safety tests, repairs, contracts, training,
condemnation), kept as the evidence NABH, NHSRC and the BMMP ask for in
Indian hospitals. Ward staff scan a device's QR label to see if it is safe
to use and report problems; biomed works the queue; auditors print the
registers. Device feeds (`/api/v1/ingest/*`) are stored but not shown yet,
and `apps/ml-service` is an unused experiment.

**Installing at a hospital:** [docs/DEPLOY-ONPREM.md](./docs/DEPLOY-ONPREM.md).

## Development

```bash
pnpm install
cp .env.example apps/api/.env
docker-compose up -d                 # TimescaleDB on :5433, with biotrakr_shadow
pnpm --filter @biotrakr/api db:migrate
pnpm --filter @biotrakr/api prisma:seed
pnpm dev                             # web :3000, API :3001 (Swagger at /api/docs)
```

Sign in with `admin@demo.hospital.com` / `Admin123!` (seed data, development only).

| Where | What |
|---|---|
| `apps/api` | NestJS + Prisma. Settings: `src/config/settings.ts`. Roles: `src/auth/roles.ts`. |
| `apps/api/prisma` | Schema, migrations, SQL tests ([README](./apps/api/prisma/README.md)). |
| `apps/web` | Next.js app. |
| `deploy/` | The hospital install (Docker Compose, Caddy, backups). |

## Checks

CI runs these; run the ones for what you changed.

```bash
pnpm --filter @biotrakr/api exec tsc --noEmit -p tsconfig.build.json
pnpm --filter @biotrakr/api exec eslint "{src,test}/**/*.ts"
pnpm --filter @biotrakr/api test && pnpm --filter @biotrakr/api test:e2e
pnpm --filter @biotrakr/api db:drift && pnpm --filter @biotrakr/api db:test   # need TimescaleDB
pnpm --filter @biotrakr/web typecheck && pnpm --filter @biotrakr/web test
node scripts/check-docs.mjs
```

Proprietary. All rights reserved.
