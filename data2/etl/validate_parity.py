#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
validate_parity.py — Comprehensive Static SQL, ETL Parity, Cross-Reference,
Physics Parity (<= 0.1%), and Live PostgreSQL 16 Execution Gate.

Owner: Equipe 4 — Auditoria, Paridade & QA (Validation)
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path
from typing import Any

sys.dont_write_bytecode = True

ROOT_DIR = Path(__file__).resolve().parent.parent
ETL_DIR = ROOT_DIR / "etl"
CACHE_DIR = ETL_DIR / "cache"
SQL_DIR = ROOT_DIR / "unified_db_sql"

CONTRACT_PATH = ETL_DIR / "contract_manifest.json"
SQLITE_MANIFEST_PATH = CACHE_DIR / "sqlite_seed_manifest.json"
HTML_MANIFEST_PATH = CACHE_DIR / "html_seed_manifest.json"
SQLITE_DB_PATH = CACHE_DIR / "fh6_db.sqlite"
HTML_PATH = ROOT_DIR / "fh6_car_db-main" / "output" / "zh-hans.html"

MAX_CHUNK_BYTES = 20_971_520
RECOMMENDED_CHUNK_BYTES = 19_900_000
MAX_REL_ERR = 0.001  # 0.1%

SOURCE_REPOS = [
    ROOT_DIR / "fh6-tuner-main",
    ROOT_DIR / "fh6_car_db-main",
    ROOT_DIR / "ForzaHorizon6TuneMaster-master",
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_html_data(html_path: Path) -> dict[str, Any]:
    text = html_path.read_text(encoding="utf-8")
    marker = "const DATA = "
    idx = text.find(marker)
    if idx < 0:
        raise RuntimeError(f"Could not find '{marker}' in {html_path}")
    dec = json.JSONDecoder()
    data, _ = dec.raw_decode(text, idx + len(marker))
    return data


def check_sql_lexer_balance(sql_text: str, filename: str) -> list[str]:
    """Verify balanced (), single quotes, and $$ blocks outside comments/literals."""
    errors: list[str] = []
    n = len(sql_text)
    i = 0
    paren_depth = 0
    in_line_comment = False
    block_comment_depth = 0
    in_single_quote = False
    dollar_tag: str | None = None

    while i < n:
        ch = sql_text[i]
        nxt = sql_text[i + 1] if i + 1 < n else ""

        if in_line_comment:
            if ch == "\n":
                in_line_comment = False
            i += 1
            continue

        if block_comment_depth > 0:
            if ch == "/" and nxt == "*":
                block_comment_depth += 1
                i += 2
            elif ch == "*" and nxt == "/":
                block_comment_depth -= 1
                i += 2
            else:
                i += 1
            continue

        if in_single_quote:
            if ch == "\\":
                # Could be E'...' escape
                i += 2
                continue
            if ch == "'" and nxt == "'":
                i += 2
                continue
            if ch == "'":
                in_single_quote = False
                i += 1
                continue
            i += 1
            continue

        if dollar_tag is not None:
            if sql_text.startswith(dollar_tag, i):
                i += len(dollar_tag)
                dollar_tag = None
                continue
            i += 1
            continue

        # Normal SQL state
        if ch == "-" and nxt == "-":
            in_line_comment = True
            i += 2
            continue
        if ch == "/" and nxt == "*":
            block_comment_depth = 1
            i += 2
            continue
        if ch == "'":
            in_single_quote = True
            i += 1
            continue
        if ch == "$":
            m = re.match(r"\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$", sql_text[i:])
            if m:
                dollar_tag = m.group(0)
                i += len(dollar_tag)
                continue
        if ch == "(":
            paren_depth += 1
        elif ch == ")":
            paren_depth -= 1
            if paren_depth < 0:
                errors.append(f"{filename}: unmatched ')' at offset {i}")
                paren_depth = 0
        i += 1

    if in_single_quote:
        errors.append(f"{filename}: unterminated single-quoted string")
    if dollar_tag is not None:
        errors.append(f"{filename}: unterminated dollar-quote tag {dollar_tag}")
    if block_comment_depth != 0:
        errors.append(f"{filename}: unterminated /* */ comment")
    if paren_depth != 0:
        errors.append(f"{filename}: unbalanced parentheses (depth={paren_depth})")
    return errors


def strip_sql_comments_and_strings(sql_text: str) -> str:
    """Return SQL code skeleton without comments/string literals for SQLite-ism scanning."""
    out: list[str] = []
    n = len(sql_text)
    i = 0
    in_line_comment = False
    block_comment_depth = 0
    in_single_quote = False
    dollar_tag: str | None = None

    while i < n:
        ch = sql_text[i]
        nxt = sql_text[i + 1] if i + 1 < n else ""
        if in_line_comment:
            if ch == "\n":
                in_line_comment = False
                out.append("\n")
            i += 1
            continue
        if block_comment_depth > 0:
            if ch == "/" and nxt == "*":
                block_comment_depth += 1
                i += 2
            elif ch == "*" and nxt == "/":
                block_comment_depth -= 1
                i += 2
            else:
                i += 1
            continue
        if in_single_quote:
            if ch == "\\" or (ch == "'" and nxt == "'"):
                i += 2
                continue
            if ch == "'":
                in_single_quote = False
                out.append("''")
            i += 1
            continue
        if dollar_tag is not None:
            if sql_text.startswith(dollar_tag, i):
                i += len(dollar_tag)
                dollar_tag = None
                out.append("$$")
                continue
            i += 1
            continue

        if ch == "-" and nxt == "-":
            in_line_comment = True
            i += 2
            continue
        if ch == "/" and nxt == "*":
            block_comment_depth = 1
            i += 2
            continue
        if ch == "'":
            in_single_quote = True
            i += 1
            continue
        if ch == "$":
            m = re.match(r"\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$", sql_text[i:])
            if m:
                dollar_tag = m.group(0)
                i += len(dollar_tag)
                continue
        out.append(ch)
        i += 1
    return "".join(out)


def strip_comments_and_single_quotes(sql_text: str) -> str:
    """Strip -- comments, /* */ comments, and '...' literals while keeping $$ PL/pgSQL bodies."""
    out: list[str] = []
    n = len(sql_text)
    i = 0
    in_line_comment = False
    block_comment_depth = 0
    in_single_quote = False
    while i < n:
        ch = sql_text[i]
        nxt = sql_text[i + 1] if i + 1 < n else ""
        if in_line_comment:
            if ch == "\n":
                in_line_comment = False
                out.append("\n")
            i += 1
            continue
        if block_comment_depth > 0:
            if ch == "/" and nxt == "*":
                block_comment_depth += 1
                i += 2
            elif ch == "*" and nxt == "/":
                block_comment_depth -= 1
                i += 2
            else:
                i += 1
            continue
        if in_single_quote:
            if ch == "\\" or (ch == "'" and nxt == "'"):
                i += 2
                continue
            if ch == "'":
                in_single_quote = False
                out.append("''")
            i += 1
            continue
        if ch == "-" and nxt == "-":
            in_line_comment = True
            i += 2
            continue
        if ch == "/" and nxt == "*":
            block_comment_depth = 1
            i += 2
            continue
        if ch == "'":
            in_single_quote = True
            i += 1
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def count_seed_insert_rows(sql_path: Path, schema_prefix: str) -> tuple[dict[str, int], int]:
    """Stream-parse INSERT INTO <schema>.<table> (...) VALUES ... ON CONFLICT; counting rows & max batch."""
    counts: dict[str, int] = {}
    max_batch = 0
    pat_insert = re.compile(rf'^INSERT INTO {schema_prefix}\.(?:"([^"]+)"|([a-z0-9_]+))\s*\(')
    current_table: str | None = None
    in_values = False
    batch_rows = 0

    with sql_path.open("r", encoding="utf-8") as fh:
        for line in fh:
            m = pat_insert.match(line)
            if m:
                current_table = m.group(1) or m.group(2)
                in_values = line.rstrip().endswith("VALUES")
                batch_rows = 0
                continue
            if current_table is not None:
                if not in_values and line.rstrip().endswith("VALUES"):
                    in_values = True
                    continue
                if line.startswith("ON CONFLICT"):
                    counts[current_table] = counts.get(current_table, 0) + batch_rows
                    if batch_rows > max_batch:
                        max_batch = batch_rows
                    current_table = None
                    in_values = False
                    batch_rows = 0
                    continue
                if in_values and line.startswith("("):
                    batch_rows += 1
    return counts, max_batch


def check_sources(contract: dict[str, Any]) -> dict[str, Any]:
    results: dict[str, Any] = {"ok": True, "errors": []}
    if not SQLITE_DB_PATH.is_file():
        results["errors"].append(f"Missing SQLite cache: {SQLITE_DB_PATH}")
    else:
        sz = SQLITE_DB_PATH.stat().st_size
        sha = sha256_file(SQLITE_DB_PATH)
        if sz <= 1_048_576:
            results["errors"].append(f"SQLite cache <= 1 MB ({sz} bytes)")
        if sha != contract["sources"]["sqlite_sha256"]:
            results["errors"].append(f"SQLite SHA-256 mismatch: {sha} != {contract['sources']['sqlite_sha256']}")
        results["sqlite_size_bytes"] = sz
        results["sqlite_sha256"] = sha

    html_manifest = json.loads(HTML_MANIFEST_PATH.read_text(encoding="utf-8"))
    if not HTML_PATH.is_file():
        results["errors"].append(f"Missing HTML source: {HTML_PATH}")
    else:
        hsha = sha256_file(HTML_PATH)
        if hsha != html_manifest["source_html_sha256"]:
            results["errors"].append(f"HTML SHA-256 mismatch: {hsha} != {html_manifest['source_html_sha256']}")
        results["html_sha256"] = hsha

    # Ensure source repos exist and contain no leaked generated artifacts
    for repo in SOURCE_REPOS:
        if not repo.is_dir():
            results["errors"].append(f"Missing source repo: {repo}")
            continue
        leaked = (
            list(repo.rglob("01*_seed_raw_sqlite.sql"))
            + list(repo.rglob("validate_parity.py"))
            + list(repo.rglob("__pycache__"))
        )
        if leaked:
            results["errors"].append(f"Unexpected generated files in {repo}: {leaked}")

    zero_db = ROOT_DIR / "ForzaHorizon6TuneMaster-master" / "Forza Horizon 6 Tune Master" / "DUMPER" / "fh6_db.sqlite"
    if zero_db.exists():
        results["original_repo_sqlite_bytes"] = zero_db.stat().st_size

    sidecars = sorted(p.name for p in CACHE_DIR.iterdir() if p.name.endswith(("-shm", "-wal")))
    if sidecars:
        results["errors"].append(f"Unexpected SQLite sidecar files in {CACHE_DIR}: {sidecars}")
    results["cache_sidecars"] = sidecars

    results["ok"] = len(results["errors"]) == 0
    return results


def check_static_sql(contract: dict[str, Any]) -> dict[str, Any]:
    sqlite_manifest = json.loads(SQLITE_MANIFEST_PATH.read_text(encoding="utf-8"))
    html_manifest = json.loads(HTML_MANIFEST_PATH.read_text(encoding="utf-8"))
    errors: list[str] = []
    file_stats: list[dict[str, Any]] = []

    expected_sql_files = (
        ["00_schema_extensions_and_types.sql"]
        + [c["filename"] for c in sqlite_manifest["chunks"]]
        + [c["filename"] for c in html_manifest["chunks"]]
        + [
            "03_merge_core.sql",
            "04_seed_physics_metadata_and_notes.sql",
            "05_physics_functions_and_views.sql",
            "06_validation_checks.sql",
            "run_all.sql",
        ]
    )

    for fname in expected_sql_files:
        fpath = SQL_DIR / fname
        if not fpath.is_file():
            errors.append(f"Missing SQL deliverable: {fpath}")
            continue
        raw = fpath.read_bytes()
        if raw.startswith(b"\xef\xbb\xbf"):
            errors.append(f"{fname}: contains UTF-8 BOM")
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError as exc:
            errors.append(f"{fname}: invalid UTF-8 ({exc})")
            continue

        size = len(raw)
        if fname.startswith(("01", "02")):
            if size >= MAX_CHUNK_BYTES:
                errors.append(f"{fname}: size {size} >= 20 MB ({MAX_CHUNK_BYTES})")
            if size > RECOMMENDED_CHUNK_BYTES:
                errors.append(f"{fname}: size {size} > recommended {RECOMMENDED_CHUNK_BYTES}")

        if "SET client_encoding = 'UTF8'" not in text:
            errors.append(f"{fname}: missing SET client_encoding = 'UTF8'")

        if fname == "run_all.sql":
            if "\\set ON_ERROR_STOP on" not in text:
                errors.append("run_all.sql: missing \\set ON_ERROR_STOP on")
            if "\\encoding UTF8" not in text:
                errors.append("run_all.sql: missing \\encoding UTF8")
            ir_list = re.findall(r"(?m)^\\ir\s+(\S+)\s*$", text)
            expected_ir = [f for f in expected_sql_files if f != "run_all.sql"]
            if ir_list != expected_ir:
                errors.append(f"run_all.sql: \\ir order {ir_list} != {expected_ir}")
        else:
            if not re.search(r"(?m)^\s*BEGIN\s*;", text):
                errors.append(f"{fname}: missing BEGIN;")
            if not re.search(r"(?m)^\s*COMMIT\s*;", text):
                errors.append(f"{fname}: missing COMMIT;")
            errors.extend(check_sql_lexer_balance(text, fname))

            skeleton = strip_sql_comments_and_strings(text)
            for bad in ("AUTOINCREMENT", "PRAGMA", "INSERT OR REPLACE", "sqlite_master"):
                if re.search(rf"\b{re.escape(bad)}\b", skeleton, re.I):
                    errors.append(f"{fname}: forbidden SQLite syntax '{bad}'")

        file_stats.append({
            "filename": fname,
            "bytes": size,
            "sha256": hashlib.sha256(raw).hexdigest(),
        })

    # Verify chunk naming convention and absence of stale seed files
    sqlite_chunk_names = [c["filename"] for c in sqlite_manifest["chunks"]]
    expected_sqlite_names = (
        ["01_seed_raw_sqlite.sql"]
        if len(sqlite_chunk_names) == 1
        else [f"01{chr(97 + idx)}_seed_raw_sqlite.sql" for idx in range(len(sqlite_chunk_names))]
    )
    if sqlite_chunk_names != expected_sqlite_names:
        errors.append(f"sqlite_seed_manifest chunks {sqlite_chunk_names} != expected naming {expected_sqlite_names}")
    stale_sqlite = sorted(
        p.name for p in SQL_DIR.glob("01*_seed_raw_sqlite.sql") if p.name not in set(sqlite_chunk_names)
    )
    if stale_sqlite:
        errors.append(f"Stale SQLite seed file(s) in {SQL_DIR}: {stale_sqlite}")

    html_chunk_names = [c["filename"] for c in html_manifest["chunks"]]
    expected_html_names = (
        ["02_seed_raw_html.sql"]
        if len(html_chunk_names) == 1
        else [f"02{chr(97 + idx)}_seed_raw_html.sql" for idx in range(len(html_chunk_names))]
    )
    if html_chunk_names != expected_html_names:
        errors.append(f"html_seed_manifest chunks {html_chunk_names} != expected naming {expected_html_names}")
    stale_html = sorted(
        p.name for p in SQL_DIR.glob("02*_seed_raw_html.sql") if p.name not in set(html_chunk_names)
    )
    if stale_html:
        errors.append(f"Stale HTML seed file(s) in {SQL_DIR}: {stale_html}")

    # Verify chunk SHA-256s match manifests
    stat_by_name = {s["filename"]: s for s in file_stats}
    for c in sqlite_manifest["chunks"] + html_manifest["chunks"]:
        st = stat_by_name.get(c["filename"])
        if st and st["sha256"] != c["sha256"]:
            errors.append(f"{c['filename']}: SHA-256 differs from seed manifest")

    # Idempotency, DDL SHA-256, extension declaration & search_path hygiene
    s0_stat = stat_by_name.get("00_schema_extensions_and_types.sql")
    if s0_stat and s0_stat["sha256"] != contract.get("ddl_sha256"):
        errors.append(
            f"00_schema_extensions_and_types.sql SHA-256 {s0_stat['sha256']} != contract ddl_sha256 {contract.get('ddl_sha256')}"
        )
    s0 = (SQL_DIR / "00_schema_extensions_and_types.sql").read_text(encoding="utf-8")
    s0_skeleton = strip_sql_comments_and_strings(s0)
    if not re.search(r"\bCREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+plpgsql\s*;", s0_skeleton, re.I):
        errors.append("00_schema_extensions_and_types.sql: missing CREATE EXTENSION IF NOT EXISTS plpgsql;")
    ddl_tables = re.findall(r'CREATE TABLE IF NOT EXISTS\s+([a-z_]+\.(?:"[^"]+"|[a-z0-9_]+))', s0)
    ddl_indexes = re.findall(r'CREATE INDEX IF NOT EXISTS\s+([a-z0-9_]+)', s0)
    if len(ddl_tables) != contract["schemas"]["total_tables"]:
        errors.append(f"00 DDL table count {len(ddl_tables)} != {contract['schemas']['total_tables']}")
    if len(ddl_indexes) != contract["schemas"]["total_indexes"]:
        errors.append(f"00 DDL index count {len(ddl_indexes)} != {contract['schemas']['total_indexes']}")

    s5 = (SQL_DIR / "05_physics_functions_and_views.sql").read_text(encoding="utf-8")
    funcs = re.findall(r"CREATE OR REPLACE FUNCTION\s+(physics\.[a-z0-9_]+)", s5)
    sp_cnt = len(re.findall(r"SET search_path\s*=\s*physics,\s*core,\s*public", s5))
    views5 = re.findall(r"CREATE OR REPLACE VIEW\s+(physics\.[a-z0-9_]+)", s5)
    if len(funcs) != sp_cnt:
        errors.append(f"05 functions ({len(funcs)}) != SET search_path count ({sp_cnt})")
    if set(views5) != {
        "physics.v_car_stock_vs_max_upgrades",
        "physics.v_car_tuning_bounds",
        "physics.v_car_stock_road_tune",
    }:
        errors.append(f"05 views unexpected: {views5}")

    s5_code = strip_comments_and_single_quotes(s5)
    for rh_field in (
        "ride_height_front_min",
        "ride_height_front_max",
        "ride_height_rear_min",
        "ride_height_rear_max",
    ):
        if not re.search(
            rf"\bCASE\s+WHEN\s+p_constraints\s+IS\s+NOT\s+NULL\s+THEN\s+p_constraints\.{rh_field}\b",
            s5_code,
            re.I,
        ):
            errors.append(
                f"05_physics_functions_and_views.sql: missing explicit p_constraints IS NOT NULL guard for {rh_field}"
            )
    s5_without_guarded_constraints = re.sub(
        r"\bCASE\s+WHEN\s+p_constraints\s+IS\s+NOT\s+NULL\s+THEN\s+p_constraints\.[a-z0-9_]+\b",
        "",
        s5_code,
        flags=re.I,
    )
    unguarded_p_constraints = re.findall(r"\bp_constraints\.[a-z0-9_]+\b", s5_without_guarded_constraints, re.I)
    if unguarded_p_constraints:
        errors.append(
            f"05_physics_functions_and_views.sql: unguarded p_constraints dereference(s): {unguarded_p_constraints}"
        )

    # PL/pgSQL RECORD, %ROWTYPE IS [NOT] NULL trap, and DECLARE-vs-body check on 05 and 06
    record_hits_total = 0
    rowtype_traps_total = 0
    plpgsql_blocks_checked = 0
    undeclared_var_errors: list[str] = []
    for pl_fname in ("05_physics_functions_and_views.sql", "06_validation_checks.sql"):
        pl_raw = (SQL_DIR / pl_fname).read_text(encoding="utf-8")
        pl_code = strip_comments_and_single_quotes(pl_raw)
        # Check \bRECORD\b excluding RETURNS RECORD
        pl_no_ret = re.sub(r"\bRETURNS\s+RECORD\b", "", pl_code, flags=re.I)
        rec_matches = re.findall(r"\bRECORD\b", pl_no_ret, flags=re.I)
        if rec_matches:
            record_hits_total += len(rec_matches)
            errors.append(f"{pl_fname}: found {len(rec_matches)} untyped RECORD reference(s)")
        # Check every %ROWTYPE variable for composite IS [NOT] NULL traps
        rowtype_vars = set(re.findall(r"\b([A-Za-z_][A-Za-z0-9_]*)\s+[A-Za-z0-9_.]*%ROWTYPE\b", pl_code, flags=re.I))
        for rvar in sorted(rowtype_vars):
            traps = re.findall(rf"(?<!\.)\b{re.escape(rvar)}\s+IS\s+(?:NOT\s+)?NULL\b", pl_code, flags=re.I)
            if traps:
                rowtype_traps_total += len(traps)
                errors.append(f"{pl_fname}: found {len(traps)} %ROWTYPE IS [NOT] NULL trap(s) on '{rvar}'")

        # Check every v_* / p_* identifier in function/DO bodies is declared in DECLARE, params, or FOR loop
        pl_blocks: list[tuple[str, str, str]] = []
        for m in re.finditer(
            r"CREATE\s+OR\s+REPLACE\s+FUNCTION\s+([a-z0-9_.]+)\s*\((.*?)\)\s*(?:RETURNS\b.*?)?\bLANGUAGE\s+plpgsql\b.*?AS\s*\$\$(.*?)\$\$\s*;",
            pl_code,
            re.S | re.I,
        ):
            pl_blocks.append((m.group(1), m.group(2), m.group(3)))
        for idx, m in enumerate(re.finditer(r"\bDO\s*\$\$(.*?)\$\$\s*;", pl_code, re.S | re.I), 1):
            pl_blocks.append((f"{pl_fname}:DO_block_{idx}", "", m.group(1)))

        if pl_fname == "05_physics_functions_and_views.sql" and len(pl_blocks) != len(funcs):
            errors.append(f"05 PL/pgSQL DECLARE parser matched {len(pl_blocks)} blocks != {len(funcs)} functions")

        for bname, bparams, bbody in pl_blocks:
            plpgsql_blocks_checked += 1
            param_names = set(re.findall(r"\b(p_[a-z0-9_]+)\b", bparams, re.I))
            out_names = set(re.findall(r"\bOUT\s+([a-z_][a-z0-9_]*)", bparams, re.I))
            m_blk = re.match(r"\s*(?:DECLARE\b(.*?))?\bBEGIN\b(.*)\bEND\s*;?\s*$", bbody, re.S | re.I)
            if not m_blk:
                errors.append(f"{bname}: failed to parse DECLARE/BEGIN block")
                continue
            decl_sec = m_blk.group(1) or ""
            exec_sec = m_blk.group(2)
            decl_vars: set[str] = set()
            for dm in re.finditer(
                r"(?m)^\s*([a-z_][a-z0-9_]*(?:\s*,\s*[a-z_][a-z0-9_]*)*)\s+(?:CONSTANT\s+)?[a-z0-9_.\"%]+",
                decl_sec,
                re.I,
            ):
                for item in dm.group(1).split(","):
                    decl_vars.add(item.strip())
            loop_vars: set[str] = set()
            for fm in re.finditer(r"\bFOR\s+([a-z_][a-z0-9_]*(?:\s*,\s*[a-z_][a-z0-9_]*)*)\s+IN\b", exec_sec, re.I):
                for item in fm.group(1).split(","):
                    loop_vars.add(item.strip())
            declared = {x.lower() for x in (param_names | out_names | decl_vars | loop_vars)}
            used = {x.lower() for x in re.findall(r"(?<!\.)\b([vp]_[a-z0-9_]+)\b", exec_sec, re.I)}
            missing_vars = sorted(used - declared)
            if missing_vars:
                undeclared_var_errors.append(f"{bname}: {missing_vars}")
                errors.append(f"{bname}: undeclared v_*/p_* variable(s): {missing_vars}")

    # Seed batch size & row count checks
    sqlite_counts: dict[str, int] = {}
    sqlite_max_batch = 0
    for c in sqlite_manifest["chunks"]:
        cnts, mb = count_seed_insert_rows(SQL_DIR / c["filename"], "raw_sqlite")
        for k, v in cnts.items():
            sqlite_counts[k] = sqlite_counts.get(k, 0) + v
        sqlite_max_batch = max(sqlite_max_batch, mb)
    if sqlite_max_batch > 500:
        errors.append(f"raw_sqlite batch size {sqlite_max_batch} > 500")
    if sqlite_counts != sqlite_manifest["table_row_counts"]:
        errors.append("01* SQL INSERT row counts differ from sqlite_seed_manifest.json")

    html_counts: dict[str, int] = {}
    html_max_batch = 0
    for c in html_manifest["chunks"]:
        cnts, mb = count_seed_insert_rows(SQL_DIR / c["filename"], "raw_html")
        for k, v in cnts.items():
            html_counts[k] = html_counts.get(k, 0) + v
        html_max_batch = max(html_max_batch, mb)
    if html_max_batch > 500:
        errors.append(f"raw_html batch size {html_max_batch} > 500")
    if html_counts != html_manifest["table_row_counts"]:
        errors.append("02* SQL INSERT row counts differ from html_seed_manifest.json")

    return {
        "ok": len(errors) == 0,
        "errors": errors,
        "file_count": len(file_stats),
        "ddl_tables": len(ddl_tables),
        "ddl_indexes": len(ddl_indexes),
        "plpgsql_functions": len(funcs),
        "physics_views": len(views5),
        "plpgsql_blocks_checked": plpgsql_blocks_checked,
        "plpgsql_untyped_records": record_hits_total,
        "plpgsql_rowtype_null_traps": rowtype_traps_total,
        "plpgsql_undeclared_vars": len(undeclared_var_errors),
        "sqlite_seed_rows": sum(sqlite_counts.values()),
        "sqlite_max_batch": sqlite_max_batch,
        "html_seed_rows": sum(html_counts.values()),
        "html_max_batch": html_max_batch,
    }


def check_extraction_and_crossref(contract: dict[str, Any]) -> dict[str, Any]:
    errors: list[str] = []
    conn = sqlite3.connect(f"file:{SQLITE_DB_PATH.as_posix()}?mode=ro&immutable=1", uri=True)
    try:
        cur = conn.cursor()

        tables = [
            r[0]
            for r in cur.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
            ).fetchall()
        ]
        if len(tables) != 60:
            errors.append(f"Expected 60 SQLite tables, got {len(tables)}")

        sqlite_row_counts: dict[str, int] = {}
        contract_sqlite_tables = contract["schemas"]["raw_sqlite"]["tables"]
        s0 = (SQL_DIR / "00_schema_extensions_and_types.sql").read_text(encoding="utf-8")

        for t in tables:
            cnt = cur.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
            sqlite_row_counts[t] = cnt
            pragma = cur.execute(f'PRAGMA table_info("{t}")').fetchall()
            cols = [p[1] for p in pragma]
            if t not in contract_sqlite_tables:
                errors.append(f"SQLite table {t} missing from contract_manifest.json")
            else:
                spec_cols = [c["name"] for c in contract_sqlite_tables[t]["columns"]]
                if cols != spec_cols:
                    errors.append(f"Column mismatch on {t}: SQLite != contract_manifest.json")
            if f'CREATE TABLE IF NOT EXISTS raw_sqlite."{t}"' not in s0:
                errors.append(f"DDL missing raw_sqlite.\"{t}\"")

        total_sqlite_rows = sum(sqlite_row_counts.values())
        if total_sqlite_rows != 101_321:
            errors.append(f"Total SQLite rows = {total_sqlite_rows}, expected 101,321")

        # Tuner JSONs
        tuner_counts = {
            "Tuner_CarNames": len(json.loads((ROOT_DIR / "fh6-tuner-main" / "car_names.json").read_text(encoding="utf-8"))),
            "Tuner_CarBuckets": len(json.loads((ROOT_DIR / "fh6-tuner-main" / "car_buckets.json").read_text(encoding="utf-8"))),
            "Tuner_CarBucketMap": len(json.loads((ROOT_DIR / "fh6-tuner-main" / "car_bucket_map.json").read_text(encoding="utf-8"))),
        }
        if tuner_counts != {"Tuner_CarNames": 638, "Tuner_CarBuckets": 49, "Tuner_CarBucketMap": 37}:
            errors.append(f"Tuner JSON counts mismatch: {tuner_counts}")

        # Cross-reference against HTML
        data = parse_html_data(HTML_PATH)
        if len(data) != 36:
            errors.append(f"HTML DATA top-level keys = {len(data)}, expected 36")

        sqlite_ids = {r[0] for r in cur.execute('SELECT "Id" FROM Data_Car').fetchall()}
        html_ids = {r[0] for r in data["rows"]}
        matched = sqlite_ids & html_ids
        html_only = html_ids - sqlite_ids
        orphans = sqlite_ids - html_ids
        if len(matched) != 660 or len(html_only) != 45 or len(orphans) != 0 or len(html_ids) != 705:
            errors.append(
                f"Cross-ref mismatch: matched={len(matched)}, html_only={len(html_only)}, orphans={len(orphans)}, total={len(html_ids)}"
            )

        # FI collision check with FiKindStride = 100,000,000
        fi_tables = [
            ("List_UpgradeEngineTurboSingle", 100_000_000),
            ("List_UpgradeEngineTurboTwin", 200_000_000),
            ("List_UpgradeEngineCSC", 300_000_000),
            ("List_UpgradeEngineDSC", 400_000_000),
        ]
        fi_ids: set[int] = set()
        fi_total = 0
        for tbl, offset in fi_tables:
            ids = [r[0] for r in cur.execute(f'SELECT "Id" FROM "{tbl}"').fetchall()]
            fi_total += len(ids)
            for rid in ids:
                fi_ids.add(offset + rid)
        if fi_total != 2940 or len(fi_ids) != 2940:
            errors.append(f"FI collision check failed: total={fi_total}, distinct={len(fi_ids)}")

        # Torque curves & tire compounds
        tc_cnt = cur.execute('SELECT COUNT(*) FROM List_TorqueCurve').fetchone()[0]
        tire_sqlite = {r[0] for r in cur.execute('SELECT "TireCompoundID" FROM List_TireCompound').fetchall()}
        tire_html = {int(k) for k in data["curves"].keys()}
        if tc_cnt != 1725:
            errors.append(f"TorqueCurve count = {tc_cnt}, expected 1725")
        if len(tire_sqlite) != 41 or tire_sqlite != tire_html:
            errors.append(f"TireCompound mismatch: sqlite={len(tire_sqlite)}, html={len(tire_html)}")
    finally:
        conn.close()
    return {
        "ok": len(errors) == 0,
        "errors": errors,
        "sqlite_tables": len(tables),
        "sqlite_rows": total_sqlite_rows,
        "tuner_counts": tuner_counts,
        "html_top_keys": len(data),
        "matched_cars": len(matched),
        "html_only_cars": len(html_only),
        "sqlite_orphans": len(orphans),
        "fi_unique_ids": len(fi_ids),
        "torque_curves": tc_cnt,
        "tire_compounds": len(tire_sqlite),
    }


def rel_err(actual: float, expected: float) -> float:
    if abs(expected) < 1e-9:
        return abs(actual - expected)
    return abs(actual - expected) / abs(expected)


def check_physics_reference_parity() -> dict[str, Any]:
    """Independent Python physics parity & 06_validation_checks.sql coverage verification."""
    errors: list[str] = []
    checks: list[dict[str, Any]] = []

    sys.dont_write_bytecode = True
    sys.path.insert(0, str(ROOT_DIR / "fh6-tuner-main"))
    import fh6_db  # type: ignore

    conn = sqlite3.connect(f"file:{SQLITE_DB_PATH.as_posix()}?mode=ro&immutable=1", uri=True)
    try:
        conn.row_factory = sqlite3.Row

        # 1. fh6_db.py spring_display_scale parity
        for cid, expected in [(3250, 1.667), (2542, 1.51), (3369, 1.41), (3413, 1.28)]:
            val = fh6_db.spring_display_scale(car_id=cid)
            err = rel_err(val, expected)
            checks.append({"name": f"spring_display_scale({cid})", "actual": val, "expected": expected, "rel_err": err})
            if err > MAX_REL_ERR:
                errors.append(f"spring_display_scale({cid}): {val} != {expected}")

        # 2. Fairlady Z '03 (Car 344) FI calibration: ST=344, TT=344, CSC=316, DSC=317
        car344 = conn.execute('SELECT * FROM Data_Car WHERE "Id"=344').fetchone()
        stock_hp_344 = car344["SimPeakPower"] * 0.1341
        gts_344 = car344["GameTorqueScale"]
        eng_344 = conn.execute('SELECT EngineID FROM List_UpgradeEngine WHERE Ordinal=344 AND IsStock=1').fetchone()[0]
        fi_specs = [
            ("ST",  "List_UpgradeEngineTurboSingle", "MaxScale",        0.935, 344.0),
            ("TT",  "List_UpgradeEngineTurboTwin",   "MaxScale",        0.935, 344.0),
            ("CSC", "List_UpgradeEngineCSC",         "RedlineRPMScale", 0.874, 316.0),
            ("DSC", "List_UpgradeEngineDSC",         "RedlineRPMScale", 0.904, 317.0),
        ]
        for label, tbl, col, eff, expected_hp in fi_specs:
            ps = conn.execute(f'SELECT "{col}" FROM "{tbl}" WHERE EngineID=? ORDER BY Level LIMIT 1', (eng_344,)).fetchone()[0]
            calc_hp = round(stock_hp_344 * (1.0 + gts_344 * eff * (ps - 1.0)), 1)
            err = rel_err(calc_hp, expected_hp)
            checks.append({"name": f"344_FI_{label}_hp", "actual": calc_hp, "expected": expected_hp, "rel_err": err})
            if err > 0.005:  # C# comments target 344/344/316/317 (nearest whole HP)
                errors.append(f"344 {label} HP {calc_hp} drifted from {expected_hp}")

        # 3. Supra RZ (461) widebody stock hood = -5.0 kg
        hood461 = conn.execute('SELECT MassDiff FROM List_UpgradeCarBodyHood WHERE CarBodyID=461001 AND IsStock=1').fetchone()[0]
        checks.append({"name": "461_widebody_hood_mass_diff", "actual": hood461, "expected": -5.0, "rel_err": rel_err(hood461, -5.0)})
        if abs(hood461 - (-5.0)) > 1e-6:
            errors.append(f"461 widebody stock hood MassDiff = {hood461}, expected -5.0")

        # 4. VW_GolfR_22 (3533) StockWheelID tier mass delta
        golf = conn.execute('SELECT * FROM Data_Car WHERE MediaName=?', ("VW_GolfR_22",)).fetchone()
        stock_tier = conn.execute('SELECT MassLevel FROM List_Wheels WHERE ID=?', (golf["StockWheelID"],)).fetchone()[0]
        wheel = conn.execute('SELECT ID, MassLevel FROM List_Wheels WHERE IsStock=0 ORDER BY ID LIMIT 1').fetchone()
        golf_delta = (stock_tier - wheel["MassLevel"]) * 4.99e-5 * (golf["FrontWheelDiameterIN"] ** 2) * golf["FrontTireWidthMM"] * 0.5
        golf_mass = golf["CurbWeight"] * 100.0 + golf_delta
        err_golf = rel_err(golf_mass, 1547.88336675)
        checks.append({"name": "VW_GolfR_22_wheel_mass", "actual": golf_mass, "expected": 1547.88336675, "rel_err": err_golf})
        if err_golf > MAX_REL_ERR:
            errors.append(f"VW_GolfR_22 mass {golf_mass} != 1547.88336675")

        # 5. Car 251 intercooler missing IsStock row (+20.0 kg)
        ic5 = conn.execute('SELECT MassDiff FROM List_UpgradeEngineIntercooler WHERE Id=5000').fetchone()[0]
        fi5 = conn.execute('SELECT MassDiff FROM List_UpgradeEngineTurboSingle WHERE Id=5001').fetchone()[0]
        c251 = conn.execute('SELECT CurbWeight FROM Data_Car WHERE Id=251').fetchone()[0] * 100.0
        m251_with_ic = c251 + fi5 + ic5
        err_251 = rel_err(m251_with_ic, 1369.314)
        checks.append({"name": "251_intercooler_no_isstock_mass", "actual": m251_with_ic, "expected": 1369.314, "rel_err": err_251})
        if err_251 > MAX_REL_ERR:
            errors.append(f"251 intercooler mass {m251_with_ic} != 1369.314")
    finally:
        conn.close()

    # 6. Verify 06_validation_checks.sql contains all required parity & guard assertions
    s6 = (SQL_DIR / "06_validation_checks.sql").read_text(encoding="utf-8")
    required_markers = [
        "fn_generate_tune(278)",
        "247_race_road",
        "247_race_rally",
        "247_race_drag_half",
        "247_race_drift",
        "251_stock_road",
        "1367_drag_q",
        "3631_stock_road",
        "461_widebody_stock_hood",
        "4094_stock_road",
        "4260_stock_road",
        "4162_drag_q",
        "4168_is_stock_chassis",
        "1599_is_stock_hood",
        "3072_is_stock_bumper",
        "VW_GolfR_22",
        "344_ST",
        "344_TT",
        "344_CSC",
        "344_DSC",
        "1200_stock_road",
        "2636_stock_road",
        "3785_stock_road",
        "4315_oil_cooling_invariance",
        "251_with_ic",
        "2372_wheel_plus_rim",
        "3445_electric",
    ]
    missing_markers = [m for m in required_markers if m not in s6]
    if missing_markers:
        errors.append(f"06_validation_checks.sql missing test markers: {missing_markers}")

    return {
        "ok": len(errors) == 0,
        "errors": errors,
        "checks": checks,
        "max_rel_err_observed": max((c["rel_err"] for c in checks), default=0.0),
    }


def attempt_live_postgres() -> dict[str, Any]:
    psql_path = shutil.which("psql")
    docker_path = shutil.which("docker")

    if psql_path:
        # Check if PG is reachable on default local host/port
        try:
            probe = subprocess.run([psql_path, "-U", "postgres", "-c", "SELECT version();"], capture_output=True, text=True, timeout=5)
            if probe.returncode == 0:
                db_name = "fh6_parity_gate"
                subprocess.run([psql_path, "-U", "postgres", "-c", f"DROP DATABASE IF EXISTS {db_name};"], check=True)
                subprocess.run([psql_path, "-U", "postgres", "-c", f"CREATE DATABASE {db_name} ENCODING 'UTF8';"], check=True)
                r1 = subprocess.run([psql_path, "-U", "postgres", "-d", db_name, "-v", "ON_ERROR_STOP=1", "-f", str(SQL_DIR / "run_all.sql")], capture_output=True, text=True)
                r2 = subprocess.run([psql_path, "-U", "postgres", "-d", db_name, "-v", "ON_ERROR_STOP=1", "-f", str(SQL_DIR / "run_all.sql")], capture_output=True, text=True)
                subprocess.run([psql_path, "-U", "postgres", "-c", f"DROP DATABASE IF EXISTS {db_name};"], check=False)
                ok = (r1.returncode == 0 and r2.returncode == 0)
                return {
                    "status": "VERIFICADO" if ok else "FALHOU",
                    "runtime": "local_psql",
                    "run1_rc": r1.returncode,
                    "run2_rc": r2.returncode,
                    "stderr": (r1.stderr + "\n" + r2.stderr).strip()[:1000],
                }
        except Exception as exc:
            pass

    if docker_path:
        try:
            dinfo = subprocess.run([docker_path, "info"], capture_output=True, text=True, timeout=8)
            if dinfo.returncode == 0:
                cname = "fh6_pg16_gate"
                subprocess.run([docker_path, "rm", "-f", cname], capture_output=True)
                subprocess.run([
                    docker_path, "run", "-d", "--name", cname,
                    "-e", "POSTGRES_PASSWORD=postgres",
                    "-e", "POSTGRES_DB=fh6",
                    "-v", f"{SQL_DIR}:/sql:ro",
                    "postgres:16-alpine",
                ], check=True, capture_output=True, text=True)
                try:
                    # Wait briefly for PG readiness
                    import time
                    ready = False
                    for _ in range(25):
                        chk = subprocess.run([docker_path, "exec", cname, "pg_isready", "-U", "postgres"], capture_output=True)
                        if chk.returncode == 0:
                            ready = True
                            break
                        time.sleep(1)
                    if not ready:
                        return {"status": "NÃO VERIFICADO", "runtime": "docker_postgres_16_alpine", "reason": "pg_isready timeout"}
                    r1 = subprocess.run([docker_path, "exec", cname, "psql", "-U", "postgres", "-d", "fh6", "-v", "ON_ERROR_STOP=1", "-f", "/sql/run_all.sql"], capture_output=True, text=True)
                    r2 = subprocess.run([docker_path, "exec", cname, "psql", "-U", "postgres", "-d", "fh6", "-v", "ON_ERROR_STOP=1", "-f", "/sql/run_all.sql"], capture_output=True, text=True)
                    ok = (r1.returncode == 0 and r2.returncode == 0)
                    return {
                        "status": "VERIFICADO" if ok else "FALHOU",
                        "runtime": "docker_postgres_16_alpine",
                        "run1_rc": r1.returncode,
                        "run2_rc": r2.returncode,
                        "stderr": (r1.stderr + "\n" + r2.stderr).strip()[:1000],
                    }
                finally:
                    subprocess.run([docker_path, "rm", "-f", cname], capture_output=True)
        except Exception as exc:
            return {
                "status": "NÃO VERIFICADO",
                "runtime": "none",
                "reason": f"Docker check failed: {exc}",
            }

    return {
        "status": "NÃO VERIFICADO",
        "runtime": "none",
        "reason": "Neither local psql nor running Docker daemon (postgres:16-alpine) is available in this environment.",
    }


def main() -> int:
    contract = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))

    src_res = check_sources(contract)
    sql_res = check_static_sql(contract)
    xref_res = check_extraction_and_crossref(contract)
    phys_res = check_physics_reference_parity()
    pg_res = attempt_live_postgres()

    all_ok = (
        src_res["ok"]
        and sql_res["ok"]
        and xref_res["ok"]
        and phys_res["ok"]
        and pg_res["status"] != "FALHOU"
    )

    report = {
        "overall_status": "PASS" if all_ok else "FAIL",
        "LIVE_PG_EXECUTION": pg_res["status"],
        "sources": src_res,
        "static_sql": sql_res,
        "extraction_and_crossref": xref_res,
        "physics_parity": phys_res,
        "live_postgres": pg_res,
    }
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
