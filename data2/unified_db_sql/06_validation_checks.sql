-- =============================================================================
-- 06_validation_checks.sql
-- FH6 Unified Physics & Car Database — Parity, Completeness & Integrity Gate
-- Owner: Equipe 4 — Auditoria, Paridade & QA (Validation)
-- Idempotent: Read-only assertions & diagnostic SELECTs; safe for re-execution
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Data Completeness & Integrity Checks (raw_sqlite, raw_html, core, physics)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    v_tbl              TEXT;
    v_expected         BIGINT;
    v_cnt              BIGINT;
    v_sqlite_sum       BIGINT := 0;
    v_html_sum         BIGINT := 0;
    v_json_keys        INTEGER;
    v_total_cars       INTEGER;
    v_full_phys        INTEGER;
    v_html_only        INTEGER;
    v_orphans          INTEGER;
    v_bad_ang          INTEGER;
    v_fi_total         INTEGER;
    v_fi_distinct      INTEGER;
    v_fi_bad_stride    INTEGER;
    v_fi_st            INTEGER;
    v_fi_tt            INTEGER;
    v_fi_csc           INTEGER;
    v_fi_dsc           INTEGER;
    v_tc_cnt           INTEGER;
    v_tire_cnt         INTEGER;
    v_prof_cnt         INTEGER;
    v_const_cnt        INTEGER;
    v_ann_cnt          INTEGER;
    v_v_stock_max      INTEGER;
    v_v_bounds         INTEGER;
    v_v_road           INTEGER;
    v_guard_raised     BOOLEAN := FALSE;
BEGIN
    -- 1A. All 60 SQLite tables + 3 Tuner JSON tables in raw_sqlite (102,045 total rows)
    FOR v_tbl, v_expected IN
        SELECT * FROM (VALUES
            ('CarPartNames', 6),
            ('Data_Car', 660),
            ('Data_CarBody', 779),
            ('Data_Drivetrain', 662),
            ('Data_Engine', 670),
            ('Data_Motor', 19),
            ('Data_UpgradePart', 50),
            ('List_AeroPhysics', 1726),
            ('List_AntiSwayPhysics', 3072),
            ('List_CarMake', 90),
            ('List_SpringDamperPhysics', 5414),
            ('List_TireCompound', 41),
            ('List_TorqueCurve', 1725),
            ('List_UpgradeAntiSwayFront', 1518),
            ('List_UpgradeAntiSwayRear', 1554),
            ('List_UpgradeBrakes', 1668),
            ('List_UpgradeCarBody', 779),
            ('List_UpgradeCarBodyChassisStiffness', 2227),
            ('List_UpgradeCarBodyFrontBumper', 1736),
            ('List_UpgradeCarBodyHood', 1204),
            ('List_UpgradeCarBodyRearBumper', 1052),
            ('List_UpgradeCarBodySideSkirt', 1053),
            ('List_UpgradeCarBodyTireAspectRatioFront', 1849),
            ('List_UpgradeCarBodyTireAspectRatioRear', 1865),
            ('List_UpgradeCarBodyTireWidthFront', 3421),
            ('List_UpgradeCarBodyTireWidthRear', 3519),
            ('List_UpgradeCarBodyTrackSpacingFront', 2110),
            ('List_UpgradeCarBodyTrackSpacingRear', 2115),
            ('List_UpgradeCarBodyWeight', 2536),
            ('List_UpgradeDrivetrain', 1352),
            ('List_UpgradeDrivetrainClutch', 1738),
            ('List_UpgradeDrivetrainDifferential', 3440),
            ('List_UpgradeDrivetrainDriveline', 1916),
            ('List_UpgradeDrivetrainTransmission', 4986),
            ('List_UpgradeEngine', 2944),
            ('List_UpgradeEngineCSC', 260),
            ('List_UpgradeEngineCamshaft', 1706),
            ('List_UpgradeEngineDSC', 521),
            ('List_UpgradeEngineDisplacement', 1791),
            ('List_UpgradeEngineExhaust', 1770),
            ('List_UpgradeEngineFlywheel', 2060),
            ('List_UpgradeEngineFuelSystem', 1649),
            ('List_UpgradeEngineIgnition', 1618),
            ('List_UpgradeEngineIntake', 1814),
            ('List_UpgradeEngineIntercooler', 1617),
            ('List_UpgradeEngineManifold', 817),
            ('List_UpgradeEngineOilCooling', 1664),
            ('List_UpgradeEnginePistonsCompression', 1560),
            ('List_UpgradeEngineRestrictorPlate', 109),
            ('List_UpgradeEngineTurboSingle', 1005),
            ('List_UpgradeEngineTurboTwin', 1154),
            ('List_UpgradeEngineValves', 1845),
            ('List_UpgradeMotor', 33),
            ('List_UpgradeMotorParts', 50),
            ('List_UpgradeRearWing', 1642),
            ('List_UpgradeRimSizeFront', 2295),
            ('List_UpgradeRimSizeRear', 2299),
            ('List_UpgradeSpringDamper', 2708),
            ('List_UpgradeTireCompound', 6590),
            ('List_Wheels', 1248),
            ('Tuner_CarNames', 638),
            ('Tuner_CarBuckets', 49),
            ('Tuner_CarBucketMap', 37)
        ) AS t(tbl, expected_cnt)
    LOOP
        EXECUTE format('SELECT COUNT(*) FROM raw_sqlite.%I', v_tbl) INTO v_cnt;
        IF v_cnt <> v_expected THEN
            RAISE EXCEPTION 'raw_sqlite.% row count mismatch: got %, expected %',
                v_tbl, v_cnt, v_expected;
        END IF;
        v_sqlite_sum := v_sqlite_sum + v_cnt;
    END LOOP;

    IF v_sqlite_sum <> 102045 THEN
        RAISE EXCEPTION 'raw_sqlite total row sum mismatch: got %, expected 102045', v_sqlite_sum;
    END IF;

    -- 1B. All 28 raw_html tables (24,108 total rows) + 36 raw_json_sections keys
    FOR v_tbl, v_expected IN
        SELECT * FROM (VALUES
            ('html_bundle_meta', 1),
            ('raw_json_sections', 36),
            ('cars', 705),
            ('car_full_fields', 705),
            ('tire_curves', 41),
            ('tire_curve_schema', 92),
            ('car_tires', 7054),
            ('car_swaps', 3453),
            ('engine_aspiration_map', 669),
            ('car_widebodies', 129),
            ('car_widebody_stock', 116),
            ('car_widebody_kits', 129),
            ('car_aero_rear', 1622),
            ('car_aero_front', 1548),
            ('car_tire_widths', 705),
            ('car_suspension_links', 705),
            ('suspension_types', 94),
            ('rear_steer_profiles', 9),
            ('steer_settings', 7),
            ('drive_modes', 14),
            ('car_games', 3849),
            ('car_tiers', 762),
            ('car_tier_summary', 762),
            ('countries', 14),
            ('buckets', 49),
            ('glossary', 199),
            ('fk_dictionaries', 328),
            ('field_metadata', 311)
        ) AS t(tbl, expected_cnt)
    LOOP
        EXECUTE format('SELECT COUNT(*) FROM raw_html.%I', v_tbl) INTO v_cnt;
        IF v_cnt <> v_expected THEN
            RAISE EXCEPTION 'raw_html.% row count mismatch: got %, expected %',
                v_tbl, v_cnt, v_expected;
        END IF;
        v_html_sum := v_html_sum + v_cnt;
    END LOOP;

    IF v_html_sum <> 24108 THEN
        RAISE EXCEPTION 'raw_html total row sum mismatch: got %, expected 24108', v_html_sum;
    END IF;

    SELECT COUNT(*) INTO v_json_keys
      FROM raw_html.raw_json_sections
     WHERE section_key = ANY(ARRAY[
         'cols','countries','rows','groups','full','fullRows','tires',
         'curves','curveSchema','curveName','glossary','fk','betterMax',
         'betterMin','brief','buckets','swaps','asp','wide','wideFull',
         'bodyFields','aero','aeroF','uniform','games','tier','tierRows',
         'tierNames','tierGroups','tireW','susp','suspType','rearSteer',
         'steerSet','driveMode','meta'
     ]);
    IF v_json_keys <> 36 THEN
        RAISE EXCEPTION 'raw_html.raw_json_sections missing expected keys: found %/36', v_json_keys;
    END IF;

    -- 1C. core.cars provenance, orphans & HTML-only null-physics invariants
    SELECT COUNT(*),
           COUNT(*) FILTER (WHERE data_source = 'sqlite+html' AND has_full_physics = TRUE),
           COUNT(*) FILTER (WHERE data_source = 'html_only' AND has_full_physics = FALSE),
           COUNT(*) FILTER (WHERE has_full_physics = FALSE AND (
               sim_peak_ang_vel IS NOT NULL
               OR sim_peak_torque_ang_vel IS NOT NULL
               OR sim_redline_ang_vel IS NOT NULL
           ))
      INTO v_total_cars, v_full_phys, v_html_only, v_bad_ang
      FROM core.cars;

    SELECT COUNT(*) INTO v_orphans
      FROM raw_sqlite."Data_Car" dc
     WHERE NOT EXISTS (SELECT 1 FROM core.cars c WHERE c.car_id = dc."Id");

    IF v_total_cars <> 705 OR v_full_phys <> 660 OR v_html_only <> 45 THEN
        RAISE EXCEPTION 'core.cars split mismatch: total=%, full=%, html_only=% (expected 705/660/45)',
            v_total_cars, v_full_phys, v_html_only;
    END IF;
    IF v_orphans <> 0 THEN
        RAISE EXCEPTION 'Found % SQLite car orphans absent from core.cars', v_orphans;
    END IF;
    IF v_bad_ang <> 0 THEN
        RAISE EXCEPTION 'Found % HTML-only cars with fabricated non-NULL sim_*_ang_vel', v_bad_ang;
    END IF;

    -- 1D. Forced Induction FiKindStride = 100,000,000 collision check
    SELECT COUNT(*),
           COUNT(DISTINCT fi_id),
           COUNT(*) FILTER (WHERE fi_id <> raw_id::bigint + fi_stride_offset::bigint
               OR (fi_kind = 'SingleTurbo' AND fi_stride_offset <> 100000000)
               OR (fi_kind = 'TwinTurbo'   AND fi_stride_offset <> 200000000)
               OR (fi_kind = 'CSC'         AND fi_stride_offset <> 300000000)
               OR (fi_kind = 'DSC'         AND fi_stride_offset <> 400000000)),
           COUNT(*) FILTER (WHERE fi_kind = 'SingleTurbo'),
           COUNT(*) FILTER (WHERE fi_kind = 'TwinTurbo'),
           COUNT(*) FILTER (WHERE fi_kind = 'CSC'),
           COUNT(*) FILTER (WHERE fi_kind = 'DSC')
      INTO v_fi_total, v_fi_distinct, v_fi_bad_stride, v_fi_st, v_fi_tt, v_fi_csc, v_fi_dsc
      FROM core.upgrade_forced_induction;

    IF v_fi_total <> 2940 OR v_fi_distinct <> 2940 OR v_fi_bad_stride <> 0 THEN
        RAISE EXCEPTION 'FI disambiguation failed: total=%, distinct=%, bad_stride=%',
            v_fi_total, v_fi_distinct, v_fi_bad_stride;
    END IF;
    IF v_fi_st <> 1005 OR v_fi_tt <> 1154 OR v_fi_csc <> 260 OR v_fi_dsc <> 521 THEN
        RAISE EXCEPTION 'FI kind counts mismatch: ST=%, TT=%, CSC=%, DSC=%',
            v_fi_st, v_fi_tt, v_fi_csc, v_fi_dsc;
    END IF;

    -- 1E. Core & Physics Views / Metadata counts
    SELECT COUNT(*) INTO v_tc_cnt FROM core.torque_curves;
    SELECT COUNT(*) INTO v_tire_cnt FROM core.tire_compounds;
    SELECT COUNT(*) INTO v_prof_cnt FROM core.v_car_complete_profile;
    SELECT COUNT(*) INTO v_const_cnt FROM physics.constants;
    SELECT COUNT(*) INTO v_ann_cnt FROM physics.domain_annotations;
    SELECT COUNT(*) INTO v_v_stock_max FROM physics.v_car_stock_vs_max_upgrades;
    SELECT COUNT(*) INTO v_v_bounds FROM physics.v_car_tuning_bounds;
    SELECT COUNT(*) INTO v_v_road FROM physics.v_car_stock_road_tune;

    IF v_tc_cnt <> 1725 OR v_tire_cnt <> 41 OR v_prof_cnt <> 705 THEN
        RAISE EXCEPTION 'Core reference count mismatch: torque_curves=%, tire_compounds=%, profile=%',
            v_tc_cnt, v_tire_cnt, v_prof_cnt;
    END IF;
    IF v_const_cnt < 131 OR v_ann_cnt < 37 THEN
        RAISE EXCEPTION 'Physics metadata under-populated: constants=% (<131), annotations=% (<37)',
            v_const_cnt, v_ann_cnt;
    END IF;
    IF v_v_stock_max <> 660 OR v_v_bounds <> 660 OR v_v_road <> 660 THEN
        RAISE EXCEPTION 'Physics views row count mismatch: stock_vs_max=%, bounds=%, road_tune=% (expected 660 each)',
            v_v_stock_max, v_v_bounds, v_v_road;
    END IF;

    -- 1F. Explicit HTML-only guard: fn_generate_tune(278) MUST raise an exception
    BEGIN
        PERFORM physics.fn_generate_tune(278);
        v_guard_raised := FALSE;
    EXCEPTION WHEN OTHERS THEN
        v_guard_raised := TRUE;
    END;
    IF NOT v_guard_raised THEN
        RAISE EXCEPTION 'HTML-only guard failed: physics.fn_generate_tune(278) did not raise an exception';
    END IF;

    RAISE NOTICE 'Gate Check 1 (Completeness & Integrity): PASSED (102,045 raw_sqlite + 24,108 raw_html + 705 core.cars + 2,940 FI + 660 physics views + HTML-only guard)';
END $$;

-- -----------------------------------------------------------------------------
-- 2. Physics Unit-Level & Real-DB Parity Assertions (<= 0.1% relative error)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION pg_temp.fn_assert_rel(
    p_label    TEXT,
    p_actual   DOUBLE PRECISION,
    p_expected DOUBLE PRECISION
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = physics, core, public
AS $$
BEGIN
    IF p_actual IS NULL THEN
        RAISE EXCEPTION 'Parity failure [%]: actual is NULL, expected %', p_label, p_expected;
    END IF;
    IF ABS(p_expected) < 1e-9 THEN
        IF ABS(p_actual - p_expected) > 1e-4 THEN
            RAISE EXCEPTION 'Parity failure [%]: actual=%, expected=%', p_label, p_actual, p_expected;
        END IF;
    ELSE
        IF ABS(p_actual - p_expected) / ABS(p_expected) > 0.001 THEN
            RAISE EXCEPTION 'Parity failure [%]: actual=%, expected=%, rel_err=% > 0.1%%',
                p_label, p_actual, p_expected,
                ROUND((ABS(p_actual - p_expected) / ABS(p_expected) * 100.0)::numeric, 4);
        END IF;
    END IF;
END;
$$;

DO $$
DECLARE
    v_tol_rel      CONSTANT DOUBLE PRECISION := 0.001; -- 0.1% relative tolerance
    v_p            physics.t_selected_parts;
    v_t            physics.t_tune_result;
    v_m            physics.t_mass_and_balance;
    v_pwr          physics.t_power_result;
    v_pwr2         physics.t_power_result;
    v_peaky        DOUBLE PRECISION[];
    v_flat         DOUBLE PRECISION[];
    v_peaky_step   DOUBLE PRECISION;
    v_flat_step    DOUBLE PRECISION;
    v_tq_before    DOUBLE PRECISION;
    v_tq_after     DOUBLE PRECISION;
    v_spd_low      DOUBLE PRECISION;
    v_spd_high     DOUBLE PRECISION;
    v_spd_draggy   DOUBLE PRECISION;
    v_diff_lvl     INTEGER;
    v_diff_prof    INTEGER;
    v_diff_racc    DOUBLE PRECISION;
    v_fb_cnt_stk   INTEGER;
    v_fb_cnt_kit   INTEGER;
    v_trk_stk_f    DOUBLE PRECISION;
    v_trk_kit_f    DOUBLE PRECISION;
    v_hood_diff    DOUBLE PRECISION;
    v_shift_rpm    DOUBLE PRECISION;
    v_rpm_prev     DOUBLE PRECISION;
    v_rpm_curr     DOUBLE PRECISION;
    v_r_auto       physics.t_tune_result;
    v_r_man        physics.t_tune_result;
    v_golf_id      INTEGER;
    v_wheel_id     INTEGER;
    v_max_full     DOUBLE PRECISION;
    v_max_closed   DOUBLE PRECISION;
    i              INTEGER;

BEGIN
    -- ── 2A. Unit-level checks ────────────────────────────────────────────────
    PERFORM pg_temp.fn_assert_rel('sample_torque(1000)', physics.fn_sample_torque_nm(ARRAY[0,100,200,300]::double precision[], 3000, 1000), 100.0);
    PERFORM pg_temp.fn_assert_rel('sample_torque(1500)', physics.fn_sample_torque_nm(ARRAY[0,100,200,300]::double precision[], 3000, 1500), 150.0);
    PERFORM pg_temp.fn_assert_rel('sample_torque(-500)', physics.fn_sample_torque_nm(ARRAY[0,100,200,300]::double precision[], 3000, -500), 0.0);
    PERFORM pg_temp.fn_assert_rel('sample_torque(5000)', physics.fn_sample_torque_nm(ARRAY[0,100,200,300]::double precision[], 3000, 5000), 300.0);
    IF physics.fn_equivalent_profile(255, 40, 335) <> 30 THEN
        RAISE EXCEPTION 'fn_equivalent_profile(255,40,335) = %, expected 30', physics.fn_equivalent_profile(255, 40, 335);
    END IF;

    -- Spring display scale from fh6_db.py
    PERFORM pg_temp.fn_assert_rel('spring_scale(3250)', physics.fn_spring_display_scale(3250, NULL), 1.667);
    PERFORM pg_temp.fn_assert_rel('spring_scale(2542)', physics.fn_spring_display_scale(2542, NULL), 1.51);
    PERFORM pg_temp.fn_assert_rel('spring_scale(3369)', physics.fn_spring_display_scale(3369, NULL), 1.41);
    PERFORM pg_temp.fn_assert_rel('spring_scale(3413)', physics.fn_spring_display_scale(3413, NULL), 1.28);
    PERFORM pg_temp.fn_assert_rel('spring_scale(fit 1450kg)', physics.fn_spring_display_scale(NULL, 1450.0), 1.28);
    PERFORM pg_temp.fn_assert_rel('spring_scale(fit 2048kg)', physics.fn_spring_display_scale(NULL, 2048.0), 1.667);

    -- SolveCrossoverStep: peaky vs flat & no force dip
    v_peaky := ARRAY[]::double precision[];
    v_flat  := ARRAY[]::double precision[];
    FOR i IN 0..95 LOOP
        IF i <= 52 THEN
            v_peaky := array_append(v_peaky, 200.0 + 300.0 * i / 52.0);
            v_flat  := array_append(v_flat,  200.0 + 300.0 * i / 52.0);
        ELSE
            v_peaky := array_append(v_peaky, 500.0 * (1.0 - 0.85 * (i - 52) / 43.0));
            v_flat  := array_append(v_flat,  500.0 * (1.0 - 0.10 * (i - 52) / 43.0));
        END IF;
    END LOOP;
    v_peaky_step := physics.fn_solve_crossover_step(v_peaky, 8000.0, 7600.0, 0.68, 0.86);
    v_flat_step  := physics.fn_solve_crossover_step(v_flat,  8000.0, 7600.0, 0.68, 0.86);
    IF v_peaky_step IS NULL OR v_flat_step IS NULL OR NOT (v_peaky_step < v_flat_step) THEN
        RAISE EXCEPTION 'SolveCrossoverStep failed: peaky=%, flat=%', v_peaky_step, v_flat_step;
    END IF;
    v_tq_before := physics.fn_sample_torque_nm(v_peaky, 8000.0, 7600.0);
    v_tq_after  := physics.fn_sample_torque_nm(v_peaky, 8000.0, 7600.0 * v_peaky_step) * v_peaky_step;
    IF v_tq_after < v_tq_before * 0.95 THEN
        RAISE EXCEPTION 'SolveCrossoverStep force dip: after=% < 0.95 * before=%', v_tq_after, v_tq_before;
    END IF;
    IF physics.fn_solve_crossover_step(ARRAY[1.0]::double precision[], 8000.0, 7000.0, 0.6, 0.9) IS NOT NULL THEN
        RAISE EXCEPTION 'SolveCrossoverStep should return NULL on 1-point curve';
    END IF;

    -- Effective max speed monotonicity
    v_spd_low    := physics.fn_compute_effective_max_speed_kmh(200.0, 1400.0, 0.70, 0.0, 0.0, 1.0, 'Sport');
    v_spd_high   := physics.fn_compute_effective_max_speed_kmh(500.0, 1400.0, 0.70, 0.0, 0.0, 1.0, 'Sport');
    v_spd_draggy := physics.fn_compute_effective_max_speed_kmh(500.0, 1400.0, 0.70, 100.0, 200.0, 1.0, 'Sport');
    IF NOT (v_spd_high > v_spd_low AND v_spd_draggy < v_spd_high) THEN
        RAISE EXCEPTION 'EffectiveMaxSpeedKmh monotonicity failed: low=%, high=%, draggy=%',
            v_spd_low, v_spd_high, v_spd_draggy;
    END IF;

    -- ── 2B. Car 247 Race Build (Road, Rally, Drag/Half, Drift) ───────────────
    v_p := physics.fn_default_selected_parts();
    v_p.spring_damper_part_id   := 247003;
    v_p.anti_sway_front_part_id := 247003;
    v_p.anti_sway_rear_part_id  := 247003;
    v_p.rear_wing_part_id       := 247001;
    v_p.differential_part_id    := 1003;
    v_p.brake_part_id           := 247003;

    v_t := physics.fn_generate_tune(247, 'Road', 'Summer', 'Quarter', v_p, NULL);
    PERFORM pg_temp.fn_assert_rel('247_race_road.total_mass_kg',           v_t.total_mass_kg,           1150.571008);
    PERFORM pg_temp.fn_assert_rel('247_race_road.power_hp',                v_t.power_hp,                150.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.torque_nm',               v_t.torque_nm,               176.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.max_rpm',                 v_t.max_rpm,                 7756.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.effective_max_speed_kmh', v_t.effective_max_speed_kmh, 228.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.tire_pressure_front',     v_t.tire_pressure_front,     2.17);
    PERFORM pg_temp.fn_assert_rel('247_race_road.camber_front',            v_t.camber_front,            -3.5);
    PERFORM pg_temp.fn_assert_rel('247_race_road.camber_rear',             v_t.camber_rear,             -2.4);
    PERFORM pg_temp.fn_assert_rel('247_race_road.arb_front',               v_t.arb_front,               32.2);
    PERFORM pg_temp.fn_assert_rel('247_race_road.arb_rear',                v_t.arb_rear,                50.6);
    PERFORM pg_temp.fn_assert_rel('247_race_road.spring_front',            v_t.spring_front,            68.9);
    PERFORM pg_temp.fn_assert_rel('247_race_road.spring_rear',             v_t.spring_rear,             71.6);
    PERFORM pg_temp.fn_assert_rel('247_race_road.spring_front_disp_nmm',   v_t.spring_front_display_nmm, 689.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.ride_height_front',       v_t.ride_height_front,       94.7);
    PERFORM pg_temp.fn_assert_rel('247_race_road.ride_height_rear',        v_t.ride_height_rear,        148.4);
    PERFORM pg_temp.fn_assert_rel('247_race_road.rebound_front',           v_t.rebound_front,           11.2);
    PERFORM pg_temp.fn_assert_rel('247_race_road.bump_front',              v_t.bump_front,              6.6);
    PERFORM pg_temp.fn_assert_rel('247_race_road.aero_rear',               v_t.aero_rear,               142.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.diff_accel',              v_t.diff_accel,              50.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.diff_decel',              v_t.diff_decel,              20.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.brake_balance',           v_t.brake_balance,           50.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.brake_pressure',          v_t.brake_pressure,          93.0);
    PERFORM pg_temp.fn_assert_rel('247_race_road.final_drive',             v_t.final_drive,             2.68);
    PERFORM pg_temp.fn_assert_rel('247_race_road.gear1',                   v_t.gear_ratios[1],          3.56);
    PERFORM pg_temp.fn_assert_rel('247_race_road.gear5',                   v_t.gear_ratios[5],          1.43);

    v_t := physics.fn_generate_tune(247, 'Rally', 'Summer', 'Quarter', v_p, NULL);
    PERFORM pg_temp.fn_assert_rel('247_race_rally.effective_max_speed_kmh', v_t.effective_max_speed_kmh, 236.0);
    PERFORM pg_temp.fn_assert_rel('247_race_rally.spring_front',            v_t.spring_front,            58.3);
    PERFORM pg_temp.fn_assert_rel('247_race_rally.spring_rear',             v_t.spring_rear,             46.7);
    PERFORM pg_temp.fn_assert_rel('247_race_rally.aero_rear',               v_t.aero_rear,               106.0);
    PERFORM pg_temp.fn_assert_rel('247_race_rally.final_drive',             v_t.final_drive,             2.68);

    v_t := physics.fn_generate_tune(247, 'Drag', 'Summer', 'Half', v_p, NULL);
    PERFORM pg_temp.fn_assert_rel('247_race_drag_half.spring_front',       v_t.spring_front,            86.4);
    PERFORM pg_temp.fn_assert_rel('247_race_drag_half.spring_rear',        v_t.spring_rear,             40.0);
    PERFORM pg_temp.fn_assert_rel('247_race_drag_half.final_drive',        v_t.final_drive,             3.53);
    PERFORM pg_temp.fn_assert_rel('247_race_drag_half.gear1',              v_t.gear_ratios[1],          2.71);
    PERFORM pg_temp.fn_assert_rel('247_race_drag_half.launch_control_rpm', v_t.launch_control_rpm,      5900.0);
    IF v_t.gear_ratios[1] >= 5.3 THEN
        RAISE EXCEPTION 'Car 247 Drag/Half first gear pinned near 5.5 clamp: %', v_t.gear_ratios[1];
    END IF;

    v_t := physics.fn_generate_tune(247, 'Drift', 'Summer', 'Quarter', v_p, NULL);
    PERFORM pg_temp.fn_assert_rel('247_race_drift.spring_front',           v_t.spring_front,            63.5);
    PERFORM pg_temp.fn_assert_rel('247_race_drift.spring_rear',            v_t.spring_rear,             42.4);
    PERFORM pg_temp.fn_assert_rel('247_race_drift.arb_rear',               v_t.arb_rear,                60.0);
    PERFORM pg_temp.fn_assert_rel('247_race_drift.diff_accel',             v_t.diff_accel,              91.0);
    PERFORM pg_temp.fn_assert_rel('247_race_drift.final_drive',            v_t.final_drive,             2.32);

    -- ── 2C. Car 251 Non-Adjustable Diff (Level=1, DifferentialProfileID=7) ──
    SELECT df.level, df.differential_profile_id, df.rear_limited_slip_torque_accel
      INTO v_diff_lvl, v_diff_prof, v_diff_racc
      FROM core.upgrade_drivetrains ud
      JOIN core.upgrade_differentials df ON df.drivetrain_id = ud.drivetrain_id
     WHERE ud.ordinal = 251 AND ud.is_stock = TRUE AND df.is_stock = TRUE
     LIMIT 1;
    IF v_diff_lvl <> 1 OR v_diff_prof <> 7 THEN
        RAISE EXCEPTION 'Car 251 stock diff unexpected: level=%, profile=%',
            v_diff_lvl, v_diff_prof;
    END IF;
    v_t := physics.fn_generate_tune(251, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('251_stock_road.mass',      v_t.total_mass_kg,           1342.634);
    PERFORM pg_temp.fn_assert_rel('251_stock_road.power_hp',  v_t.power_hp,                241.4);
    PERFORM pg_temp.fn_assert_rel('251_stock_road.eff_max',   v_t.effective_max_speed_kmh, 263.0);
    PERFORM pg_temp.fn_assert_rel('251_stock_road.diff_acc',  v_t.diff_accel,              20.0);
    PERFORM pg_temp.fn_assert_rel('251_stock_road.fd',        v_t.final_drive,             2.20);

    -- ── 2D. Cars 295, 423, 1367, 3631, 1200, 2636, 3785 ──────────────────────
    v_t := physics.fn_generate_tune(295, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('295_stock_road.power_hp', v_t.power_hp, 187.4);
    PERFORM pg_temp.fn_assert_rel('295_stock_road.fd',       v_t.final_drive, 2.58);

    v_t := physics.fn_generate_tune(423, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('423_stock_road.power_hp', v_t.power_hp, 200.0);
    PERFORM pg_temp.fn_assert_rel('423_stock_road.fd',       v_t.final_drive, 2.23);

    v_t := physics.fn_generate_tune(1367, 'Drag', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('1367_drag_q.power_hp',    v_t.power_hp,                394.1);
    PERFORM pg_temp.fn_assert_rel('1367_drag_q.fd',          v_t.final_drive,             5.85);
    PERFORM pg_temp.fn_assert_rel('1367_drag_q.gear1',       v_t.gear_ratios[1],          1.92);
    PERFORM pg_temp.fn_assert_rel('1367_drag_q.launch',      v_t.launch_control_rpm,      3800.0);
    IF NOT (v_t.recommended_gear_count = 3 AND array_length(v_t.gear_ratios, 1) = 6) THEN
        RAISE EXCEPTION 'Car 1367 Drag/Q gear counts unexpected: rec=%, len=%',
            v_t.recommended_gear_count, array_length(v_t.gear_ratios, 1);
    END IF;
    -- Verify useful gears (1..rec) show ascending post-shift landing RPM
    v_shift_rpm := v_t.max_rpm * 0.95;
    v_rpm_prev := v_shift_rpm * v_t.gear_ratios[2] / v_t.gear_ratios[1];
    v_rpm_curr := v_shift_rpm * v_t.gear_ratios[3] / v_t.gear_ratios[2];
    IF NOT (v_rpm_curr > v_rpm_prev) THEN
        RAISE EXCEPTION 'Car 1367 Drag/Q useful gears compressed: rpm1->2=%, rpm2->3=%', v_rpm_prev, v_rpm_curr;
    END IF;

    -- Valkyrie AMR Pro (3631)
    v_t := physics.fn_generate_tune(3631, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('3631_stock_road.power_hp', v_t.power_hp, 1000.3);
    PERFORM pg_temp.fn_assert_rel('3631_stock_road.max_rpm',  v_t.max_rpm,  12188.0);
    PERFORM pg_temp.fn_assert_rel('3631_stock_road.fd',       v_t.final_drive, 4.10);
    PERFORM pg_temp.fn_assert_rel('3631_stock_road.eff_max',  v_t.effective_max_speed_kmh, 552.0);
    IF v_t.actual_max_speed_kmh > v_t.effective_max_speed_kmh * 1.08 THEN
        RAISE EXCEPTION 'Car 3631 geared top speed % overshoots eff_max %',
            v_t.actual_max_speed_kmh, v_t.effective_max_speed_kmh;
    END IF;

    -- Manual vs Auto transmission differs on 1367 and 3631
    v_p := physics.fn_default_selected_parts(); v_p.is_manual_transmission := FALSE;
    v_r_auto := physics.fn_generate_tune(1367, 'Road', 'Summer', 'Quarter', v_p, NULL);
    v_p.is_manual_transmission := TRUE;
    v_r_man  := physics.fn_generate_tune(1367, 'Road', 'Summer', 'Quarter', v_p, NULL);
    PERFORM pg_temp.fn_assert_rel('1367_auto.fd',   v_r_auto.final_drive, 2.48);
    PERFORM pg_temp.fn_assert_rel('1367_manual.fd', v_r_man.final_drive,  4.24);

    v_p.is_manual_transmission := FALSE;
    v_r_auto := physics.fn_generate_tune(3631, 'Road', 'Summer', 'Quarter', v_p, NULL);
    v_p.is_manual_transmission := TRUE;
    v_r_man  := physics.fn_generate_tune(3631, 'Road', 'Summer', 'Quarter', v_p, NULL);
    PERFORM pg_temp.fn_assert_rel('3631_auto.fd',   v_r_auto.final_drive, 4.10);
    PERFORM pg_temp.fn_assert_rel('3631_manual.fd', v_r_man.final_drive,  4.17);

    -- Cars 1200, 2636, 3785 Road gearing
    v_t := physics.fn_generate_tune(1200, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('1200_stock_road.power_hp', v_t.power_hp, 643.1);
    PERFORM pg_temp.fn_assert_rel('1200_stock_road.fd',       v_t.final_drive, 3.21);
    v_t := physics.fn_generate_tune(2636, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('2636_stock_road.power_hp', v_t.power_hp, 360.1);
    PERFORM pg_temp.fn_assert_rel('2636_stock_road.fd',       v_t.final_drive, 4.60);
    v_t := physics.fn_generate_tune(3785, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('3785_stock_road.power_hp', v_t.power_hp, 276.2);
    PERFORM pg_temp.fn_assert_rel('3785_stock_road.fd',       v_t.final_drive, 2.20);

    -- ── 2E. Body Kits: 461 Supra RZ (-5.0 kg hood) & 3767 NSX Liberty Walk ──
    SELECT ba.mass_diff INTO v_hood_diff
      FROM core.upgrade_body_aero_parts ba
     WHERE ba.part_kind = 'hood' AND ba.car_body_id = 461001 AND ba.is_stock = TRUE;
    PERFORM pg_temp.fn_assert_rel('461_widebody_stock_hood.mass_diff', v_hood_diff, -5.0);
    v_p := physics.fn_default_selected_parts();
    v_p.body_kit_part_id := 461100;
    v_p.hood_part_id     := 461100;
    v_m := physics.fn_compute_mass_and_balance(461, v_p);
    PERFORM pg_temp.fn_assert_rel('461_widebody_mass', v_m.total_mass_kg, 1510.0);

    SELECT COUNT(*) INTO v_fb_cnt_stk FROM core.upgrade_body_aero_parts WHERE part_kind = 'front_bumper' AND car_body_id = 3767000;
    SELECT COUNT(*) INTO v_fb_cnt_kit FROM core.upgrade_body_aero_parts WHERE part_kind = 'front_bumper' AND car_body_id = 3767001;
    SELECT model_front_track_outer INTO v_trk_stk_f FROM core.car_bodies WHERE car_body_id = 3767000;
    SELECT model_front_track_outer INTO v_trk_kit_f FROM core.car_bodies WHERE car_body_id = 3767001;
    IF NOT (v_fb_cnt_stk > 1 AND v_fb_cnt_kit = 1 AND v_trk_kit_f > v_trk_stk_f) THEN
        RAISE EXCEPTION 'Car 3767 Liberty Walk check failed: fb_stk=%, fb_kit=%, trk_stk=%, trk_kit=%',
            v_fb_cnt_stk, v_fb_cnt_kit, v_trk_stk_f, v_trk_kit_f;
    END IF;

    -- ── 2F. Nismo Decel Diffs (4094, 4260 — AWD DriveTypeID=3 -> RearLockTargets(Road, AWD) decel=0.30 -> 30%)
    v_t := physics.fn_generate_tune(4094, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('4094_stock_road.power_hp',   v_t.power_hp,    599.9);
    PERFORM pg_temp.fn_assert_rel('4094_stock_road.diff_decel', v_t.diff_decel,  30.0);
    PERFORM pg_temp.fn_assert_rel('4094_stock_road.fd',         v_t.final_drive, 2.91);
    v_t := physics.fn_generate_tune(4260, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('4260_stock_road.power_hp',   v_t.power_hp,    599.9);
    PERFORM pg_temp.fn_assert_rel('4260_stock_road.diff_decel', v_t.diff_decel,  30.0);

    -- ── 2G. Car 4162 Sprinter FE (13" rim, Road, Drag Q/H/M, Drag tire) ─────
    v_t := physics.fn_generate_tune(4162, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('4162_road.power_hp', v_t.power_hp, 200.8);
    PERFORM pg_temp.fn_assert_rel('4162_road.fd',       v_t.final_drive, 2.50);
    v_t := physics.fn_generate_tune(4162, 'Drag', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('4162_drag_q.fd',     v_t.final_drive, 4.89);
    PERFORM pg_temp.fn_assert_rel('4162_drag_q.launch', v_t.launch_control_rpm, 6500.0);
    v_t := physics.fn_generate_tune(4162, 'Drag', 'Summer', 'Half', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('4162_drag_h.fd',     v_t.final_drive, 4.04);
    v_t := physics.fn_generate_tune(4162, 'Drag', 'Summer', 'Mile', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('4162_drag_m.fd',     v_t.final_drive, 3.88);
    v_p := physics.fn_default_selected_parts();
    v_p.tire_compound_part_id := 4162009;
    v_t := physics.fn_generate_tune(4162, 'Drag', 'Summer', 'Quarter', v_p, NULL);
    PERFORM pg_temp.fn_assert_rel('4162_drag_tire.tp_f',   v_t.tire_pressure_front, 1.32);
    PERFORM pg_temp.fn_assert_rel('4162_drag_tire.tp_r',   v_t.tire_pressure_rear,  1.00);
    PERFORM pg_temp.fn_assert_rel('4162_drag_tire.fd',     v_t.final_drive,         4.13);
    PERFORM pg_temp.fn_assert_rel('4162_drag_tire.launch', v_t.launch_control_rpm,  6300.0);

    -- ── 2H. IsStock Nonzero Raw MassDiff Invariant (4168, 1599, 3072) ────────
    v_p := physics.fn_default_selected_parts(); v_p.chassis_stiffness_part_id := 4168003;
    v_m := physics.fn_compute_mass_and_balance(4168, v_p);
    PERFORM pg_temp.fn_assert_rel('4168_is_stock_chassis.mass', v_m.total_mass_kg, (SELECT curb_weight * 100.0 FROM core.cars WHERE car_id = 4168));
    PERFORM pg_temp.fn_assert_rel('4168_is_stock_chassis.wd',   v_m.weight_dist_front_pct, (SELECT weight_distribution * 100.0 FROM core.cars WHERE car_id = 4168));

    v_p := physics.fn_default_selected_parts(); v_p.hood_part_id := 1599000;
    v_m := physics.fn_compute_mass_and_balance(1599, v_p);
    PERFORM pg_temp.fn_assert_rel('1599_is_stock_hood.mass', v_m.total_mass_kg, (SELECT curb_weight * 100.0 FROM core.cars WHERE car_id = 1599));

    v_p := physics.fn_default_selected_parts(); v_p.front_bumper_part_id := 3072000;
    v_m := physics.fn_compute_mass_and_balance(3072, v_p);
    PERFORM pg_temp.fn_assert_rel('3072_is_stock_bumper.mass', v_m.total_mass_kg, (SELECT curb_weight * 100.0 FROM core.cars WHERE car_id = 3072));

    -- ── 2I. VW_GolfR_22 StockWheelID Tier Delta ──────────────────────────────
    SELECT car_id INTO v_golf_id FROM core.cars WHERE media_name = 'VW_GolfR_22';
    SELECT wheel_id INTO v_wheel_id FROM core.wheels WHERE is_stock = FALSE ORDER BY wheel_id LIMIT 1;
    v_p := physics.fn_default_selected_parts(); v_p.wheel_front_id := v_wheel_id;
    v_m := physics.fn_compute_mass_and_balance(v_golf_id, v_p);
    PERFORM pg_temp.fn_assert_rel('VW_GolfR_22.wheel_mass', v_m.total_mass_kg, 1547.88336675);

    -- ── 2J. Car 344 Fairlady Z FI Calibration (ST=344, TT=344, CSC=316, DSC=317)
    v_p := physics.fn_default_selected_parts(); v_p.forced_induction_part_id := 100098001;
    v_pwr := physics.fn_calculate_power(344, v_p);
    PERFORM pg_temp.fn_assert_rel('344_ST.power_hp', v_pwr.power_hp, 344.0);
    v_p.forced_induction_part_id := 200098001;
    v_pwr := physics.fn_calculate_power(344, v_p);
    PERFORM pg_temp.fn_assert_rel('344_TT.power_hp', v_pwr.power_hp, 344.0);
    v_p.forced_induction_part_id := 300098001;
    v_pwr := physics.fn_calculate_power(344, v_p);
    PERFORM pg_temp.fn_assert_rel('344_CSC.power_hp', v_pwr.power_hp, 316.0);
    v_p.forced_induction_part_id := 400098001;
    v_pwr := physics.fn_calculate_power(344, v_p);
    PERFORM pg_temp.fn_assert_rel('344_DSC.power_hp', v_pwr.power_hp, 317.0);

    -- ── 2K. Bolt-On & Mass Regression Guards ─────────────────────────────────
    -- OilCooling invariance (Car 4315: stock 4460000 vs race 4460003)
    v_p := physics.fn_default_selected_parts(); v_p.oil_cooling_part_id := 4460000;
    v_pwr := physics.fn_calculate_power(4315, v_p);
    v_p.oil_cooling_part_id := 4460003;
    v_pwr2 := physics.fn_calculate_power(4315, v_p);
    PERFORM pg_temp.fn_assert_rel('4315_oil_cooling_invariance', v_pwr2.power_hp, v_pwr.power_hp);

    -- Intercooler missing IsStock row (Car 251, Engine 5, FI 100005001, IC 5000)
    v_p := physics.fn_default_selected_parts(); v_p.forced_induction_part_id := 100005001;
    v_m := physics.fn_compute_mass_and_balance(251, v_p);
    v_pwr := physics.fn_calculate_power(251, v_p);
    PERFORM pg_temp.fn_assert_rel('251_no_ic.mass', v_m.total_mass_kg, 1349.314);
    PERFORM pg_temp.fn_assert_rel('251_no_ic.hp',   v_pwr.power_hp,    268.2);
    v_p.intercooler_part_id := 5000;
    v_m := physics.fn_compute_mass_and_balance(251, v_p);
    v_pwr := physics.fn_calculate_power(251, v_p);
    PERFORM pg_temp.fn_assert_rel('251_with_ic.mass', v_m.total_mass_kg, 1369.314);
    PERFORM pg_temp.fn_assert_rel('251_with_ic.hp',   v_pwr.power_hp,    271.9);

    -- CSC/DSC stock FI upgrade no double-boost (Car 1295, FI 400755003)
    v_p := physics.fn_default_selected_parts(); v_p.forced_induction_part_id := 400755003;
    v_pwr := physics.fn_calculate_power(1295, v_p);
    PERFORM pg_temp.fn_assert_rel('1295_dsc_upgrade.hp', v_pwr.power_hp, 249.9);

    -- WheelStyle + ResizedRim no double count (Car 2372, Wheel 314, Rim 2372001)
    v_p := physics.fn_default_selected_parts();
    v_m := physics.fn_compute_mass_and_balance(2372, v_p);
    PERFORM pg_temp.fn_assert_rel('2372_stock.mass', v_m.total_mass_kg, 1087.715);
    v_p.wheel_front_id := 314;
    v_p.rim_front_part_id := 2372001;
    v_m := physics.fn_compute_mass_and_balance(2372, v_p);
    PERFORM pg_temp.fn_assert_rel('2372_wheel_plus_rim.mass', v_m.total_mass_kg, 1089.11107725);

    -- Closed-throttle curve check (Car 247)
    v_pwr := physics.fn_calculate_power(247, NULL);
    SELECT MAX(x) INTO v_max_full FROM unnest(v_pwr.torque_curve_nm) x;
    SELECT MAX(x) INTO v_max_closed FROM unnest(v_pwr.closed_throttle_curve_nm) x;
    IF v_max_closed IS NULL OR NOT (v_max_closed < v_max_full) THEN
        RAISE EXCEPTION 'Car 247 closed-throttle curve check failed: closed=%, full=%', v_max_closed, v_max_full;
    END IF;

    -- Electric powertrain check (Car 3445 Porsche Taycan Turbo S)
    v_t := physics.fn_generate_tune(3445, 'Road', 'Summer', 'Quarter', NULL, NULL);
    PERFORM pg_temp.fn_assert_rel('3445_electric.power_hp', v_t.power_hp, 707.5);
    PERFORM pg_temp.fn_assert_rel('3445_electric.torque',   v_t.torque_nm, 1050.0);
    PERFORM pg_temp.fn_assert_rel('3445_electric.max_rpm',  v_t.max_rpm,   16000.0);
    IF v_t.recommended_gear_count <> 1 OR v_t.launch_control_rpm IS NOT NULL THEN
        RAISE EXCEPTION 'Car 3445 electric flags unexpected: rec_gears=%, launch=%',
            v_t.recommended_gear_count, v_t.launch_control_rpm;
    END IF;

    RAISE NOTICE 'Gate Check 2 (Unit & Real-DB Physics Parity <= 0.1%%): ALL PASSED';
END $$;

DROP FUNCTION IF EXISTS pg_temp.fn_assert_rel(TEXT, DOUBLE PRECISION, DOUBLE PRECISION);

-- -----------------------------------------------------------------------------
-- 3. Summary Diagnostic Queries
-- -----------------------------------------------------------------------------
SELECT
    data_source,
    has_full_physics,
    COUNT(*) AS car_count
FROM core.cars
GROUP BY data_source, has_full_physics
ORDER BY data_source;

SELECT
    fi_kind,
    fi_stride_offset,
    COUNT(*) AS row_count,
    MIN(fi_id) AS min_fi_id,
    MAX(fi_id) AS max_fi_id
FROM core.upgrade_forced_induction
GROUP BY fi_kind, fi_stride_offset
ORDER BY fi_stride_offset;

SELECT
    car_id,
    year,
    make_name,
    display_name,
    ROUND(stock_mass_kg::numeric, 1) AS stock_mass_kg,
    ROUND(stock_power_hp::numeric, 1) AS stock_hp,
    ROUND(max_upgrade_mass_kg::numeric, 1) AS max_mass_kg,
    ROUND(max_upgrade_power_hp::numeric, 1) AS max_hp,
    ROUND(ceiling_power_hp::numeric, 1) AS ceiling_hp
FROM physics.v_car_stock_vs_max_upgrades
WHERE car_id IN (247, 344, 461, 1367, 3445, 3631, 4162)
ORDER BY car_id;

COMMIT;
