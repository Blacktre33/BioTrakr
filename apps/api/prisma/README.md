# Database schema and migrations

`schema.prisma` is the source of truth. After changing it, add a migration
folder (`pnpm prisma:migrate --name <change>`, or write the SQL from
`prisma migrate diff`); `pnpm db:drift` fails until they agree. `pnpm db:test`
runs `tests/*.sql` on a migrated database. CI runs all of this on TimescaleDB.

Rules no check catches:

- Hypertables: `create_default_indexes => FALSE`, and the model's `@@id`
  includes the time column. Declare indexes with `@@index`, not in raw SQL.
- Change foreign keys on a hypertable before enabling compression on it.
- A new table of evidence records (written once, corrected by a new record)
  gets the `forbid_record_change()` triggers and a line in `tests/invariants.sql`.
- Retention policies stay off until the hospital decides how long to keep
  device history; `tests/invariants.sql` fails if one appears.
