-- Database rules that must survive every migration. CI runs this after the
-- migrations, next to audit-chain.sql. Everything runs in a transaction
-- that is rolled back. Run with: psql -v ON_ERROR_STOP=1 -f invariants.sql
BEGIN;

DO $$
DECLARE
  t RECORD;
  n INT;
  got TEXT;
BEGIN
  -- Records that are evidence for NABH/NHSRC audits are written once.
  -- `full`: no UPDATE, DELETE or TRUNCATE. `keep`: no DELETE or TRUNCATE
  -- (a condemnation or training session is corrected, never removed).
  FOR t IN SELECT * FROM (VALUES
    ('audit_events', 'full'),
    ('calibration_records', 'full'),
    ('safety_test_records', 'full'),
    ('documents', 'full'),
    ('document_withdrawals', 'full'),
    ('pm_checklist_records', 'full'),
    ('condemnations', 'keep'),
    ('training_sessions', 'keep')
  ) AS v(tbl, mode) LOOP
    -- tgtype bits: 1 row, 2 before, 8 delete, 16 update, 32 truncate.
    SELECT count(*) INTO n FROM pg_trigger
    WHERE tgrelid = t.tbl::regclass AND tgenabled <> 'D' AND NOT tgisinternal
      AND tgtype & 3 = 3 AND tgtype & 8 = 8
      AND (t.mode = 'keep' OR tgtype & 16 = 16);
    IF n = 0 THEN
      RAISE EXCEPTION '% has lost its trigger refusing %', t.tbl,
        CASE t.mode WHEN 'full' THEN 'UPDATE and DELETE' ELSE 'DELETE' END;
    END IF;

    -- The TRUNCATE guard is per statement, so it fires on an empty table.
    got := NULL;
    BEGIN
      EXECUTE format('TRUNCATE %I CASCADE', t.tbl);
    EXCEPTION WHEN OTHERS THEN
      got := SQLERRM;
    END;
    IF got IS NULL OR got NOT LIKE '%' || t.tbl || '%' THEN
      RAISE EXCEPTION 'TRUNCATE % was not refused by its own guard (%)', t.tbl, got;
    END IF;
  END LOOP;

  -- Device history is compliance evidence: devices are soft-deleted
  -- (deletedAt) and nothing that refers to one may be deleted with it.
  -- Only the two links listed here may cascade or clear.
  SELECT string_agg(format('%s.%s (%s)', conrelid::regclass, conname, confdeltype), ', ')
    INTO got
  FROM pg_constraint
  WHERE contype = 'f' AND confrelid = 'assets'::regclass AND confdeltype <> 'r'
    AND (conrelid::regclass::text, confdeltype::text) NOT IN (
      ('asset_relationships', 'c'),
      ('telemetry_ingest_events', 'n'));
  IF got IS NOT NULL THEN
    RAISE EXCEPTION 'Foreign keys to assets must be ON DELETE RESTRICT: %', got;
  END IF;

  -- Device history stays until the hospital decides how long to keep it.
  SELECT count(*) INTO n FROM timescaledb_information.jobs
  WHERE proc_name = 'policy_retention';
  IF n <> 0 THEN
    RAISE EXCEPTION 'A retention policy deletes device history (% jobs)', n;
  END IF;

  -- The time-series tables, by name.
  SELECT string_agg(hypertable_name::text, ',' ORDER BY hypertable_name) INTO got
  FROM timescaledb_information.hypertables WHERE hypertable_schema = 'public';
  IF got IS DISTINCT FROM 'asset_telemetry,error_events,iot_sensor_readings,location_history,maintenance_events,predictive_scores_history,usage_logs' THEN
    RAISE EXCEPTION 'Unexpected hypertables: %', got;
  END IF;

  -- A hypertable's primary key holds its time column (TimescaleDB refuses
  -- unique keys without it, so Prisma's @@id must list it too).
  SELECT string_agg(d.hypertable_name || '.' || d.column_name, ', ') INTO got
  FROM timescaledb_information.dimensions d
  WHERE d.hypertable_schema = 'public' AND d.dimension_type = 'Time'
    AND NOT EXISTS (
      SELECT 1 FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
      WHERE c.conrelid = format('public.%I', d.hypertable_name)::regclass
        AND c.contype = 'p' AND a.attname = d.column_name);
  IF got IS NOT NULL THEN
    RAISE EXCEPTION 'Hypertable primary key without its time column: %', got;
  END IF;
END $$;

\echo 'Database invariants passed'
ROLLBACK;
