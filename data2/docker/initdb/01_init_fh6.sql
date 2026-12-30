-- =============================================================================
-- 01_init_fh6.sql
-- Automatic initialization hook for postgres:16-alpine (/docker-entrypoint-initdb.d)
-- Executes the idempotent FH6 Unified Database bundle (/unified_db_sql/run_all.sql).
-- =============================================================================

\set ON_ERROR_STOP on
\encoding UTF8
SET client_encoding = 'UTF8';

\cd /unified_db_sql
\i run_all.sql
