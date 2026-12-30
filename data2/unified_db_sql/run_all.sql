-- =============================================================================
-- run_all.sql
-- FH6 Unified Physics & Car Database — Master Idempotent Execution Runner
-- Owner: Equipe 4 — Auditoria, Paridade & QA (Validation)
-- Usage: psql -v ON_ERROR_STOP=1 -f unified_db_sql/run_all.sql
-- Works from any CWD using relative \ir directives.
-- =============================================================================

\set ON_ERROR_STOP on
\encoding UTF8
SET client_encoding = 'UTF8';

\ir 00_schema_extensions_and_types.sql
\ir 01_seed_raw_sqlite.sql
\ir 02_seed_raw_html.sql
\ir 03_merge_core.sql
\ir 04_seed_physics_metadata_and_notes.sql
\ir 05_physics_functions_and_views.sql
\ir 06_validation_checks.sql
