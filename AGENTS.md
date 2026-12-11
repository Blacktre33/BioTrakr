# BioTrakr

Medical-equipment records for Indian hospitals. What the app stores is
audit evidence (NABH, NHSRC, BMMP), so a change that loses or blurs history
is a bug even when tests pass. `pnpm check` runs the checks CI runs (`pnpm check:db` needs TimescaleDB).

Tests and lints already enforce: route roles (`src/auth/route-access.spec.ts`),
documented settings (`src/config/settings.ts`), schema/migration drift and
database guards (`prisma/tests`), offline web assets, the docs allowlist. The
rest is judgment:

- Every change to stored data happens in `auditedTransaction` and notes an
  `audit()` entry (`src/audit/audit.ts`). Fields with personal details
  (names, phones, emails) go in the history as changed, not with values.
- Scope every query by the caller's `organizationId`; a record from another
  hospital is a 404, never a 403.
- Records that are evidence are corrected by a new record that supersedes
  the old one, never edited or deleted; devices are only soft-deleted.
- Text ward staff typed never leaves the app (SMS, email, webhook): it may
  name a patient. Send the title, place and a link.
- Words on screen are for ward staff and biomed technicians: plain, short,
  no jargon ("Take it out of use", not "Set status QUARANTINED").
- API e2e tests run on the in-memory Prisma stand-in `apps/api/test/device-store.ts`:
  extend it when you touch a new table or query shape.
- Do not write status, progress or summary documents. Put a fact in a test,
  a type, or a comment beside the code.
