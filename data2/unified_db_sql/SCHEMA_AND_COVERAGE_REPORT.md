# FH6 Unified Physics & Car Database — Schema, Parity & Coverage Report

**Target Database:** PostgreSQL 16+ (`UTF-8`, idempotent `psql -v ON_ERROR_STOP=1 -f unified_db_sql/run_all.sql`)  
**Generated Artifacts Directory:** `d:\fh6_horizontunning\unified_db_sql\`  
**Source Repositories (Strictly Read-Only):**
- `d:\fh6_horizontunning\fh6-tuner-main\` (`download_db.py`, `fh6_db.py`, `car_names.json`, `car_buckets.json`, `car_bucket_map.json`)
- `d:\fh6_horizontunning\fh6_car_db-main\` (`output/zh-hans.html`, `build.py`, `build_web.py`, `tables.py`, `field_names.py`)
- `d:\fh6_horizontunning\ForzaHorizon6TuneMaster-master\` (`Forza Horizon 6 Tune Master/Services/*.cs`, `Models/*.cs`, `ViewModels/*.cs`, `Converters/*.cs`, `TuneMaster.Tests/**/*.cs`, `CLAUDE.md`, `ROADMAP.md`, `MIGRATION_CHECKLIST.md`, `AGENTS.md`)
- Cached SQLite DB: `d:\fh6_horizontunning\etl\cache\fh6_db.sqlite` (`12,697,600` bytes; SHA-256 `693a323fafb7db1599bb41d8a4afe3e0fe4a0f5c3189af3098df7ffbe28e2f3a`)

---

## 1. Executive Summary & Verification Status Classification

| Gate / Capability | Status | Evidence & Notes |
|---|---|---|
| Source Repo Immutability | **VERIFICADO** | Zero files modified or added inside `fh6-tuner-main`, `fh6_car_db-main`, or `ForzaHorizon6TuneMaster-master`; original `DUMPER/fh6_db.sqlite` remains `0` bytes. |
| SQLite Download & Cache Validation | **VERIFICADO** | `etl/cache/fh6_db.sqlite` (`12,697,600` bytes > 1 MB), SHA-256 matches `etl/contract_manifest.json`; `etl/cache/` clean (zero `-shm`/`-wal` sidecars; opened read-only with `immutable=1`). |
| Lossless SQLite + Tuner JSON Extraction (`01_seed_raw_sqlite.sql`) | **VERIFICADO** | 60/60 SQLite tables (`101,321` rows) + 3 Tuner JSON tables (`724` rows) = `102,045` rows; `12,864,784` bytes (< 20 MB), batches `<= 500`, deterministic PK ordering, `ON CONFLICT DO UPDATE`. |
| Lossless HTML Extraction (`02_seed_raw_html.sql`) | **VERIFICADO** | All 36 top-level `zh-hans.html` `DATA` keys + 28 normalized `raw_html` tables (`24,108` rows); `3,960,831` bytes (< 20 MB), UTF-8 without BOM, `JSONB` backup in `raw_html.raw_json_sections`. |
| DDL Schema & Idempotency (`00_schema_extensions_and_types.sql`, `03_merge_core.sql`) | **VERIFICADO** | `CREATE EXTENSION IF NOT EXISTS plpgsql;` + 145 tables (`63 raw_sqlite + 28 raw_html + 52 core + 2 physics`), 140 indexes, 5 composite types, `FiKindStride = 100,000,000` (`2,940` distinct `fi_id`s, 0 collisions), `660 + 45 = 705` cars, 0 orphans; SHA-256 synced with `contract_manifest.json`. |
| Physics Engine Port (`04_seed_physics_metadata_and_notes.sql`, `05_physics_functions_and_views.sql`) | **VERIFICADO** | 131 constants, 37 domain annotations, 40 PL/pgSQL functions (all with `SET search_path = physics, core, public`, schema-qualified refs, and explicit `CASE WHEN p_constraints IS NOT NULL` composite guards in `fn_generate_tune`), 3 analytical `physics.*` views + `core.v_car_complete_profile`. |
| C# `TuneMaster.Tests` Reference Suite | **VERIFICADO** | Executed in isolated scratch copy against `etl/cache/fh6_db.sqlite`: **257/257** tests passed (0 failed, 0 skipped), plus exact reference probe (`probe_out.json`) across `247`, `251`, `295`, `344`, `423`, `461`, `1200`, `1295`, `1367`, `2372`, `2636`, `3445`, `3631`, `3785`, `4094`, `4162`, `4260`, `4315`, `VW_GolfR_22`. |
| Python Static SQL & Parity Gate (`etl/validate_parity.py`) | **VERIFICADO** | Lexer balance (parens, quotes, `$$`), UTF-8 no BOM, zero SQLite-isms, manifest SHA-256 parity, cross-reference `660+45=705`, `0.00% <= 0.1%` relative error on Python physics parity checks. |
| Live PostgreSQL 16 Execution (`psql -f run_all.sql` × 2) | **VERIFICADO** | Executed twice back-to-back (`run1_rc = 0`, `run2_rc = 0`) on `postgres:16-alpine` via Docker (`etl/validate_parity.py` + persistent `docker-compose.yml` stack `fh6-db` & `fh6-web`). Both Gate Check 1 (completeness across 91 raw tables + 705 cars + HTML-only guard) and Gate Check 2 (`<= 0.1%` physics parity) passed cleanly. |

---

## 2. Deliverable Artifacts & Execution Order (`run_all.sql`)

| Order | File | Owner | Size (bytes) | Purpose |
|---|---|---|---|---|
| Runner | `unified_db_sql/run_all.sql` | Equipe 4 | 725 | `\set ON_ERROR_STOP on`, `\encoding UTF8`, relative `\ir` directives ordered to match single-chunk manifests (CWD-independent). |
| 1 | `unified_db_sql/00_schema_extensions_and_types.sql` | Equipe 2 | 160,240 | Declares `CREATE EXTENSION IF NOT EXISTS plpgsql;` and creates `raw_sqlite`, `raw_html`, `core`, `physics`, 5 composite types, 145 tables, 140 indexes. |
| 2 | `unified_db_sql/01_seed_raw_sqlite.sql` | Equipe 1 | 12,864,784 | Seeds all 60 SQLite tables (`101,321` rows) + 3 Tuner JSON tables (`724` rows) in `<= 500`-row `ON CONFLICT DO UPDATE` batches. |
| 3 | `unified_db_sql/02_seed_raw_html.sql` | Equipe 1 | 3,960,831 | Seeds all 36 `zh-hans.html` `DATA` keys into `raw_html.raw_json_sections` and 27 additional normalized `raw_html` tables (`24,108` total rows). |
| 4 | `unified_db_sql/03_merge_core.sql` | Equipe 2 | 203,053 | Consolidates `raw_sqlite` + `raw_html` into `core.*` (`705` cars, `2,940` FI rows, `16,697` bolt-ons, `5,045` body-aero parts, `core.v_car_complete_profile`), with pre/post `DO $$` invariants. |
| 5 | `unified_db_sql/04_seed_physics_metadata_and_notes.sql` | Equipe 3 | 47,657 | Seeds `131` constants in `physics.constants` and `37` domain gotchas/rules/blind-spots in `physics.domain_annotations`. |
| 6 | `unified_db_sql/05_physics_functions_and_views.sql` | Equipe 3 | 228,225 | Ports all physics/tuning algorithms into `40` PL/pgSQL functions (0 untyped `RECORD`, 0 `%ROWTYPE IS NULL` traps, explicit `CASE WHEN p_constraints IS NOT NULL` composite guards in `fn_generate_tune`, 0 undeclared `v_*/p_*` vars) + `3` views (`v_car_stock_vs_max_upgrades`, `v_car_tuning_bounds`, `v_car_stock_road_tune`). |
| 7 | `unified_db_sql/06_validation_checks.sql` | Equipe 4 | 39,456 | Completeness assertions across all 91 raw tables, `core` invariants, HTML-only `278` guard exception test, and `<= 0.1%` parity checks against `TuneMaster.Tests/`. |
| Validator | `etl/validate_parity.py` | Equipe 4 | — | End-to-end source, static SQL, cross-reference, Python physics parity, and live PostgreSQL 16 runner. |

---

## 3. Cross-Reference Key, Counts & Conflict Resolution (`raw_sqlite` vs `raw_html` -> `core`)

### 3.1 Join Key & Population Split
- **Primary Join Key:** `raw_sqlite."Data_Car"."Id" = raw_html.cars.car_id` (= `raw_html.car_full_fields.car_id`).
- **Matched Cars (`sqlite+html`):** **660** (`data_source = 'sqlite+html'`, `has_full_physics = TRUE`).
- **HTML-Only Cars (`html_only`):** **45** (`data_source = 'html_only'`, `has_full_physics = FALSE`), e.g. `car_id = 278, 335, 432, 1325, 1460, ...`.
  - All SQLite-exclusive fields (`sim_peak_ang_vel`, `sim_peak_torque_ang_vel`, `sim_redline_ang_vel`, and SQLite upgrade/torque-curve tables) remain `NULL`/absent—never fabricated.
  - HTML-supplied rounded RPM values are preserved in `core.cars.sim_peak_rpm_html`, `sim_peak_torque_rpm_html`, `sim_redline_rpm_html`.
  - Calling `physics.fn_generate_tune(278)` (or `fn_compute_mass_and_balance(278)` / `fn_calculate_power(278)`) explicitly raises a PostgreSQL `EXCEPTION`.
- **SQLite Orphans:** **0** (`raw_sqlite."Data_Car"` minus `raw_html.cars` = empty).
- **Total `core.cars`:** **705** (`660 + 45`).
- **Forced-Induction Disambiguation:** `FiKindStride = 100,000,000` (`TurboSingle`: `+100M` [1,005], `TurboTwin`: `+200M` [1,154], `CSC`: `+300M` [260], `DSC`: `+400M` [521]) -> **2,940** rows, **2,940** distinct `fi_id`s (**0 collisions**).
- **Tire Compounds & Torque Curves:** `core.tire_compounds` = **41** rows (122 SQLite `List_TireCompound` columns + 90 HTML `tire_curves` shape columns; 41/41 match on `TireCompoundID`). `core.torque_curves` = **1,725** rows (`torque_values DOUBLE PRECISION[246]`).
- **NPC / Removed `driveMode` IDs:** `raw_html.drive_modes` has 14 rows; 5 NPC/removed IDs (`2990, 3598, 3694, 3758, 9003`) are preserved with `raw_car_id` populated and `core_car_id = NULL` in `core.html_drive_modes` (0 FK violations).

### 3.2 SQLite vs HTML Conflict Resolution (`core.cars`)
Across the 660 matched cars, 15 `Data_Car` columns differ between `fh6_db.sqlite` and `zh-hans.html` `fullRows` (3 `Sim*AngVel` unit-representation fields + 12 version-drift telemetry/cost/rating fields). **Policy:** SQLite is authoritative for all 151 `Data_Car` physics/sim/engine columns; HTML is authoritative for localized names, UI metadata, and extras; any differing values on the 660 matched cars are captured in `core.cars.sqlite_html_diff` (`JSONB`):

| `Data_Car` Column | Differing Cars (of 660) | Root Cause | Authoritative Source in `core.cars` | Preserved Alternate |
|---|---|---|---|---|
| `SimPeakAngVel` | 660 | SQLite stores `rad/s` float; HTML stores rounded `RPM` int | SQLite (`sim_peak_ang_vel`) | `core.cars.sim_peak_rpm_html` & `raw_html.car_full_fields` |
| `SimRedlineAngVel` | 660 | SQLite stores `rad/s` float; HTML stores rounded `RPM` int | SQLite (`sim_redline_ang_vel`) | `core.cars.sim_redline_rpm_html` & `raw_html.car_full_fields` |
| `SimPeakTorqueAngVel` | 640 | SQLite stores `rad/s` float; HTML stores rounded `RPM` int | SQLite (`sim_peak_torque_ang_vel`) | `core.cars.sim_peak_torque_rpm_html` & `raw_html.car_full_fields` |
| `SimBrakeDistance100MPH` | 30 | Game patch / build drift between SQLite & HTML | SQLite (`sim_brake_distance_100_mph`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `SimBrakeDistance60MPH` | 30 | Game patch / build drift | SQLite (`sim_brake_distance_60_mph`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `SimLatGees120MPH` | 30 | Game patch / build drift | SQLite (`sim_lat_gees_120_mph`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `SimLatGees60MPH` | 30 | Game patch / build drift | SQLite (`sim_lat_gees_60_mph`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `SimSpeedQuarterMile` | 29 | Game patch / build drift | SQLite (`sim_speed_quarter_mile`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `SimTimeQuarterMile` | 29 | Game patch / build drift | SQLite (`sim_time_quarter_mile`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `SimTimeTo100MPH` | 29 | Game patch / build drift | SQLite (`sim_time_to_100_mph`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `SimTopSpeed` | 29 | Game patch / build drift | SQLite (`sim_top_speed`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `SimTimeTo60MPH` | 28 | Game patch / build drift | SQLite (`sim_time_to_60_mph`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `BaseCost` | 2 | Game patch / build drift | SQLite (`base_cost`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `HandlingRating` | 2 | Game patch / build drift | SQLite (`handling_rating`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |
| `OffroadRating` | 2 | Game patch / build drift | SQLite (`offroad_rating`) | `core.cars.sqlite_html_diff` & `raw_html.car_full_fields` |

---

## 4. Complete Table Inventory & 1:1 Schema Mapping

### 4.1 All 60 `fh6_db.sqlite` Tables + 3 `fh6-tuner-main` JSON Tables (`raw_sqlite` -> `core`)
`raw_sqlite` preserves every table name and all 1,315 SQLite column names verbatim (double-quoted), plus 3 JSON mirror tables (`102,045` total rows):

| `raw_sqlite` Table | Source | PK | Cols | Rows | Target `core` Table(s) |
|---|---|---|---|---|---|
| `raw_sqlite."CarPartNames"` | `fh6_db.sqlite` | `ID` | 2 | 6 | `core.car_part_names` |
| `raw_sqlite."Data_Car"` | `fh6_db.sqlite` | `Id` | 151 | 660 | `core.cars` (merged with `raw_html.cars` + `car_full_fields` + `Tuner_CarNames`) |
| `raw_sqlite."Data_CarBody"` | `fh6_db.sqlite` | `Id` | 20 | 779 | `core.car_bodies` |
| `raw_sqlite."Data_Drivetrain"` | `fh6_db.sqlite` | `DrivetrainID` | 4 | 662 | `core.drivetrains` |
| `raw_sqlite."Data_Engine"` | `fh6_db.sqlite` | `EngineID` | 24 | 670 | `core.engines` |
| `raw_sqlite."Data_Motor"` | `fh6_db.sqlite` | `MotorID` | 12 | 19 | `core.motors` |
| `raw_sqlite."Data_UpgradePart"` | `fh6_db.sqlite` | `Id` | 8 | 50 | `core.upgrade_part_catalog` |
| `raw_sqlite."List_AeroPhysics"` | `fh6_db.sqlite` | `AeroPhysicsID` | 25 | 1,726 | `core.aero_physics` |
| `raw_sqlite."List_AntiSwayPhysics"` | `fh6_db.sqlite` | `AntiSwayPhysicsID` | 7 | 3,072 | `core.anti_sway_physics` |
| `raw_sqlite."List_CarMake"` | `fh6_db.sqlite` | `ID` | 8 | 90 | `core.car_makes` (joined with `raw_html.fk_dictionaries` `MakeID`) |
| `raw_sqlite."List_SpringDamperPhysics"` | `fh6_db.sqlite` | `SpringDamperPhysicsID` | 47 | 5,414 | `core.spring_damper_physics` |
| `raw_sqlite."List_TireCompound"` | `fh6_db.sqlite` | `TireCompoundID` | 122 | 41 | `core.tire_compounds` (joined with `raw_html.tire_curves`) |
| `raw_sqlite."List_TorqueCurve"` | `fh6_db.sqlite` | `TorqueCurveID` | 250 | 1,725 | `core.torque_curves` (`v0..v245` -> `torque_values DOUBLE PRECISION[246]`) |
| `raw_sqlite."List_UpgradeAntiSwayFront"` | `fh6_db.sqlite` | `Id` | 9 | 1,518 | `core.upgrade_anti_sway` (`axle='front'`) |
| `raw_sqlite."List_UpgradeAntiSwayRear"` | `fh6_db.sqlite` | `Id` | 9 | 1,554 | `core.upgrade_anti_sway` (`axle='rear'`) |
| `raw_sqlite."List_UpgradeBrakes"` | `fh6_db.sqlite` | `Id` | 32 | 1,668 | `core.upgrade_brakes` |
| `raw_sqlite."List_UpgradeCarBody"` | `fh6_db.sqlite` | `Id` | 10 | 779 | `core.upgrade_car_bodies` |
| `raw_sqlite."List_UpgradeCarBodyChassisStiffness"` | `fh6_db.sqlite` | `Id` | 16 | 2,227 | `core.upgrade_chassis_stiffness` |
| `raw_sqlite."List_UpgradeCarBodyFrontBumper"` | `fh6_db.sqlite` | `Id` | 14 | 1,736 | `core.upgrade_body_aero_parts` (`part_kind='front_bumper'`) |
| `raw_sqlite."List_UpgradeCarBodyHood"` | `fh6_db.sqlite` | `Id` | 14 | 1,204 | `core.upgrade_body_aero_parts` (`part_kind='hood'`) |
| `raw_sqlite."List_UpgradeCarBodyRearBumper"` | `fh6_db.sqlite` | `Id` | 15 | 1,052 | `core.upgrade_body_aero_parts` (`part_kind='rear_bumper'`) |
| `raw_sqlite."List_UpgradeCarBodySideSkirt"` | `fh6_db.sqlite` | `Id` | 13 | 1,053 | `core.upgrade_body_aero_parts` (`part_kind='side_skirt'`) |
| `raw_sqlite."List_UpgradeCarBodyTireAspectRatioFront"` | `fh6_db.sqlite` | `Id` | 7 | 1,849 | `core.upgrade_tire_aspect_ratios` (`axle='front'`) |
| `raw_sqlite."List_UpgradeCarBodyTireAspectRatioRear"` | `fh6_db.sqlite` | `Id` | 7 | 1,865 | `core.upgrade_tire_aspect_ratios` (`axle='rear'`) |
| `raw_sqlite."List_UpgradeCarBodyTireWidthFront"` | `fh6_db.sqlite` | `Id` | 11 | 3,421 | `core.upgrade_tire_widths` (`axle='front'`) |
| `raw_sqlite."List_UpgradeCarBodyTireWidthRear"` | `fh6_db.sqlite` | `Id` | 11 | 3,519 | `core.upgrade_tire_widths` (`axle='rear'`) |
| `raw_sqlite."List_UpgradeCarBodyTrackSpacingFront"` | `fh6_db.sqlite` | `Id` | 7 | 2,110 | `core.upgrade_track_spacings` (`axle='front'`) |
| `raw_sqlite."List_UpgradeCarBodyTrackSpacingRear"` | `fh6_db.sqlite` | `Id` | 7 | 2,115 | `core.upgrade_track_spacings` (`axle='rear'`) |
| `raw_sqlite."List_UpgradeCarBodyWeight"` | `fh6_db.sqlite` | `Id` | 18 | 2,536 | `core.upgrade_body_weights` |
| `raw_sqlite."List_UpgradeDrivetrain"` | `fh6_db.sqlite` | `Id` | 11 | 1,352 | `core.upgrade_drivetrains` |
| `raw_sqlite."List_UpgradeDrivetrainClutch"` | `fh6_db.sqlite` | `Id` | 11 | 1,738 | `core.upgrade_clutches` |
| `raw_sqlite."List_UpgradeDrivetrainDifferential"` | `fh6_db.sqlite` | `Id` | 23 | 3,440 | `core.upgrade_differentials` |
| `raw_sqlite."List_UpgradeDrivetrainDriveline"` | `fh6_db.sqlite` | `Id` | 20 | 1,916 | `core.upgrade_drivelines` |
| `raw_sqlite."List_UpgradeDrivetrainTransmission"` | `fh6_db.sqlite` | `Id` | 25 | 4,986 | `core.upgrade_transmissions` |
| `raw_sqlite."List_UpgradeEngine"` | `fh6_db.sqlite` | `Id` | 12 | 2,944 | `core.upgrade_engines` |
| `raw_sqlite."List_UpgradeEngineCSC"` | `fh6_db.sqlite` | `Id` | 19 | 260 | `core.upgrade_forced_induction` (`fi_id = 300000000 + Id`) |
| `raw_sqlite."List_UpgradeEngineCamshaft"` | `fh6_db.sqlite` | `Id` | 17 | 1,706 | `core.upgrade_camshafts` |
| `raw_sqlite."List_UpgradeEngineDSC"` | `fh6_db.sqlite` | `Id` | 19 | 521 | `core.upgrade_forced_induction` (`fi_id = 400000000 + Id`) |
| `raw_sqlite."List_UpgradeEngineDisplacement"` | `fh6_db.sqlite` | `Id` | 9 | 1,791 | `core.upgrade_engine_bolt_ons` (`category='displacement'`) |
| `raw_sqlite."List_UpgradeEngineExhaust"` | `fh6_db.sqlite` | `Id` | 13 | 1,770 | `core.upgrade_engine_bolt_ons` (`category='exhaust'`) |
| `raw_sqlite."List_UpgradeEngineFlywheel"` | `fh6_db.sqlite` | `Id` | 9 | 2,060 | `core.upgrade_engine_bolt_ons` (`category='flywheel'`) |
| `raw_sqlite."List_UpgradeEngineFuelSystem"` | `fh6_db.sqlite` | `Id` | 13 | 1,649 | `core.upgrade_engine_bolt_ons` (`category='fuel_system'`) |
| `raw_sqlite."List_UpgradeEngineIgnition"` | `fh6_db.sqlite` | `Id` | 12 | 1,618 | `core.upgrade_engine_bolt_ons` (`category='ignition'`) |
| `raw_sqlite."List_UpgradeEngineIntake"` | `fh6_db.sqlite` | `Id` | 12 | 1,814 | `core.upgrade_engine_bolt_ons` (`category='intake'`) |
| `raw_sqlite."List_UpgradeEngineIntercooler"` | `fh6_db.sqlite` | `Id` | 13 | 1,617 | `core.upgrade_intercoolers` |
| `raw_sqlite."List_UpgradeEngineManifold"` | `fh6_db.sqlite` | `Id` | 9 | 817 | `core.upgrade_engine_bolt_ons` (`category='manifold'`) |
| `raw_sqlite."List_UpgradeEngineOilCooling"` | `fh6_db.sqlite` | `Id` | 10 | 1,664 | `core.upgrade_engine_bolt_ons` (`category='oil_cooling'`) |
| `raw_sqlite."List_UpgradeEnginePistonsCompression"` | `fh6_db.sqlite` | `Id` | 9 | 1,560 | `core.upgrade_engine_bolt_ons` (`category='pistons'`) |
| `raw_sqlite."List_UpgradeEngineRestrictorPlate"` | `fh6_db.sqlite` | `Id` | 9 | 109 | `core.upgrade_engine_bolt_ons` (`category='restrictor'`) |
| `raw_sqlite."List_UpgradeEngineTurboSingle"` | `fh6_db.sqlite` | `Id` | 20 | 1,005 | `core.upgrade_forced_induction` (`fi_id = 100000000 + Id`) |
| `raw_sqlite."List_UpgradeEngineTurboTwin"` | `fh6_db.sqlite` | `Id` | 20 | 1,154 | `core.upgrade_forced_induction` (`fi_id = 200000000 + Id`) |
| `raw_sqlite."List_UpgradeEngineValves"` | `fh6_db.sqlite` | `Id` | 9 | 1,845 | `core.upgrade_engine_bolt_ons` (`category='valves'`) |
| `raw_sqlite."List_UpgradeMotor"` | `fh6_db.sqlite` | `Id` | 10 | 33 | `core.upgrade_motors` |
| `raw_sqlite."List_UpgradeMotorParts"` | `fh6_db.sqlite` | `Id` | 10 | 50 | `core.upgrade_motor_parts` |
| `raw_sqlite."List_UpgradeRearWing"` | `fh6_db.sqlite` | `Id` | 14 | 1,642 | `core.upgrade_rear_wings` |
| `raw_sqlite."List_UpgradeRimSizeFront"` | `fh6_db.sqlite` | `Id` | 10 | 2,295 | `core.upgrade_rim_sizes` (`axle='front'`) |
| `raw_sqlite."List_UpgradeRimSizeRear"` | `fh6_db.sqlite` | `Id` | 10 | 2,299 | `core.upgrade_rim_sizes` (`axle='rear'`) |
| `raw_sqlite."List_UpgradeSpringDamper"` | `fh6_db.sqlite` | `Id` | 21 | 2,708 | `core.upgrade_spring_dampers` |
| `raw_sqlite."List_UpgradeTireCompound"` | `fh6_db.sqlite` | `Id` | 18 | 6,590 | `core.upgrade_tire_compounds` |
| `raw_sqlite."List_Wheels"` | `fh6_db.sqlite` | `ID` | 18 | 1,248 | `core.wheels` |
| `raw_sqlite."Tuner_CarNames"` | `car_names.json` | `media_name` | 2 | 638 | `core.cars.tuner_display_name` |
| `raw_sqlite."Tuner_CarBuckets"` | `car_buckets.json` | `id` | 7 | 49 | `core.buckets` (merged) |
| `raw_sqlite."Tuner_CarBucketMap"` | `car_bucket_map.json` | `car_id` | 2 | 37 | `core.tuner_car_bucket_map` |

### 4.2 All 36 `zh-hans.html` `DATA` Keys & 28 `raw_html` Tables (`24,108` Total Rows)
Every top-level key in `const DATA = {...}` is stored both verbatim in `raw_html.raw_json_sections` (`JSONB`) and in normalized relational tables:

| `zh-hans.html` Key(s) | JSON Shape (Items) | `raw_html` Table | PK | Rows | Target `core` Table(s) |
|---|---|---|---|---|---|
| *(All 36 keys)* | `dict` (36) | `raw_html.raw_json_sections` | `section_key` | 36 | Lossless JSONB archive |
| `meta` | `dict` (21) | `raw_html.html_bundle_meta` | `bundle_id` | 1 | Bundle provenance |
| `rows` + `cols` | `list` (705 × 36) | `raw_html.cars` | `car_id` | 705 | `core.cars` |
| `fullRows` + `full` | `list` (705 × 151) | `raw_html.car_full_fields` | `car_id` | 705 | `core.cars` (45 HTML-only cars + `sqlite_html_diff`) |
| `curves` + `curveName` | `dict` (41 × 92) | `raw_html.tire_curves` | `tire_compound_id` | 41 | `core.tire_compounds` |
| `curveSchema` | `list` (92) | `raw_html.tire_curve_schema` | `field_index` | 92 | Metadata |
| `tires` | `dict` (705 / 7,054) | `raw_html.car_tires` | `(car_id, seq_idx)` | 7,054 | `core.html_extra_tires` |
| `swaps` | `dict` (685 / 3,453) | `raw_html.car_swaps` | `(car_id, seq_idx)` | 3,453 | `core.html_extra_swaps` |
| `asp` | `dict` (669) | `raw_html.engine_aspiration_map` | `engine_id` | 669 | Aspiration-map lookup |
| `wide` | `dict` (116 / 129) | `raw_html.car_widebodies` | `(car_id, seq_idx)` | 129 | `core.html_widebody_kits` |
| `wideFull` (`s`) | `dict` (116) | `raw_html.car_widebody_stock` | `car_id` | 116 | `core.html_widebody_kits` |
| `wideFull` (`k`) | `dict` (116 / 129) | `raw_html.car_widebody_kits` | `(car_id, seq_idx)` | 129 | `core.html_widebody_kits` |
| `aero` | `dict` (705 `s` + 917 `k`) | `raw_html.car_aero_rear` | `(car_id, is_stock, seq_idx)` | 1,622 | Rear aero HTML reference |
| `aeroF` | `dict` (705 `s` + 843 `k`) | `raw_html.car_aero_front` | `(car_id, is_stock, seq_idx)` | 1,548 | Front aero HTML reference |
| `tireW` | `dict` (705) | `raw_html.car_tire_widths` | `car_id` | 705 | Tire width HTML summary |
| `susp` | `dict` (705) | `raw_html.car_suspension_links` | `car_id` | 705 | `core.html_suspension_links` |
| `suspType` | `dict` (94) | `raw_html.suspension_types` | `susp_type_id` | 94 | `core.html_suspension_links` |
| `rearSteer` | `dict` (9) | `raw_html.rear_steer_profiles` | `rear_steer_id` | 9 | `core.html_suspension_links` |
| `steerSet` | `dict` (7) | `raw_html.steer_settings` | `steer_set_id` | 7 | `core.html_suspension_links` |
| `driveMode` | `dict` (14) | `raw_html.drive_modes` | `car_id` | 14 | `core.html_drive_modes` |
| `games` | `dict` (705) | `raw_html.car_games` | `(car_id, seq_idx)` | 3,849 | `core.html_car_games` |
| `tierRows`, `tierNames`, `tierGroups` | `dict` (394 / 762) | `raw_html.car_tiers` | `(car_id, seq_idx)` | 762 | `core.html_tiers` |
| `tier` | `dict` (394 / 762) | `raw_html.car_tier_summary` | `(car_id, seq_idx)` | 762 | `core.html_tier_summary` |
| `countries` | `list` (14) | `raw_html.countries` | `country_id` | 14 | `core.countries` |
| `buckets` | `list` (49) | `raw_html.buckets` | `bucket_id` | 49 | `core.buckets` |
| `glossary` | `list` (199) | `raw_html.glossary` | `seq_idx` | 199 | `core.glossary` |
| `fk` | `dict` (16 sub-dicts) | `raw_html.fk_dictionaries` | `(field_name, code_id)` | 328 | `core.fk_dictionaries`, `core.car_makes` |
| `full`, `cols`, `groups`, `bodyFields`, `betterMax`, `betterMin`, `brief`, `uniform`, `tierNames`, `tierGroups` | metadata dicts/lists | `raw_html.field_metadata` | `(meta_kind, seq_idx)` | 311 | Field dictionary & UI metadata |

### 4.3 Consolidated `core` Schema Summary (52 Tables + `core.v_car_complete_profile`)
- **Core Reference & Vehicle Tables (14):** `core.cars` (176 cols), `core.car_makes` (9), `core.car_part_names` (2), `core.upgrade_part_catalog` (8), `core.car_bodies` (20), `core.drivetrains` (4), `core.engines` (24), `core.motors` (12), `core.wheels` (18), `core.aero_physics` (25), `core.anti_sway_physics` (7), `core.spring_damper_physics` (47), `core.tire_compounds` (213), `core.torque_curves` (5).
- **Core Upgrade Tables (25):** `core.upgrade_engines` (12), `core.upgrade_forced_induction` (28), `core.upgrade_camshafts` (17), `core.upgrade_intercoolers` (13), `core.upgrade_engine_bolt_ons` (18), `core.upgrade_motors` (10), `core.upgrade_motor_parts` (10), `core.upgrade_drivetrains` (11), `core.upgrade_transmissions` (25), `core.upgrade_clutches` (11), `core.upgrade_drivelines` (20), `core.upgrade_differentials` (23), `core.upgrade_tire_compounds` (18), `core.upgrade_spring_dampers` (21), `core.upgrade_brakes` (32), `core.upgrade_anti_sway` (10), `core.upgrade_rear_wings` (14), `core.upgrade_car_bodies` (10), `core.upgrade_body_weights` (19), `core.upgrade_chassis_stiffness` (16), `core.upgrade_body_aero_parts` (18), `core.upgrade_tire_widths` (12), `core.upgrade_tire_aspect_ratios` (8), `core.upgrade_track_spacings` (8), `core.upgrade_rim_sizes` (11).
- **Core HTML-Supplemental & Tuner Tables (13):** `core.html_extra_swaps` (12), `core.html_extra_tires` (11), `core.html_widebody_kits` (26), `core.html_drive_modes` (9), `core.html_tiers` (11), `core.html_tier_summary` (4), `core.html_suspension_links` (19), `core.html_car_games` (3), `core.buckets` (11), `core.tuner_car_bucket_map` (2), `core.countries` (5), `core.glossary` (6), `core.fk_dictionaries` (3).
- **Consolidated Profile View:** `core.v_car_complete_profile` (705 rows).

---

## 5. Physics Engine Mapping (`Services/`, `Models/`, `fh6_db.py` -> PL/pgSQL & Views)

### 5.1 Metadata & Composite Types (`physics.*`)
- `physics.constants`: **131** constants seeded from `PhysicsConstants.cs`, `UnitConverter.cs`, `Converters.cs`, `PowerCalculator.cs`, `CalculationHelpers.cs`, `SuspensionCalculator.cs`, `BrakeCalculator.cs`, `GearingCalculator.cs`, `LaunchControlCalculator.cs`, `SelectedParts.cs`, `TuningPhysicsContext.cs`, `CarSpecController.cs`, `CarCard.cs`, and `fh6_db.py`.
- `physics.domain_annotations`: **37** documented rules, schema gotchas, blind spots, and anomalies from `CLAUDE.md`, `ROADMAP.md`, `MIGRATION_CHECKLIST.md`, `AGENTS.md`, `Services/`, and `fh6_db.py`.
- **Composite Types:** `physics.t_selected_parts`, `physics.t_tuning_constraints`, `physics.t_mass_and_balance`, `physics.t_power_result`, `physics.t_tune_result`.

### 5.2 Complete Class & Method Mapping -> PL/pgSQL (`05_physics_functions_and_views.sql`)

| Source Class / Module | Source Methods & Responsibilities | PostgreSQL PL/pgSQL / View Target |
|---|---|---|
| `Services/PhysicsConstants.cs` & `Services/UnitConverter.cs` | Physical constants, unit conversions (`HpToWatt`, `DeciKwToHp`, `NmRpmToHp`, `NmmToLbsIn`, `PsiToBar`, etc.) | `physics.constants` (131 rows) & `physics.fn_generate_tune` display outputs |
| `Converters/Converters.cs` | Spring rate x10 display (`NMm`, `KgfMm`) vs `LbsIn` | `physics.fn_generate_tune` (`spring_*_display_nmm/kgf/lbs`) |
| `fh6-tuner-main/fh6_db.py` | `spring_display_scale`, `Fh6DB.load_car/load_body/load_ranges/load_differential`, `ASPIRATION` dict bug note | `physics.fn_spring_display_scale`, `physics.v_car_tuning_bounds`, `physics.domain_annotations` (`electric_marker_aspiration_id_8`) |
| `Models/SelectedParts.cs` | `ComputeTotalMass`, `BodyKitCurbWeightDiff`, `WheelTierMassDiff`, `ComputeTotalWeightDistDiff`, `ComputeWeightDistFront`, `IsStock` ignore & Intercooler `IsStock` fix, non-double-count `WheelStyle+Rim/Width` | `physics.t_selected_parts`, `physics.fn_default_selected_parts`, `physics.fn_compute_mass_and_balance` |
| `Models/TuningConstraints.cs` | Constraint defaults & `ApplyPhysicsBounds` | `physics.t_tuning_constraints`, `physics.fn_default_constraints`, `physics.fn_generate_tune` |
| `Models/CarCard.cs` & `ViewModels/CarSpecController.cs` | `PopulateCarFromDb` (stock `CdABodyEstimate` back-solve with `0.80`), `ComputeStockTopGearRedlineSpeedMs`, `PowerPeakRPM`, `TorquePeakRPM` | `physics.fn_compute_cda_estimate`, `physics.fn_calculate_power` |
| `ViewModels/MainViewModel.cs` | `MapPartIdsToEnums`, `TireTypeFromCompoundLevel`, `UpdateAspirationTypeFromForcedInduction`, `UpdateTireAndWheelData` | `physics.fn_generate_tune` state & enum resolution |
| `Services/PartDisplayNameResolver.cs` | `EquivalentProfile` plus-sizing formula | `physics.fn_equivalent_profile` |
| `Services/TuningPhysicsContext.cs` | `ComputeRotationalInertiaFactor`, `DifferentialSupportsFullTuning` (`Level IN (3,5,6,7)`), `DifferentialSupportsDecel`, `HasRealAero`, part resolution | `physics.fn_compute_rotational_inertia`, `physics.fn_calc_aero`, `physics.fn_calc_differential`, `physics.fn_calc_suspension`, `physics.fn_calc_brakes`, `physics.fn_calc_gearing` |
| `Services/TorqueCurveSampler.cs` | `SampleTorqueNm`, `SolveCrossoverStep` (40-iter bisection) | `physics.fn_sample_torque_nm`, `physics.fn_solve_crossover_step` |
| `Services/PowerCalculator.cs` | `Calculate`, `CalcElectric`, `CalcIce`, `ApplyResults` (2-pass scaling), `ApplyClosedThrottleCurve`, `FiEfficiencyMultiplier`, `FiTorqueMultiplier`, `ApplyFiCore`, `LoadTorqueCurve`, `GenerateIceTorqueCurve`, `GenerateElectricTorqueCurve` | `physics.fn_calculate_power`, `physics.fn_load_torque_curve_resampled`, `physics.fn_generate_ice_torque_curve`, `physics.fn_generate_electric_torque_curve`, `physics.fn_compute_power_curve_from_torque`, `physics.fn_torque_rpm_peak`, `physics.fn_apply_fi_core`, `physics.fn_fi_efficiency_mult` |
| `Services/CalculationHelpers.cs` | `Clamp`, `EffectiveWtDist`, `ComputeEffectiveMaxSpeedKmh` (15-iter Newton-Raphson), `RollingResistanceCoefficient`, `GetSeasonGripFactor`, `GetPowerDeliveryFactors` | `physics.fn_safe_finite`, `physics.fn_clamp`, `physics.fn_round_even`, `physics.fn_effective_wt_dist`, `physics.fn_rolling_resistance_coef`, `physics.fn_season_grip_factor`, `physics.fn_compute_effective_max_speed_kmh` |
| `Services/AeroCalculator.cs` | `CalculateAero` | `physics.fn_calc_aero` |
| `Services/TireCalculator.cs` | `CalculateTirePressure` | `physics.fn_calc_tire_pressure` |
| `Services/AlignmentCalculator.cs` | `CalculateCamber`, `CalculateToe`, `CalculateCaster` | `physics.fn_calc_alignment` |
| `Services/SuspensionCalculator.cs` | `CalculateARB`, `CalculateSprings`, `CalculateRideHeight`, `CalculateDampers`, `SpringRideHeightFix` | `physics.fn_calc_suspension`, `physics.fn_spring_ride_height_fix` |
| `Services/BrakeCalculator.cs` | `CalculateBrakes` | `physics.fn_calc_brakes` |
| `Services/DifferentialCalculator.cs` | `CalculateDifferential` | `physics.fn_calc_differential` |
| `Services/GearingCalculator.cs` | `CalcRecommendedGearCount`, `GetDisciplineGearParams`, `CalcDragInitialFirstGear`, `CalculateDragTrapSpeedKmh`, `BuildDisciplineRatios`, `CalculateGearing`, `PostValidateAndRecalculate`, `RpmDropFix` | `physics.fn_calc_recommended_gear_count`, `physics.fn_get_discipline_gear_params`, `physics.fn_calc_drag_initial_first_gear`, `physics.fn_calc_drag_trap_speed_kmh`, `physics.fn_build_discipline_ratios`, `physics.fn_calc_gearing`, `physics.fn_rpm_drop_fix` |
| `Services/LaunchControlCalculator.cs` | `CalculateLaunchControl`, `GetStallFloor` | `physics.fn_calc_launch_control` |
| `Services/TuneGeneratorService.cs` | `Generate` (including 3-pass Aero/Speed & 3-pass Drag LaunchControl loop + PostValidate) | `physics.fn_generate_tune` + views `physics.v_car_stock_vs_max_upgrades`, `physics.v_car_tuning_bounds`, `physics.v_car_stock_road_tune` |

---

## 6. Parity & Validation Results (`<= 0.1%` Tolerance)

### 6.1 Executed Verification Summary
1. **`TuneMaster.Tests` (.NET 8 isolated scratch run against `etl/cache/fh6_db.sqlite`):**
   - Command: `dotnet test ... --filter "DbIntegrationCalculatorTests|PowerCalculatorBoltOnTests|TorqueCurveSamplerTests|BodyKitTests|CalculatorUnitTests"`
   - Result: **257 / 257 PASSED** (`0` failed, `0` skipped), including fleet sweep (`cars=394`, `engine-combos=2090`, `bad=0`, `maxedHitsCeiling=2080/2090`).
2. **`etl/validate_parity.py`:**
   - Static SQL & DDL check: **PASS** (8/8 `.sql` files, UTF-8 no BOM, single-chunk naming `01_seed_raw_sqlite.sql` / `02_seed_raw_html.sql` with 0 stale seed files, `CREATE EXTENSION IF NOT EXISTS plpgsql;` verified, `ddl_sha256` synced, all chunks `< 20 MB`, balanced parens/quotes/`$$`, `BEGIN`/`COMMIT`, `SET search_path` on all 40 functions, `43/43` PL/pgSQL blocks checked with `0` untyped `RECORD` declarations, `0` `%ROWTYPE IS [NOT] NULL` traps, `0` unguarded `p_constraints.<field>` dereferences, and `0` undeclared `v_*/p_*` variables, zero SQLite-isms, batch size `<= 500`).
   - Cache & SQLite read-only hygiene: **PASS** (`fh6_db.sqlite` accessed via `?mode=ro&immutable=1`, zero `-shm`/`-wal` sidecars in `etl/cache/`).
   - Extraction & cross-reference parity: **PASS** (`60` SQLite tables / `101,321` rows + `3` Tuner JSON tables / `724` rows = `102,045` rows; `36` HTML keys / `28` `raw_html` tables / `24,108` rows; `660 + 45 = 705` cars; `0` orphans; `2,940` unique `fi_id`s; `1,725` torque curves; `41` tire compounds).
   - Python physics parity checks: **PASS** (`max_rel_err_observed = 0.0 <= 0.001` across `spring_display_scale` [3250, 2542, 3369, 3413], Fairlady Z `344` FI calibration [ST=344 / TT=344 / CSC=316 / DSC=317], Supra `461` widebody hood `-5.0 kg`, `VW_GolfR_22` `1547.88336675 kg`, and Car `251` missing-`IsStock` intercooler `1369.314 kg`).
   - Live PostgreSQL 16 execution: **`VERIFICADO`** (`docker_postgres_16_alpine`, `run1_rc = 0`, `run2_rc = 0`).
3. **PostgreSQL Assertions Authored in `06_validation_checks.sql` (`<= 0.1%` relative error):**
   - Full row-count verification across all 63 `raw_sqlite` tables (`102,045`), all 28 `raw_html` tables (`24,108`), all 36 `raw_json_sections` keys, `core.cars` (`705 = 660 + 45`), `core.upgrade_forced_induction` (`2,940` distinct `fi_id`s), `physics.constants` (`>= 131`), `physics.domain_annotations` (`>= 37`), and all 4 views (`705`, `660`, `660`, `660`).
   - Explicit HTML-only exception guard on `physics.fn_generate_tune(278)`.
   - Exact C# reference parity assertions generated via `TuneMaster` against `fh6_db.sqlite`:
     - `247` Race (`Road`, `Rally`, `Drag/Half`, `Drift`), `251` (`Level=1, Profile=7`), `295`, `423`, `1367` (`Drag/Quarter` + manual/auto), `3631` (Valkyrie AMR Pro `12,188` rpm + manual/auto), `461` (Supra RZ widebody hood `-5.0 kg`), `3767` (NSX Liberty Walk), `4094`/`4260` (Nismo decel diff), `4162` (Sprinter FE `Road`, `Drag Q/H/M`, Drag tire `4162009`), `4168`/`1599`/`3072` (`IsStock` nonzero raw `MassDiff` invariant), `VW_GolfR_22` (`StockWheelID=14249`), `344` (Fairlady Z `ST=344/TT=344/CSC=316/DSC=317`), `1200`/`2636`/`3785` (Road gearing), `3445` (Taycan Turbo S Electric), `4315` (`OilCooling` invariance), `251` (missing `IsStock` intercooler `+20.0 kg` & `+3.7 hp`), `1295` (DSC no double-boost), `2372` (`WheelStyle + ResizedRim` no double count).

---

## 7. Known Source Gaps & Limitations (Preserved from Original Sources)

1. **Dynamic Post-Upgrade PI (`ROADMAP.md #20`):** Stock `class_id`, `class_letter`, and `pi` (`PerformanceIndex`) are preserved on `core.cars`, but dynamic post-upgrade PI recalculation is not implemented in `TuneMaster` and therefore not modeled in `physics`.
2. **`TireAspectRatio` Unmodeled Mass (`CLAUDE.md`):** `List_UpgradeCarBodyTireAspectRatioFront/Rear` contains no `MassDiff` column in `fh6_db.sqlite`; the ~2–6 kg real in-game mass change on sidewall changes remains unmodeled.
3. **Blind Spot on Stock Rim Diameter `<= 15"` (`CLAUDE.md`):** 172/651 cars (`26%`, e.g. Car `4162` Sprinter FE 13") have stock rims `<= 15"` outside the 17–24" calibration set for `TireWidthMassCoef = 2.6` and `RimSizeMassCoef = 1.10`.
4. **`CurbWeight` Accuracy (`ROADMAP.md #6`):** `Data_Car.CurbWeight * 100` exhibits `+-10 kg` variance against in-game weight on a subset of cars.
5. **Intercooler Missing `IsStock` Rows (`CLAUDE.md`):** 269/620 (`43%`) FI-capable engines lack an `IsStock` row in `List_UpgradeEngineIntercooler`; both `SelectedParts` and `05_physics_functions_and_views.sql` handle this explicitly by subtracting only genuine `IsStock = TRUE` rows (`0` / `1.0` when absent).
6. **`fh6-tuner-main/fh6_db.py` Inverted `ASPIRATION` Dict:** `fh6_db.py` line 20 defines `ASPIRATION = {..., 6: "Electric", 8: "Centrifugal"}` with keys `6` and `8` swapped relative to `Data_Car.AspirationTypeId` (`6 = Centrifugal`, `8 = Electric` verified in `TuneMaster`). `05_physics_functions_and_views.sql` uses the verified mapping (`8 = Electric`, `6 = Centrifugal`) and documents the Python source bug in `physics.domain_annotations`.
7. **`List_TorqueCurve` & `Data_UpgradePart` Source Quirks:** `Data_UpgradePart` contains a blank-`TableName` row (`PartName = 'Aspiration'`); 45 HTML-only cars lack SQLite physics/upgrade tables (`has_full_physics = FALSE`); 5 `driveMode` entries belong to NPC/removed car IDs (`core_car_id = NULL`).
