-- =============================================================================
-- 02_viewer_role.sql
-- Creates a least-privilege read-only role (`fh6_viewer`) for the web UI so that
-- no endpoint or SQL console query can ever mutate, drop, or create objects.
-- Idempotent: Safe for repeated execution.
-- =============================================================================

\set ON_ERROR_STOP on
\encoding UTF8
SET client_encoding = 'UTF8';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fh6_viewer') THEN
        CREATE ROLE fh6_viewer LOGIN PASSWORD 'fh6_viewer_ro' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
    ELSE
        ALTER ROLE fh6_viewer WITH LOGIN PASSWORD 'fh6_viewer_ro' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
    END IF;

    EXECUTE format('GRANT CONNECT ON DATABASE %I TO fh6_viewer', current_database());
END $$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM fh6_viewer;

GRANT USAGE ON SCHEMA core, physics, raw_sqlite, raw_html TO fh6_viewer;
GRANT SELECT ON ALL TABLES IN SCHEMA core, physics, raw_sqlite, raw_html TO fh6_viewer;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA physics TO fh6_viewer;

ALTER DEFAULT PRIVILEGES IN SCHEMA core, physics, raw_sqlite, raw_html
    GRANT SELECT ON TABLES TO fh6_viewer;
