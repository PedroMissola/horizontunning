#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
extract_sqlite.py — Streaming ETL from fh6_db.sqlite + fh6-tuner-main JSONs
into PostgreSQL 16+ idempotent seed chunks (unified_db_sql/01*_seed_raw_sqlite.sql).

Owner: Equipe 1 — Data ETL
Contract: etl/contract_manifest.json & unified_db_sql/00_schema_extensions_and_types.sql
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import sqlite3
import subprocess
import sys
from pathlib import Path
from typing import Any, Iterable, Sequence

ROOT_DIR = Path(__file__).resolve().parent.parent
ETL_DIR = ROOT_DIR / "etl"
CACHE_DIR = ETL_DIR / "cache"
SQL_DIR = ROOT_DIR / "unified_db_sql"
MANIFEST_CONTRACT = ETL_DIR / "contract_manifest.json"

DEFAULT_DB_PATH = CACHE_DIR / "fh6_db.sqlite"
DOWNLOAD_SCRIPT = ROOT_DIR / "fh6-tuner-main" / "download_db.py"
OUT_MANIFEST = CACHE_DIR / "sqlite_seed_manifest.json"

CHUNK_LIMIT_BYTES = 19_900_000  # Safety margin strictly < 20 MB (20,971,520 bytes)
BATCH_SIZE = 500
MIN_DB_BYTES = 1_048_576  # > 1 MB

CHUNK_HEADER = "SET client_encoding = 'UTF8';\nBEGIN;\n\n"
CHUNK_FOOTER = "\nCOMMIT;\n"


def pg_quote_ident(ident: str) -> str:
    return '"' + ident.replace('"', '""') + '"'


def pg_quote_str(s: str) -> str:
    if "\x00" in s:
        raise ValueError("PostgreSQL TEXT cannot contain NUL (0x00) byte")
    needs_escape = "\\" in s or any(ord(ch) < 0x20 or ord(ch) == 0x7F for ch in s)
    if not needs_escape:
        return "'" + s.replace("'", "''") + "'"
    out: list[str] = ["E'"]
    for ch in s:
        o = ord(ch)
        if ch == "\\":
            out.append("\\\\")
        elif ch == "'":
            out.append("''")
        elif ch == "\n":
            out.append("\\n")
        elif ch == "\r":
            out.append("\\r")
        elif ch == "\t":
            out.append("\\t")
        elif o < 0x20 or o == 0x7F:
            out.append(f"\\x{o:02x}")
        else:
            out.append(ch)
    out.append("'")
    return "".join(out)


def pg_literal(val: Any, target_type: str | None = None) -> str:
    if val is None:
        return "NULL"
    if isinstance(val, bool) or (target_type == "BOOLEAN" and isinstance(val, int)):
        return "TRUE" if bool(val) else "FALSE"
    if isinstance(val, int):
        return str(val)
    if isinstance(val, float):
        if math.isnan(val):
            return "'NaN'::double precision"
        if math.isinf(val):
            return "'Infinity'::double precision" if val > 0 else "'-Infinity'::double precision"
        return repr(val)
    if isinstance(val, bytes):
        return "'\\x" + val.hex() + "'::bytea"
    if isinstance(val, str):
        return pg_quote_str(val)
    raise TypeError(f"Unsupported SQLite value type: {type(val).__name__}")


def pg_text_array(items: Sequence[str]) -> str:
    if not items:
        return "ARRAY[]::TEXT[]"
    return "ARRAY[" + ",".join(pg_quote_str(str(x)) for x in items) + "]::TEXT[]"


class SqlChunkWriter:
    """Writes 01_seed_raw_sqlite.sql if <= limit, or splits cleanly into 01a_, 01b_, ..."""

    def __init__(self, out_dir: Path, max_bytes: int = CHUNK_LIMIT_BYTES) -> None:
        self.out_dir = out_dir
        self.max_bytes = max_bytes
        self.chunks: list[dict[str, Any]] = []
        self._chunk_paths: list[Path] = []
        self._fh = None
        self._current_path: Path | None = None
        self._current_bytes = 0
        self._footer_bytes = len(CHUNK_FOOTER.encode("utf-8"))
        self._clean_stale()

    def _clean_stale(self) -> None:
        self.out_dir.mkdir(parents=True, exist_ok=True)
        for p in self.out_dir.glob("01*_seed_raw_sqlite.sql"):
            p.unlink()

    @staticmethod
    def _suffix(idx: int) -> str:
        # 0 -> a, 1 -> b, ..., 25 -> z, 26 -> aa, ...
        chars: list[str] = []
        n = idx
        while True:
            chars.append(chr(ord("a") + (n % 26)))
            n = n // 26 - 1
            if n < 0:
                break
        return "".join(reversed(chars))

    def _open_next(self) -> None:
        if len(self._chunk_paths) == 0:
            path = self.out_dir / "01_seed_raw_sqlite.sql"
        else:
            if len(self._chunk_paths) == 1:
                # Rename single file 01_seed_raw_sqlite.sql -> 01a_seed_raw_sqlite.sql
                first_old = self._chunk_paths[0]
                first_new = self.out_dir / "01a_seed_raw_sqlite.sql"
                first_old.rename(first_new)
                self._chunk_paths[0] = first_new
                self.chunks[0]["filename"] = first_new.name
                self.chunks[0]["path"] = str(first_new)
            suffix = self._suffix(len(self._chunk_paths))
            path = self.out_dir / f"01{suffix}_seed_raw_sqlite.sql"

        fh = path.open("w", encoding="utf-8", newline="\n")
        header_bytes = CHUNK_HEADER.encode("utf-8")
        fh.write(CHUNK_HEADER)
        self._fh = fh
        self._current_path = path
        self._chunk_paths.append(path)
        self._current_bytes = len(header_bytes)

    def _close_current(self) -> None:
        if self._fh is None or self._current_path is None:
            return
        self._fh.write(CHUNK_FOOTER)
        self._fh.close()
        path = self._current_path
        self._fh = None
        self._current_path = None
        self._current_bytes = 0
        raw = path.read_bytes()
        if len(raw) > self.max_bytes:
            raise RuntimeError(f"Chunk {path.name} exceeded limit: {len(raw)} > {self.max_bytes}")
        self.chunks.append({
            "filename": path.name,
            "path": str(path),
            "bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
        })

    def write_statement(self, stmt: str) -> None:
        if not stmt.endswith("\n"):
            stmt = stmt + "\n"
        stmt_bytes = len(stmt.encode("utf-8"))
        if self._fh is None:
            self._open_next()
        header_bytes = len(CHUNK_HEADER.encode("utf-8"))
        if stmt_bytes + header_bytes + self._footer_bytes > self.max_bytes:
            raise RuntimeError(f"Single SQL statement ({stmt_bytes} bytes) exceeds max chunk limit")
        if self._current_bytes + stmt_bytes + self._footer_bytes > self.max_bytes:
            self._close_current()
            self._open_next()
        assert self._fh is not None
        self._fh.write(stmt)
        self._current_bytes += stmt_bytes

    def close(self) -> list[dict[str, Any]]:
        self._close_current()
        return self.chunks


def ensure_sqlite_db(db_path: Path) -> None:
    if not db_path.exists() or db_path.stat().st_size <= MIN_DB_BYTES:
        db_path.parent.mkdir(parents=True, exist_ok=True)
        if not DOWNLOAD_SCRIPT.is_file():
            raise FileNotFoundError(f"Download script missing: {DOWNLOAD_SCRIPT}")
        print(f"Downloading fh6_db.sqlite via {DOWNLOAD_SCRIPT} -> {db_path}")
        subprocess.run([sys.executable, str(DOWNLOAD_SCRIPT), str(db_path)], check=True)
    size = db_path.stat().st_size
    if size <= MIN_DB_BYTES:
        raise RuntimeError(f"fh6_db.sqlite too small ({size} bytes <= {MIN_DB_BYTES})")


def build_insert_sql(
    schema: str,
    table: str,
    col_names: Sequence[str],
    pk_cols: Sequence[str],
    value_tuples: Sequence[str],
) -> str:
    q_cols = ", ".join(pg_quote_ident(c) for c in col_names)
    q_pks = ", ".join(pg_quote_ident(c) for c in pk_cols)
    non_pk = [c for c in col_names if c not in pk_cols]
    if non_pk:
        set_clause = ", ".join(
            f"{pg_quote_ident(c)} = EXCLUDED.{pg_quote_ident(c)}" for c in non_pk
        )
        conflict = f"ON CONFLICT ({q_pks}) DO UPDATE SET {set_clause}"
    else:
        conflict = f"ON CONFLICT ({q_pks}) DO NOTHING"
    values_block = ",\n".join(value_tuples)
    return (
        f"INSERT INTO {schema}.{pg_quote_ident(table)} ({q_cols}) VALUES\n"
        f"{values_block}\n"
        f"{conflict};\n"
    )


def extract_sqlite_tables(
    db_path: Path,
    contract: dict[str, Any],
    writer: SqlChunkWriter,
) -> dict[str, int]:
    uri = f"file:{db_path.as_posix()}?mode=ro&immutable=1"
    conn = sqlite3.connect(uri, uri=True)
    try:
        cur = conn.cursor()

        tables = [
            r[0]
            for r in cur.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
            ).fetchall()
        ]
        expected_count = contract["sources"]["sqlite_table_count"]
        if len(tables) != expected_count:
            raise RuntimeError(f"Expected {expected_count} SQLite tables, found {len(tables)}")

        contract_tables = contract["schemas"]["raw_sqlite"]["tables"]
        row_counts: dict[str, int] = {}

        for tname in tables:
            if tname not in contract_tables:
                raise RuntimeError(f"Table {tname} missing from contract_manifest.json")
            spec = contract_tables[tname]
            pragma = cur.execute(f'PRAGMA table_info("{tname}")').fetchall()
            col_names = [p[1] for p in pragma]
            pk_cols = [p[1] for p in sorted([p for p in pragma if p[5] > 0], key=lambda x: x[5])]
            if not pk_cols:
                raise RuntimeError(f"Table {tname} has no explicit primary key")
            spec_cols = [c["name"] for c in spec["columns"]]
            if col_names != spec_cols or pk_cols != spec["primary_key"]:
                raise RuntimeError(f"Schema mismatch on table {tname} vs contract_manifest.json")

            order_clause = ", ".join(f"{pg_quote_ident(pk)} ASC" for pk in pk_cols)
            select_cols = ", ".join(pg_quote_ident(c) for c in col_names)
            data_cur = conn.cursor()
            data_cur.execute(f'SELECT {select_cols} FROM "{tname}" ORDER BY {order_clause}')

            t_rows = 0
            while True:
                batch = data_cur.fetchmany(BATCH_SIZE)
                if not batch:
                    break
                tuples = [
                    "(" + ", ".join(pg_literal(v) for v in row) + ")"
                    for row in batch
                ]
                sql = build_insert_sql("raw_sqlite", tname, col_names, pk_cols, tuples)
                writer.write_statement(sql)
                t_rows += len(batch)

            row_counts[tname] = t_rows

        return row_counts
    finally:
        conn.close()


def extract_tuner_jsons(
    contract: dict[str, Any],
    writer: SqlChunkWriter,
) -> dict[str, int]:
    tuner_cfg = contract["sources"]["tuner_json"]
    counts: dict[str, int] = {}

    # 1. Tuner_CarNames
    cn_path = Path(tuner_cfg["car_names"]["path"])
    car_names: dict[str, str] = json.loads(cn_path.read_text(encoding="utf-8"))
    cn_items = sorted(car_names.items(), key=lambda kv: kv[0])
    for i in range(0, len(cn_items), BATCH_SIZE):
        batch = cn_items[i : i + BATCH_SIZE]
        tuples = [f"({pg_quote_str(k)}, {pg_quote_str(v)})" for k, v in batch]
        writer.write_statement(
            build_insert_sql(
                "raw_sqlite",
                "Tuner_CarNames",
                ["media_name", "display_name"],
                ["media_name"],
                tuples,
            )
        )
    counts["Tuner_CarNames"] = len(cn_items)

    # 2. Tuner_CarBuckets
    cb_path = Path(tuner_cfg["car_buckets"]["path"])
    car_buckets: list[dict[str, Any]] = json.loads(cb_path.read_text(encoding="utf-8"))
    car_buckets_sorted = sorted(car_buckets, key=lambda b: int(b["id"]))
    for i in range(0, len(car_buckets_sorted), BATCH_SIZE):
        batch = car_buckets_sorted[i : i + BATCH_SIZE]
        tuples = [
            "("
            + ", ".join([
                pg_literal(int(b["id"])),
                pg_quote_str(str(b["hash"])),
                pg_quote_str(str(b["name"])),
                pg_literal(float(b["wheelbase"])),
                pg_literal(float(b["front_track"])),
                pg_literal(float(b["rear_track"])),
                pg_literal(bool(b["hidden"]), "BOOLEAN"),
            ])
            + ")"
            for b in batch
        ]
        writer.write_statement(
            build_insert_sql(
                "raw_sqlite",
                "Tuner_CarBuckets",
                ["id", "hash", "name", "wheelbase", "front_track", "rear_track", "hidden"],
                ["id"],
                tuples,
            )
        )
    counts["Tuner_CarBuckets"] = len(car_buckets_sorted)

    # 3. Tuner_CarBucketMap
    cbm_path = Path(tuner_cfg["car_bucket_map"]["path"])
    car_bucket_map: dict[str, list[str]] = json.loads(cbm_path.read_text(encoding="utf-8"))
    cbm_items = sorted(car_bucket_map.items(), key=lambda kv: int(kv[0]))
    for i in range(0, len(cbm_items), BATCH_SIZE):
        batch = cbm_items[i : i + BATCH_SIZE]
        tuples = [
            f"({int(cid)}, {pg_text_array(bnames)})"
            for cid, bnames in batch
        ]
        writer.write_statement(
            build_insert_sql(
                "raw_sqlite",
                "Tuner_CarBucketMap",
                ["car_id", "bucket_names"],
                ["car_id"],
                tuples,
            )
        )
    counts["Tuner_CarBucketMap"] = len(cbm_items)

    return counts


def main() -> int:
    contract = json.loads(MANIFEST_CONTRACT.read_text(encoding="utf-8"))
    db_path = Path(contract["sources"]["sqlite_path"])
    if not db_path.exists():
        db_path = DEFAULT_DB_PATH
    ensure_sqlite_db(db_path)

    writer = SqlChunkWriter(SQL_DIR, max_bytes=CHUNK_LIMIT_BYTES)
    try:
        sqlite_counts = extract_sqlite_tables(db_path, contract, writer)
        tuner_counts = extract_tuner_jsons(contract, writer)
    finally:
        chunks = writer.close()

    sqlite_total_rows = sum(sqlite_counts.values())
    tuner_total_rows = sum(tuner_counts.values())

    expected_sqlite_rows = contract["sources"]["sqlite_total_rows"]
    if sqlite_total_rows != expected_sqlite_rows:
        raise RuntimeError(
            f"SQLite row count mismatch: got {sqlite_total_rows}, expected {expected_sqlite_rows}"
        )
    if tuner_counts["Tuner_CarNames"] != contract["sources"]["tuner_json"]["car_names"]["expected_rows"]:
        raise RuntimeError("Tuner_CarNames row count mismatch")
    if tuner_counts["Tuner_CarBuckets"] != contract["sources"]["tuner_json"]["car_buckets"]["expected_rows"]:
        raise RuntimeError("Tuner_CarBuckets row count mismatch")
    if tuner_counts["Tuner_CarBucketMap"] != contract["sources"]["tuner_json"]["car_bucket_map"]["expected_rows"]:
        raise RuntimeError("Tuner_CarBucketMap row count mismatch")

    all_counts = {**sqlite_counts, **tuner_counts}
    manifest = {
        "source_sqlite_path": str(db_path),
        "source_sqlite_bytes": db_path.stat().st_size,
        "source_sqlite_sha256": hashlib.sha256(db_path.read_bytes()).hexdigest(),
        "sqlite_table_count": len(sqlite_counts),
        "tuner_table_count": len(tuner_counts),
        "total_table_count": len(all_counts),
        "sqlite_total_rows": sqlite_total_rows,
        "tuner_total_rows": tuner_total_rows,
        "total_rows": sqlite_total_rows + tuner_total_rows,
        "chunk_limit_bytes": CHUNK_LIMIT_BYTES,
        "batch_size": BATCH_SIZE,
        "chunks": chunks,
        "table_row_counts": all_counts,
    }
    OUT_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    OUT_MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"[OK] extract_sqlite.py: {len(all_counts)} tables, "
        f"{sqlite_total_rows} SQLite rows + {tuner_total_rows} Tuner rows = {sqlite_total_rows + tuner_total_rows} rows "
        f"-> {len(chunks)} chunk(s)"
    )
    for ch in chunks:
        print(f"     {ch['filename']}: {ch['bytes']:,} bytes ({ch['bytes'] / (1024 * 1024):.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
