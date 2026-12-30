#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
extract_html.py — Lossless extraction of zh-hans.html embedded JSON (DATA)
into PostgreSQL 16+ idempotent seed SQL (unified_db_sql/02*_seed_raw_html.sql).

Owner: Equipe 1 — Data ETL
Contract: etl/contract_manifest.json & unified_db_sql/00_schema_extensions_and_types.sql
"""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
from typing import Any, Sequence

ROOT_DIR = Path(__file__).resolve().parent.parent
ETL_DIR = ROOT_DIR / "etl"
CACHE_DIR = ETL_DIR / "cache"
SQL_DIR = ROOT_DIR / "unified_db_sql"
MANIFEST_CONTRACT = ETL_DIR / "contract_manifest.json"
OUT_MANIFEST = CACHE_DIR / "html_seed_manifest.json"

CHUNK_LIMIT_BYTES = 19_900_000  # Strictly < 20 MB (20,971,520 bytes)
BATCH_SIZE = 500

CHUNK_HEADER = "SET client_encoding = 'UTF8';\nBEGIN;\n\n"
CHUNK_FOOTER = "\nCOMMIT;\n"

EXPECTED_TOP_KEYS = (
    "cols", "countries", "rows", "groups", "full", "fullRows", "tires",
    "curves", "curveSchema", "curveName", "glossary", "fk", "betterMax",
    "betterMin", "brief", "buckets", "swaps", "asp", "wide", "wideFull",
    "bodyFields", "aero", "aeroF", "uniform", "games", "tier", "tierRows",
    "tierNames", "tierGroups", "tireW", "susp", "suspType", "rearSteer",
    "steerSet", "driveMode", "meta",
)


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
    if isinstance(val, str):
        return pg_quote_str(val)
    raise TypeError(f"Unsupported value type: {type(val).__name__}")


def pg_int_array(items: Sequence[int] | None) -> str:
    if items is None:
        return "NULL"
    if not items:
        return "ARRAY[]::INTEGER[]"
    return "ARRAY[" + ",".join(str(int(x)) for x in items) + "]::INTEGER[]"


def pg_text_array(items: Sequence[str] | None) -> str:
    if items is None:
        return "NULL"
    if not items:
        return "ARRAY[]::TEXT[]"
    return "ARRAY[" + ",".join(pg_quote_str(str(x)) for x in items) + "]::TEXT[]"


def pg_jsonb(obj: Any) -> str:
    if obj is None:
        return "NULL"
    s = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    return pg_quote_str(s) + "::jsonb"


class HtmlSqlChunkWriter:
    """Writes 02_seed_raw_html.sql if <= limit, or splits cleanly into 02a_, 02b_, ..."""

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
        for p in self.out_dir.glob("02*_seed_raw_html.sql"):
            p.unlink()

    @staticmethod
    def _suffix(idx: int) -> str:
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
            path = self.out_dir / "02_seed_raw_html.sql"
        else:
            if len(self._chunk_paths) == 1:
                # Rename single file 02_seed_raw_html.sql -> 02a_seed_raw_html.sql
                first_old = self._chunk_paths[0]
                first_new = self.out_dir / "02a_seed_raw_html.sql"
                first_old.rename(first_new)
                self._chunk_paths[0] = first_new
                self.chunks[0]["filename"] = first_new.name
                self.chunks[0]["path"] = str(first_new)
            suffix = self._suffix(len(self._chunk_paths))
            path = self.out_dir / f"02{suffix}_seed_raw_html.sql"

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


def build_insert_sql(
    table: str,
    col_names: Sequence[str],
    pk_cols: Sequence[str],
    value_tuples: Sequence[str],
    quote_cols: bool = False,
) -> str:
    fmt = pg_quote_ident if quote_cols else (lambda c: c)
    q_cols = ", ".join(fmt(c) for c in col_names)
    q_pks = ", ".join(fmt(c) for c in pk_cols)
    non_pk = [c for c in col_names if c not in pk_cols]
    if non_pk:
        set_clause = ", ".join(f"{fmt(c)} = EXCLUDED.{fmt(c)}" for c in non_pk)
        conflict = f"ON CONFLICT ({q_pks}) DO UPDATE SET {set_clause}"
    else:
        conflict = f"ON CONFLICT ({q_pks}) DO NOTHING"
    values_block = ",\n".join(value_tuples)
    return (
        f"INSERT INTO raw_html.{table} ({q_cols}) VALUES\n"
        f"{values_block}\n"
        f"{conflict};\n"
    )


def emit_batches(
    writer: HtmlSqlChunkWriter,
    table: str,
    col_names: Sequence[str],
    pk_cols: Sequence[str],
    tuples: list[str],
    quote_cols: bool = False,
) -> int:
    for i in range(0, len(tuples), BATCH_SIZE):
        batch = tuples[i : i + BATCH_SIZE]
        writer.write_statement(
            build_insert_sql(table, col_names, pk_cols, batch, quote_cols=quote_cols)
        )
    return len(tuples)


def parse_html_data(html_path: Path) -> tuple[dict[str, Any], str]:
    raw_bytes = html_path.read_bytes()
    file_sha256 = hashlib.sha256(raw_bytes).hexdigest()
    html_text = raw_bytes.decode("utf-8")
    marker = "const DATA = "
    idx = html_text.find(marker)
    if idx < 0:
        raise RuntimeError(f"Could not find '{marker}' in {html_path}")
    data, _ = json.JSONDecoder().raw_decode(html_text, idx + len(marker))
    if not isinstance(data, dict):
        raise RuntimeError("Parsed DATA is not a JSON object")
    if set(data.keys()) != set(EXPECTED_TOP_KEYS) or len(data) != 36:
        missing = set(EXPECTED_TOP_KEYS) - set(data.keys())
        extra = set(data.keys()) - set(EXPECTED_TOP_KEYS)
        raise RuntimeError(f"Top-level key mismatch: missing={missing}, extra={extra}")
    return data, file_sha256


def main() -> int:
    contract = json.loads(MANIFEST_CONTRACT.read_text(encoding="utf-8"))
    html_path = Path(contract["sources"]["html_path"])
    data, file_sha256 = parse_html_data(html_path)
    contract_html = contract["schemas"]["raw_html"]["tables"]

    writer = HtmlSqlChunkWriter(SQL_DIR, max_bytes=CHUNK_LIMIT_BYTES)
    counts: dict[str, int] = {}

    try:
        # 1. html_bundle_meta (1 row)
        meta = data["meta"]
        counts["html_bundle_meta"] = emit_batches(
            writer,
            "html_bundle_meta",
            [
                "bundle_id", "game_version", "updated_at", "source_name",
                "total_cars", "brands_count", "compounds_count", "meta_json", "file_sha256",
            ],
            ["bundle_id"],
            [
                "("
                + ", ".join([
                    pg_quote_str("zh-hans"),
                    pg_literal(meta.get("gameVersion")),
                    pg_literal(meta.get("updated")),
                    pg_literal(meta.get("source")),
                    pg_literal(int(meta["total"])),
                    pg_literal(int(meta["brands"])),
                    pg_literal(int(meta["compounds"])),
                    pg_jsonb(meta),
                    pg_quote_str(file_sha256),
                ])
                + ")"
            ],
        )

        # 2. raw_json_sections (36 rows)
        sec_tuples: list[str] = []
        for sk in sorted(data.keys()):
            val = data[sk]
            jtype = "array" if isinstance(val, list) else ("object" if isinstance(val, dict) else type(val).__name__)
            icount = len(val) if isinstance(val, (list, dict)) else 1
            payload_str = json.dumps(val, ensure_ascii=False, separators=(",", ":"))
            p_sha = hashlib.sha256(payload_str.encode("utf-8")).hexdigest()
            sec_tuples.append(
                "("
                + ", ".join([
                    pg_quote_str(sk),
                    pg_quote_str(jtype),
                    str(icount),
                    pg_quote_str(payload_str) + "::jsonb",
                    pg_quote_str(p_sha),
                ])
                + ")"
            )
        counts["raw_json_sections"] = emit_batches(
            writer,
            "raw_json_sections",
            ["section_key", "json_type", "item_count", "payload", "payload_sha256"],
            ["section_key"],
            sec_tuples,
        )

        # 3. cars (705 rows)
        cols_order = list(data["cols"])
        ci = {c: i for i, c in enumerate(cols_order)}
        car_cols = ["car_id"] + [c for c in cols_order if c != "id"]
        rows_sorted = sorted(data["rows"], key=lambda r: int(r[ci["id"]]))
        car_tuples: list[str] = []
        for r in rows_sorted:
            vals = [pg_literal(int(r[ci["id"]]))]
            for c in cols_order:
                if c == "id":
                    continue
                v = r[ci[c]]
                if c == "sea":
                    vals.append(pg_int_array(v))
                else:
                    vals.append(pg_literal(v))
            car_tuples.append("(" + ", ".join(vals) + ")")
        counts["cars"] = emit_batches(writer, "cars", car_cols, ["car_id"], car_tuples)

        # 4. car_full_fields (705 rows x 151 cols)
        full_schema = data["full"]
        fci = {m["n"]: i for i, m in enumerate(full_schema)}
        contract_cff_cols = [c["name"] for c in contract_html["car_full_fields"]["columns"]]
        expected_cff_tail = [m["n"] for m in full_schema if m["n"] != "Id"]
        if contract_cff_cols != ["car_id"] + expected_cff_tail:
            raise RuntimeError("car_full_fields column order mismatch vs contract_manifest.json")

        full_rows_sorted = sorted(data["fullRows"], key=lambda r: int(r[fci["Id"]]))
        cff_tuples: list[str] = []
        for fr in full_rows_sorted:
            vals = [pg_literal(int(fr[fci["Id"]]))]
            for cname in expected_cff_tail:
                vals.append(pg_literal(fr[fci[cname]]))
            cff_tuples.append("(" + ", ".join(vals) + ")")
        counts["car_full_fields"] = emit_batches(
            writer,
            "car_full_fields",
            contract_cff_cols,
            ["car_id"],
            cff_tuples,
            quote_cols=True,
        )

        # 5. tire_curves (41 rows x 93 cols)
        tc_cols = [c["name"] for c in contract_html["tire_curves"]["columns"]]
        curve_schema_tail = [m["n"].lower() for m in data["curveSchema"][2:]]
        if tc_cols != ["tire_compound_id", "display_name", "curve_name"] + curve_schema_tail:
            raise RuntimeError("tire_curves column order mismatch vs contract_manifest.json")
        tc_tuples: list[str] = []
        for cid_str in sorted(data["curves"].keys(), key=lambda x: int(x)):
            crow = data["curves"][cid_str]
            cname = data["curveName"].get(cid_str, crow[1])
            vals = [
                pg_literal(int(crow[0])),
                pg_literal(crow[1]),
                pg_literal(cname),
            ] + [pg_literal(v) for v in crow[2:]]
            tc_tuples.append("(" + ", ".join(vals) + ")")
        counts["tire_curves"] = emit_batches(writer, "tire_curves", tc_cols, ["tire_compound_id"], tc_tuples)

        # 6. tire_curve_schema (92 rows)
        tcs_tuples = [
            f"({idx}, {pg_quote_str(m['n'])}, {pg_quote_str(m['cn'])})"
            for idx, m in enumerate(data["curveSchema"])
        ]
        counts["tire_curve_schema"] = emit_batches(
            writer,
            "tire_curve_schema",
            ["field_index", "field_name", "cn_name"],
            ["field_index"],
            tcs_tuples,
        )

        # 7. car_tires (7,054 rows)
        ct_tuples: list[str] = []
        for cid_str in sorted(data["tires"].keys(), key=lambda x: int(x)):
            cid = int(cid_str)
            for seq_idx, tr in enumerate(data["tires"][cid_str]):
                ct_tuples.append(
                    "("
                    + ", ".join([
                        str(cid),
                        str(seq_idx),
                        pg_literal(tr[0]),
                        pg_literal(tr[1]),
                        pg_literal(tr[2]),
                        pg_literal(tr[3]),
                        pg_literal(tr[4]),
                        pg_literal(tr[5]),
                        pg_literal(tr[6]),
                        pg_literal(tr[7]),
                    ])
                    + ")"
                )
        counts["car_tires"] = emit_batches(
            writer,
            "car_tires",
            [
                "car_id", "seq_idx", "level", "tire_compound_id",
                "tire_model_name", "wet_tire_model_name",
                "front_tire_pressure", "rear_tire_pressure", "price", "is_stock",
            ],
            ["car_id", "seq_idx"],
            ct_tuples,
        )

        # 8. car_swaps (3,453 rows)
        cs_tuples: list[str] = []
        for cid_str in sorted(data["swaps"].keys(), key=lambda x: int(x)):
            cid = int(cid_str)
            for seq_idx, sw in enumerate(data["swaps"][cid_str]):
                cs_tuples.append(
                    "("
                    + ", ".join([
                        str(cid),
                        str(seq_idx),
                        pg_literal(sw[0]),
                        pg_literal(sw[1]),
                        pg_literal(sw[2]),
                        pg_literal(sw[3]),
                        pg_literal(sw[4]),
                        pg_literal(sw[5]),
                        pg_literal(sw[6]),
                        pg_literal(sw[7]),
                        pg_literal(sw[8]),
                    ])
                    + ")"
                )
        counts["car_swaps"] = emit_batches(
            writer,
            "car_swaps",
            [
                "car_id", "seq_idx", "level", "engine_name", "donor_car_id",
                "price", "mass_diff", "is_stock", "max_power", "max_torque", "engine_id",
            ],
            ["car_id", "seq_idx"],
            cs_tuples,
        )

        # 9. engine_aspiration_map (669 rows)
        asp_tuples: list[str] = []
        for eid_str in sorted(data["asp"].keys(), key=lambda x: int(x)):
            d = data["asp"][eid_str]
            asp_tuples.append(
                "("
                + ", ".join([
                    str(int(eid_str)),
                    pg_int_array(d.get("ts")),
                    pg_int_array(d.get("tt")),
                    pg_int_array(d.get("dsc")),
                    pg_int_array(d.get("csc")),
                ])
                + ")"
            )
        counts["engine_aspiration_map"] = emit_batches(
            writer,
            "engine_aspiration_map",
            ["engine_id", "ts", "tt", "dsc", "csc"],
            ["engine_id"],
            asp_tuples,
        )

        # 10. car_widebodies (129 rows)
        wb_tuples: list[str] = []
        for cid_str in sorted(data["wide"].keys(), key=lambda x: int(x)):
            cid = int(cid_str)
            for seq_idx, w in enumerate(data["wide"][cid_str]):
                wb_tuples.append(
                    f"({cid}, {seq_idx}, {pg_literal(w[0])}, {pg_literal(w[1])}, {pg_literal(w[2])})"
                )
        counts["car_widebodies"] = emit_batches(
            writer,
            "car_widebodies",
            ["car_id", "seq_idx", "level", "price", "width_diff_cm"],
            ["car_id", "seq_idx"],
            wb_tuples,
        )

        # 11 & 12. car_widebody_stock (116 rows) & car_widebody_kits (129 rows)
        wbs_tuples: list[str] = []
        wbk_tuples: list[str] = []
        for cid_str in sorted(data["wideFull"].keys(), key=lambda x: int(x)):
            cid = int(cid_str)
            wf_obj = data["wideFull"][cid_str]
            s_arr = wf_obj["s"]
            wbs_tuples.append(
                "(" + ", ".join([str(cid)] + [pg_literal(v) for v in s_arr]) + ")"
            )
            for seq_idx, k_arr in enumerate(wf_obj["k"]):
                wbk_tuples.append(
                    "(" + ", ".join([str(cid), str(seq_idx)] + [pg_literal(v) for v in k_arr]) + ")"
                )
        counts["car_widebody_stock"] = emit_batches(
            writer,
            "car_widebody_stock",
            [
                "car_id", "width", "length", "height", "wheelbase",
                "model_front_track_outer", "model_rear_track_outer",
                "model_front_stock_ride_height", "model_rear_stock_ride_height",
                "sf", "sr",
            ],
            ["car_id"],
            wbs_tuples,
        )
        counts["car_widebody_kits"] = emit_batches(
            writer,
            "car_widebody_kits",
            [
                "car_id", "seq_idx", "level", "price", "mass_diff",
                "width", "length", "height", "wheelbase",
                "model_front_track_outer", "model_rear_track_outer",
                "model_front_stock_ride_height", "model_rear_stock_ride_height",
                "wf", "wr",
            ],
            ["car_id", "seq_idx"],
            wbk_tuples,
        )

        # 13 & 14. car_aero_rear & car_aero_front
        aero_cols = [
            "car_id", "is_stock", "seq_idx", "level", "price", "mass_diff",
            "drag_scale", "wind_instability_scale", "drag0", "drag1",
            "downforce0", "downforce1", "angle_zero_downforce",
        ]
        for tbl_name, src_key in (("car_aero_rear", "aero"), ("car_aero_front", "aeroF")):
            a_tuples: list[str] = []
            src_dict = data[src_key]
            for cid_str in sorted(src_dict.keys(), key=lambda x: int(x)):
                cid = int(cid_str)
                obj = src_dict[cid_str]
                if obj.get("s") is not None:
                    a_tuples.append(
                        "("
                        + ", ".join([str(cid), "TRUE", "0"] + [pg_literal(v) for v in obj["s"]])
                        + ")"
                    )
                for seq_idx, k_arr in enumerate(obj.get("k", [])):
                    a_tuples.append(
                        "("
                        + ", ".join([str(cid), "FALSE", str(seq_idx)] + [pg_literal(v) for v in k_arr])
                        + ")"
                    )
            counts[tbl_name] = emit_batches(
                writer,
                tbl_name,
                aero_cols,
                ["car_id", "is_stock", "seq_idx"],
                a_tuples,
            )

        # 15. car_tire_widths (705 rows)
        tw_tuples: list[str] = []
        for cid_str in sorted(data["tireW"].keys(), key=lambda x: int(x)):
            d = data["tireW"][cid_str]
            tw_tuples.append(
                "("
                + ", ".join([
                    str(int(cid_str)),
                    pg_literal(d.get("sf")),
                    pg_literal(d.get("sr")),
                    pg_literal(d.get("wf")),
                    pg_literal(d.get("wr")),
                ])
                + ")"
            )
        counts["car_tire_widths"] = emit_batches(
            writer, "car_tire_widths", ["car_id", "sf", "sr", "wf", "wr"], ["car_id"], tw_tuples
        )

        # 16. car_suspension_links (705 rows)
        susp_tuples: list[str] = []
        for cid_str in sorted(data["susp"].keys(), key=lambda x: int(x)):
            d = data["susp"][cid_str]
            susp_tuples.append(
                "("
                + ", ".join([
                    str(int(cid_str)),
                    pg_literal(d["f"]),
                    pg_literal(d["r"]),
                    pg_literal(d["st"]),
                    pg_literal(d["rs"]),
                    pg_literal(d["a"]),
                ])
                + ")"
            )
        counts["car_suspension_links"] = emit_batches(
            writer,
            "car_suspension_links",
            ["car_id", "f", "r", "st", "rs", "a"],
            ["car_id"],
            susp_tuples,
        )

        # 17. suspension_types (94 rows)
        st_tuples = [
            f"({int(k)}, {pg_literal(data['suspType'][k]['n'])}, {pg_literal(data['suspType'][k]['p'])})"
            for k in sorted(data["suspType"].keys(), key=lambda x: int(x))
        ]
        counts["suspension_types"] = emit_batches(
            writer, "suspension_types", ["susp_type_id", "name", "profile_code"], ["susp_type_id"], st_tuples
        )

        # 18. rear_steer_profiles (9 rows)
        rs_tuples = [
            "("
            + ", ".join([
                str(int(k)),
                pg_literal(data["rearSteer"][k]["n"]),
                pg_literal(data["rearSteer"][k]["frac"]),
                pg_literal(data["rearSteer"][k]["ls"]),
                pg_literal(data["rearSteer"][k]["hs"]),
                pg_literal(data["rearSteer"][k]["cs"]),
            ])
            + ")"
            for k in sorted(data["rearSteer"].keys(), key=lambda x: int(x))
        ]
        counts["rear_steer_profiles"] = emit_batches(
            writer,
            "rear_steer_profiles",
            ["rear_steer_id", "name", "frac", "ls", "hs", "cs"],
            ["rear_steer_id"],
            rs_tuples,
        )

        # 19. steer_settings (7 rows)
        ss_tuples = [
            "("
            + ", ".join([
                str(int(k)),
                pg_literal(data["steerSet"][k]["n"]),
                pg_literal(data["steerSet"][k]["turn"]),
                pg_literal(data["steerSet"][k]["gees"]),
                pg_literal(data["steerSet"][k]["fast"]),
            ])
            + ")"
            for k in sorted(data["steerSet"].keys(), key=lambda x: int(x))
        ]
        counts["steer_settings"] = emit_batches(
            writer,
            "steer_settings",
            ["steer_set_id", "name", "turn", "gees", "fast"],
            ["steer_set_id"],
            ss_tuples,
        )

        # 20. drive_modes (14 rows)
        dm_tuples: list[str] = []
        for k in sorted(data["driveMode"].keys(), key=lambda x: int(x)):
            d = data["driveMode"][k]
            dm_tuples.append(
                "("
                + ", ".join([
                    str(int(k)),
                    pg_literal(d["id"]),
                    pg_text_array(d["mods"]),
                    pg_jsonb(d["ov"]),
                    pg_literal(d["drag"]),
                    pg_literal(d["df"]),
                    pg_literal(d["dof"]),
                    pg_literal(d["dt"]),
                ])
                + ")"
            )
        counts["drive_modes"] = emit_batches(
            writer,
            "drive_modes",
            ["car_id", "mode_id", "mods", "ov", "drag", "df", "dof", "dt"],
            ["car_id"],
            dm_tuples,
        )

        # 21. car_games (705 keys)
        cg_tuples: list[str] = []
        for cid_str in sorted(data["games"].keys(), key=lambda x: int(x)):
            cid = int(cid_str)
            for seq_idx, gtitle in enumerate(data["games"][cid_str]):
                cg_tuples.append(f"({cid}, {seq_idx}, {pg_quote_str(str(gtitle))})")
        counts["car_games"] = emit_batches(
            writer, "car_games", ["car_id", "seq_idx", "game_title"], ["car_id", "seq_idx"], cg_tuples
        )

        # 22. car_tiers (762 rows) & 23. car_tier_summary (762 rows)
        tnames = data["tierNames"]
        tgroups = data["tierGroups"]
        ctier_tuples: list[str] = []
        for cid_str in sorted(data["tierRows"].keys(), key=lambda x: int(x)):
            cid = int(cid_str)
            for seq_idx, tr in enumerate(data["tierRows"][cid_str]):
                ti, gi = int(tr[0]), int(tr[1])
                ctier_tuples.append(
                    "("
                    + ", ".join([
                        str(cid),
                        str(seq_idx),
                        str(ti),
                        str(gi),
                        pg_literal(tnames[ti] if 0 <= ti < len(tnames) else None),
                        pg_literal(tgroups[gi] if 0 <= gi < len(tgroups) else None),
                        pg_literal(tr[2]),
                        pg_literal(tr[3]),
                        pg_literal(tr[4]),
                        pg_literal(tr[5]),
                        pg_literal(tr[6]),
                    ])
                    + ")"
                )
        counts["car_tiers"] = emit_batches(
            writer,
            "car_tiers",
            [
                "car_id", "seq_idx", "tier_idx", "group_idx",
                "tier_name", "group_name", "drive", "difficulty", "tire", "role", "note",
            ],
            ["car_id", "seq_idx"],
            ctier_tuples,
        )

        cts_tuples: list[str] = []
        for cid_str in sorted(data["tier"].keys(), key=lambda x: int(x)):
            cid = int(cid_str)
            for seq_idx, pair in enumerate(data["tier"][cid_str]):
                cts_tuples.append(f"({cid}, {seq_idx}, {int(pair[0])}, {int(pair[1])})")
        counts["car_tier_summary"] = emit_batches(
            writer,
            "car_tier_summary",
            ["car_id", "seq_idx", "tier_idx", "group_idx"],
            ["car_id", "seq_idx"],
            cts_tuples,
        )

        # 24. countries (14 rows)
        cntry_tuples = [
            "("
            + ", ".join([
                pg_literal(c["id"]),
                pg_literal(c["n"]),
                pg_literal(c["r"]),
                pg_literal(c["rn"]),
                pg_literal(c["c"]),
            ])
            + ")"
            for c in sorted(data["countries"], key=lambda x: int(x["id"]))
        ]
        counts["countries"] = emit_batches(
            writer, "countries", ["country_id", "name", "region_id", "region_name", "car_count"], ["country_id"], cntry_tuples
        )

        # 25. buckets (49 rows)
        bkt_tuples = [
            "("
            + ", ".join([
                pg_literal(b["id"]),
                pg_literal(b["p"]),
                pg_literal(b["o"]),
                pg_literal(b["zh"]),
                pg_literal(b["tw"]),
                pg_literal(b["en"]),
            ])
            + ")"
            for b in sorted(data["buckets"], key=lambda x: int(x["id"]))
        ]
        counts["buckets"] = emit_batches(
            writer, "buckets", ["bucket_id", "p", "o", "zh", "tw", "en"], ["bucket_id"], bkt_tuples
        )

        # 26. glossary (199 rows)
        gl_tuples = [
            "("
            + ", ".join([
                str(seq_idx),
                pg_literal(g[0]),
                pg_literal(g[1]),
                pg_literal(g[2]),
                pg_literal(g[3]),
                pg_literal(g[4]),
            ])
            + ")"
            for seq_idx, g in enumerate(data["glossary"])
        ]
        counts["glossary"] = emit_batches(
            writer,
            "glossary",
            ["seq_idx", "table_name", "field_name", "cn_name", "unit", "description"],
            ["seq_idx"],
            gl_tuples,
        )

        # 27. fk_dictionaries
        fk_tuples: list[str] = []
        for fn in sorted(data["fk"].keys()):
            d = data["fk"][fn]
            for cid_str in sorted(d.keys(), key=lambda x: int(x)):
                fk_tuples.append(f"({pg_quote_str(fn)}, {int(cid_str)}, {pg_literal(d[cid_str])})")
        counts["fk_dictionaries"] = emit_batches(
            writer, "fk_dictionaries", ["field_name", "code_id", "label"], ["field_name", "code_id"], fk_tuples
        )

        # 28. field_metadata (311 rows)
        fm_tuples: list[str] = []
        groups_list = data["groups"]
        for seq_idx, m in enumerate(data["full"]):
            g_idx = int(m["g"])
            fm_tuples.append(
                "("
                + ", ".join([
                    pg_quote_str("full"),
                    str(seq_idx),
                    pg_literal(m["n"]),
                    pg_literal(m["cn"]),
                    pg_literal(m["u"]),
                    pg_literal(m["s"]),
                    str(g_idx),
                    pg_literal(groups_list[g_idx] if 0 <= g_idx < len(groups_list) else None),
                    pg_literal(m["d"]),
                    pg_jsonb(m),
                ])
                + ")"
            )
        for seq_idx, gname in enumerate(groups_list):
            fm_tuples.append(
                "("
                + ", ".join([
                    pg_quote_str("groups"),
                    str(seq_idx),
                    pg_quote_str(str(seq_idx)),
                    pg_literal(gname),
                    "NULL",
                    "NULL",
                    str(seq_idx),
                    pg_literal(gname),
                    "NULL",
                    "NULL",
                ])
                + ")"
            )
        for mk in ("cols", "bodyFields", "betterMax", "betterMin", "brief", "uniform", "tierNames", "tierGroups"):
            for seq_idx, item in enumerate(data[mk]):
                cn_val = pg_literal(item) if mk in ("tierNames", "tierGroups") else "NULL"
                fm_tuples.append(
                    "("
                    + ", ".join([
                        pg_quote_str(mk),
                        str(seq_idx),
                        pg_literal(item),
                        cn_val,
                        "NULL",
                        "NULL",
                        "NULL",
                        "NULL",
                        "NULL",
                        "NULL",
                    ])
                    + ")"
                )
        counts["field_metadata"] = emit_batches(
            writer,
            "field_metadata",
            [
                "meta_kind", "seq_idx", "field_key", "cn_name", "unit", "short_unit",
                "group_idx", "group_name", "description", "extra",
            ],
            ["meta_kind", "seq_idx"],
            fm_tuples,
        )

    finally:
        chunks = writer.close()

    if set(counts.keys()) != set(contract_html.keys()):
        missing = set(contract_html.keys()) - set(counts.keys())
        extra = set(counts.keys()) - set(contract_html.keys())
        raise RuntimeError(f"raw_html table coverage mismatch: missing={missing}, extra={extra}")

    manifest = {
        "source_html_path": str(html_path),
        "source_html_bytes": html_path.stat().st_size,
        "source_html_sha256": file_sha256,
        "top_level_key_count": len(data),
        "table_count": len(counts),
        "total_rows": sum(counts.values()),
        "chunk_limit_bytes": CHUNK_LIMIT_BYTES,
        "batch_size": BATCH_SIZE,
        "chunks": chunks,
        "table_row_counts": counts,
    }
    OUT_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    OUT_MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"[OK] extract_html.py: {len(counts)} tables, {sum(counts.values()):,} rows "
        f"-> {len(chunks)} chunk(s)"
    )
    for ch in chunks:
        print(f"     {ch['filename']}: {ch['bytes']:,} bytes ({ch['bytes'] / (1024 * 1024):.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
