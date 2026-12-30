-- =============================================================================
-- 05_physics_functions_and_views.sql
-- FH6 Unified Physics & Car Database — Native PL/pgSQL Physics Engine & Views
-- Owner: Equipe 3 — Engenharia de Fisica & PL/pgSQL (Physics Engine)
-- Idempotent: Safe for repeated execution via psql -v ON_ERROR_STOP=1
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Defensive Numeric, Rounding & Default-Struct Helpers
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_safe_finite(
    p_val      DOUBLE PRECISION,
    p_fallback DOUBLE PRECISION DEFAULT 0.0
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
BEGIN
    IF p_val IS NULL OR p_val = 'NaN'::double precision
       OR p_val = 'Infinity'::double precision
       OR p_val = '-Infinity'::double precision THEN
        RETURN p_fallback;
    END IF;
    RETURN p_val;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_clamp(
    p_val DOUBLE PRECISION,
    p_min DOUBLE PRECISION,
    p_max DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v DOUBLE PRECISION := physics.fn_safe_finite(p_val, p_min);
BEGIN
    -- Mirrors C# CalculationHelpers.Clamp: Math.Max(min, Math.Min(max, v))
    RETURN GREATEST(p_min, LEAST(p_max, v));
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_round_even(
    p_val    DOUBLE PRECISION,
    p_digits INTEGER DEFAULT 0
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_safe   DOUBLE PRECISION;
    v_scale  DOUBLE PRECISION;
    v_scaled DOUBLE PRECISION;
    v_floor  DOUBLE PRECISION;
    v_frac   DOUBLE PRECISION;
    v_sign   DOUBLE PRECISION;
    v_abs    DOUBLE PRECISION;
    v_res    DOUBLE PRECISION;
BEGIN
    v_safe := physics.fn_safe_finite(p_val, 0.0);
    IF p_digits < 0 THEN
        p_digits := 0;
    END IF;
    v_scale := POWER(10.0, p_digits);
    v_sign := CASE WHEN v_safe < 0.0 THEN -1.0 ELSE 1.0 END;
    v_abs := ABS(v_safe);
    v_scaled := v_abs * v_scale;
    v_floor := FLOOR(v_scaled);
    v_frac := v_scaled - v_floor;

    IF v_frac > 0.500000000001 THEN
        v_res := v_floor + 1.0;
    ELSIF v_frac < 0.499999999999 THEN
        v_res := v_floor;
    ELSE
        -- Exact .5 midpoint: round to even (matches C# Math.Round MidpointRounding.ToEven)
        IF MOD(v_floor::bigint, 2) = 0 THEN
            v_res := v_floor;
        ELSE
            v_res := v_floor + 1.0;
        END IF;
    END IF;
    RETURN (v_sign * v_res) / v_scale;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_default_selected_parts()
RETURNS physics.t_selected_parts
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v physics.t_selected_parts;
BEGIN
    v.is_manual_transmission       := FALSE;
    v.allow_gear_calculation       := TRUE;
    v.only_final_drive_calculation := FALSE;
    v.max_available_gear_count     := 10;
    RETURN v;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_default_constraints()
RETURNS physics.t_tuning_constraints
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v physics.t_tuning_constraints;
BEGIN
    v.apply_db_bounds         := TRUE;
    v.tire_pressure_front_min := 1.0;
    v.tire_pressure_front_max := 3.8;
    v.tire_pressure_rear_min  := 1.0;
    v.tire_pressure_rear_max  := 3.8;
    v.camber_front_min        := -5.0;
    v.camber_front_max        := 5.0;
    v.camber_rear_min         := -5.0;
    v.camber_rear_max         := 5.0;
    v.toe_front_min           := -1.0;
    v.toe_front_max           := 1.0;
    v.toe_rear_min            := -1.0;
    v.toe_rear_max            := 1.0;
    v.caster_min              := 1.0;
    v.caster_max              := 7.0;
    v.arb_front_min           := 0.0;
    v.arb_front_max           := 100.0;
    v.arb_rear_min            := 0.0;
    v.arb_rear_max            := 100.0;
    v.spring_front_min        := 10.0;
    v.spring_front_max        := 300.0;
    v.spring_rear_min         := 10.0;
    v.spring_rear_max         := 300.0;
    v.ride_height_front_min   := 50.0;
    v.ride_height_front_max   := 250.0;
    v.ride_height_rear_min    := 10.0;
    v.ride_height_rear_max    := 400.0;
    v.rebound_front_min       := 0.0;
    v.rebound_front_max       := 30.0;
    v.rebound_rear_min        := 0.0;
    v.rebound_rear_max        := 30.0;
    v.bump_front_min          := 0.0;
    v.bump_front_max          := 30.0;
    v.bump_rear_min           := 0.0;
    v.bump_rear_max           := 30.0;
    v.aero_front_min          := 0.0;
    v.aero_front_max          := 300.0;
    v.aero_rear_min           := 0.0;
    v.aero_rear_max           := 300.0;
    v.diff_accel_min          := 0.0;
    v.diff_accel_max          := 100.0;
    v.diff_decel_min          := 0.0;
    v.diff_decel_max          := 100.0;
    v.brake_balance_min       := 20.0;
    v.brake_balance_max       := 80.0;
    v.brake_pressure_min      := 20.0;
    v.brake_pressure_max      := 300.0;
    v.final_drive_min         := 2.2;
    v.final_drive_max         := 6.1;
    v.force_recommended_gears := FALSE;
    v.center_diff_bias        := 50.0;
    v.aero_balance            := 0.0;
    v.chassis_rotation        := 0.0;
    RETURN v;
END;
$$;

-- Ports fh6-tuner-main/fh6_db.py: spring_display_scale(car_id, mass_kg)
CREATE OR REPLACE FUNCTION physics.fn_spring_display_scale(
    p_car_id  INTEGER,
    p_mass_kg DOUBLE PRECISION DEFAULT NULL
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
BEGIN
    IF p_car_id = 3250 THEN RETURN 1.667; END IF; -- MER_E63SAMG_18
    IF p_car_id = 2542 THEN RETURN 1.51;  END IF; -- ALF_Giulia_16
    IF p_car_id = 3369 THEN RETURN 1.41;  END IF; -- CHE_Corvette_20
    IF p_car_id = 3413 THEN RETURN 1.28;  END IF; -- VW_GolfR_19
    IF p_mass_kg IS NOT NULL AND p_mass_kg > 0.0 THEN
        RETURN physics.fn_round_even(0.342 + 0.000647 * p_mass_kg, 3);
    END IF;
    RETURN 1.6667;
END;
$$;

-- Shared scalar helpers from CalculationHelpers.cs
CREATE OR REPLACE FUNCTION physics.fn_effective_wt_dist(
    p_wt_dist_front DOUBLE PRECISION,
    p_has_explicit  BOOLEAN,
    p_engine_pos    TEXT
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
BEGIN
    IF COALESCE(p_has_explicit, FALSE) THEN
        RETURN p_wt_dist_front;
    END IF;
    RETURN CASE COALESCE(p_engine_pos, 'Front')
        WHEN 'Front' THEN 55.0
        WHEN 'Mid'   THEN 48.0
        WHEN 'Rear'  THEN 40.0
        ELSE 50.0
    END;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_season_grip_factor(p_season TEXT)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
BEGIN
    RETURN CASE LOWER(COALESCE(TRIM(p_season), 'summer'))
        WHEN 'winter' THEN 0.85
        WHEN 'autumn' THEN 0.95
        WHEN 'spring' THEN 1.00
        ELSE 1.05
    END;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_rolling_resistance_coef(p_tire_type TEXT)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
BEGIN
    RETURN CASE LOWER(COALESCE(TRIM(p_tire_type), 'sport'))
        WHEN 'slick'     THEN 0.004
        WHEN 'semislick' THEN 0.005
        WHEN 'sport'     THEN 0.005
        WHEN 'street'    THEN 0.006
        WHEN 'stock'     THEN 0.007
        WHEN 'rally'     THEN 0.008
        WHEN 'winter'    THEN 0.009
        WHEN 'offroad'   THEN 0.011
        WHEN 'drag'      THEN 0.005
        WHEN 'drift'     THEN 0.005
        ELSE 0.006
    END;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_equivalent_profile(
    p_stock_width_mm INTEGER,
    p_stock_profile  INTEGER,
    p_width_mm       INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_sidewall_mm DOUBLE PRECISION;
    v_profile     DOUBLE PRECISION;
BEGIN
    IF COALESCE(p_width_mm, 0) <= 0 OR COALESCE(p_stock_width_mm, 0) <= 0 THEN
        RETURN COALESCE(p_stock_profile, 0);
    END IF;
    v_sidewall_mm := p_stock_width_mm::double precision * p_stock_profile::double precision / 100.0;
    v_profile := v_sidewall_mm / p_width_mm::double precision * 100.0;
    RETURN (physics.fn_round_even(v_profile / 5.0, 0) * 5.0)::integer;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Mass & Weight Distribution (SelectedParts.cs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_compute_mass_and_balance(
    p_car_id INTEGER,
    p_parts  physics.t_selected_parts DEFAULT NULL
)
RETURNS physics.t_mass_and_balance
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_car              core.cars%ROWTYPE;
    v_p                physics.t_selected_parts;
    v_total_mass       DOUBLE PRECISION;
    v_base_wd          DOUBLE PRECISION;
    v_wd_diff          DOUBLE PRECISION := NULL;
    v_engine_id        INTEGER := 0;
    v_stock_body_id    INTEGER;
    v_curr_body_id     INTEGER;
    v_stock_init_mass  DOUBLE PRECISION;
    v_kit_init_mass    DOUBLE PRECISION;
    v_stock_rim_tier   INTEGER := NULL;
    v_wheel_tier       INTEGER;
    v_rim_diam         DOUBLE PRECISION;
    v_tire_width       DOUBLE PRECISION;
    v_ic_mass          DOUBLE PRECISION;
    v_ic_stock_mass    DOUBLE PRECISION;
    v_ic_delta         DOUBLE PRECISION;
    v_part_mass        DOUBLE PRECISION;
    v_part_wd          DOUBLE PRECISION;
    v_part_stock       BOOLEAN;
    v_res              physics.t_mass_and_balance;
BEGIN
    SELECT c.*
      INTO v_car
      FROM core.cars c
     WHERE c.car_id = p_car_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Car % not found in core.cars', p_car_id;
    END IF;
    IF NOT v_car.has_full_physics THEN
        RAISE EXCEPTION 'Car % (%) has has_full_physics = false (html_only); mass/upgrade tables unavailable.', p_car_id, COALESCE(v_car.display_name, v_car.media_name, '');
    END IF;

    v_p := COALESCE(p_parts, physics.fn_default_selected_parts());

    v_total_mass := physics.fn_safe_finite(v_car.curb_weight, 14.0) * 100.0;
    v_base_wd := CASE
        WHEN COALESCE(v_car.weight_distribution, 0.0) > 0.0 THEN v_car.weight_distribution * 100.0
        ELSE 50.0
    END;

    -- Resolve effective engine_id for intercooler IsStock baseline lookup
    IF v_p.engine_swap_part_id IS NOT NULL THEN
        SELECT ue.engine_id INTO v_engine_id FROM core.upgrade_engines ue WHERE ue.id = v_p.engine_swap_part_id;
    END IF;
    IF COALESCE(v_engine_id, 0) <= 0 THEN
        SELECT ue.engine_id INTO v_engine_id
          FROM core.upgrade_engines ue
         WHERE ue.ordinal = p_car_id AND ue.is_stock = TRUE
         ORDER BY ue.id LIMIT 1;
    END IF;
    IF COALESCE(v_engine_id, 0) <= 0 THEN
        v_engine_id := COALESCE(v_car.engine_config_id, 0);
    END IF;

    -- Engine swap
    IF v_p.engine_swap_part_id IS NOT NULL THEN
        SELECT ue.is_stock, ue.mass_diff, ue.weight_dist_diff
          INTO v_part_stock, v_part_mass, v_part_wd
          FROM core.upgrade_engines ue WHERE ue.id = v_p.engine_swap_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            IF v_part_wd IS NOT NULL THEN v_wd_diff := COALESCE(v_wd_diff, 0.0) + v_part_wd; END IF;
        END IF;
    END IF;

    -- Camshaft
    IF v_p.camshaft_part_id IS NOT NULL THEN
        SELECT uc.is_stock, uc.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_camshafts uc WHERE uc.id = v_p.camshaft_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
        END IF;
    END IF;

    -- 11 Engine bolt-ons (mass_diff + optional weight_dist_diff on fuel_system, exhaust, oil_cooling)
    IF v_p.displacement_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'displacement' AND b.id = v_p.displacement_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.valves_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'valves' AND b.id = v_p.valves_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.pistons_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'pistons' AND b.id = v_p.pistons_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.fuel_system_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff, b.weight_dist_diff INTO v_part_stock, v_part_mass, v_part_wd
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'fuel_system' AND b.id = v_p.fuel_system_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            IF v_part_wd IS NOT NULL THEN v_wd_diff := COALESCE(v_wd_diff, 0.0) + v_part_wd; END IF;
        END IF;
    END IF;
    IF v_p.ignition_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'ignition' AND b.id = v_p.ignition_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.exhaust_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff, b.weight_dist_diff INTO v_part_stock, v_part_mass, v_part_wd
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'exhaust' AND b.id = v_p.exhaust_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            IF v_part_wd IS NOT NULL THEN v_wd_diff := COALESCE(v_wd_diff, 0.0) + v_part_wd; END IF;
        END IF;
    END IF;
    IF v_p.intake_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'intake' AND b.id = v_p.intake_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.flywheel_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'flywheel' AND b.id = v_p.flywheel_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.manifold_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'manifold' AND b.id = v_p.manifold_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.oil_cooling_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff, b.weight_dist_diff INTO v_part_stock, v_part_mass, v_part_wd
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'oil_cooling' AND b.id = v_p.oil_cooling_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            IF v_part_wd IS NOT NULL THEN v_wd_diff := COALESCE(v_wd_diff, 0.0) + v_part_wd; END IF;
        END IF;
    END IF;
    IF v_p.restrictor_part_id IS NOT NULL THEN
        SELECT b.is_stock, b.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_engine_bolt_ons b WHERE b.category = 'restrictor' AND b.id = v_p.restrictor_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;

    -- Forced induction: skip stock FI (baked into CurbWeight or EngineSwap MassDiff)
    IF v_p.forced_induction_part_id IS NOT NULL THEN
        SELECT fi.is_stock, fi.mass_diff, fi.weight_dist_diff
          INTO v_part_stock, v_part_mass, v_part_wd
          FROM core.upgrade_forced_induction fi
         WHERE fi.fi_id = v_p.forced_induction_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            IF v_part_wd IS NOT NULL THEN v_wd_diff := COALESCE(v_wd_diff, 0.0) + v_part_wd; END IF;
        END IF;
    END IF;

    -- Intercooler: subtract IsStock row's MassDiff ONLY when FI is installed (0 if no IsStock row exists)
    IF v_p.intercooler_part_id IS NOT NULL THEN
        SELECT ic.mass_diff INTO v_ic_mass
          FROM core.upgrade_intercoolers ic
         WHERE ic.id = v_p.intercooler_part_id;
        IF FOUND THEN
            v_ic_delta := COALESCE(v_ic_mass, 0.0);
            IF v_p.forced_induction_part_id IS NOT NULL THEN
                SELECT ic2.mass_diff INTO v_ic_stock_mass
                  FROM core.upgrade_intercoolers ic2
                 WHERE ic2.engine_id = v_engine_id AND ic2.is_stock = TRUE
                 ORDER BY ic2.id LIMIT 1;
                v_ic_delta := v_ic_delta - COALESCE(v_ic_stock_mass, 0.0);
            END IF;
            IF v_ic_delta > 0.0 THEN
                v_total_mass := v_total_mass + v_ic_delta;
            END IF;
        END IF;
    END IF;

    -- Chassis / drivetrain parts
    IF v_p.tire_compound_part_id IS NOT NULL THEN
        SELECT tc.is_stock, tc.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_tire_compounds tc WHERE tc.id = v_p.tire_compound_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.spring_damper_part_id IS NOT NULL THEN
        SELECT sd.is_stock, sd.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_spring_dampers sd WHERE sd.id = v_p.spring_damper_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.brake_part_id IS NOT NULL THEN
        SELECT br.is_stock, br.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_brakes br WHERE br.id = v_p.brake_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.differential_part_id IS NOT NULL THEN
        SELECT df.is_stock, df.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_differentials df WHERE df.id = v_p.differential_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.transmission_part_id IS NOT NULL THEN
        SELECT tr.is_stock, tr.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_transmissions tr WHERE tr.id = v_p.transmission_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.clutch_part_id IS NOT NULL THEN
        SELECT cl.is_stock, cl.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_clutches cl WHERE cl.id = v_p.clutch_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.driveline_part_id IS NOT NULL THEN
        SELECT dl.is_stock, dl.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_drivelines dl WHERE dl.id = v_p.driveline_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.rear_wing_part_id IS NOT NULL THEN
        SELECT rw.is_stock, rw.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_rear_wings rw WHERE rw.id = v_p.rear_wing_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.front_bumper_part_id IS NOT NULL THEN
        SELECT ba.is_stock, ba.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_body_aero_parts ba WHERE ba.part_kind = 'front_bumper' AND ba.id = v_p.front_bumper_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.rear_bumper_part_id IS NOT NULL THEN
        SELECT ba.is_stock, ba.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_body_aero_parts ba WHERE ba.part_kind = 'rear_bumper' AND ba.id = v_p.rear_bumper_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.side_skirt_part_id IS NOT NULL THEN
        SELECT ba.is_stock, ba.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_body_aero_parts ba WHERE ba.part_kind = 'side_skirt' AND ba.id = v_p.side_skirt_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.hood_part_id IS NOT NULL THEN
        SELECT ba.is_stock, ba.mass_diff, ba.weight_dist_diff INTO v_part_stock, v_part_mass, v_part_wd
          FROM core.upgrade_body_aero_parts ba WHERE ba.part_kind = 'hood' AND ba.id = v_p.hood_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            IF v_part_wd IS NOT NULL THEN v_wd_diff := COALESCE(v_wd_diff, 0.0) + v_part_wd; END IF;
        END IF;
    END IF;
    IF v_p.anti_sway_front_part_id IS NOT NULL THEN
        SELECT sw.is_stock, sw.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_anti_sway sw WHERE sw.axle = 'front' AND sw.id = v_p.anti_sway_front_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.anti_sway_rear_part_id IS NOT NULL THEN
        SELECT sw.is_stock, sw.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_anti_sway sw WHERE sw.axle = 'rear' AND sw.id = v_p.anti_sway_rear_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;

    -- Flat TireWidth (*2.6) & RimSize (*1.10) ONLY when axle wheel style is stock (NULL)
    IF v_p.wheel_front_id IS NULL THEN
        IF v_p.tire_width_front_part_id IS NOT NULL THEN
            SELECT tw.is_stock, tw.mass_diff INTO v_part_stock, v_part_mass
              FROM core.upgrade_tire_widths tw WHERE tw.axle = 'front' AND tw.id = v_p.tire_width_front_part_id;
            IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0) * 2.6; END IF;
        END IF;
        IF v_p.rim_front_part_id IS NOT NULL THEN
            SELECT rm.is_stock, rm.mass_diff INTO v_part_stock, v_part_mass
              FROM core.upgrade_rim_sizes rm WHERE rm.axle = 'front' AND rm.id = v_p.rim_front_part_id;
            IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0) * 1.10; END IF;
        END IF;
    END IF;
    IF v_p.wheel_rear_id IS NULL THEN
        IF v_p.tire_width_rear_part_id IS NOT NULL THEN
            SELECT tw.is_stock, tw.mass_diff INTO v_part_stock, v_part_mass
              FROM core.upgrade_tire_widths tw WHERE tw.axle = 'rear' AND tw.id = v_p.tire_width_rear_part_id;
            IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0) * 2.6; END IF;
        END IF;
        IF v_p.rim_rear_part_id IS NOT NULL THEN
            SELECT rm.is_stock, rm.mass_diff INTO v_part_stock, v_part_mass
              FROM core.upgrade_rim_sizes rm WHERE rm.axle = 'rear' AND rm.id = v_p.rim_rear_part_id;
            IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0) * 1.10; END IF;
        END IF;
    END IF;

    -- Track spacings and TireAspectRatio do not carry mass_diff in schema

    -- Drivetrain swap, Motor swap/part, Weight reduction, Chassis stiffness, CarBody kit
    IF v_p.drivetrain_swap_part_id IS NOT NULL THEN
        SELECT dt.is_stock, dt.mass_diff, dt.weight_dist_diff INTO v_part_stock, v_part_mass, v_part_wd
          FROM core.upgrade_drivetrains dt WHERE dt.id = v_p.drivetrain_swap_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            IF v_part_wd IS NOT NULL THEN v_wd_diff := COALESCE(v_wd_diff, 0.0) + v_part_wd; END IF;
        END IF;
    END IF;
    IF v_p.motor_swap_part_id IS NOT NULL THEN
        SELECT ms.is_stock, ms.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_motors ms WHERE ms.id = v_p.motor_swap_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.motor_part_id IS NOT NULL THEN
        SELECT mp.is_stock, mp.mass_diff INTO v_part_stock, v_part_mass
          FROM core.upgrade_motor_parts mp WHERE mp.id = v_p.motor_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.weight_reduction_part_id IS NOT NULL THEN
        SELECT wr.is_stock, COALESCE(wr.mass_diff, wr.mass - wr.initial_mass)
          INTO v_part_stock, v_part_mass
          FROM core.upgrade_body_weights wr WHERE wr.id = v_p.weight_reduction_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0); END IF;
    END IF;
    IF v_p.chassis_stiffness_part_id IS NOT NULL THEN
        SELECT cs.is_stock, cs.mass_diff, cs.weight_dist_diff INTO v_part_stock, v_part_mass, v_part_wd
          FROM core.upgrade_chassis_stiffness cs WHERE cs.id = v_p.chassis_stiffness_part_id;
        IF FOUND AND COALESCE(v_part_stock, FALSE) = FALSE THEN
            v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            IF v_part_wd IS NOT NULL THEN v_wd_diff := COALESCE(v_wd_diff, 0.0) + v_part_wd; END IF;
        END IF;
    END IF;

    v_stock_body_id := p_car_id * 1000;
    v_curr_body_id := v_stock_body_id;
    IF v_p.body_kit_part_id IS NOT NULL THEN
        SELECT cb.is_stock, cb.mass_diff, cb.car_body_id
          INTO v_part_stock, v_part_mass, v_curr_body_id
          FROM core.upgrade_car_bodies cb WHERE cb.id = v_p.body_kit_part_id;
        IF FOUND THEN
            v_curr_body_id := COALESCE(v_curr_body_id, v_stock_body_id);
            IF COALESCE(v_part_stock, FALSE) = FALSE THEN
                v_total_mass := v_total_mass + COALESCE(v_part_mass, 0.0);
            END IF;
        ELSE
            v_curr_body_id := v_stock_body_id;
        END IF;
    END IF;

    -- BodyKitCurbWeightDiff via List_UpgradeCarBodyWeight IsStock InitialMass
    IF v_curr_body_id <> v_stock_body_id THEN
        SELECT bw.initial_mass INTO v_stock_init_mass
          FROM core.upgrade_body_weights bw
         WHERE bw.car_body_id = v_stock_body_id AND bw.is_stock = TRUE
         ORDER BY bw.id LIMIT 1;
        SELECT bw.initial_mass INTO v_kit_init_mass
          FROM core.upgrade_body_weights bw
         WHERE bw.car_body_id = v_curr_body_id AND bw.is_stock = TRUE
         ORDER BY bw.id LIMIT 1;
        IF v_stock_init_mass IS NOT NULL AND v_kit_init_mass IS NOT NULL THEN
            v_total_mass := v_total_mass + (v_kit_init_mass - v_stock_init_mass);
        END IF;
    END IF;

    -- WheelTierMassDiff: StockWheelID first, MediaName fallback
    IF v_p.wheel_front_id IS NOT NULL OR v_p.wheel_rear_id IS NOT NULL THEN
        IF COALESCE(v_car.stock_wheel_id, 0) > 0 THEN
            SELECT w.mass_level INTO v_stock_rim_tier
              FROM core.wheels w WHERE w.wheel_id = v_car.stock_wheel_id;
        END IF;
        IF v_stock_rim_tier IS NULL AND COALESCE(v_car.media_name, '') <> '' THEN
            SELECT w.mass_level INTO v_stock_rim_tier
              FROM core.wheels w
             WHERE w.media_name = v_car.media_name AND w.is_stock = TRUE
             ORDER BY w.wheel_id LIMIT 1;
        END IF;

        IF v_stock_rim_tier IS NOT NULL THEN
            -- Front axle
            IF v_p.wheel_front_id IS NOT NULL THEN
                SELECT w.mass_level INTO v_wheel_tier FROM core.wheels w WHERE w.wheel_id = v_p.wheel_front_id;
                IF v_wheel_tier IS NOT NULL THEN
                    v_rim_diam := COALESCE(
                        (SELECT rm.wheel_diameter_in FROM core.upgrade_rim_sizes rm WHERE rm.axle = 'front' AND rm.id = v_p.rim_front_part_id),
                        v_car.front_wheel_diameter_in
                    );
                    v_tire_width := COALESCE(
                        (SELECT tw.tire_width_mm FROM core.upgrade_tire_widths tw WHERE tw.axle = 'front' AND tw.id = v_p.tire_width_front_part_id),
                        v_car.front_tire_width_mm
                    );
                    IF COALESCE(v_rim_diam, 0) > 0 AND COALESCE(v_tire_width, 0) > 0 THEN
                        v_total_mass := v_total_mass + (v_stock_rim_tier - v_wheel_tier)::double precision * 0.0000499 * v_rim_diam * v_rim_diam * v_tire_width * 0.5;
                    END IF;
                END IF;
            END IF;
            -- Rear axle
            IF v_p.wheel_rear_id IS NOT NULL THEN
                SELECT w.mass_level INTO v_wheel_tier FROM core.wheels w WHERE w.wheel_id = v_p.wheel_rear_id;
                IF v_wheel_tier IS NOT NULL THEN
                    v_rim_diam := COALESCE(
                        (SELECT rm.wheel_diameter_in FROM core.upgrade_rim_sizes rm WHERE rm.axle = 'rear' AND rm.id = v_p.rim_rear_part_id),
                        v_car.rear_wheel_diameter_in
                    );
                    v_tire_width := COALESCE(
                        (SELECT tw.tire_width_mm FROM core.upgrade_tire_widths tw WHERE tw.axle = 'rear' AND tw.id = v_p.tire_width_rear_part_id),
                        v_car.rear_tire_width_mm
                    );
                    IF COALESCE(v_rim_diam, 0) > 0 AND COALESCE(v_tire_width, 0) > 0 THEN
                        v_total_mass := v_total_mass + (v_stock_rim_tier - v_wheel_tier)::double precision * 0.0000499 * v_rim_diam * v_rim_diam * v_tire_width * 0.5;
                    END IF;
                END IF;
            END IF;
        END IF;
    END IF;

    v_res.total_mass_kg := GREATEST(physics.fn_safe_finite(v_total_mass, 1400.0), 1.0);
    IF v_wd_diff IS NULL THEN
        v_res.weight_dist_front_pct := v_base_wd;
    ELSE
        v_res.weight_dist_front_pct := physics.fn_clamp(v_base_wd + v_wd_diff * 100.0, 10.0, 90.0);
    END IF;
    RETURN v_res;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Rotational Inertia Factor (TuningPhysicsContext.cs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_compute_rotational_inertia(
    p_car_id          INTEGER,
    p_parts           physics.t_selected_parts DEFAULT NULL,
    p_front_diam_in   DOUBLE PRECISION DEFAULT NULL,
    p_rear_diam_in    DOUBLE PRECISION DEFAULT NULL
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_car              core.cars%ROWTYPE;
    v_p                physics.t_selected_parts;
    v_engine_id        INTEGER := 0;
    v_motor_id         INTEGER := 0;
    v_drivetrain_id    INTEGER := 0;
    v_engine_mi        DOUBLE PRECISION := 0.0;
    v_stock_fw_mi      DOUBLE PRECISION := 0.0;
    v_stock_dl_mi      DOUBLE PRECISION := 0.0;
    v_fly_mi           DOUBLE PRECISION := 0.0;
    v_dl_mi            DOUBLE PRECISION := 0.0;
    v_stock_total      DOUBLE PRECISION;
    v_curr_total       DOUBLE PRECISION;
    v_stock_w_mass     DOUBLE PRECISION := 0.0;
    v_f_w_mass         DOUBLE PRECISION;
    v_r_w_mass         DOUBLE PRECISION;
    v_stock_f_diam_in  DOUBLE PRECISION;
    v_stock_r_diam_in  DOUBLE PRECISION;
    v_f_diam_in        DOUBLE PRECISION;
    v_r_diam_in        DOUBLE PRECISION;
    v_stock_f_rad_m    DOUBLE PRECISION;
    v_stock_r_rad_m    DOUBLE PRECISION;
    v_f_rad_m          DOUBLE PRECISION;
    v_r_rad_m          DOUBLE PRECISION;
    v_stock_wheel_mi   DOUBLE PRECISION := 0.0;
    v_curr_wheel_mi    DOUBLE PRECISION := 0.0;
BEGIN
    SELECT c.* INTO v_car FROM core.cars c WHERE c.car_id = p_car_id;
    IF NOT FOUND OR NOT v_car.has_full_physics THEN
        RETURN 1.0;
    END IF;

    v_p := COALESCE(p_parts, physics.fn_default_selected_parts());

    IF v_car.aspiration_type_id = 8 THEN
        IF v_p.motor_swap_part_id IS NOT NULL THEN
            SELECT um.motor_id INTO v_motor_id FROM core.upgrade_motors um WHERE um.id = v_p.motor_swap_part_id;
        END IF;
        IF COALESCE(v_motor_id, 0) <= 0 THEN
            SELECT um.motor_id INTO v_motor_id FROM core.upgrade_motors um WHERE um.ordinal = p_car_id AND um.is_stock = TRUE ORDER BY um.id LIMIT 1;
        END IF;
        SELECT m.moment_inertia INTO v_engine_mi FROM core.motors m WHERE m.motor_id = COALESCE(v_motor_id, 0);
    ELSE
        IF v_p.engine_swap_part_id IS NOT NULL THEN
            SELECT ue.engine_id INTO v_engine_id FROM core.upgrade_engines ue WHERE ue.id = v_p.engine_swap_part_id;
        END IF;
        IF COALESCE(v_engine_id, 0) <= 0 THEN
            SELECT ue.engine_id INTO v_engine_id FROM core.upgrade_engines ue WHERE ue.ordinal = p_car_id AND ue.is_stock = TRUE ORDER BY ue.id LIMIT 1;
        END IF;
        IF COALESCE(v_engine_id, 0) <= 0 THEN
            v_engine_id := COALESCE(v_car.engine_config_id, 0);
        END IF;
        SELECT e.moment_inertia INTO v_engine_mi FROM core.engines e WHERE e.engine_id = v_engine_id;
    END IF;

    v_engine_mi := COALESCE(v_engine_mi, 0.0);
    IF v_engine_mi <= 0.0 THEN
        RETURN 1.0;
    END IF;

    IF v_p.drivetrain_swap_part_id IS NOT NULL THEN
        SELECT ud.drivetrain_id INTO v_drivetrain_id FROM core.upgrade_drivetrains ud WHERE ud.id = v_p.drivetrain_swap_part_id;
    END IF;
    IF COALESCE(v_drivetrain_id, 0) <= 0 THEN
        SELECT ud.drivetrain_id INTO v_drivetrain_id FROM core.upgrade_drivetrains ud WHERE ud.ordinal = p_car_id AND ud.is_stock = TRUE ORDER BY ud.id LIMIT 1;
    END IF;
    IF COALESCE(v_drivetrain_id, 0) <= 0 THEN
        SELECT ud.drivetrain_id INTO v_drivetrain_id FROM core.upgrade_drivetrains ud WHERE ud.ordinal = p_car_id ORDER BY ud.id LIMIT 1;
    END IF;
    v_drivetrain_id := COALESCE(v_drivetrain_id, 0);

    SELECT COALESCE(b.moment_inertia, 0.0) INTO v_stock_fw_mi
      FROM core.upgrade_engine_bolt_ons b
     WHERE b.category = 'flywheel' AND b.engine_id = v_engine_id AND b.is_stock = TRUE
     ORDER BY b.id LIMIT 1;
    v_stock_fw_mi := COALESCE(v_stock_fw_mi, 0.0);

    SELECT COALESCE(dl.moment_inertia, 0.0) INTO v_stock_dl_mi
      FROM core.upgrade_drivelines dl
     WHERE dl.drivetrain_id = v_drivetrain_id AND dl.is_stock = TRUE
     ORDER BY dl.id LIMIT 1;
    v_stock_dl_mi := COALESCE(v_stock_dl_mi, 0.0);

    v_stock_total := v_engine_mi + v_stock_fw_mi + v_stock_dl_mi;

    IF v_p.flywheel_part_id IS NOT NULL THEN
        SELECT COALESCE(b.moment_inertia, 0.0) INTO v_fly_mi
          FROM core.upgrade_engine_bolt_ons b
         WHERE b.category = 'flywheel' AND b.id = v_p.flywheel_part_id;
        v_fly_mi := COALESCE(v_fly_mi, 0.0);
    ELSE
        v_fly_mi := v_stock_fw_mi;
    END IF;

    IF v_p.driveline_part_id IS NOT NULL THEN
        SELECT COALESCE(dl.moment_inertia, 0.0) INTO v_dl_mi
          FROM core.upgrade_drivelines dl
         WHERE dl.id = v_p.driveline_part_id;
        v_dl_mi := COALESCE(v_dl_mi, 0.0);
    ELSE
        v_dl_mi := v_stock_dl_mi;
    END IF;

    -- Wheel rotational inertia (List_Wheels.Mass, shape factor 0.6)
    IF COALESCE(v_car.media_name, '') <> '' THEN
        SELECT w.mass INTO v_stock_w_mass
          FROM core.wheels w
         WHERE w.media_name = v_car.media_name AND w.is_stock = TRUE
         ORDER BY w.wheel_id LIMIT 1;
    END IF;
    v_stock_w_mass := COALESCE(v_stock_w_mass, 0.0);

    IF v_stock_w_mass > 0.0 THEN
        v_stock_f_diam_in := COALESCE(v_car.front_wheel_diameter_in, 0)::double precision
            + 2.0 * COALESCE(v_car.front_tire_width_mm, 0)::double precision * COALESCE(v_car.front_tire_aspect, 0)::double precision / 100.0 / 25.4;
        v_stock_r_diam_in := COALESCE(v_car.rear_wheel_diameter_in, 0)::double precision
            + 2.0 * COALESCE(v_car.rear_tire_width_mm, 0)::double precision * COALESCE(v_car.rear_tire_aspect, 0)::double precision / 100.0 / 25.4;
        v_stock_f_rad_m := v_stock_f_diam_in * 0.0254 / 2.0;
        v_stock_r_rad_m := v_stock_r_diam_in * 0.0254 / 2.0;
        v_stock_wheel_mi := 2.0 * 0.6 * v_stock_w_mass * (v_stock_f_rad_m * v_stock_f_rad_m + v_stock_r_rad_m * v_stock_r_rad_m);

        v_f_w_mass := CASE WHEN v_p.wheel_front_id IS NOT NULL
            THEN COALESCE((SELECT w.mass FROM core.wheels w WHERE w.wheel_id = v_p.wheel_front_id), v_stock_w_mass)
            ELSE v_stock_w_mass END;
        v_r_w_mass := CASE WHEN v_p.wheel_rear_id IS NOT NULL
            THEN COALESCE((SELECT w.mass FROM core.wheels w WHERE w.wheel_id = v_p.wheel_rear_id), v_stock_w_mass)
            ELSE v_stock_w_mass END;

        v_f_diam_in := CASE WHEN COALESCE(p_front_diam_in, 0.0) > 0.0 THEN p_front_diam_in ELSE v_stock_f_diam_in END;
        v_r_diam_in := CASE WHEN COALESCE(p_rear_diam_in, 0.0) > 0.0 THEN p_rear_diam_in ELSE v_stock_r_diam_in END;
        v_f_rad_m := v_f_diam_in * 0.0254 / 2.0;
        v_r_rad_m := v_r_diam_in * 0.0254 / 2.0;
        v_curr_wheel_mi := 2.0 * 0.6 * (v_f_w_mass * v_f_rad_m * v_f_rad_m + v_r_w_mass * v_r_rad_m * v_r_rad_m);
    END IF;

    v_curr_total := v_engine_mi + v_fly_mi + v_dl_mi + v_curr_wheel_mi;
    IF v_curr_total <= 0.0 THEN
        RETURN 1.0;
    END IF;

    RETURN physics.fn_clamp((v_stock_total + v_stock_wheel_mi) / v_curr_total, 0.7, 1.3);
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Torque Curve Sampler & Crossover Solver (TorqueCurveSampler.cs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_sample_torque_nm(
    p_curve   DOUBLE PRECISION[],
    p_max_rpm DOUBLE PRECISION,
    p_rpm     DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_len  INTEGER;
    v_idx  DOUBLE PRECISION;
    v_i0   INTEGER;
    v_i1   INTEGER;
    v_frac DOUBLE PRECISION;
BEGIN
    v_len := COALESCE(array_length(p_curve, 1), 0);
    IF v_len < 2 OR COALESCE(p_max_rpm, 0.0) <= 0.0 THEN
        RETURN 0.0;
    END IF;

    v_idx := physics.fn_clamp(p_rpm, 0.0, p_max_rpm) / p_max_rpm * (v_len - 1)::double precision;
    v_i0 := FLOOR(v_idx)::integer;
    v_i1 := LEAST(v_i0 + 1, v_len - 1);
    v_frac := v_idx - v_i0::double precision;

    RETURN p_curve[v_i0 + 1] + (p_curve[v_i1 + 1] - p_curve[v_i0 + 1]) * v_frac;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_solve_crossover_step(
    p_curve     DOUBLE PRECISION[],
    p_max_rpm   DOUBLE PRECISION,
    p_shift_rpm DOUBLE PRECISION,
    p_step_min  DOUBLE PRECISION,
    p_step_max  DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_len    INTEGER;
    v_target DOUBLE PRECISION;
    v_lo     DOUBLE PRECISION;
    v_hi     DOUBLE PRECISION;
    v_glo    DOUBLE PRECISION;
    v_ghi    DOUBLE PRECISION;
    v_mid    DOUBLE PRECISION;
    v_gmid   DOUBLE PRECISION;
    v_iter   INTEGER;
BEGIN
    v_len := COALESCE(array_length(p_curve, 1), 0);
    IF v_len < 2 OR COALESCE(p_max_rpm, 0.0) <= 0.0 OR COALESCE(p_shift_rpm, 0.0) <= 0.0 THEN
        RETURN NULL;
    END IF;
    IF p_step_min >= p_step_max THEN
        RETURN NULL;
    END IF;

    v_target := physics.fn_sample_torque_nm(p_curve, p_max_rpm, p_shift_rpm);
    IF v_target <= 0.0 THEN
        RETURN NULL;
    END IF;

    v_lo := p_step_min;
    v_hi := p_step_max;
    v_glo := physics.fn_sample_torque_nm(p_curve, p_max_rpm, p_shift_rpm * v_lo) * v_lo - v_target;
    v_ghi := physics.fn_sample_torque_nm(p_curve, p_max_rpm, p_shift_rpm * v_hi) * v_hi - v_target;

    IF v_glo = 0.0 THEN RETURN v_lo; END IF;
    IF v_ghi = 0.0 THEN RETURN v_hi; END IF;
    IF SIGN(v_glo) = SIGN(v_ghi) THEN
        RETURN CASE WHEN v_glo > 0.0 THEN v_lo ELSE v_hi END;
    END IF;

    FOR v_iter IN 1..40 LOOP
        EXIT WHEN (v_hi - v_lo) <= 0.0001;
        v_mid := (v_lo + v_hi) / 2.0;
        v_gmid := physics.fn_sample_torque_nm(p_curve, p_max_rpm, p_shift_rpm * v_mid) * v_mid - v_target;
        IF v_gmid = 0.0 THEN
            RETURN v_mid;
        END IF;
        IF SIGN(v_gmid) = SIGN(v_glo) THEN
            v_lo := v_mid;
            v_glo := v_gmid;
        ELSE
            v_hi := v_mid;
            v_ghi := v_gmid;
        END IF;
    END LOOP;

    RETURN (v_lo + v_hi) / 2.0;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. PowerCalculator Internal Helpers & Main Entry Point (PowerCalculator.cs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_load_torque_curve_resampled(
    p_curve_id       INTEGER,
    p_scale          DOUBLE PRECISION,
    p_curve_max_rpm  DOUBLE PRECISION,
    p_target_max_rpm DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION[]
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_tc        core.torque_curves%ROWTYPE;
    v_raw_n     INTEGER;
    v_raw       DOUBLE PRECISION[];
    v_out       DOUBLE PRECISION[];
    v_cmax      DOUBLE PRECISION;
    v_prev      DOUBLE PRECISION := 0.0;
    v_val       DOUBLE PRECISION;
    v_rpm       DOUBLE PRECISION;
    v_pos       DOUBLE PRECISION;
    v_lo        INTEGER;
    v_hi        INTEGER;
    i           INTEGER;
BEGIN
    IF COALESCE(p_curve_id, 0) <= 0 THEN
        RETURN NULL;
    END IF;

    SELECT tc.*
      INTO v_tc
      FROM core.torque_curves tc
     WHERE tc.torque_curve_id = p_curve_id;

    IF NOT FOUND OR v_tc.torque_values IS NULL THEN
        RETURN NULL;
    END IF;

    v_raw_n := LEAST(
        COALESCE(v_tc.num_torque_values, array_length(v_tc.torque_values, 1)),
        COALESCE(array_length(v_tc.torque_values, 1), 0)
    );
    IF v_raw_n <= 0 THEN
        RETURN NULL;
    END IF;

    v_raw := ARRAY[]::double precision[];
    FOR i IN 0 .. (v_raw_n - 1) LOOP
        v_val := physics.fn_safe_finite(v_tc.torque_values[i + 1], 0.0)
               * physics.fn_safe_finite(v_tc.torque_scale, 1.0)
               * p_scale;
        IF v_val < 0.0 THEN
            v_val := CASE WHEN i > 0 THEN v_prev ELSE 0.0 END;
        END IF;
        v_prev := v_val;
        v_raw := array_append(v_raw, v_val);
    END LOOP;

    v_cmax := CASE WHEN COALESCE(p_curve_max_rpm, 0.0) <= 0.0 THEN p_target_max_rpm ELSE p_curve_max_rpm END;
    IF COALESCE(p_target_max_rpm, 0.0) <= 0.0 OR v_raw_n < 2 THEN
        v_out := ARRAY[]::double precision[];
        FOR i IN 0 .. (v_raw_n - 1) LOOP
            v_out := array_append(v_out, physics.fn_round_even(v_raw[i + 1], 1));
        END LOOP;
        RETURN v_out;
    END IF;

    v_out := ARRAY[]::double precision[];
    FOR i IN 0 .. 95 LOOP
        v_rpm := p_target_max_rpm * i::double precision / 95.0;
        v_pos := physics.fn_clamp(v_rpm / v_cmax, 0.0, 1.0) * (v_raw_n - 1)::double precision;
        v_lo := FLOOR(v_pos)::integer;
        v_hi := LEAST(v_lo + 1, v_raw_n - 1);
        v_val := v_raw[v_lo + 1] + (v_raw[v_hi + 1] - v_raw[v_lo + 1]) * (v_pos - v_lo::double precision);
        v_out := array_append(v_out, physics.fn_round_even(GREATEST(v_val, 0.0), 1));
    END LOOP;

    RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_generate_ice_torque_curve(
    p_sim_peak_torque_ang_vel DOUBLE PRECISION,
    p_sim_peak_ang_vel        DOUBLE PRECISION,
    p_peak_torque             DOUBLE PRECISION,
    p_redline_rpm             DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_rad_to_rpm    CONSTANT DOUBLE PRECISION := 60.0 / (2.0 * PI());
    v_tq_peak_rpm   DOUBLE PRECISION;
    v_pw_peak_rpm   DOUBLE PRECISION;
    v_out           DOUBLE PRECISION[] := ARRAY[]::double precision[];
    v_rpm           DOUBLE PRECISION;
    v_val           DOUBLE PRECISION;
    i               INTEGER;
BEGIN
    v_tq_peak_rpm := COALESCE(p_sim_peak_torque_ang_vel, 0.0) * v_rad_to_rpm;
    v_pw_peak_rpm := COALESCE(p_sim_peak_ang_vel, 0.0) * v_rad_to_rpm;

    FOR i IN 0 .. 95 LOOP
        v_rpm := p_redline_rpm * i::double precision / 95.0;
        IF v_rpm <= v_tq_peak_rpm THEN
            v_val := p_peak_torque * (0.60 + 0.40 * v_rpm / GREATEST(v_tq_peak_rpm, 1.0));
        ELSIF v_rpm <= v_pw_peak_rpm THEN
            v_val := p_peak_torque * (1.0 - 0.08 * (v_rpm - v_tq_peak_rpm) / GREATEST(v_pw_peak_rpm - v_tq_peak_rpm, 1.0));
        ELSE
            v_val := p_peak_torque * 0.92 * (1.0 - (v_rpm - v_pw_peak_rpm) / GREATEST(p_redline_rpm - v_pw_peak_rpm, 1.0) * 0.35);
        END IF;
        v_out := array_append(v_out, physics.fn_round_even(GREATEST(v_val, p_peak_torque * 0.20), 1));
    END LOOP;

    RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_generate_electric_torque_curve(
    p_peak_torque DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_out DOUBLE PRECISION[] := ARRAY[]::double precision[];
    v_pct DOUBLE PRECISION;
    v_val DOUBLE PRECISION;
    i     INTEGER;
BEGIN
    FOR i IN 0 .. 95 LOOP
        v_pct := i::double precision / 95.0;
        IF v_pct < 0.9 THEN
            v_val := p_peak_torque;
        ELSE
            v_val := p_peak_torque * (1.0 - (v_pct - 0.9) / 0.1 * 0.5);
        END IF;
        v_out := array_append(v_out, physics.fn_round_even(v_val, 1));
    END LOOP;
    RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_compute_power_curve_from_torque(
    p_torque_curve DOUBLE PRECISION[],
    p_max_rpm      INTEGER
)
RETURNS DOUBLE PRECISION[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_n   INTEGER;
    v_out DOUBLE PRECISION[] := ARRAY[]::double precision[];
    v_rpm DOUBLE PRECISION;
    i     INTEGER;
BEGIN
    v_n := COALESCE(array_length(p_torque_curve, 1), 0);
    IF v_n = 0 THEN
        RETURN NULL;
    END IF;
    FOR i IN 0 .. (v_n - 1) LOOP
        v_rpm := p_max_rpm::double precision * i::double precision / GREATEST(v_n - 1, 1)::double precision;
        v_out := array_append(v_out, physics.fn_round_even(p_torque_curve[i + 1] * v_rpm / 7121.07, 1));
    END LOOP;
    RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_torque_rpm_peak(
    p_torque  DOUBLE PRECISION[],
    p_max_rpm INTEGER
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_n    INTEGER;
    v_best DOUBLE PRECISION := 0.0;
    v_p    DOUBLE PRECISION;
    i      INTEGER;
BEGIN
    v_n := COALESCE(array_length(p_torque, 1), 0);
    IF v_n = 0 OR COALESCE(p_max_rpm, 0) <= 0 THEN
        RETURN 0.0;
    END IF;
    FOR i IN 0 .. (v_n - 1) LOOP
        v_p := p_torque[i + 1] * (p_max_rpm::double precision * i::double precision / GREATEST(v_n - 1, 1)::double precision);
        IF v_p > v_best THEN
            v_best := v_p;
        END IF;
    END LOOP;
    RETURN v_best;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_apply_fi_core(
    p_curve                 DOUBLE PRECISION[],
    p_max_rpm               INTEGER,
    p_fi_kind               TEXT,
    p_min_scale             DOUBLE PRECISION,
    p_max_scale             DOUBLE PRECISION,
    p_zero_rpm_scale        DOUBLE PRECISION,
    p_redline_rpm_scale     DOUBLE PRECISION,
    p_off_throttle_mi       DOUBLE PRECISION,
    p_drop_rpm0             DOUBLE PRECISION,
    p_drop_rpm1             DOUBLE PRECISION,
    p_drop_scale0           DOUBLE PRECISION,
    p_drop_scale1           DOUBLE PRECISION,
    p_intercooler_max_scale DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_n         INTEGER;
    v_out       DOUBLE PRECISION[] := ARRAY[]::double precision[];
    v_rpm       DOUBLE PRECISION;
    v_frac      DOUBLE PRECISION;
    v_min_s     DOUBLE PRECISION;
    v_max_s     DOUBLE PRECISION;
    v_spool     DOUBLE PRECISION;
    v_t         DOUBLE PRECISION;
    v_s         DOUBLE PRECISION;
    v_s0        DOUBLE PRECISION;
    v_s1        DOUBLE PRECISION;
    v_drop      DOUBLE PRECISION;
    v_z         DOUBLE PRECISION;
    v_r         DOUBLE PRECISION;
    v_m         DOUBLE PRECISION;
    i           INTEGER;
BEGIN
    v_n := COALESCE(array_length(p_curve, 1), 0);
    IF v_n = 0 OR COALESCE(p_max_rpm, 0) <= 0 OR p_fi_kind IS NULL THEN
        RETURN p_curve;
    END IF;

    v_spool := CASE WHEN COALESCE(p_off_throttle_mi, -1.0) > 0.0 THEN 0.15 ELSE 0.35 END;
    v_s0 := CASE WHEN COALESCE(p_drop_scale0, 0.0) <= 0.0 THEN 1.0 ELSE p_drop_scale0 END;
    v_s1 := CASE WHEN COALESCE(p_drop_scale1, 0.0) <= 0.0 THEN v_s0 ELSE p_drop_scale1 END;

    FOR i IN 0 .. (v_n - 1) LOOP
        v_rpm := p_max_rpm::double precision * i::double precision / GREATEST(v_n - 1, 1)::double precision;
        v_frac := physics.fn_clamp(v_rpm / p_max_rpm::double precision, 0.0, 1.0);

        IF p_fi_kind IN ('SingleTurbo', 'TwinTurbo') THEN
            v_max_s := COALESCE(p_max_scale, 1.0) * p_intercooler_max_scale;
            v_min_s := CASE WHEN COALESCE(p_min_scale, 0.0) <= 0.0 THEN v_max_s ELSE p_min_scale END;
            IF v_frac <= v_spool AND v_spool > 0.0 THEN
                v_t := v_frac / v_spool;
                v_t := v_t * v_t * (3.0 - 2.0 * v_t);
                v_s := v_min_s + (v_max_s - v_min_s) * v_t;
            ELSE
                v_s := v_max_s;
            END IF;

            IF COALESCE(p_drop_rpm1, 0.0) <= COALESCE(p_drop_rpm0, 0.0) OR v_rpm <= COALESCE(p_drop_rpm0, 0.0) THEN
                v_drop := v_s0;
            ELSE
                v_drop := v_s0 + (v_s1 - v_s0) * physics.fn_clamp((v_rpm - p_drop_rpm0) / (p_drop_rpm1 - p_drop_rpm0), 0.0, 1.0);
            END IF;
            v_m := v_s * v_drop;
        ELSIF p_fi_kind = 'CSC' THEN
            v_z := CASE WHEN COALESCE(p_zero_rpm_scale, 0.0) <= 0.0 THEN 1.0 ELSE p_zero_rpm_scale END;
            v_r := COALESCE(p_redline_rpm_scale, 0.0) * p_intercooler_max_scale;
            IF v_r <= 0.0 THEN v_r := v_z; END IF;
            v_m := v_z + (v_r - v_z) * (v_frac * v_frac);
        ELSIF p_fi_kind = 'DSC' THEN
            v_z := CASE WHEN COALESCE(p_zero_rpm_scale, 0.0) <= 0.0 THEN 1.0 ELSE p_zero_rpm_scale END;
            v_r := COALESCE(p_redline_rpm_scale, 0.0) * p_intercooler_max_scale;
            IF v_r <= 0.0 THEN v_r := v_z; END IF;
            v_m := v_z + (v_r - v_z) * v_frac;
        ELSE
            v_m := 1.0;
        END IF;

        v_out := array_append(v_out, physics.fn_round_even(p_curve[i + 1] * v_m, 1));
    END LOOP;

    RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_fi_efficiency_mult(
    p_fi_kind          TEXT,
    p_max_scale        DOUBLE PRECISION,
    p_redline_scale    DOUBLE PRECISION,
    p_torque_scale     DOUBLE PRECISION,
    p_is_torque        BOOLEAN DEFAULT FALSE
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_pressure_scale DOUBLE PRECISION;
    v_base_eff       DOUBLE PRECISION;
    v_trq_ratio      DOUBLE PRECISION := 1.0;
BEGIN
    IF p_fi_kind IS NULL THEN
        RETURN 1.0;
    END IF;
    IF p_fi_kind = 'SingleTurbo' THEN
        v_pressure_scale := COALESCE(p_max_scale, 1.0);
        v_base_eff := 0.935;
    ELSIF p_fi_kind = 'TwinTurbo' THEN
        v_pressure_scale := COALESCE(p_max_scale, 1.0);
        v_base_eff := 0.935;
    ELSIF p_fi_kind = 'CSC' THEN
        v_pressure_scale := COALESCE(p_redline_scale, 1.0);
        v_base_eff := 0.874;
        IF p_is_torque THEN v_trq_ratio := 0.426; END IF;
    ELSIF p_fi_kind = 'DSC' THEN
        v_pressure_scale := COALESCE(p_redline_scale, 1.0);
        v_base_eff := 0.904;
    ELSE
        RETURN 1.0;
    END IF;

    IF v_pressure_scale <= 1.0 THEN
        RETURN 1.0;
    END IF;
    RETURN 1.0 + p_torque_scale * v_base_eff * v_trq_ratio * (v_pressure_scale - 1.0);
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calculate_power(
    p_car_id INTEGER,
    p_parts  physics.t_selected_parts DEFAULT NULL
)
RETURNS physics.t_power_result
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_rad_to_rpm       CONSTANT DOUBLE PRECISION := 60.0 / (2.0 * PI());
    v_game_redline     CONSTANT DOUBLE PRECISION := 1.108;
    v_min_valid        CONSTANT DOUBLE PRECISION := 0.1;
    v_car              core.cars%ROWTYPE;
    v_p                physics.t_selected_parts;
    v_res              physics.t_power_result;
    v_motor_id         INTEGER := 0;
    v_motor            core.motors%ROWTYPE;
    v_motor_part_ts    DOUBLE PRECISION := 1.0;
    v_mp_is_stock      BOOLEAN;
    v_mp_ts            DOUBLE PRECISION;
    v_engine_id        INTEGER := 0;
    v_engine           core.engines%ROWTYPE;
    v_has_engine       BOOLEAN := FALSE;
    v_is_swapped       BOOLEAN := FALSE;
    v_redline_rpm      DOUBLE PRECISION;
    v_peak_tq_nm       DOUBLE PRECISION;
    v_torque_scale     DOUBLE PRECISION;
    v_part_scale       DOUBLE PRECISION := 1.0;
    v_b_scale          DOUBLE PRECISION;
    v_base_scale       DOUBLE PRECISION;
    v_sel_cam          core.upgrade_camshafts%ROWTYPE;
    v_has_sel_cam      BOOLEAN := FALSE;
    v_stk_cam          core.upgrade_camshafts%ROWTYPE;
    v_has_stk_cam      BOOLEAN := FALSE;
    v_part_redline_rpm DOUBLE PRECISION;
    v_stk_redline_rpm  DOUBLE PRECISION;
    v_max_rpm          INTEGER := 0;
    v_stk_max_rpm      INTEGER := 0;
    v_torque_curve     DOUBLE PRECISION[];
    v_stock_curve      DOUBLE PRECISION[];
    v_fi_curve_full    DOUBLE PRECISION[];
    v_stock_fi_curve   DOUBLE PRECISION[];
    v_sel_fi           core.upgrade_forced_induction%ROWTYPE;
    v_has_sel_fi       BOOLEAN := FALSE;
    v_stk_fi           core.upgrade_forced_induction%ROWTYPE;
    v_has_stk_fi       BOOLEAN := FALSE;
    v_cur_fi           core.upgrade_forced_induction%ROWTYPE;
    v_has_cur_fi       BOOLEAN := FALSE;
    v_ic_max_scale     DOUBLE PRECISION := 1.0;
    v_ic               core.upgrade_intercoolers%ROWTYPE;
    v_ic_base_scale    DOUBLE PRECISION;
    v_ic_delta         DOUBLE PRECISION;
    v_power_cap_hp     DOUBLE PRECISION := 0.0;
    v_torque_cap_nm    DOUBLE PRECISION := 0.0;
    v_na_cur_peak_hp   DOUBLE PRECISION;
    v_na_stk_peak_hp   DOUBLE PRECISION;
    v_na_delta_hp      DOUBLE PRECISION;
    v_na_delta_tq      DOUBLE PRECISION;
    v_donor_sim_power  DOUBLE PRECISION;
    v_donor_sim_torque DOUBLE PRECISION;
    v_has_donor        BOOLEAN := FALSE;
    v_no_anchor        BOOLEAN := FALSE;
    v_curve_stk_hp     DOUBLE PRECISION := 0.0;
    v_curve_stk_tq     DOUBLE PRECISION := 0.0;
    v_est_stk_curve    DOUBLE PRECISION[];
    v_stock_hp         DOUBLE PRECISION;
    v_stock_tq         DOUBLE PRECISION;
    v_anchor_ratio     DOUBLE PRECISION;
    v_mul_ref_pow      DOUBLE PRECISION;
    v_mul_power        DOUBLE PRECISION;
    v_mul_ref_tq       DOUBLE PRECISION;
    v_mul_torque       DOUBLE PRECISION;
    v_fi_changed       BOOLEAN;
    v_is_na_to_fi      BOOLEAN;
    v_add_power        DOUBLE PRECISION := 0.0;
    v_add_torque       DOUBLE PRECISION := 0.0;
    v_pressure_scale   DOUBLE PRECISION;
    v_base_eff         DOUBLE PRECISION;
    v_trq_ratio        DOUBLE PRECISION;
    v_na_pw_parts      DOUBLE PRECISION;
    v_na_tq_parts      DOUBLE PRECISION;
    v_stk_fi_mult      DOUBLE PRECISION;
    v_na_anchor_hp     DOUBLE PRECISION;
    v_na_anchor_tq     DOUBLE PRECISION;
    v_cur_fi_mult      DOUBLE PRECISION;
    v_cur_fi_tq_mult   DOUBLE PRECISION;
    v_fi_peak_hp       DOUBLE PRECISION;
    v_target_power     DOUBLE PRECISION := 0.0;
    v_target_torque    DOUBLE PRECISION := 0.0;
    v_estimated        BOOLEAN := FALSE;
    v_inertia          DOUBLE PRECISION;
    v_orig_pw_curve    DOUBLE PRECISION[];
    v_orig_pw_peak     DOUBLE PRECISION;
    v_kt               DOUBLE PRECISION;
    v_tq_fix           DOUBLE PRECISION;
    v_curve_tq_peak    DOUBLE PRECISION;
    v_power_curve      DOUBLE PRECISION[];
    v_closed_curve     DOUBLE PRECISION[];
    v_tc_close         core.torque_curves%ROWTYPE;
    v_close_ratio      DOUBLE PRECISION;
    v_max_val          DOUBLE PRECISION;
    v_max_idx          INTEGER;
    i                  INTEGER;
    v_arr_len          INTEGER;
    v_front_diam_in    DOUBLE PRECISION;
    v_rear_diam_in     DOUBLE PRECISION;
BEGIN
    SELECT c.* INTO v_car FROM core.cars c WHERE c.car_id = p_car_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Car % not found in core.cars', p_car_id;
    END IF;
    IF NOT v_car.has_full_physics THEN
        RAISE EXCEPTION 'Car % (%) has has_full_physics = false (html_only); torque/engine tables unavailable.', p_car_id, COALESCE(v_car.display_name, v_car.media_name, '');
    END IF;

    v_p := COALESCE(p_parts, physics.fn_default_selected_parts());

    -- Resolve front/rear rolling diameter for RotationalInertiaFactor
    SELECT COALESCE(rm.wheel_diameter_in, v_car.front_wheel_diameter_in) INTO v_front_diam_in
      FROM (SELECT 1) d LEFT JOIN core.upgrade_rim_sizes rm ON rm.axle = 'front' AND rm.id = v_p.rim_front_part_id;
    SELECT COALESCE(rm.wheel_diameter_in, v_car.rear_wheel_diameter_in) INTO v_rear_diam_in
      FROM (SELECT 1) d LEFT JOIN core.upgrade_rim_sizes rm ON rm.axle = 'rear' AND rm.id = v_p.rim_rear_part_id;
    v_front_diam_in := COALESCE(v_front_diam_in, 0) + 2.0 * COALESCE(
        (SELECT tw.tire_width_mm FROM core.upgrade_tire_widths tw WHERE tw.axle = 'front' AND tw.id = v_p.tire_width_front_part_id),
        v_car.front_tire_width_mm, 0
    )::double precision * COALESCE(v_car.front_tire_aspect, 0)::double precision / 100.0 / 25.4;
    v_rear_diam_in := COALESCE(v_rear_diam_in, 0) + 2.0 * COALESCE(
        (SELECT tw.tire_width_mm FROM core.upgrade_tire_widths tw WHERE tw.axle = 'rear' AND tw.id = v_p.tire_width_rear_part_id),
        v_car.rear_tire_width_mm, 0
    )::double precision * COALESCE(v_car.rear_tire_aspect, 0)::double precision / 100.0 / 25.4;

    IF v_car.aspiration_type_id = 8 THEN
        -- Electric branch (AspirationTypeId = 8)
        IF v_p.motor_swap_part_id IS NOT NULL THEN
            SELECT um.motor_id INTO v_motor_id FROM core.upgrade_motors um WHERE um.id = v_p.motor_swap_part_id;
        END IF;
        IF COALESCE(v_motor_id, 0) <= 0 THEN
            SELECT um.motor_id INTO v_motor_id FROM core.upgrade_motors um WHERE um.ordinal = p_car_id AND um.is_stock = TRUE ORDER BY um.id LIMIT 1;
        END IF;
        SELECT m.* INTO v_motor FROM core.motors m WHERE m.motor_id = COALESCE(v_motor_id, 0);
        IF NOT FOUND THEN
            v_res.max_rpm := COALESCE(v_p.max_rpm_override, 0);
            v_res.power_hp := 0.0;
            v_res.torque_nm := 0.0;
            v_res.power_is_estimated := FALSE;
            v_res.rotational_inertia_factor := 1.0;
            v_res.power_peak_rpm := 0;
            v_res.torque_peak_rpm := 0;
            RETURN v_res;
        END IF;

        IF v_p.motor_part_id IS NOT NULL THEN
            SELECT mp.is_stock, mp.torque_scale INTO v_mp_is_stock, v_mp_ts
              FROM core.upgrade_motor_parts mp WHERE mp.id = v_p.motor_part_id;
            IF FOUND AND COALESCE(v_mp_is_stock, FALSE) = FALSE AND v_mp_ts IS NOT NULL
               AND ABS(v_mp_ts - 1.0) > 0.005 THEN
                v_motor_part_ts := v_mp_ts;
            END IF;
        END IF;

        v_max_rpm := physics.fn_round_even(COALESCE(v_motor.redline_rpm, 0.0), 0)::integer;
        v_peak_tq_nm := COALESCE(v_motor.motor_graphing_max_torque, 0.0) * v_motor_part_ts;
        v_torque_curve := physics.fn_load_torque_curve_resampled(
            v_motor.torque_curve_full_throttle_id, v_motor_part_ts,
            COALESCE(v_motor.redline_rpm, 0.0), COALESCE(v_motor.redline_rpm, 0.0)
        );
        IF v_torque_curve IS NULL THEN
            v_torque_curve := physics.fn_generate_electric_torque_curve(v_peak_tq_nm);
        END IF;
        v_target_power := 0.0;
        v_target_torque := 0.0;
        v_estimated := FALSE;
    ELSE
        -- ICE branch
        IF v_p.engine_swap_part_id IS NOT NULL THEN
            SELECT ue.engine_id, ue.is_stock INTO v_engine_id, v_is_swapped
              FROM core.upgrade_engines ue WHERE ue.id = v_p.engine_swap_part_id;
            v_is_swapped := FOUND AND COALESCE(v_is_swapped, FALSE) = FALSE;
        END IF;
        IF COALESCE(v_engine_id, 0) <= 0 THEN
            SELECT ue.engine_id INTO v_engine_id
              FROM core.upgrade_engines ue
             WHERE ue.ordinal = p_car_id AND ue.is_stock = TRUE
             ORDER BY ue.id LIMIT 1;
        END IF;
        IF COALESCE(v_engine_id, 0) <= 0 THEN
            v_engine_id := COALESCE(v_car.engine_config_id, 0);
        END IF;

        SELECT e.* INTO v_engine FROM core.engines e WHERE e.engine_id = v_engine_id;
        v_has_engine := FOUND;
        v_redline_rpm := COALESCE(v_car.sim_redline_ang_vel, 0.0) * v_rad_to_rpm;
        IF v_has_engine AND v_engine.engine_graphing_max_torque IS NOT NULL THEN
            v_peak_tq_nm := v_engine.engine_graphing_max_torque;
        ELSIF COALESCE(v_car.sim_peak_torque, 0.0) > 0.0 THEN
            v_peak_tq_nm := v_car.sim_peak_torque * 100.0;
        ELSE
            v_peak_tq_nm := 0.0;
        END IF;

        v_torque_scale := CASE WHEN v_is_swapped THEN 1.0 ELSE COALESCE(v_car.game_torque_scale, 1.0) END;

        -- AccumulatePartTorqueScales (OilCooling & Flywheel excluded)
        FOR v_b_scale IN
            SELECT b.torque_scale
              FROM core.upgrade_engine_bolt_ons b
             WHERE b.is_stock = FALSE
               AND b.torque_scale IS NOT NULL
               AND ABS(b.torque_scale - 1.0) >= 0.005
               AND (
                   (b.category = 'displacement' AND b.id = v_p.displacement_part_id) OR
                   (b.category = 'valves'       AND b.id = v_p.valves_part_id) OR
                   (b.category = 'pistons'      AND b.id = v_p.pistons_part_id) OR
                   (b.category = 'fuel_system'  AND b.id = v_p.fuel_system_part_id) OR
                   (b.category = 'ignition'     AND b.id = v_p.ignition_part_id) OR
                   (b.category = 'exhaust'      AND b.id = v_p.exhaust_part_id) OR
                   (b.category = 'intake'       AND b.id = v_p.intake_part_id) OR
                   (b.category = 'manifold'     AND b.id = v_p.manifold_part_id) OR
                   (b.category = 'restrictor'   AND b.id = v_p.restrictor_part_id)
               )
        LOOP
            v_part_scale := v_part_scale * v_b_scale;
        END LOOP;

        v_base_scale := LEAST(v_torque_scale * GREATEST(0.1, v_part_scale), 20.0);

        -- Selected camshaft
        IF v_p.camshaft_part_id IS NOT NULL THEN
            SELECT uc.* INTO v_sel_cam FROM core.upgrade_camshafts uc WHERE uc.id = v_p.camshaft_part_id;
            v_has_sel_cam := FOUND;
        END IF;
        IF NOT v_has_sel_cam THEN
            SELECT uc.* INTO v_sel_cam
              FROM core.upgrade_camshafts uc
             WHERE uc.engine_id = v_engine_id
             ORDER BY uc.is_stock DESC, uc.id ASC LIMIT 1;
            v_has_sel_cam := FOUND;
        END IF;

        v_part_redline_rpm := CASE WHEN v_has_sel_cam AND COALESCE(v_sel_cam.redline_rpm, 0.0) > 0.0
            THEN v_sel_cam.redline_rpm ELSE v_redline_rpm END;
        v_part_redline_rpm := v_part_redline_rpm * v_game_redline;
        v_max_rpm := physics.fn_round_even(v_part_redline_rpm, 0)::integer;

        IF v_has_sel_cam AND COALESCE(v_sel_cam.torque_curve_full_throttle_id, 0) > 0 THEN
            v_torque_curve := physics.fn_load_torque_curve_resampled(
                v_sel_cam.torque_curve_full_throttle_id,
                v_base_scale,
                CASE WHEN COALESCE(v_sel_cam.torque_curve_max_rpm, 0.0) > 0.0 THEN v_sel_cam.torque_curve_max_rpm ELSE (v_part_redline_rpm / v_game_redline) END,
                v_part_redline_rpm
            );
        END IF;
        IF v_torque_curve IS NULL THEN
            v_torque_curve := physics.fn_generate_ice_torque_curve(
                v_car.sim_peak_torque_ang_vel, v_car.sim_peak_ang_vel,
                v_peak_tq_nm * v_base_scale, v_part_redline_rpm
            );
        END IF;

        -- Selected & Stock FI
        IF v_p.forced_induction_part_id IS NOT NULL THEN
            SELECT fi.* INTO v_sel_fi
              FROM core.upgrade_forced_induction fi
             WHERE fi.fi_id = v_p.forced_induction_part_id;
            v_has_sel_fi := FOUND;
        END IF;

        SELECT fi.* INTO v_stk_fi
          FROM core.upgrade_forced_induction fi
         WHERE fi.engine_id = v_engine_id AND fi.is_stock = TRUE
         ORDER BY CASE fi.fi_kind
                    WHEN 'SingleTurbo' THEN 1
                    WHEN 'TwinTurbo'   THEN 2
                    WHEN 'CSC'         THEN 3
                    WHEN 'DSC'         THEN 4
                  END, fi.fi_id
         LIMIT 1;
        v_has_stk_fi := FOUND;

        IF v_has_sel_fi THEN
            v_cur_fi := v_sel_fi;
            v_has_cur_fi := TRUE;
        ELSIF v_has_stk_fi THEN
            v_cur_fi := v_stk_fi;
            v_has_cur_fi := TRUE;
        END IF;

        -- Intercooler scale delta (IsStock row only, 1.0 fallback when absent)
        IF v_has_cur_fi AND v_p.intercooler_part_id IS NOT NULL THEN
            SELECT ic.* INTO v_ic FROM core.upgrade_intercoolers ic WHERE ic.id = v_p.intercooler_part_id;
            IF FOUND AND COALESCE(v_ic.max_scale_scale, 0.0) > 0.001 THEN
                SELECT ic2.max_scale_scale INTO v_ic_base_scale
                  FROM core.upgrade_intercoolers ic2
                 WHERE ic2.engine_id = v_engine_id AND ic2.is_stock = TRUE
                 ORDER BY ic2.id LIMIT 1;
                v_ic_base_scale := COALESCE(v_ic_base_scale, 1.0);
                v_ic_delta := CASE WHEN v_ic_base_scale > 0.001 THEN v_ic.max_scale_scale / v_ic_base_scale ELSE v_ic.max_scale_scale END;
                IF v_ic_delta > 1.0001 THEN
                    v_ic_max_scale := v_ic_delta;
                END IF;
            END IF;
        END IF;

        -- FI curve full
        IF v_has_sel_fi THEN
            v_fi_curve_full := physics.fn_apply_fi_core(
                v_torque_curve, v_max_rpm, v_sel_fi.fi_kind,
                v_sel_fi.min_scale, v_sel_fi.max_scale,
                v_sel_fi.zero_rpm_scale, v_sel_fi.redline_rpm_scale,
                v_sel_fi.off_throttle_moment_inertia,
                v_sel_fi.torque_drop_off_rpm0, v_sel_fi.torque_drop_off_rpm1,
                v_sel_fi.torque_drop_off_scale0, v_sel_fi.torque_drop_off_scale1,
                v_ic_max_scale
            );
        ELSIF v_has_stk_fi AND v_ic_max_scale > 1.001 THEN
            v_fi_curve_full := physics.fn_apply_fi_core(
                v_torque_curve, v_max_rpm, v_stk_fi.fi_kind,
                v_stk_fi.min_scale, v_stk_fi.max_scale,
                v_stk_fi.zero_rpm_scale, v_stk_fi.redline_rpm_scale,
                v_stk_fi.off_throttle_moment_inertia,
                v_stk_fi.torque_drop_off_rpm0, v_stk_fi.torque_drop_off_rpm1,
                v_stk_fi.torque_drop_off_scale0, v_stk_fi.torque_drop_off_scale1,
                v_ic_max_scale
            );
        ELSE
            v_fi_curve_full := v_torque_curve;
        END IF;

        v_power_cap_hp := CASE WHEN v_has_engine AND v_engine.engine_graphing_max_power IS NOT NULL
            THEN v_engine.engine_graphing_max_power * 1.341 ELSE 0.0 END;
        v_torque_cap_nm := CASE WHEN v_has_engine THEN COALESCE(v_engine.engine_graphing_max_torque, 0.0) ELSE 0.0 END;

        IF v_power_cap_hp <= v_min_valid THEN
            SELECT MAX(x) INTO v_peak_tq_nm FROM unnest(v_fi_curve_full) x;
            v_torque_curve := v_fi_curve_full;
            v_target_power := 0.0;
            v_target_torque := 0.0;
            v_estimated := TRUE;
        ELSE
            -- Stock camshaft + true stock curve
            SELECT uc.* INTO v_stk_cam
              FROM core.upgrade_camshafts uc
             WHERE uc.engine_id = v_engine_id
             ORDER BY uc.is_stock DESC, uc.id ASC LIMIT 1;
            v_has_stk_cam := FOUND;

            v_stk_redline_rpm := CASE WHEN v_has_stk_cam AND COALESCE(v_stk_cam.redline_rpm, 0.0) > 0.0
                THEN v_stk_cam.redline_rpm ELSE v_redline_rpm END;
            v_stk_redline_rpm := v_stk_redline_rpm * v_game_redline;
            v_stk_max_rpm := physics.fn_round_even(v_stk_redline_rpm, 0)::integer;

            IF v_has_stk_cam AND COALESCE(v_stk_cam.torque_curve_full_throttle_id, 0) > 0 THEN
                v_stock_curve := physics.fn_load_torque_curve_resampled(
                    v_stk_cam.torque_curve_full_throttle_id,
                    v_torque_scale,
                    CASE WHEN COALESCE(v_stk_cam.torque_curve_max_rpm, 0.0) > 0.0 THEN v_stk_cam.torque_curve_max_rpm ELSE (v_stk_redline_rpm / v_game_redline) END,
                    v_stk_redline_rpm
                );
            END IF;
            IF v_stock_curve IS NULL THEN
                v_stock_curve := physics.fn_generate_ice_torque_curve(
                    v_car.sim_peak_torque_ang_vel, v_car.sim_peak_ang_vel,
                    v_peak_tq_nm * v_torque_scale, v_stk_redline_rpm
                );
            END IF;

            v_na_cur_peak_hp := physics.fn_torque_rpm_peak(v_torque_curve, v_max_rpm) / 7121.07;
            v_na_stk_peak_hp := physics.fn_torque_rpm_peak(v_stock_curve, v_stk_max_rpm) / 7121.07;
            v_na_delta_hp := v_na_cur_peak_hp - v_na_stk_peak_hp;
            v_na_delta_tq := COALESCE((SELECT MAX(x) FROM unnest(v_torque_curve) x), 0.0)
                           - COALESCE((SELECT MAX(x) FROM unnest(v_stock_curve) x), 0.0);

            -- Stock anchor (native car or donor car by media_name)
            IF v_is_swapped AND v_has_engine AND COALESCE(v_engine.media_name, '') <> '' THEN
                SELECT c2.sim_peak_power, c2.sim_peak_torque INTO v_donor_sim_power, v_donor_sim_torque
                  FROM core.cars c2
                 WHERE c2.has_full_physics = TRUE AND LOWER(c2.media_name) = LOWER(v_engine.media_name)
                 LIMIT 1;
                v_has_donor := FOUND;
            END IF;

            v_no_anchor := NOT ((NOT v_is_swapped) AND COALESCE(v_car.sim_peak_power, 0.0) > 0.0)
                           AND NOT (v_has_donor AND COALESCE(v_donor_sim_power, 0.0) > 0.0);

            IF v_no_anchor AND v_has_stk_cam AND COALESCE(v_stk_cam.torque_curve_full_throttle_id, 0) > 0 THEN
                v_est_stk_curve := v_stock_curve;
                IF v_has_stk_fi THEN
                    v_est_stk_curve := physics.fn_apply_fi_core(
                        v_est_stk_curve, v_stk_max_rpm, v_stk_fi.fi_kind,
                        v_stk_fi.min_scale, v_stk_fi.max_scale,
                        v_stk_fi.zero_rpm_scale, v_stk_fi.redline_rpm_scale,
                        v_stk_fi.off_throttle_moment_inertia,
                        v_stk_fi.torque_drop_off_rpm0, v_stk_fi.torque_drop_off_rpm1,
                        v_stk_fi.torque_drop_off_scale0, v_stk_fi.torque_drop_off_scale1,
                        1.0
                    );
                END IF;
                IF COALESCE(array_length(v_est_stk_curve, 1), 0) > 0 THEN
                    v_curve_stk_hp := physics.fn_torque_rpm_peak(v_est_stk_curve, v_stk_max_rpm) / 7121.07;
                    SELECT COALESCE(MAX(x), 0.0) INTO v_curve_stk_tq FROM unnest(v_est_stk_curve) x;
                END IF;
            END IF;

            IF (NOT v_is_swapped) AND COALESCE(v_car.sim_peak_power, 0.0) > 0.0 THEN
                v_stock_hp := v_car.sim_peak_power * 0.1341;
            ELSIF v_has_donor AND COALESCE(v_donor_sim_power, 0.0) > 0.0 THEN
                v_stock_hp := v_donor_sim_power * 0.1341;
            ELSE
                v_stock_hp := CASE WHEN v_curve_stk_hp > v_min_valid THEN v_curve_stk_hp ELSE v_power_cap_hp * 0.3 END;
            END IF;
            v_stock_hp := LEAST(v_stock_hp, v_power_cap_hp);

            IF (NOT v_is_swapped) AND COALESCE(v_car.sim_peak_torque, 0.0) > 0.0 THEN
                v_stock_tq := v_car.sim_peak_torque * 100.0;
            ELSIF v_has_donor AND COALESCE(v_donor_sim_torque, 0.0) > 0.0 THEN
                v_stock_tq := v_donor_sim_torque * 100.0;
            ELSE
                v_stock_tq := CASE WHEN v_curve_stk_tq > v_min_valid THEN v_curve_stk_tq
                    ELSE (CASE WHEN v_torque_cap_nm > v_min_valid THEN v_torque_cap_nm * 0.5 ELSE 0.0 END) END;
            END IF;
            IF v_torque_cap_nm > v_min_valid THEN
                v_stock_tq := LEAST(v_stock_tq, v_torque_cap_nm);
            END IF;

            v_anchor_ratio := CASE WHEN v_na_stk_peak_hp > v_min_valid THEN v_stock_hp / v_na_stk_peak_hp ELSE 1.0 END;

            -- Multiplicative fallback
            IF v_has_stk_fi THEN
                v_stock_fi_curve := physics.fn_apply_fi_core(
                    v_stock_curve, v_stk_max_rpm, v_stk_fi.fi_kind,
                    v_stk_fi.min_scale, v_stk_fi.max_scale,
                    v_stk_fi.zero_rpm_scale, v_stk_fi.redline_rpm_scale,
                    v_stk_fi.off_throttle_moment_inertia,
                    v_stk_fi.torque_drop_off_rpm0, v_stk_fi.torque_drop_off_rpm1,
                    v_stk_fi.torque_drop_off_scale0, v_stk_fi.torque_drop_off_scale1,
                    1.0
                );
            ELSE
                v_stock_fi_curve := v_stock_curve;
            END IF;

            v_mul_ref_pow := physics.fn_torque_rpm_peak(v_stock_fi_curve, v_stk_max_rpm);
            v_mul_power := CASE WHEN v_mul_ref_pow > v_min_valid
                THEN v_stock_hp * physics.fn_torque_rpm_peak(v_fi_curve_full, v_max_rpm) / v_mul_ref_pow ELSE 0.0 END;
            SELECT COALESCE(MAX(x), 0.0) INTO v_mul_ref_tq FROM unnest(v_stock_fi_curve) x;
            v_mul_torque := CASE WHEN v_mul_ref_tq > v_min_valid
                THEN v_stock_tq * COALESCE((SELECT MAX(x) FROM unnest(v_fi_curve_full) x), 0.0) / v_mul_ref_tq ELSE 0.0 END;

            v_fi_changed := (v_ic_max_scale > 1.001 AND v_has_cur_fi)
                         OR (v_has_cur_fi IS DISTINCT FROM v_has_stk_fi)
                         OR (v_has_cur_fi AND v_has_stk_fi AND v_cur_fi.fi_id <> v_stk_fi.fi_id);

            IF NOT v_fi_changed THEN
                v_add_power := v_stock_hp + v_na_delta_hp;
                v_add_torque := v_stock_tq + v_na_delta_tq;
            ELSIF NOT v_has_stk_fi THEN
                -- NA -> first FI (isNaToFi)
                IF v_cur_fi.fi_kind = 'SingleTurbo' THEN
                    v_pressure_scale := COALESCE(v_cur_fi.max_scale, 1.0) * v_ic_max_scale; v_base_eff := 0.935; v_trq_ratio := 1.0;
                ELSIF v_cur_fi.fi_kind = 'TwinTurbo' THEN
                    v_pressure_scale := COALESCE(v_cur_fi.max_scale, 1.0) * v_ic_max_scale; v_base_eff := 0.935; v_trq_ratio := 1.0;
                ELSIF v_cur_fi.fi_kind = 'CSC' THEN
                    v_pressure_scale := COALESCE(v_cur_fi.redline_rpm_scale, 1.0) * v_ic_max_scale; v_base_eff := 0.874; v_trq_ratio := 0.426;
                ELSIF v_cur_fi.fi_kind = 'DSC' THEN
                    v_pressure_scale := COALESCE(v_cur_fi.redline_rpm_scale, 1.0) * v_ic_max_scale; v_base_eff := 0.904; v_trq_ratio := 1.0;
                ELSE
                    v_pressure_scale := 1.0; v_base_eff := 0.0; v_trq_ratio := 0.0;
                END IF;
                IF v_pressure_scale > 1.0 THEN
                    v_na_pw_parts := v_stock_hp + GREATEST(v_na_delta_hp, 0.0) * v_anchor_ratio;
                    v_na_tq_parts := v_stock_tq + GREATEST(v_na_delta_tq, 0.0) * v_anchor_ratio;
                    v_add_power := v_na_pw_parts * (1.0 + v_torque_scale * v_base_eff * (v_pressure_scale - 1.0));
                    v_add_torque := v_na_tq_parts * (1.0 + v_torque_scale * v_base_eff * v_trq_ratio * (v_pressure_scale - 1.0));
                END IF;
            ELSE
                -- Boosted engine, FI upgrade
                v_stk_fi_mult := physics.fn_fi_efficiency_mult(v_stk_fi.fi_kind, v_stk_fi.max_scale, v_stk_fi.redline_rpm_scale, v_torque_scale, FALSE);
                v_na_anchor_hp := CASE WHEN v_stk_fi_mult > 1.001 THEN v_stock_hp / v_stk_fi_mult ELSE v_stock_hp END;
                v_na_anchor_tq := CASE WHEN v_stk_fi_mult > 1.001 THEN v_stock_tq / v_stk_fi_mult ELSE v_stock_tq END;
                v_cur_fi_mult := physics.fn_fi_efficiency_mult(v_cur_fi.fi_kind, v_cur_fi.max_scale, v_cur_fi.redline_rpm_scale, v_torque_scale, FALSE);
                v_cur_fi_tq_mult := physics.fn_fi_efficiency_mult(v_cur_fi.fi_kind, v_cur_fi.max_scale, v_cur_fi.redline_rpm_scale, v_torque_scale, TRUE);
                v_add_power := (v_na_anchor_hp + GREATEST(v_na_delta_hp, 0.0) * v_anchor_ratio) * v_cur_fi_mult;
                v_add_torque := (v_na_anchor_tq + GREATEST(v_na_delta_tq, 0.0) * v_anchor_ratio) * v_cur_fi_tq_mult;
            END IF;

            v_is_na_to_fi := (NOT v_has_stk_fi) AND v_has_sel_fi;

            IF v_fi_changed AND NOT v_is_na_to_fi THEN
                v_fi_peak_hp := physics.fn_torque_rpm_peak(v_fi_curve_full, v_max_rpm) / 7121.07;
                v_add_power := GREATEST(v_add_power, v_fi_peak_hp);
                v_add_torque := GREATEST(v_add_torque, COALESCE((SELECT MAX(x) FROM unnest(v_fi_curve_full) x), 0.0));
            END IF;

            v_target_power := physics.fn_clamp(
                CASE WHEN v_is_na_to_fi THEN v_add_power ELSE GREATEST(v_add_power, v_mul_power) END,
                v_min_valid, v_power_cap_hp
            );
            v_target_torque := GREATEST(
                CASE WHEN v_is_na_to_fi THEN v_add_torque ELSE GREATEST(v_add_torque, v_mul_torque) END,
                v_min_valid
            );
            IF v_torque_cap_nm > v_min_valid THEN
                v_target_torque := LEAST(v_target_torque, v_torque_cap_nm);
            END IF;

            v_target_power := physics.fn_round_even(v_target_power, 1);
            v_target_torque := physics.fn_round_even(v_target_torque, 1);
            v_torque_curve := v_fi_curve_full;
            v_estimated := v_no_anchor;
            SELECT COALESCE(MAX(x), 0.0) INTO v_peak_tq_nm FROM unnest(v_torque_curve) x;
        END IF;
    END IF;

    -- ApplyResults (two-pass torque curve scaling + rotational inertia + peaks)
    v_inertia := physics.fn_compute_rotational_inertia(p_car_id, v_p, v_front_diam_in, v_rear_diam_in);
    SELECT COALESCE(MAX(x), v_peak_tq_nm) INTO v_curve_tq_peak FROM unnest(v_torque_curve) x;
    v_arr_len := COALESCE(array_length(v_torque_curve, 1), 0);

    IF v_arr_len > 0 THEN
        v_orig_pw_curve := physics.fn_compute_power_curve_from_torque(v_torque_curve, v_max_rpm);
        SELECT COALESCE(MAX(x), 0.0) INTO v_orig_pw_peak FROM unnest(v_orig_pw_curve) x;
        v_kt := CASE WHEN v_target_power > v_min_valid AND v_orig_pw_peak > v_min_valid
            THEN v_target_power / v_orig_pw_peak ELSE 1.0 END;
        FOR i IN 1..v_arr_len LOOP
            v_torque_curve[i] := physics.fn_round_even(v_torque_curve[i] * v_kt, 1);
        END LOOP;

        v_power_curve := physics.fn_compute_power_curve_from_torque(v_torque_curve, v_max_rpm);

        SELECT COALESCE(MAX(x), 0.0) INTO v_max_val FROM unnest(v_torque_curve) x;
        IF v_target_torque > v_min_valid AND v_max_val > v_min_valid THEN
            v_tq_fix := v_target_torque / v_max_val;
            IF ABS(v_tq_fix - 1.0) > 0.0001 THEN
                FOR i IN 1..v_arr_len LOOP
                    v_torque_curve[i] := physics.fn_round_even(v_torque_curve[i] * v_tq_fix, 1);
                END LOOP;
            END IF;
        END IF;
    END IF;

    IF v_power_curve IS NULL AND v_arr_len > 0 THEN
        v_power_curve := physics.fn_compute_power_curve_from_torque(v_torque_curve, v_max_rpm);
    END IF;

    v_res.max_rpm := COALESCE(v_p.max_rpm_override, v_max_rpm);
    v_res.torque_nm := CASE
        WHEN v_target_torque > v_min_valid THEN physics.fn_round_even(v_target_torque, 0)
        WHEN v_curve_tq_peak > v_min_valid THEN physics.fn_round_even(v_curve_tq_peak, 0)
        ELSE 0.0
    END;
    v_res.power_hp := CASE
        WHEN v_target_power > v_min_valid THEN physics.fn_round_even(v_target_power, 1)
        WHEN COALESCE(array_length(v_power_curve, 1), 0) > 0 THEN physics.fn_round_even((SELECT MAX(x) FROM unnest(v_power_curve) x), 1)
        ELSE 0.0
    END;
    v_res.power_is_estimated := v_estimated;
    v_res.rotational_inertia_factor := v_inertia;
    v_res.torque_curve_nm := v_torque_curve;
    v_res.power_curve_hp := v_power_curve;

    -- Closed-throttle curve (ICE only)
    IF v_car.aspiration_type_id <> 8 AND v_arr_len > 0 AND v_has_sel_cam AND COALESCE(v_sel_cam.torque_curve_full_throttle_id, 0) > 0 THEN
        SELECT tc.*
          INTO v_tc_close
          FROM core.torque_curves tc
         WHERE tc.torque_curve_id = v_sel_cam.torque_curve_full_throttle_id;
        IF FOUND AND COALESCE(v_tc_close.torque_scale, 0.0) > 0.001 AND COALESCE(v_tc_close.zero_throttle_torque_scale, 0.0) > 0.0 THEN
            v_close_ratio := v_tc_close.zero_throttle_torque_scale / v_tc_close.torque_scale;
            v_closed_curve := ARRAY[]::double precision[];
            FOR i IN 1..v_arr_len LOOP
                v_closed_curve := array_append(v_closed_curve, physics.fn_round_even(v_torque_curve[i] * v_close_ratio, 1));
            END LOOP;
            v_res.closed_throttle_curve_nm := v_closed_curve;
        END IF;
    END IF;

    -- PowerPeakRPM & TorquePeakRPM (CarCard.cs)
    IF COALESCE(array_length(v_power_curve, 1), 0) > 0 THEN
        v_max_val := -1e300; v_max_idx := 0;
        FOR i IN 0 .. (array_length(v_power_curve, 1) - 1) LOOP
            IF v_power_curve[i + 1] > v_max_val THEN
                v_max_val := v_power_curve[i + 1];
                v_max_idx := i;
            END IF;
        END LOOP;
        v_res.power_peak_rpm := (physics.fn_round_even(v_res.max_rpm::double precision * v_max_idx::double precision / GREATEST(array_length(v_power_curve, 1) - 1, 1)::double precision / 100.0, 0) * 100.0)::integer;
    ELSIF v_car.aspiration_type_id = 8 THEN
        v_res.power_peak_rpm := (physics.fn_round_even(v_res.max_rpm::double precision * 0.45 / 100.0, 0) * 100.0)::integer;
    ELSE
        v_res.power_peak_rpm := (physics.fn_round_even(v_res.max_rpm::double precision * 0.85 / 100.0, 0) * 100.0)::integer;
    END IF;

    IF v_arr_len > 0 THEN
        v_max_val := -1e300; v_max_idx := 0;
        FOR i IN 0 .. (v_arr_len - 1) LOOP
            IF v_torque_curve[i + 1] > v_max_val THEN
                v_max_val := v_torque_curve[i + 1];
                v_max_idx := i;
            END IF;
        END LOOP;
        v_res.torque_peak_rpm := GREATEST(500, (physics.fn_round_even(v_res.max_rpm::double precision * v_max_idx::double precision / GREATEST(v_arr_len - 1, 1)::double precision / 100.0, 0) * 100.0)::integer);
    ELSIF v_car.aspiration_type_id = 8 THEN
        v_res.torque_peak_rpm := 0;
    ELSE
        v_res.torque_peak_rpm := GREATEST(500, (physics.fn_round_even(v_res.max_rpm::double precision * 0.55 / 100.0, 0) * 100.0)::integer);
    END IF;

    RETURN v_res;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. CdA Body Estimate & Effective Top Speed (CarSpecController.cs, CalculationHelpers.cs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_compute_cda_estimate(
    p_car_id         INTEGER,
    p_total_mass_kg  DOUBLE PRECISION,
    p_front_profile  INTEGER DEFAULT NULL,
    p_rear_profile   INTEGER DEFAULT NULL,
    p_stock_power_hp DOUBLE PRECISION DEFAULT NULL,
    p_stock_max_rpm  INTEGER DEFAULT NULL
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_car              core.cars%ROWTYPE;
    v_stock_pwr        physics.t_power_result;
    v_pw_hp            DOUBLE PRECISION;
    v_max_rpm          INTEGER;
    v_dt_id            INTEGER := 0;
    v_drive_type_id    INTEGER;
    v_trans            core.upgrade_transmissions%ROWTYPE;
    v_top_gear         DOUBLE PRECISION;
    v_fwd              BOOLEAN;
    v_diam_in          DOUBLE PRECISION;
    v_tire_circ        DOUBLE PRECISION;
    v_kinematic_ms     DOUBLE PRECISION := 0.0;
    v_vmax_ms          DOUBLE PRECISION;
    v_power_w          DOUBLE PRECISION;
    v_cda              DOUBLE PRECISION;
    v_avg_profile      DOUBLE PRECISION;
    v_body_factor      DOUBLE PRECISION;
BEGIN
    SELECT c.* INTO v_car FROM core.cars c WHERE c.car_id = p_car_id;
    IF NOT FOUND THEN
        RETURN 1.0;
    END IF;

    IF p_stock_power_hp IS NULL OR p_stock_max_rpm IS NULL THEN
        IF v_car.has_full_physics THEN
            v_stock_pwr := physics.fn_calculate_power(p_car_id, NULL);
            v_pw_hp := COALESCE(p_stock_power_hp, v_stock_pwr.power_hp);
            v_max_rpm := COALESCE(p_stock_max_rpm, v_stock_pwr.max_rpm);
        ELSE
            v_pw_hp := COALESCE(p_stock_power_hp, 0.0);
            v_max_rpm := COALESCE(p_stock_max_rpm, 0);
        END IF;
    ELSE
        v_pw_hp := p_stock_power_hp;
        v_max_rpm := p_stock_max_rpm;
    END IF;

    -- Back-solve CdA from stock top speed when available (CarSpecController.cs)
    IF COALESCE(v_pw_hp, 0.0) > 0.0 AND (COALESCE(v_car.top_speed_mph, 0.0) > 10.0 OR COALESCE(v_car.sim_top_speed, 0.0) > 5.0) THEN
        IF COALESCE(v_max_rpm, 0) > 0 THEN
            SELECT ud.drivetrain_id, dt.drive_type_id
              INTO v_dt_id, v_drive_type_id
              FROM core.upgrade_drivetrains ud
              JOIN core.drivetrains dt ON dt.drivetrain_id = ud.drivetrain_id
             WHERE ud.ordinal = p_car_id AND ud.is_stock = TRUE
             ORDER BY ud.id LIMIT 1;

            IF FOUND AND COALESCE(v_dt_id, 0) > 0 THEN
                SELECT tr.* INTO v_trans
                  FROM core.upgrade_transmissions tr
                 WHERE tr.drivetrain_id = v_dt_id AND tr.is_stock = TRUE
                 ORDER BY tr.id LIMIT 1;

                IF FOUND AND COALESCE(v_trans.final_drive_ratio, 0.0) > 0.0 THEN
                    SELECT MIN(g) INTO v_top_gear
                      FROM unnest(ARRAY[
                          v_trans.gear_ratio0, v_trans.gear_ratio1, v_trans.gear_ratio2,
                          v_trans.gear_ratio3, v_trans.gear_ratio4, v_trans.gear_ratio5,
                          v_trans.gear_ratio6, v_trans.gear_ratio7, v_trans.gear_ratio8,
                          v_trans.gear_ratio9, v_trans.gear_ratio10
                      ]) WITH ORDINALITY AS t(g, ord)
                     WHERE ord <= GREATEST(COALESCE(v_trans.num_gears, 1), 1) AND g > 0.0;

                    IF COALESCE(v_top_gear, 0.0) > 0.0 THEN
                        v_fwd := (COALESCE(v_drive_type_id, v_car.drive_type_id) = 1);
                        IF v_fwd THEN
                            v_diam_in := COALESCE(v_car.front_wheel_diameter_in, 0)::double precision
                                + 2.0 * COALESCE(v_car.front_tire_width_mm, 0)::double precision * COALESCE(v_car.front_tire_aspect, 0)::double precision / 100.0 / 25.4;
                        ELSE
                            v_diam_in := COALESCE(v_car.rear_wheel_diameter_in, 0)::double precision
                                + 2.0 * COALESCE(v_car.rear_tire_width_mm, 0)::double precision * COALESCE(v_car.rear_tire_aspect, 0)::double precision / 100.0 / 25.4;
                        END IF;
                        v_tire_circ := PI() * v_diam_in * 0.0254;
                        v_kinematic_ms := v_max_rpm::double precision * v_tire_circ / (60.0 * v_trans.final_drive_ratio * v_top_gear);
                    END IF;
                END IF;
            END IF;
        END IF;

        v_vmax_ms := GREATEST(
            COALESCE(v_car.top_speed_mph, 0.0) * 0.44704,
            COALESCE(v_car.sim_top_speed, 0.0),
            COALESCE(v_kinematic_ms, 0.0)
        );
        IF v_vmax_ms > 1.0 THEN
            v_power_w := v_pw_hp * 745.7;
            v_cda := 2.0 * v_power_w / (1.225 * v_vmax_ms * v_vmax_ms * v_vmax_ms);
            v_cda := v_cda * 0.80;
            RETURN physics.fn_clamp(v_cda, 0.15, 3.0);
        END IF;
    END IF;

    -- Fallback estimate (CarCard.CdABodyEstimate)
    v_avg_profile := (COALESCE(p_front_profile, v_car.front_tire_aspect, 40) + COALESCE(p_rear_profile, v_car.rear_tire_aspect, 40))::double precision / 2.0;
    v_body_factor := physics.fn_clamp(1.0 + GREATEST(0.0, (v_avg_profile - 45.0) / 20.0) * 2.0, 1.0, 3.5);
    RETURN physics.fn_clamp((0.50 + COALESCE(p_total_mass_kg, 1400.0) / 2500.0) * v_body_factor, 0.30, 2.00);
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_compute_effective_max_speed_kmh(
    p_power_hp        DOUBLE PRECISION,
    p_total_mass_kg   DOUBLE PRECISION,
    p_cda_body        DOUBLE PRECISION,
    p_aero_front      DOUBLE PRECISION,
    p_aero_rear       DOUBLE PRECISION,
    p_game_drag_scale DOUBLE PRECISION,
    p_tire_type       TEXT
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_drag_scale DOUBLE PRECISION := CASE WHEN COALESCE(p_game_drag_scale, 0.0) > 0.0 THEN p_game_drag_scale ELSE 1.0 END;
    v_cda_total  DOUBLE PRECISION;
    v_crr        DOUBLE PRECISION;
    v_power_w    DOUBLE PRECISION;
    v_frr        DOUBLE PRECISION;
    v_v          DOUBLE PRECISION;
    v_fv         DOUBLE PRECISION;
    v_dv         DOUBLE PRECISION;
    v_step       DOUBLE PRECISION;
    i            INTEGER;
BEGIN
    v_cda_total := GREATEST(
        physics.fn_safe_finite(p_cda_body, 0.8)
        + (COALESCE(p_aero_front, 0.0) + COALESCE(p_aero_rear, 0.0)) * 0.001787 * v_drag_scale,
        0.3
    );
    v_crr := physics.fn_rolling_resistance_coef(p_tire_type);
    v_power_w := GREATEST(physics.fn_safe_finite(p_power_hp, 1.0), 0.0) * 745.7;
    v_frr := v_crr * GREATEST(physics.fn_safe_finite(p_total_mass_kg, 1400.0), 1.0) * 9.81;

    IF v_power_w <= 0.0 THEN
        RETURN 60.0;
    END IF;

    v_v := POWER(v_power_w / (0.5 * 1.225 * v_cda_total), 1.0 / 3.0);
    FOR i IN 1..15 LOOP
        v_fv := 0.5 * 1.225 * v_cda_total * v_v * v_v * v_v + v_frr * v_v - v_power_w;
        v_dv := 1.5 * 1.225 * v_cda_total * v_v * v_v + v_frr;
        EXIT WHEN ABS(v_dv) < 1e-10;
        v_step := v_fv / v_dv;
        v_v := GREATEST(v_v - v_step, 1.0);
        EXIT WHEN ABS(v_step) < 0.0001;
    END LOOP;

    RETURN physics.fn_round_even(physics.fn_clamp(v_v * 3.6, 60.0, 700.0), 0);
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. Setup Calculators (Aero, Tire, Alignment, Suspension, Brakes, Diff, Gearing, Launch)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_calc_aero(
    p_car_id            INTEGER,
    p_discipline        TEXT,
    p_drive_type        TEXT,
    p_power_hp          DOUBLE PRECISION,
    p_total_mass_kg     DOUBLE PRECISION,
    p_has_front_aero    BOOLEAN,
    p_has_rear_aero     BOOLEAN,
    p_effective_body_id INTEGER,
    p_parts             physics.t_selected_parts DEFAULT NULL,
    p_constraints       physics.t_tuning_constraints DEFAULT NULL,
    OUT aero_front      DOUBLE PRECISION,
    OUT aero_rear       DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p          physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c          physics.t_tuning_constraints := COALESCE(p_constraints, physics.fn_default_constraints());
    v_car        core.cars%ROWTYPE;
    v_rw_aero_id INTEGER := NULL;
    v_fb_aero_id INTEGER := NULL;
    v_rw_phys    core.aero_physics%ROWTYPE;
    v_fb_phys    core.aero_physics%ROWTYPE;
    v_has_rear   BOOLEAN := FALSE;
    v_has_front  BOOLEAN := FALSE;
    v_aero_scale DOUBLE PRECISION;
    v_r_clamp    DOUBLE PRECISION;
    v_f_clamp    DOUBLE PRECISION;
    v_r_frac     DOUBLE PRECISION;
    v_f_frac     DOUBLE PRECISION;
    v_aero_bal   DOUBLE PRECISION;
    v_rot        DOUBLE PRECISION;
    v_ptw        DOUBLE PRECISION;
    v_pw_factor  DOUBLE PRECISION;
    v_r_min      DOUBLE PRECISION;
    v_r_max      DOUBLE PRECISION;
    v_f_min      DOUBLE PRECISION;
    v_f_max      DOUBLE PRECISION;
BEGIN
    SELECT c.*
      INTO v_car FROM core.cars c WHERE c.car_id = p_car_id;

    -- Resolve RearWingAero
    IF COALESCE(p_has_rear_aero, FALSE) THEN
        IF v_p.rear_wing_part_id IS NOT NULL THEN
            SELECT rw.aero_physics_id INTO v_rw_aero_id FROM core.upgrade_rear_wings rw WHERE rw.id = v_p.rear_wing_part_id;
        ELSE
            SELECT rw.aero_physics_id INTO v_rw_aero_id
              FROM core.upgrade_rear_wings rw
             WHERE rw.ordinal = p_car_id
             ORDER BY rw.is_stock DESC, rw.id ASC LIMIT 1;
        END IF;
        IF v_rw_aero_id IS NOT NULL THEN
            SELECT ap.* INTO v_rw_phys FROM core.aero_physics ap WHERE ap.aero_physics_id = v_rw_aero_id;
            v_has_rear := FOUND;
        ELSE
            -- FallbackAeroPhysics
            v_rw_phys.downforce0 := 0.0;
            v_rw_phys.downforce1 := 200.0;
            v_has_rear := TRUE;
        END IF;
    END IF;

    -- Resolve FrontBumperAero
    IF COALESCE(p_has_front_aero, FALSE) THEN
        IF v_p.front_bumper_part_id IS NOT NULL THEN
            SELECT ba.aero_physics_id INTO v_fb_aero_id
              FROM core.upgrade_body_aero_parts ba
             WHERE ba.part_kind = 'front_bumper' AND ba.id = v_p.front_bumper_part_id;
        ELSE
            SELECT ba.aero_physics_id INTO v_fb_aero_id
              FROM core.upgrade_body_aero_parts ba
              LEFT JOIN core.aero_physics ap ON ap.aero_physics_id = ba.aero_physics_id
             WHERE ba.part_kind = 'front_bumper' AND ba.car_body_id = p_effective_body_id
             ORDER BY
                (CASE WHEN NOT COALESCE(ba.is_stock, FALSE) AND (COALESCE(ap.downforce0, 0) > 0 OR COALESCE(ap.downforce1, 0) > 0) THEN 0
                      WHEN (COALESCE(ap.downforce0, 0) > 0 OR COALESCE(ap.downforce1, 0) > 0) THEN 1
                      WHEN COALESCE(ba.aero_physics_id, 0) > 0 THEN 2
                      ELSE 3 END),
                ba.id ASC
             LIMIT 1;
        END IF;
        IF COALESCE(v_fb_aero_id, 0) > 0 THEN
            SELECT ap.* INTO v_fb_phys FROM core.aero_physics ap WHERE ap.aero_physics_id = v_fb_aero_id;
            v_has_front := FOUND;
        END IF;
        IF NOT v_has_front THEN
            v_fb_phys.downforce0 := 0.0;
            v_fb_phys.downforce1 := 200.0;
            v_has_front := TRUE;
        END IF;
    END IF;

    IF NOT v_has_rear AND NOT v_has_front THEN
        aero_front := 0.0;
        aero_rear := 0.0;
        RETURN;
    END IF;

    v_aero_scale := CASE WHEN COALESCE(v_car.game_downforce_scale, 0.0) > 0.0 THEN v_car.game_downforce_scale ELSE 1.0 END;
    v_r_clamp := COALESCE(v_car.rear_downforce_clamp_kg, 0.0);
    v_f_clamp := COALESCE(v_car.front_downforce_clamp_kg, 0.0);

    CASE LOWER(COALESCE(TRIM(p_discipline), 'road'))
        WHEN 'drag'         THEN v_r_frac := 0.10; v_f_frac := 0.00;
        WHEN 'drift'        THEN v_r_frac := 0.15; v_f_frac := 0.05;
        WHEN 'rally'        THEN v_r_frac := 0.25; v_f_frac := 0.10;
        WHEN 'crosscountry' THEN v_r_frac := 0.15; v_f_frac := 0.05;
        WHEN 'touge'        THEN v_r_frac := 0.90; v_f_frac := 0.70;
        WHEN 'street'       THEN v_r_frac := 0.70; v_f_frac := 0.50;
        ELSE
            CASE UPPER(COALESCE(TRIM(p_drive_type), 'RWD'))
                WHEN 'RWD' THEN v_r_frac := 0.80; v_f_frac := 0.45;
                WHEN 'FWD' THEN v_r_frac := 0.55; v_f_frac := 0.70;
                ELSE            v_r_frac := 0.70; v_f_frac := 0.60;
            END CASE;
    END CASE;

    v_aero_bal := physics.fn_clamp(COALESCE(v_c.aero_balance, 0.0), -1.0, 1.0);
    IF v_aero_bal <> 0.0 THEN
        v_r_frac := physics.fn_clamp(v_r_frac - v_aero_bal * 0.35, 0.0, 1.0);
        v_f_frac := physics.fn_clamp(v_f_frac - v_aero_bal * 0.35, 0.0, 1.0);
    END IF;

    v_rot := physics.fn_clamp(COALESCE(v_c.chassis_rotation, 0.0), -1.0, 1.0);
    IF v_rot <> 0.0 THEN
        v_f_frac := physics.fn_clamp(v_f_frac + v_rot * 0.15, 0.0, 1.0);
        v_r_frac := physics.fn_clamp(v_r_frac - v_rot * 0.15, 0.0, 1.0);
    END IF;

    v_ptw := COALESCE(p_power_hp, 0.0) / GREATEST(COALESCE(p_total_mass_kg, 1.0), 1.0);
    v_pw_factor := 1.0 - physics.fn_clamp((v_ptw - 0.25) / 0.25, -0.5, 0.5) * 0.20;
    v_r_frac := v_r_frac * v_pw_factor;
    v_f_frac := v_f_frac * v_pw_factor;

    IF v_has_rear THEN
        v_r_min := COALESCE(v_rw_phys.downforce0, 0.0) * v_aero_scale;
        v_r_max := COALESCE(v_rw_phys.downforce1, 0.0) * v_aero_scale;
        IF v_r_clamp > 0.0 AND v_r_max > v_r_clamp THEN v_r_max := v_r_clamp; END IF;
        IF v_r_max < v_r_min THEN v_r_max := v_r_min; END IF;
        aero_rear := physics.fn_round_even(
            physics.fn_clamp(v_r_min + (v_r_max - v_r_min) * physics.fn_clamp(v_r_frac, 0.0, 1.0), v_r_min, v_r_max),
            0
        );
    ELSE
        aero_rear := 0.0;
    END IF;

    IF v_has_front THEN
        v_f_min := COALESCE(v_fb_phys.downforce0, 0.0) * v_aero_scale;
        v_f_max := COALESCE(v_fb_phys.downforce1, 0.0) * v_aero_scale;
        IF v_f_clamp > 0.0 AND v_f_max > v_f_clamp THEN v_f_max := v_f_clamp; END IF;
        IF v_f_max < v_f_min THEN v_f_max := v_f_min; END IF;
        aero_front := physics.fn_round_even(
            physics.fn_clamp(v_f_min + (v_f_max - v_f_min) * physics.fn_clamp(v_f_frac, 0.0, 1.0), v_f_min, v_f_max),
            0
        );
    ELSE
        aero_front := 0.0;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_tire_pressure(
    p_car_id            INTEGER,
    p_discipline        TEXT,
    p_drag_distance     TEXT,
    p_season            TEXT,
    p_total_mass_kg     DOUBLE PRECISION,
    p_power_hp          DOUBLE PRECISION,
    p_wt_dist_front     DOUBLE PRECISION,
    p_front_tire_width  INTEGER,
    p_rear_tire_width   INTEGER,
    p_parts             physics.t_selected_parts DEFAULT NULL,
    p_constraints       physics.t_tuning_constraints DEFAULT NULL,
    OUT tire_pressure_front DOUBLE PRECISION,
    OUT tire_pressure_rear  DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p         physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c         physics.t_tuning_constraints := COALESCE(p_constraints, physics.fn_default_constraints());
    v_compound        core.upgrade_tire_compounds%ROWTYPE;
    v_has_compound    BOOLEAN := FALSE;
    v_mass_scaler_db  DOUBLE PRECISION;
    v_base_f    DOUBLE PRECISION := 30.0;
    v_base_r    DOUBLE PRECISION := 30.0;
    v_bar_f     DOUBLE PRECISION;
    v_bar_r     DOUBLE PRECISION;
    v_m_scaler  DOUBLE PRECISION := 1.0;
    v_mass_adj  DOUBLE PRECISION;
    v_wd_f      DOUBLE PRECISION;
    v_disc_f    DOUBLE PRECISION := 0.0;
    v_disc_r    DOUBLE PRECISION := 0.0;
    v_drag_ptw  DOUBLE PRECISION;
    v_drag_ptwf DOUBLE PRECISION;
    v_drag_mf   DOUBLE PRECISION;
    v_drag_df   DOUBLE PRECISION;
    v_season_p  DOUBLE PRECISION;
    v_rot       DOUBLE PRECISION;
BEGIN
    IF v_p.tire_compound_part_id IS NOT NULL THEN
        SELECT utc.*
          INTO v_compound FROM core.upgrade_tire_compounds utc WHERE utc.id = v_p.tire_compound_part_id;
        v_has_compound := FOUND;
    ELSE
        SELECT utc.*
          INTO v_compound
          FROM core.upgrade_tire_compounds utc
         WHERE utc.ordinal = p_car_id
         ORDER BY utc.is_stock DESC, utc.id ASC LIMIT 1;
        v_has_compound := FOUND;
    END IF;

    IF v_has_compound THEN
        v_base_f := COALESCE(v_compound.front_tire_pressure, 30.0);
        v_base_r := COALESCE(v_compound.rear_tire_pressure, 30.0);
        IF COALESCE(v_compound.tire_compound_id, 0) > 0 THEN
            SELECT tc.pressure_increase_with_mass_scaler INTO v_mass_scaler_db
              FROM core.tire_compounds tc WHERE tc.tire_compound_id = v_compound.tire_compound_id;
            IF FOUND AND COALESCE(v_mass_scaler_db, 0.0) > 0.0 THEN
                v_m_scaler := v_mass_scaler_db;
            END IF;
        END IF;
    END IF;

    v_bar_f := v_base_f * 0.0689476;
    v_bar_r := v_base_r * 0.0689476;

    v_mass_adj := (p_total_mass_kg - 1400.0) / 1000.0 * v_m_scaler * 0.35;
    v_wd_f := p_wt_dist_front / 100.0;
    v_bar_f := v_bar_f + v_mass_adj * v_wd_f;
    v_bar_r := v_bar_r + v_mass_adj * (1.0 - v_wd_f);

    v_bar_f := v_bar_f + TANH((275.0 - COALESCE(p_front_tire_width, 235)::double precision) / 100.0) * 0.20;
    v_bar_r := v_bar_r + TANH((275.0 - COALESCE(p_rear_tire_width, 235)::double precision) / 100.0) * 0.20;

    CASE LOWER(COALESCE(TRIM(p_discipline), 'road'))
        WHEN 'drag' THEN
            v_disc_f := 0.35;
            v_drag_ptw := p_power_hp / GREATEST(p_total_mass_kg / 1000.0, 0.001);
            v_drag_ptwf := physics.fn_clamp((v_drag_ptw - 100.0) / 400.0, 0.0, 1.0);
            v_drag_mf := physics.fn_clamp((p_total_mass_kg - 1000.0) / 1000.0, 0.0, 1.0);
            v_drag_df := CASE LOWER(COALESCE(TRIM(p_drag_distance), 'quarter'))
                WHEN 'quarter' THEN 0.04
                WHEN 'half'    THEN 0.08
                WHEN 'mile'    THEN 0.14
                ELSE 0.00
            END;
            v_disc_r := -0.10 - v_drag_mf * 0.10 + v_drag_ptwf * 0.08 + v_drag_df;
        WHEN 'drift'        THEN v_disc_f := -0.45; v_disc_r := -0.45;
        WHEN 'rally'        THEN v_disc_f := -0.04; v_disc_r := -0.04;
        WHEN 'crosscountry' THEN v_disc_f := -0.04; v_disc_r := -0.04;
        WHEN 'touge'        THEN v_disc_f := -0.10; v_disc_r := -0.08;
        WHEN 'street'       THEN v_disc_r := 0.04;
        ELSE NULL;
    END CASE;

    v_bar_f := v_bar_f + v_disc_f;
    v_bar_r := v_bar_r + v_disc_r;

    v_season_p := CASE LOWER(COALESCE(TRIM(p_season), 'summer'))
        WHEN 'winter' THEN 0.04
        WHEN 'spring' THEN 0.02
        WHEN 'autumn' THEN -0.02
        WHEN 'summer' THEN -0.08
        ELSE 0.00
    END;
    v_bar_f := v_bar_f + v_season_p;
    v_bar_r := v_bar_r + v_season_p;

    v_rot := physics.fn_clamp(COALESCE(v_c.chassis_rotation, 0.0), -1.0, 1.0);
    v_bar_f := v_bar_f + v_rot * 0.12;
    v_bar_r := v_bar_r - v_rot * 0.12;

    tire_pressure_front := physics.fn_round_even(
        physics.fn_clamp(v_bar_f, COALESCE(v_c.tire_pressure_front_min, 1.0), COALESCE(v_c.tire_pressure_front_max, 3.8)),
        2
    );
    tire_pressure_rear := physics.fn_round_even(
        physics.fn_clamp(v_bar_r, COALESCE(v_c.tire_pressure_rear_min, 1.0), COALESCE(v_c.tire_pressure_rear_max, 3.8)),
        2
    );
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_alignment(
    p_car_id               INTEGER,
    p_discipline           TEXT,
    p_drive_type           TEXT,
    p_engine_pos           TEXT,
    p_total_mass_kg        DOUBLE PRECISION,
    p_power_hp             DOUBLE PRECISION,
    p_wt_dist_front        DOUBLE PRECISION,
    p_susp_allows_advanced BOOLEAN,
    p_has_front_aero       BOOLEAN,
    p_has_rear_aero        BOOLEAN,
    p_aero_front           DOUBLE PRECISION,
    p_aero_rear            DOUBLE PRECISION,
    p_effective_max_kmh    DOUBLE PRECISION,
    p_parts                physics.t_selected_parts DEFAULT NULL,
    p_constraints          physics.t_tuning_constraints DEFAULT NULL,
    OUT camber_front       DOUBLE PRECISION,
    OUT camber_rear        DOUBLE PRECISION,
    OUT toe_front          DOUBLE PRECISION,
    OUT toe_rear           DOUBLE PRECISION,
    OUT caster             DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p          physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c          physics.t_tuning_constraints := COALESCE(p_constraints, physics.fn_default_constraints());
    v_sd_row     core.upgrade_spring_dampers%ROWTYPE;
    v_has_sd     BOOLEAN := FALSE;
    v_f_phys     core.spring_damper_physics%ROWTYPE;
    v_r_phys     core.spring_damper_physics%ROWTYPE;
    v_disc       TEXT := LOWER(COALESCE(TRIM(p_discipline), 'road'));
    v_drv        TEXT := UPPER(COALESCE(TRIM(p_drive_type), 'RWD'));
    v_ep         TEXT := COALESCE(TRIM(p_engine_pos), 'Front');
    v_rot        DOUBLE PRECISION := physics.fn_clamp(COALESCE(v_c.chassis_rotation, 0.0), -1.0, 1.0);
    v_base_f     DOUBLE PRECISION;
    v_base_r     DOUBLE PRECISION;
    v_aero_total DOUBLE PRECISION;
    v_aero_adj   DOUBLE PRECISION;
    v_ptw        DOUBLE PRECISION;
    v_pw_adj     DOUBLE PRECISION;
    v_cam_f      DOUBLE PRECISION;
    v_cam_r      DOUBLE PRECISION;
    v_eng_off_f  DOUBLE PRECISION;
    v_wd         DOUBLE PRECISION;
    v_spd_fac    DOUBLE PRECISION;
    v_toe_f      DOUBLE PRECISION;
    v_toe_r      DOUBLE PRECISION;
    v_caster     DOUBLE PRECISION;
BEGIN
    IF v_p.spring_damper_part_id IS NOT NULL THEN
        SELECT sd.*
          INTO v_sd_row FROM core.upgrade_spring_dampers sd WHERE sd.id = v_p.spring_damper_part_id;
        v_has_sd := FOUND;
    ELSE
        SELECT sd.*
          INTO v_sd_row FROM core.upgrade_spring_dampers sd WHERE sd.ordinal = p_car_id ORDER BY sd.is_stock DESC, sd.id ASC LIMIT 1;
        v_has_sd := FOUND;
    END IF;

    IF v_has_sd THEN
        SELECT sp.* INTO v_f_phys
          FROM core.spring_damper_physics sp WHERE sp.spring_damper_physics_id = v_sd_row.front_spring_damper_physics_id;
        SELECT sp.* INTO v_r_phys
          FROM core.spring_damper_physics sp WHERE sp.spring_damper_physics_id = v_sd_row.rear_spring_damper_physics_id;
    END IF;

    -- Camber
    IF NOT COALESCE(p_susp_allows_advanced, FALSE) THEN
        camber_front := 0.0;
        camber_rear := 0.0;
    ELSE
        CASE v_disc
            WHEN 'drag'         THEN v_base_f := -0.2; v_base_r := 0.0;
            WHEN 'drift'        THEN v_base_f := -2.5; v_base_r := -0.8;
            WHEN 'rally'        THEN v_base_f := -0.8; v_base_r := -0.5;
            WHEN 'crosscountry' THEN v_base_f := -0.4; v_base_r := -0.4;
            WHEN 'touge'        THEN v_base_f := -1.8; v_base_r := -0.8;
            ELSE
                IF v_drv = 'FWD' THEN v_base_f := -1.4; v_base_r := -0.6;
                ELSE                  v_base_f := -1.2; v_base_r := -0.9;
                END IF;
        END CASE;

        v_aero_total := (CASE WHEN COALESCE(p_has_front_aero, FALSE) THEN COALESCE(p_aero_front, 0.0) ELSE 0.0 END)
                      + (CASE WHEN COALESCE(p_has_rear_aero, FALSE)  THEN COALESCE(p_aero_rear, 0.0)  ELSE 0.0 END);
        v_aero_adj := -TANH(v_aero_total / 250.0) * 0.25;
        v_ptw := p_power_hp / GREATEST(p_total_mass_kg, 1.0);
        v_pw_adj := -LEAST(0.6, GREATEST(0.0, v_ptw - 0.25) * 0.4);

        v_cam_f := COALESCE(v_f_phys.static_camber, -0.5) + v_base_f + v_aero_adj
                 + CASE WHEN v_drv = 'FWD' THEN v_pw_adj WHEN v_drv = 'AWD' THEN v_pw_adj * 0.5 ELSE 0.0 END;
        v_cam_r := COALESCE(v_r_phys.static_camber, -1.0) + v_base_r + v_aero_adj
                 + CASE WHEN v_drv = 'RWD' THEN v_pw_adj WHEN v_drv = 'AWD' THEN v_pw_adj * 0.5 ELSE 0.0 END;

        v_eng_off_f := CASE v_ep WHEN 'Front' THEN -0.20 WHEN 'Rear' THEN 0.15 ELSE 0.00 END;
        v_cam_f := v_cam_f + v_eng_off_f;
        v_cam_r := v_cam_r - v_eng_off_f * 0.5;

        v_wd := p_wt_dist_front / 100.0 - 0.5;
        v_cam_f := v_cam_f + v_wd * 0.20 - v_rot * 0.15;
        v_cam_r := v_cam_r - v_wd * 0.20 + v_rot * 0.15;

        camber_front := physics.fn_round_even(physics.fn_clamp(v_cam_f, -5.0, 0.0), 1);
        camber_rear  := physics.fn_round_even(physics.fn_clamp(v_cam_r, -5.0, 0.0), 1);
    END IF;

    -- Toe
    CASE v_disc
        WHEN 'drag'         THEN v_base_f :=  0.00; v_base_r := 0.00;
        WHEN 'drift'        THEN v_base_f := -0.80; v_base_r := 0.20;
        WHEN 'rally'        THEN v_base_f := -0.25; v_base_r := 0.15;
        WHEN 'crosscountry' THEN v_base_f := -0.15; v_base_r := 0.20;
        WHEN 'touge'        THEN v_base_f := -0.15; v_base_r := 0.12;
        WHEN 'street'       THEN v_base_f := -0.12; v_base_r := 0.12;
        ELSE                     v_base_f := -0.10; v_base_r := 0.10;
    END CASE;
    IF v_drv = 'RWD' THEN v_base_r := v_base_r + 0.05; v_base_f := v_base_f - 0.02; END IF;
    IF v_drv = 'FWD' THEN v_base_f := v_base_f - 0.05; v_base_r := v_base_r + 0.02; END IF;

    v_spd_fac := physics.fn_clamp((COALESCE(p_effective_max_kmh, 200.0) - 120.0) / 250.0, 0.0, 1.0);
    v_toe_f := COALESCE(v_f_phys.static_toe, 0.0) + v_base_f * (1.0 - v_spd_fac * 0.25) - v_rot * 0.06;
    v_toe_r := COALESCE(v_r_phys.static_toe, 0.05) + v_base_r * (1.0 - v_spd_fac * 0.15) - v_rot * 0.06;

    toe_front := physics.fn_round_even(physics.fn_clamp(v_toe_f, -1.0, 1.0), 2);
    toe_rear  := physics.fn_round_even(physics.fn_clamp(v_toe_r, -1.0, 1.0), 2);

    -- Caster
    v_caster := COALESCE(v_f_phys.caster, 6.5);
    v_caster := v_caster + (p_total_mass_kg - 1500.0) / 1000.0 * 0.3;
    v_caster := v_caster + CASE v_disc
        WHEN 'drag'         THEN -0.3
        WHEN 'drift'        THEN  0.8
        WHEN 'rally'        THEN -0.4
        WHEN 'crosscountry' THEN -0.5
        WHEN 'touge'        THEN  0.4
        ELSE 0.0
    END;
    v_caster := v_caster + physics.fn_clamp((COALESCE(p_effective_max_kmh, 200.0) - 200.0) / 200.0, 0.0, 1.0) * 0.4;
    v_caster := v_caster - v_rot * 0.3;
    caster := physics.fn_round_even(physics.fn_clamp(v_caster, 3.0, 7.0), 1);
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_suspension(
    p_car_id               INTEGER,
    p_discipline           TEXT,
    p_season               TEXT,
    p_drive_type           TEXT,
    p_engine_pos           TEXT,
    p_powertrain_type      TEXT,
    p_aspiration_type      TEXT,
    p_anti_lag             BOOLEAN,
    p_susp_upgrade         TEXT,
    p_susp_allows_advanced BOOLEAN,
    p_has_front_arb        BOOLEAN,
    p_has_rear_arb         BOOLEAN,
    p_total_mass_kg        DOUBLE PRECISION,
    p_power_hp             DOUBLE PRECISION,
    p_wt_dist_front        DOUBLE PRECISION,
    p_front_track_mm       DOUBLE PRECISION,
    p_rear_track_mm        DOUBLE PRECISION,
    p_front_rim_in         INTEGER,
    p_rear_rim_in          INTEGER,
    p_parts                physics.t_selected_parts DEFAULT NULL,
    p_constraints          physics.t_tuning_constraints DEFAULT NULL,
    OUT arb_front          DOUBLE PRECISION,
    OUT arb_rear           DOUBLE PRECISION,
    OUT spring_front       DOUBLE PRECISION,
    OUT spring_rear        DOUBLE PRECISION,
    OUT ride_height_front  DOUBLE PRECISION,
    OUT ride_height_rear   DOUBLE PRECISION,
    OUT rebound_front      DOUBLE PRECISION,
    OUT rebound_rear       DOUBLE PRECISION,
    OUT bump_front         DOUBLE PRECISION,
    OUT bump_rear          DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p         physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c         physics.t_tuning_constraints := COALESCE(p_constraints, physics.fn_default_constraints());
    v_disc      TEXT := LOWER(COALESCE(TRIM(p_discipline), 'road'));
    v_drv       TEXT := UPPER(COALESCE(TRIM(p_drive_type), 'RWD'));
    v_ep        TEXT := COALESCE(TRIM(p_engine_pos), 'Front');
    v_pt        TEXT := COALESCE(TRIM(p_powertrain_type), 'ICE');
    v_asp       TEXT := COALESCE(TRIM(p_aspiration_type), 'Natural');
    v_rot       DOUBLE PRECISION := physics.fn_clamp(COALESCE(v_c.chassis_rotation, 0.0), -1.0, 1.0);
    v_grip      DOUBLE PRECISION := physics.fn_season_grip_factor(p_season);
    v_wd_f      DOUBLE PRECISION := p_wt_dist_front / 100.0;
    v_wd_r      DOUBLE PRECISION := 1.0 - p_wt_dist_front / 100.0;

    v_arb_f_id  INTEGER;
    v_arb_r_id  INTEGER;
    v_arb_f_p   core.anti_sway_physics%ROWTYPE;
    v_arb_r_p   core.anti_sway_physics%ROWTYPE;
    v_has_arb_f BOOLEAN := FALSE;
    v_has_arb_r BOOLEAN := FALSE;
    v_has_f_arb BOOLEAN;
    v_has_r_arb BOOLEAN;
    v_bf_frac   DOUBLE PRECISION;
    v_br_frac   DOUBLE PRECISION;
    v_arb_seas  DOUBLE PRECISION;
    v_avg_track DOUBLE PRECISION;
    v_track_mul DOUBLE PRECISION;
    v_mass_mul  DOUBLE PRECISION;
    v_arb_val   DOUBLE PRECISION;

    v_sd_row    core.upgrade_spring_dampers%ROWTYPE;
    v_has_sd    BOOLEAN := FALSE;
    v_f_sp      core.spring_damper_physics%ROWTYPE;
    v_has_f_sp  BOOLEAN := FALSE;
    v_r_sp      core.spring_damper_physics%ROWTYPE;
    v_has_r_sp  BOOLEAN := FALSE;
    v_mass_f    DOUBLE PRECISION;
    v_mass_r    DOUBLE PRECISION;
    v_hz_f      DOUBLE PRECISION;
    v_hz_r      DOUBLE PRECISION;
    v_ptw       DOUBLE PRECISION;
    v_spr_mf    DOUBLE PRECISION;
    v_base_pw   DOUBLE PRECISION;
    v_pw_r      DOUBLE PRECISION;
    v_deliv_d   DOUBLE PRECISION;
    v_deliv_s   DOUBLE PRECISION;
    v_deliv_dm  DOUBLE PRECISION;
    v_spr_seas  DOUBLE PRECISION;
    v_sf_raw    DOUBLE PRECISION;
    v_sr_raw    DOUBLE PRECISION;
    v_s_min_f   DOUBLE PRECISION;
    v_s_max_f   DOUBLE PRECISION;
    v_s_min_r   DOUBLE PRECISION;
    v_s_max_r   DOUBLE PRECISION;

    v_rh_ffrac  DOUBLE PRECISION;
    v_rh_rfrac  DOUBLE PRECISION;
    v_rake      DOUBLE PRECISION;
    v_rim_off   DOUBLE PRECISION;
    v_seas_off  DOUBLE PRECISION;
    v_rh_f      DOUBLE PRECISION;
    v_rh_r      DOUBLE PRECISION;

    v_sf_nm     DOUBLE PRECISION;
    v_sr_nm     DOUBLE PRECISION;
    v_damp_rat  DOUBLE PRECISION;
    v_bump_rat  DOUBLE PRECISION;
    v_pw_fac_d  DOUBLE PRECISION;
    v_dmp_seas  DOUBLE PRECISION;
    v_df_mul    DOUBLE PRECISION;
    v_dr_mul    DOUBLE PRECISION;
    v_cc        DOUBLE PRECISION;
    v_def_cc    DOUBLE PRECISION;
    v_reb_f     DOUBLE PRECISION;
    v_reb_r     DOUBLE PRECISION;
    v_bmp_f     DOUBLE PRECISION;
    v_bmp_r     DOUBLE PRECISION;
BEGIN
    arb_front := 0.0; arb_rear := 0.0;
    spring_front := 0.0; spring_rear := 0.0;
    ride_height_front := 0.0; ride_height_rear := 0.0;
    rebound_front := 0.0; rebound_rear := 0.0;
    bump_front := 0.0; bump_rear := 0.0;

    -- ── 1. ARB ───────────────────────────────────────────────────────────────
    IF v_p.anti_sway_front_part_id IS NOT NULL THEN
        SELECT sw.anti_sway_physics_id INTO v_arb_f_id FROM core.upgrade_anti_sway sw WHERE sw.axle = 'front' AND sw.id = v_p.anti_sway_front_part_id;
    ELSE
        SELECT sw.anti_sway_physics_id INTO v_arb_f_id FROM core.upgrade_anti_sway sw WHERE sw.axle = 'front' AND sw.ordinal = p_car_id ORDER BY sw.is_stock DESC, sw.id ASC LIMIT 1;
    END IF;
    IF v_arb_f_id IS NOT NULL THEN
        SELECT ap.* INTO v_arb_f_p FROM core.anti_sway_physics ap WHERE ap.anti_sway_physics_id = v_arb_f_id;
        v_has_arb_f := FOUND;
    END IF;
    IF NOT v_has_arb_f THEN
        v_arb_f_p.min_swaybar_stiffness := 1.0;
        v_arb_f_p.max_swaybar_stiffness := 65.0;
    END IF;

    IF v_p.anti_sway_rear_part_id IS NOT NULL THEN
        SELECT sw.anti_sway_physics_id INTO v_arb_r_id FROM core.upgrade_anti_sway sw WHERE sw.axle = 'rear' AND sw.id = v_p.anti_sway_rear_part_id;
    ELSE
        SELECT sw.anti_sway_physics_id INTO v_arb_r_id FROM core.upgrade_anti_sway sw WHERE sw.axle = 'rear' AND sw.ordinal = p_car_id ORDER BY sw.is_stock DESC, sw.id ASC LIMIT 1;
    END IF;
    IF v_arb_r_id IS NOT NULL THEN
        SELECT ap.* INTO v_arb_r_p FROM core.anti_sway_physics ap WHERE ap.anti_sway_physics_id = v_arb_r_id;
        v_has_arb_r := FOUND;
    END IF;
    IF NOT v_has_arb_r THEN
        v_arb_r_p.min_swaybar_stiffness := 1.0;
        v_arb_r_p.max_swaybar_stiffness := 65.0;
    END IF;

    v_has_f_arb := COALESCE(p_has_front_arb, FALSE) OR (v_arb_f_p.max_swaybar_stiffness > v_arb_f_p.min_swaybar_stiffness);
    v_has_r_arb := COALESCE(p_has_rear_arb, FALSE) OR (v_arb_r_p.max_swaybar_stiffness > v_arb_r_p.min_swaybar_stiffness);

    IF v_has_f_arb OR v_has_r_arb THEN
        IF v_disc = 'drag' THEN
            v_bf_frac := 0.85; v_br_frac := 0.15;
        ELSIF v_disc = 'drift' THEN
            IF v_drv = 'RWD'    THEN v_bf_frac := 0.55; v_br_frac := 0.95;
            ELSIF v_drv = 'AWD' THEN v_bf_frac := 0.45; v_br_frac := 0.85;
            ELSE                     v_bf_frac := 0.40; v_br_frac := 0.80;
            END IF;
        ELSIF v_disc = 'rally' THEN
            v_bf_frac := 0.40; v_br_frac := 0.45;
        ELSIF v_disc = 'crosscountry' THEN
            v_bf_frac := 0.30; v_br_frac := 0.40;
        ELSIF v_disc = 'touge' THEN
            IF v_drv = 'RWD'    THEN v_bf_frac := 0.60; v_br_frac := 0.85;
            ELSIF v_drv = 'FWD' THEN v_bf_frac := 0.70; v_br_frac := 0.60;
            ELSE                     v_bf_frac := 0.60; v_br_frac := 0.75;
            END IF;
        ELSIF v_disc = 'street' THEN
            IF v_drv = 'RWD'    THEN v_bf_frac := 0.55; v_br_frac := 0.80;
            ELSIF v_drv = 'FWD' THEN v_bf_frac := 0.75; v_br_frac := 0.60;
            ELSE                     v_bf_frac := 0.55; v_br_frac := 0.70;
            END IF;
        ELSE
            IF v_drv = 'RWD'    THEN v_bf_frac := 0.50; v_br_frac := 0.80;
            ELSIF v_drv = 'FWD' THEN v_bf_frac := 0.75; v_br_frac := 0.55;
            ELSE                     v_bf_frac := 0.55; v_br_frac := 0.70;
            END IF;
        END IF;

        IF v_rot <> 0.0 THEN
            v_bf_frac := physics.fn_clamp(v_bf_frac - v_rot * 0.15, 0.0, 1.0);
            v_br_frac := physics.fn_clamp(v_br_frac + v_rot * 0.15, 0.0, 1.0);
        END IF;

        v_arb_seas := 0.85 + v_grip * 0.15;
        v_avg_track := (COALESCE(p_front_track_mm, 1550.0) + COALESCE(p_rear_track_mm, 1570.0)) / 2.0;
        v_track_mul := 1.0 - physics.fn_clamp((v_avg_track - 1500.0) / 1000.0, -0.2, 0.3) * 0.15;
        v_mass_mul := 1.0 + (p_total_mass_kg - 1500.0) / 1000.0 * 0.10;

        IF v_has_f_arb THEN
            v_arb_val := v_arb_f_p.min_swaybar_stiffness + (v_arb_f_p.max_swaybar_stiffness - v_arb_f_p.min_swaybar_stiffness) * physics.fn_clamp(v_bf_frac + (v_wd_f - 0.5) * 0.20, 0.0, 1.0);
            arb_front := physics.fn_round_even(physics.fn_clamp(v_arb_val * v_arb_seas * v_track_mul * v_mass_mul, v_arb_f_p.min_swaybar_stiffness, v_arb_f_p.max_swaybar_stiffness), 1);
        END IF;
        IF v_has_r_arb THEN
            v_arb_val := v_arb_r_p.min_swaybar_stiffness + (v_arb_r_p.max_swaybar_stiffness - v_arb_r_p.min_swaybar_stiffness) * physics.fn_clamp(v_br_frac + (v_wd_r - 0.5) * 0.20, 0.0, 1.0);
            arb_rear := physics.fn_round_even(physics.fn_clamp(v_arb_val * v_arb_seas * v_track_mul * v_mass_mul, v_arb_r_p.min_swaybar_stiffness, v_arb_r_p.max_swaybar_stiffness), 1);
        END IF;
    END IF;

    -- ── 2. Springs / RideHeight / Dampers (require advanced tuning) ──────────
    IF NOT COALESCE(p_susp_allows_advanced, FALSE) THEN
        RETURN;
    END IF;

    IF v_p.spring_damper_part_id IS NOT NULL THEN
        SELECT sd.*
          INTO v_sd_row FROM core.upgrade_spring_dampers sd WHERE sd.id = v_p.spring_damper_part_id;
        v_has_sd := FOUND;
    ELSE
        SELECT sd.*
          INTO v_sd_row FROM core.upgrade_spring_dampers sd WHERE sd.ordinal = p_car_id ORDER BY sd.is_stock DESC, sd.id ASC LIMIT 1;
        v_has_sd := FOUND;
    END IF;

    IF v_has_sd THEN
        SELECT sp.* INTO v_f_sp FROM core.spring_damper_physics sp WHERE sp.spring_damper_physics_id = v_sd_row.front_spring_damper_physics_id;
        v_has_f_sp := FOUND;
        SELECT sp.* INTO v_r_sp FROM core.spring_damper_physics sp WHERE sp.spring_damper_physics_id = v_sd_row.rear_spring_damper_physics_id;
        v_has_r_sp := FOUND;
    END IF;

    IF NOT v_has_f_sp THEN
        v_f_sp.min_ride_height := 0.080;
        v_f_sp.max_ride_height := 0.180;
        v_f_sp.min_spring_rate := 30.0;
        v_f_sp.max_spring_rate := 220.0;
        v_f_sp.def_spring_rate := 125.0;
        v_f_sp.min_dampen_bump_rate := 0.0;
        v_f_sp.max_dampen_bump_rate := 80.0;
        v_f_sp.def_dampen_bump_rate := 7.5;
        v_f_sp.min_dampen_rebound_rate := 0.0;
        v_f_sp.max_dampen_rebound_rate := 80.0;
        v_f_sp.def_dampen_rebound_rate := 12.0;
    END IF;
    IF NOT v_has_r_sp THEN
        v_r_sp := v_f_sp;
    END IF;

    v_mass_f := p_total_mass_kg * v_wd_f / 2.0;
    v_mass_r := p_total_mass_kg * v_wd_r / 2.0;

    -- TargetNaturalFrequency
    IF v_disc = 'drag' THEN
        IF v_drv = 'RWD' THEN v_hz_f := 2.8; v_hz_r := 1.5; ELSE v_hz_f := 2.8; v_hz_r := 1.6; END IF;
    ELSIF v_disc = 'drift'        THEN v_hz_f := 2.4; v_hz_r := 2.0;
    ELSIF v_disc = 'rally'        THEN v_hz_f := 2.3; v_hz_r := 2.1;
    ELSIF v_disc = 'crosscountry' THEN v_hz_f := 2.1; v_hz_r := 1.9;
    ELSIF v_disc = 'touge'        THEN v_hz_f := 2.6; v_hz_r := 2.7;
    ELSIF v_disc = 'street'       THEN v_hz_f := 2.5; v_hz_r := 2.6;
    ELSE                               v_hz_f := 2.5; v_hz_r := 2.6;
    END IF;

    v_ptw := p_power_hp / GREATEST(p_total_mass_kg, 1.0);
    v_spr_mf := POWER(GREATEST(p_total_mass_kg / 1500.0, 0.5), 0.15);
    v_base_pw := 1.0 + LEAST(0.30, GREATEST(0.0, (v_ptw - 0.25) / 0.25) * 0.10);

    -- GetPowerDeliveryFactors
    IF v_pt = 'Electric' OR v_asp = 'Electric' THEN
        v_deliv_d := 1.20; v_deliv_s := 1.08; v_deliv_dm := 1.06;
    ELSE
        CASE v_asp
            WHEN 'SingleTurbo'          THEN IF COALESCE(p_anti_lag, FALSE) THEN v_deliv_d := 1.12; v_deliv_s := 1.05; v_deliv_dm := 1.05; ELSE v_deliv_d := 1.10; v_deliv_s := 1.05; v_deliv_dm := 1.04; END IF;
            WHEN 'TwinTurbo'            THEN IF COALESCE(p_anti_lag, FALSE) THEN v_deliv_d := 1.09; v_deliv_s := 1.04; v_deliv_dm := 1.04; ELSE v_deliv_d := 1.07; v_deliv_s := 1.04; v_deliv_dm := 1.03; END IF;
            WHEN 'PositiveDisplacement' THEN v_deliv_d := 1.05; v_deliv_s := 1.03; v_deliv_dm := 1.03;
            WHEN 'Centrifugal'          THEN v_deliv_d := 1.03; v_deliv_s := 1.02; v_deliv_dm := 1.01;
            ELSE                             v_deliv_d := 1.00; v_deliv_s := 1.00; v_deliv_dm := 1.00;
        END CASE;
        IF v_pt = 'Hybrid' THEN
            v_deliv_d  := 1.0 + (v_deliv_d  - 1.0) * 0.60;
            v_deliv_s  := 1.0 + (v_deliv_s  - 1.0) * 0.60;
            v_deliv_dm := 1.0 + (v_deliv_dm - 1.0) * 0.60;
        END IF;
    END IF;

    v_pw_r := CASE WHEN v_disc = 'drift' THEN 1.0 + (v_base_pw - 1.0) * 0.55 ELSE v_base_pw END;
    v_hz_f := v_hz_f * v_spr_mf * v_base_pw * v_deliv_s;
    v_hz_r := v_hz_r * v_spr_mf * v_pw_r    * v_deliv_s;

    v_spr_seas := 0.70 + v_grip * 0.30;
    IF COALESCE(p_susp_upgrade, '') = 'Offroad' THEN
        v_spr_seas := v_spr_seas * 0.90;
    END IF;
    v_hz_f := v_hz_f * v_spr_seas * (1.0 - v_rot * 0.06);
    v_hz_r := v_hz_r * v_spr_seas * (1.0 + v_rot * 0.06);

    v_sf_raw := physics.fn_round_even(POWER(2.0 * PI() * v_hz_f, 2.0) * v_mass_f / 1000.0, 2);
    v_sr_raw := physics.fn_round_even(POWER(2.0 * PI() * v_hz_r, 2.0) * v_mass_r / 1000.0, 2);

    v_s_min_f := COALESCE(v_p.spring_front_min_override, v_f_sp.min_spring_rate);
    v_s_max_f := COALESCE(v_p.spring_front_max_override, v_f_sp.max_spring_rate);
    v_s_min_r := COALESCE(v_p.spring_rear_min_override,  v_r_sp.min_spring_rate);
    v_s_max_r := COALESCE(v_p.spring_rear_max_override,  v_r_sp.max_spring_rate);

    spring_front := physics.fn_round_even(physics.fn_clamp(v_sf_raw, v_s_min_f, v_s_max_f), 1);
    spring_rear  := physics.fn_round_even(physics.fn_clamp(v_sr_raw, v_s_min_r, v_s_max_r), 1);

    -- Ride Height
    IF v_disc = 'drag' THEN
        IF v_drv = 'RWD' THEN v_rh_ffrac := 0.10; v_rh_rfrac := 0.55; ELSE v_rh_ffrac := 0.12; v_rh_rfrac := 0.45; END IF;
    ELSIF v_disc = 'drift'        THEN v_rh_ffrac := 0.18; v_rh_rfrac := 0.22;
    ELSIF v_disc = 'rally'        THEN v_rh_ffrac := 0.50; v_rh_rfrac := 0.55;
    ELSIF v_disc = 'crosscountry' THEN v_rh_ffrac := 0.65; v_rh_rfrac := 0.70;
    ELSIF v_disc = 'touge'        THEN v_rh_ffrac := 0.18; v_rh_rfrac := 0.22;
    ELSIF v_disc = 'street'       THEN v_rh_ffrac := 0.15; v_rh_rfrac := 0.20;
    ELSE                               v_rh_ffrac := 0.18; v_rh_rfrac := 0.22;
    END IF;

    v_rake := CASE v_ep WHEN 'Front' THEN -0.03 WHEN 'Rear' THEN 0.03 ELSE 0.0 END;
    v_rim_off := ((COALESCE(p_front_rim_in, 19) + COALESCE(p_rear_rim_in, 19))::double precision / 2.0 - 19.0) * 0.005;
    v_seas_off := (1.0 - v_grip) * 0.08;

    v_rh_ffrac := physics.fn_clamp(v_rh_ffrac + v_rake + v_rim_off + v_seas_off - v_rot * 0.04, 0.0, 1.0);
    v_rh_rfrac := physics.fn_clamp(v_rh_rfrac - v_rake + v_rim_off + v_seas_off + v_rot * 0.04, 0.0, 1.0);

    v_rh_f := (v_f_sp.min_ride_height + (v_f_sp.max_ride_height - v_f_sp.min_ride_height) * v_rh_ffrac) / 0.001;
    v_rh_r := (v_r_sp.min_ride_height + (v_r_sp.max_ride_height - v_r_sp.min_ride_height) * v_rh_rfrac) / 0.001;

    v_rh_f := physics.fn_clamp(v_rh_f, COALESCE(v_c.ride_height_front_min, v_f_sp.min_ride_height * 1000.0), COALESCE(v_c.ride_height_front_max, v_f_sp.max_ride_height * 1000.0));
    v_rh_r := physics.fn_clamp(v_rh_r, COALESCE(v_c.ride_height_rear_min,  v_r_sp.min_ride_height * 1000.0), COALESCE(v_c.ride_height_rear_max,  v_r_sp.max_ride_height * 1000.0));

    IF v_p.ride_height_front_override IS NOT NULL THEN v_rh_f := v_p.ride_height_front_override; END IF;
    IF v_p.ride_height_rear_override  IS NOT NULL THEN v_rh_r := v_p.ride_height_rear_override;  END IF;

    ride_height_front := physics.fn_round_even(v_rh_f, 1);
    ride_height_rear  := physics.fn_round_even(v_rh_r, 1);

    -- Dampers
    v_sf_nm := CASE WHEN spring_front > 0.0 THEN spring_front * 1000.0 ELSE v_f_sp.def_spring_rate * 1000.0 END;
    v_sr_nm := CASE WHEN spring_rear  > 0.0 THEN spring_rear  * 1000.0 ELSE v_r_sp.def_spring_rate * 1000.0 END;

    v_damp_rat := CASE v_disc
        WHEN 'drag'         THEN 0.55
        WHEN 'drift'        THEN 0.55
        WHEN 'rally'        THEN 0.75
        WHEN 'crosscountry' THEN 0.80
        WHEN 'touge'        THEN 0.70
        WHEN 'street'       THEN 0.65
        ELSE 0.68
    END;
    v_bump_rat := CASE v_disc
        WHEN 'drag'         THEN 0.45
        WHEN 'drift'        THEN 0.50
        WHEN 'rally'        THEN 0.65
        WHEN 'crosscountry' THEN 0.70
        WHEN 'touge'        THEN 0.58
        WHEN 'street'       THEN 0.56
        ELSE 0.58
    END;

    v_pw_fac_d := 1.0 + LEAST(0.40, GREATEST(0.0, v_ptw - 0.25) * 0.20);
    v_damp_rat := v_damp_rat * v_pw_fac_d;
    v_dmp_seas := 0.70 + v_grip * 0.35;
    v_df_mul := 1.0 - v_rot * 0.12;
    v_dr_mul := 1.0 + v_rot * 0.12;

    -- Front Rebound & Bump
    v_cc := 2.0 * SQRT(GREATEST(v_sf_nm * v_mass_f, 0.0));
    v_def_cc := CASE WHEN v_f_sp.def_spring_rate * 1000.0 > 0.0 THEN 2.0 * SQRT(v_f_sp.def_spring_rate * 1000.0 * v_mass_f) ELSE 1.0 END;
    v_reb_f := (v_damp_rat * v_cc) * (v_f_sp.def_dampen_rebound_rate / (0.65 * v_def_cc)) * v_dmp_seas * v_df_mul;
    v_bmp_f := (v_damp_rat * v_bump_rat * v_cc) * (v_f_sp.def_dampen_bump_rate / (0.40 * v_def_cc)) * v_dmp_seas * v_df_mul;

    -- Rear Rebound & Bump
    v_cc := 2.0 * SQRT(GREATEST(v_sr_nm * v_mass_r, 0.0));
    v_def_cc := CASE WHEN v_r_sp.def_spring_rate * 1000.0 > 0.0 THEN 2.0 * SQRT(v_r_sp.def_spring_rate * 1000.0 * v_mass_r) ELSE 1.0 END;
    v_reb_r := (v_damp_rat * v_cc) * (v_r_sp.def_dampen_rebound_rate / (0.65 * v_def_cc)) * v_dmp_seas * v_dr_mul;
    v_bmp_r := (v_damp_rat * v_bump_rat * v_cc) * (v_r_sp.def_dampen_bump_rate / (0.40 * v_def_cc)) * v_dmp_seas * v_dr_mul;

    rebound_front := physics.fn_round_even(physics.fn_clamp(v_reb_f, v_f_sp.min_dampen_rebound_rate, v_f_sp.max_dampen_rebound_rate), 1);
    rebound_rear  := physics.fn_round_even(physics.fn_clamp(v_reb_r, v_r_sp.min_dampen_rebound_rate, v_r_sp.max_dampen_rebound_rate), 1);
    bump_front    := physics.fn_round_even(physics.fn_clamp(v_bmp_f, v_f_sp.min_dampen_bump_rate,    v_f_sp.max_dampen_bump_rate), 1);
    bump_rear     := physics.fn_round_even(physics.fn_clamp(v_bmp_r, v_r_sp.min_dampen_bump_rate,    v_r_sp.max_dampen_bump_rate), 1);
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_spring_ride_height_fix(
    p_car_id               INTEGER,
    p_discipline           TEXT,
    p_susp_allows_advanced BOOLEAN,
    p_spring_front         DOUBLE PRECISION,
    p_spring_rear          DOUBLE PRECISION,
    p_ride_height_front    DOUBLE PRECISION,
    p_ride_height_rear     DOUBLE PRECISION,
    p_parts                physics.t_selected_parts DEFAULT NULL,
    OUT changed            BOOLEAN,
    OUT spring_front       DOUBLE PRECISION,
    OUT spring_rear        DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p        physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_sd_row   core.upgrade_spring_dampers%ROWTYPE;
    v_has_sd   BOOLEAN := FALSE;
    v_f_sp     core.spring_damper_physics%ROWTYPE;
    v_has_f_sp BOOLEAN := FALSE;
    v_r_sp     core.spring_damper_physics%ROWTYPE;
    v_has_r_sp BOOLEAN := FALSE;
    v_offroad  BOOLEAN := LOWER(COALESCE(TRIM(p_discipline), 'road')) IN ('rally', 'crosscountry');
    v_rh_min_f DOUBLE PRECISION;
    v_rh_max_f DOUBLE PRECISION;
    v_rh_min_r DOUBLE PRECISION;
    v_rh_max_r DOUBLE PRECISION;
    v_rh_ffrac DOUBLE PRECISION;
    v_rh_rfrac DOUBLE PRECISION;
    v_sp_ffrac DOUBLE PRECISION;
    v_sp_rfrac DOUBLE PRECISION;
BEGIN
    changed := FALSE;
    spring_front := p_spring_front;
    spring_rear := p_spring_rear;

    IF NOT COALESCE(p_susp_allows_advanced, FALSE) THEN
        RETURN;
    END IF;

    IF v_p.spring_damper_part_id IS NOT NULL THEN
        SELECT sd.*
          INTO v_sd_row FROM core.upgrade_spring_dampers sd WHERE sd.id = v_p.spring_damper_part_id;
        v_has_sd := FOUND;
    ELSE
        SELECT sd.*
          INTO v_sd_row FROM core.upgrade_spring_dampers sd WHERE sd.ordinal = p_car_id ORDER BY sd.is_stock DESC, sd.id ASC LIMIT 1;
        v_has_sd := FOUND;
    END IF;

    IF v_has_sd THEN
        SELECT sp.* INTO v_f_sp FROM core.spring_damper_physics sp WHERE sp.spring_damper_physics_id = v_sd_row.front_spring_damper_physics_id;
        v_has_f_sp := FOUND;
        SELECT sp.* INTO v_r_sp FROM core.spring_damper_physics sp WHERE sp.spring_damper_physics_id = v_sd_row.rear_spring_damper_physics_id;
        v_has_r_sp := FOUND;
    END IF;
    IF NOT v_has_f_sp OR NOT v_has_r_sp THEN
        RETURN;
    END IF;

    v_rh_min_f := v_f_sp.min_ride_height / 0.001;
    v_rh_max_f := v_f_sp.max_ride_height / 0.001;
    v_rh_min_r := v_r_sp.min_ride_height / 0.001;
    v_rh_max_r := v_r_sp.max_ride_height / 0.001;

    v_rh_ffrac := (p_ride_height_front - v_rh_min_f) / GREATEST(1.0, v_rh_max_f - v_rh_min_f);
    v_rh_rfrac := (p_ride_height_rear  - v_rh_min_r) / GREATEST(1.0, v_rh_max_r - v_rh_min_r);

    v_sp_ffrac := (spring_front - v_f_sp.min_spring_rate) / GREATEST(1.0, v_f_sp.max_spring_rate - v_f_sp.min_spring_rate);
    v_sp_rfrac := (spring_rear  - v_r_sp.min_spring_rate) / GREATEST(1.0, v_r_sp.max_spring_rate - v_r_sp.min_spring_rate);

    IF NOT v_offroad AND v_rh_ffrac < 0.10 AND v_sp_ffrac < 0.15 THEN
        spring_front := physics.fn_round_even(v_f_sp.min_spring_rate + (v_f_sp.max_spring_rate - v_f_sp.min_spring_rate) * 0.45, 1);
        changed := TRUE;
    END IF;
    IF NOT v_offroad AND v_rh_rfrac < 0.10 AND v_sp_rfrac < 0.15 THEN
        spring_rear := physics.fn_round_even(v_r_sp.min_spring_rate + (v_r_sp.max_spring_rate - v_r_sp.min_spring_rate) * 0.45, 1);
        changed := TRUE;
    END IF;
    IF v_rh_ffrac > 0.90 AND v_sp_ffrac > 0.85 THEN
        spring_front := physics.fn_round_even(v_f_sp.min_spring_rate + (v_f_sp.max_spring_rate - v_f_sp.min_spring_rate) * 0.65, 1);
        changed := TRUE;
    END IF;
    IF v_rh_rfrac > 0.90 AND v_sp_rfrac > 0.85 THEN
        spring_rear := physics.fn_round_even(v_r_sp.min_spring_rate + (v_r_sp.max_spring_rate - v_r_sp.min_spring_rate) * 0.65, 1);
        changed := TRUE;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_brakes(
    p_car_id            INTEGER,
    p_discipline        TEXT,
    p_drive_type        TEXT,
    p_engine_pos        TEXT,
    p_total_mass_kg     DOUBLE PRECISION,
    p_wt_dist_front     DOUBLE PRECISION,
    p_effective_max_kmh DOUBLE PRECISION,
    p_parts             physics.t_selected_parts DEFAULT NULL,
    p_constraints       physics.t_tuning_constraints DEFAULT NULL,
    OUT brake_balance   DOUBLE PRECISION,
    OUT brake_pressure  DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p         physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c         physics.t_tuning_constraints := COALESCE(p_constraints, physics.fn_default_constraints());
    v_brakes    core.upgrade_brakes%ROWTYPE;
    v_has_brk   BOOLEAN := FALSE;
    v_disc      TEXT := LOWER(COALESCE(TRIM(p_discipline), 'road'));
    v_drv       TEXT := UPPER(COALESCE(TRIM(p_drive_type), 'RWD'));
    v_ep        TEXT := COALESCE(TRIM(p_engine_pos), 'Front');
    v_rot       DOUBLE PRECISION := physics.fn_clamp(COALESCE(v_c.chassis_rotation, 0.0), -1.0, 1.0);
    v_bias      DOUBLE PRECISION;
    v_sz_ratio  DOUBLE PRECISION;
    v_fric      DOUBLE PRECISION;
    v_mass_fac  DOUBLE PRECISION;
    v_spd_fac   DOUBLE PRECISION;
    v_slid_fac  DOUBLE PRECISION;
    v_press     DOUBLE PRECISION;
    v_bal_min   DOUBLE PRECISION := 30.0;
    v_bal_max   DOUBLE PRECISION := 70.0;
    v_tot_clamp DOUBLE PRECISION;
    v_f_ratio   DOUBLE PRECISION;
BEGIN
    IF v_p.brake_part_id IS NOT NULL THEN
        SELECT br.* INTO v_brakes FROM core.upgrade_brakes br WHERE br.id = v_p.brake_part_id;
        v_has_brk := FOUND;
    ELSE
        SELECT br.* INTO v_brakes
          FROM core.upgrade_brakes br
         WHERE br.ordinal = p_car_id
         ORDER BY br.is_stock DESC, br.id ASC LIMIT 1;
        v_has_brk := FOUND;
    END IF;

    IF NOT v_has_brk THEN
        v_bias := 50.0 + (p_wt_dist_front - 50.0) * 0.45;
        v_bias := v_bias + CASE v_ep WHEN 'Front' THEN 2.5 WHEN 'Mid' THEN -1.0 WHEN 'Rear' THEN -2.5 ELSE 0.0 END;
        v_bias := v_bias + CASE v_drv WHEN 'FWD' THEN 3.0 WHEN 'RWD' THEN -3.0 ELSE 0.0 END;
        IF v_disc = 'drag' THEN
            v_bias := 50.0;
        ELSE
            v_bias := v_bias - v_rot * 6.0;
        END IF;
        v_mass_fac := POWER(p_total_mass_kg / 1500.0, 0.55);
        v_spd_fac := 1.0 + GREATEST(0.0, COALESCE(p_effective_max_kmh, 250.0) - 200.0) / 400.0 * 0.10;
        v_press := 125.0 * v_mass_fac * v_spd_fac;
        brake_balance := physics.fn_round_even(physics.fn_clamp(v_bias, 30.0, 70.0), 0);
        brake_pressure := physics.fn_round_even(physics.fn_clamp(v_press, 50.0, 200.0), 0);
        RETURN;
    END IF;

    v_bias := COALESCE(v_brakes.brake_bias_slider, 0.5) * 100.0;
    v_bias := v_bias + (p_wt_dist_front - 50.0) * 0.45;
    v_bias := v_bias + CASE v_ep WHEN 'Front' THEN 2.5 WHEN 'Mid' THEN -1.0 WHEN 'Rear' THEN -2.5 ELSE 0.0 END;
    v_bias := v_bias + CASE v_drv WHEN 'FWD' THEN 3.0 WHEN 'RWD' THEN -3.0 ELSE 0.0 END;

    v_sz_ratio := CASE WHEN COALESCE(v_brakes.front_brake_size_mm, 0.0) > 0.0 AND COALESCE(v_brakes.rear_brake_size_mm, 0.0) > 0.0
        THEN v_brakes.front_brake_size_mm / v_brakes.rear_brake_size_mm ELSE 1.0 END;
    v_bias := v_bias + (v_sz_ratio - 1.0) * 3.0;

    IF v_disc = 'drag' THEN
        v_bias := 50.0;
    ELSE
        v_bias := v_bias + CASE v_disc
            WHEN 'drift'        THEN -4.0
            WHEN 'rally'        THEN -1.5
            WHEN 'crosscountry' THEN -2.5
            WHEN 'touge'        THEN  1.0
            WHEN 'street'       THEN  1.0
            ELSE 0.0
        END;
        v_bias := v_bias - v_rot * 6.0;
    END IF;

    v_fric := CASE WHEN COALESCE(v_brakes.game_friction_scale_braking, 0.0) > 0.1 THEN v_brakes.game_friction_scale_braking ELSE 1.0 END;
    v_mass_fac := POWER(p_total_mass_kg / 1500.0, 0.55);
    v_spd_fac := 1.0 + GREATEST(0.0, COALESCE(p_effective_max_kmh, 250.0) - 200.0) / 400.0 * 0.10;
    v_slid_fac := CASE WHEN COALESCE(v_brakes.brake_torque_slider, 0.0) > 0.01 THEN 0.5 / v_brakes.brake_torque_slider ELSE 1.0 END;

    v_press := 125.0 / SQRT(v_fric) * v_mass_fac * v_spd_fac * v_slid_fac;

    IF COALESCE(v_brakes.front_brake_torque_clamp, 0.0) > 0.0 AND COALESCE(v_brakes.rear_brake_torque_clamp, 0.0) > 0.0 THEN
        v_tot_clamp := v_brakes.front_brake_torque_clamp + v_brakes.rear_brake_torque_clamp;
        v_f_ratio := v_brakes.front_brake_torque_clamp / v_tot_clamp * 100.0;
        v_bal_max := physics.fn_clamp(v_f_ratio + 20.0, 30.0, 70.0);
        v_bal_min := physics.fn_clamp(100.0 - v_f_ratio - 20.0, 30.0, 70.0);
    END IF;

    brake_balance := physics.fn_round_even(physics.fn_clamp(v_bias, v_bal_min, v_bal_max), 0);
    brake_pressure := physics.fn_round_even(physics.fn_clamp(v_press, 50.0, 200.0), 0);
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_differential(
    p_car_id                INTEGER,
    p_discipline            TEXT,
    p_season                TEXT,
    p_drive_type            TEXT,
    p_total_mass_kg         DOUBLE PRECISION,
    p_power_hp              DOUBLE PRECISION,
    p_wheelbase_mm          DOUBLE PRECISION,
    p_effective_drivetrain_id INTEGER,
    p_parts                 physics.t_selected_parts DEFAULT NULL,
    p_constraints           physics.t_tuning_constraints DEFAULT NULL,
    OUT diff_accel          DOUBLE PRECISION,
    OUT diff_decel          DOUBLE PRECISION,
    OUT diff_front_accel    DOUBLE PRECISION,
    OUT diff_front_decel    DOUBLE PRECISION,
    OUT center_diff_bias    DOUBLE PRECISION,
    OUT has_decel           BOOLEAN
)
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p          physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c          physics.t_tuning_constraints := COALESCE(p_constraints, physics.fn_default_constraints());
    v_disc       TEXT := LOWER(COALESCE(TRIM(p_discipline), 'road'));
    v_drv        TEXT := UPPER(COALESCE(TRIM(p_drive_type), 'RWD'));
    v_diff       core.upgrade_differentials%ROWTYPE;
    v_has_diff   BOOLEAN := FALSE;
    v_full_tune  BOOLEAN := FALSE;
    v_r_acc_max  DOUBLE PRECISION;
    v_r_dec_max  DOUBLE PRECISION;
    v_f_acc_max  DOUBLE PRECISION;
    v_f_dec_max  DOUBLE PRECISION;
    v_ptw        DOUBLE PRECISION;
    v_pw_mul     DOUBLE PRECISION;
    v_wb_fac     DOUBLE PRECISION;
    v_seas_mul   DOUBLE PRECISION;
    v_rot        DOUBLE PRECISION := physics.fn_clamp(COALESCE(v_c.chassis_rotation, 0.0), -1.0, 1.0);
    v_rot_mul    DOUBLE PRECISION;
    v_r_acc_tgt  DOUBLE PRECISION;
    v_r_dec_tgt  DOUBLE PRECISION;
    v_f_acc_tgt  DOUBLE PRECISION;
    v_f_dec_tgt  DOUBLE PRECISION;
    v_r_acc      DOUBLE PRECISION;
    v_r_dec      DOUBLE PRECISION;
    v_f_acc      DOUBLE PRECISION;
    v_f_dec      DOUBLE PRECISION;
    v_cbias      DOUBLE PRECISION;
    v_rfac       DOUBLE PRECISION;
BEGIN
    diff_accel := 0.0;
    diff_decel := 0.0;
    diff_front_accel := NULL;
    diff_front_decel := NULL;
    center_diff_bias := NULL;

    IF v_p.differential_part_id IS NOT NULL THEN
        SELECT df.* INTO v_diff FROM core.upgrade_differentials df WHERE df.id = v_p.differential_part_id;
        v_has_diff := FOUND;
    END IF;
    IF NOT v_has_diff THEN
        SELECT df.* INTO v_diff
          FROM core.upgrade_differentials df
         WHERE df.drivetrain_id = p_effective_drivetrain_id
         ORDER BY df.is_stock DESC, df.id ASC LIMIT 1;
        v_has_diff := FOUND;
    END IF;

    IF NOT v_has_diff THEN
        -- FallbackDifferential
        v_diff.level := 0;
        v_diff.front_limited_slip_torque_accel := 0.65;
        v_diff.front_limited_slip_torque_decel := 0.0;
        v_diff.rear_limited_slip_torque_accel  := 0.95;
        v_diff.rear_limited_slip_torque_decel  := 0.0;
        v_diff.rear_torque_split := 0.65;
    END IF;

    -- Level IN (3, 5, 6, 7) are fully adjustable Race/Rally/Drift/Offroad diffs
    v_full_tune := COALESCE(v_diff.level, 0) IN (3, 5, 6, 7);
    has_decel := v_full_tune OR GREATEST(COALESCE(v_diff.rear_limited_slip_torque_decel, 0.0), COALESCE(v_diff.front_limited_slip_torque_decel, 0.0)) > 0.01;

    v_r_acc_max := CASE WHEN v_full_tune THEN 1.0 ELSE COALESCE(v_diff.rear_limited_slip_torque_accel, 0.0) END;
    v_r_dec_max := CASE WHEN v_full_tune THEN 1.0 ELSE COALESCE(v_diff.rear_limited_slip_torque_decel, 0.0) END;
    v_f_acc_max := CASE WHEN v_full_tune THEN 1.0 ELSE COALESCE(v_diff.front_limited_slip_torque_accel, 0.0) END;
    v_f_dec_max := CASE WHEN v_full_tune THEN 1.0 ELSE COALESCE(v_diff.front_limited_slip_torque_decel, 0.0) END;

    v_ptw := p_power_hp / GREATEST(p_total_mass_kg, 1.0);
    v_pw_mul := 1.0 + LEAST(0.25, (v_ptw - 0.20) * 0.25);
    v_wb_fac := 1.0 - physics.fn_clamp((COALESCE(p_wheelbase_mm, 2600.0) - 2600.0) / 1000.0, -0.2, 0.3) * 0.10;
    v_seas_mul := 0.85 + physics.fn_season_grip_factor(p_season) * 0.15;
    v_rot_mul := 1.0 - v_rot * 0.25;

    -- RearLockTargets
    IF v_disc = 'drag' THEN
        IF v_drv = 'RWD' THEN v_r_acc_tgt := 0.85; v_r_dec_tgt := 0.05;
        ELSIF v_drv = 'AWD' THEN v_r_acc_tgt := 0.75; v_r_dec_tgt := 0.0;
        ELSE v_r_acc_tgt := 0.70; v_r_dec_tgt := 0.0; END IF;
    ELSIF v_disc = 'drift' THEN
        IF v_drv = 'AWD' THEN v_r_acc_tgt := 0.65; v_r_dec_tgt := 0.08;
        ELSIF v_drv = 'FWD' THEN v_r_acc_tgt := 0.35; v_r_dec_tgt := 0.05;
        ELSE v_r_acc_tgt := 0.90; v_r_dec_tgt := 0.10; END IF;
    ELSIF v_disc = 'rally' THEN
        IF v_drv = 'AWD' THEN v_r_acc_tgt := 0.55; v_r_dec_tgt := 0.20;
        ELSE v_r_acc_tgt := 0.45; v_r_dec_tgt := 0.20; END IF;
    ELSIF v_disc = 'crosscountry' THEN
        IF v_drv = 'AWD' THEN v_r_acc_tgt := 0.50; v_r_dec_tgt := 0.25;
        ELSE v_r_acc_tgt := 0.40; v_r_dec_tgt := 0.25; END IF;
    ELSE
        IF v_drv = 'RWD' THEN v_r_acc_tgt := 0.50; v_r_dec_tgt := 0.20;
        ELSIF v_drv = 'FWD' THEN v_r_acc_tgt := 0.60; v_r_dec_tgt := 0.05;
        ELSE v_r_acc_tgt := 0.55; v_r_dec_tgt := 0.30; END IF;
    END IF;

    -- FrontLockTargets
    CASE v_disc
        WHEN 'drag'         THEN v_f_acc_tgt := 0.45; v_f_dec_tgt := 0.03;
        WHEN 'drift'        THEN v_f_acc_tgt := 0.30; v_f_dec_tgt := 0.05;
        WHEN 'rally'        THEN v_f_acc_tgt := 0.40; v_f_dec_tgt := 0.20;
        WHEN 'crosscountry' THEN v_f_acc_tgt := 0.45; v_f_dec_tgt := 0.15;
        ELSE                     v_f_acc_tgt := 0.45; v_f_dec_tgt := 0.10;
    END CASE;

    IF v_drv = 'AWD' THEN
        v_r_acc_tgt := v_r_acc_tgt * v_pw_mul * v_wb_fac * v_seas_mul * v_rot_mul;
        v_r_dec_tgt := v_r_dec_tgt * v_pw_mul * v_wb_fac * v_seas_mul * v_rot_mul;
        v_r_acc := physics.fn_clamp(v_r_acc_tgt, 0.0, CASE WHEN v_r_acc_max <= 0.0 THEN 1.0 ELSE v_r_acc_max END);
        v_r_dec := CASE WHEN has_decel THEN physics.fn_clamp(v_r_dec_tgt, 0.0, CASE WHEN v_r_dec_max <= 0.0 THEN 1.0 ELSE v_r_dec_max END) ELSE 0.0 END;

        v_f_acc_tgt := v_f_acc_tgt * v_wb_fac * v_seas_mul * v_rot_mul;
        v_f_dec_tgt := v_f_dec_tgt * v_wb_fac * v_seas_mul * v_rot_mul;
        v_f_acc := physics.fn_clamp(v_f_acc_tgt, 0.0, CASE WHEN v_f_acc_max <= 0.0 THEN 1.0 ELSE v_f_acc_max END);
        v_f_dec := CASE WHEN has_decel THEN physics.fn_clamp(v_f_dec_tgt, 0.0, CASE WHEN v_f_dec_max <= 0.0 THEN 1.0 ELSE v_f_dec_max END) ELSE 0.0 END;

        v_cbias := COALESCE(v_diff.rear_torque_split, 0.65);
        v_cbias := v_cbias + CASE v_disc
            WHEN 'drag'         THEN 0.12
            WHEN 'drift'        THEN 0.05
            WHEN 'rally'        THEN 0.08
            WHEN 'crosscountry' THEN 0.06
            ELSE 0.03
        END;
        IF (SELECT c.engine_placement_id FROM core.cars c WHERE c.car_id = p_car_id) = 3 THEN
            v_cbias := v_cbias + 0.03;
        END IF;
        v_cbias := physics.fn_clamp(v_cbias + v_rot * 0.10, 0.30, 0.85);
        v_rfac := 0.85 + v_cbias * 0.15;

        diff_accel := physics.fn_round_even(physics.fn_clamp(v_r_acc * v_rfac, 0.0, v_r_acc_max) * 100.0, 0);
        IF has_decel THEN
            diff_decel := physics.fn_round_even(physics.fn_clamp(v_r_dec * v_rfac, 0.0, v_r_dec_max) * 100.0, 0);
            diff_front_decel := physics.fn_round_even(v_f_dec * 100.0, 0);
        END IF;
        diff_front_accel := physics.fn_round_even(v_f_acc * 100.0, 0);
        center_diff_bias := physics.fn_round_even(v_cbias * 100.0, 0);
    ELSIF v_drv = 'FWD' THEN
        v_f_acc_tgt := v_f_acc_tgt * v_pw_mul * v_wb_fac * v_seas_mul * v_rot_mul;
        v_f_dec_tgt := v_f_dec_tgt * v_pw_mul * v_wb_fac * v_seas_mul * v_rot_mul;
        v_f_acc := physics.fn_clamp(v_f_acc_tgt, 0.0, CASE WHEN v_f_acc_max <= 0.0 THEN 1.0 ELSE v_f_acc_max END);
        v_f_dec := CASE WHEN has_decel THEN physics.fn_clamp(v_f_dec_tgt, 0.0, CASE WHEN v_f_dec_max <= 0.0 THEN 1.0 ELSE v_f_dec_max END) ELSE 0.0 END;

        diff_accel := physics.fn_round_even(v_f_acc * 100.0, 0);
        IF has_decel THEN diff_decel := physics.fn_round_even(v_f_dec * 100.0, 0); END IF;
    ELSE
        v_r_acc_tgt := v_r_acc_tgt * v_pw_mul * v_wb_fac * v_seas_mul * v_rot_mul;
        v_r_dec_tgt := v_r_dec_tgt * v_pw_mul * v_wb_fac * v_seas_mul * v_rot_mul;
        v_r_acc := physics.fn_clamp(v_r_acc_tgt, 0.0, CASE WHEN v_r_acc_max <= 0.0 THEN 1.0 ELSE v_r_acc_max END);
        v_r_dec := CASE WHEN has_decel THEN physics.fn_clamp(v_r_dec_tgt, 0.0, CASE WHEN v_r_dec_max <= 0.0 THEN 1.0 ELSE v_r_dec_max END) ELSE 0.0 END;

        diff_accel := physics.fn_round_even(v_r_acc * 100.0, 0);
        IF has_decel THEN diff_decel := physics.fn_round_even(v_r_dec * 100.0, 0); END IF;
    END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 8. Gearing & Launch Control Calculators (GearingCalculator.cs, LaunchControlCalculator.cs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_get_discipline_gear_params(
    p_discipline TEXT,
    p_pw_ratio   DOUBLE PRECISION,
    p_fuel_type  TEXT,
    OUT first_g  DOUBLE PRECISION,
    OUT step_min DOUBLE PRECISION,
    OUT step_max DOUBLE PRECISION
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_lin_ceil DOUBLE PRECISION := 150.0 + 0.50 / 0.30 * 100.0;
    v_pw_adj   DOUBLE PRECISION;
BEGIN
    CASE LOWER(COALESCE(TRIM(p_discipline), 'road'))
        WHEN 'drift'        THEN first_g := 3.0; step_min := 0.70; step_max := 0.88;
        WHEN 'rally'        THEN first_g := 4.0; step_min := 0.68; step_max := 0.78;
        WHEN 'crosscountry' THEN first_g := 4.5; step_min := 0.66; step_max := 0.75;
        WHEN 'touge'        THEN first_g := 3.8; step_min := 0.70; step_max := 0.84;
        WHEN 'drag'         THEN first_g := 3.2; step_min := 0.74; step_max := 0.86;
        WHEN 'street'       THEN first_g := 3.6; step_min := 0.69; step_max := 0.83;
        ELSE                     first_g := 3.5; step_min := 0.68; step_max := 0.82;
    END CASE;

    IF p_pw_ratio <= v_lin_ceil THEN
        v_pw_adj := (p_pw_ratio - 150.0) / 100.0 * 0.30;
    ELSE
        v_pw_adj := 0.50 + LN(p_pw_ratio / v_lin_ceil) * 0.35;
    END IF;
    first_g := first_g - physics.fn_clamp(v_pw_adj, -0.45, 1.20);

    IF LOWER(COALESCE(TRIM(p_fuel_type), 'gasoline')) = 'diesel' THEN
        first_g := GREATEST(first_g - 0.45, 1.5);
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_drag_trap_speed_kmh(
    p_total_mass_kg     DOUBLE PRECISION,
    p_power_hp          DOUBLE PRECISION,
    p_drag_distance     TEXT,
    p_effective_max_kmh DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_weight_lb   DOUBLE PRECISION;
    v_pwr_per_lb  DOUBLE PRECISION;
    v_trap_mph    DOUBLE PRECISION;
    v_trap_kmh_q  DOUBLE PRECISION;
    v_dist_fac    DOUBLE PRECISION;
    v_spd_fac     DOUBLE PRECISION;
    v_trap_kmh    DOUBLE PRECISION;
    v_phys_ceil   DOUBLE PRECISION;
BEGIN
    v_weight_lb := p_total_mass_kg * 2.20462;
    v_pwr_per_lb := p_power_hp / GREATEST(v_weight_lb, 1.0);
    v_trap_mph := 234.0 * POWER(GREATEST(v_pwr_per_lb, 0.0), 1.0 / 3.0);
    v_trap_kmh_q := v_trap_mph * 1.60934;

    CASE LOWER(COALESCE(TRIM(p_drag_distance), 'quarter'))
        WHEN 'quarter' THEN v_dist_fac := 1.00; v_spd_fac := 0.82;
        WHEN 'half'    THEN v_dist_fac := 1.25; v_spd_fac := 0.91;
        ELSE                v_dist_fac := 1.65; v_spd_fac := 1.00;
    END CASE;

    v_trap_kmh := v_trap_kmh_q * v_dist_fac;
    v_phys_ceil := COALESCE(p_effective_max_kmh, 250.0) * v_spd_fac;
    RETURN physics.fn_clamp(LEAST(v_trap_kmh, v_phys_ceil), 80.0, 700.0);
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_drag_initial_first_gear(
    p_car_id                  INTEGER,
    p_drive_type              TEXT,
    p_fuel_type               TEXT,
    p_total_mass_kg           DOUBLE PRECISION,
    p_power_hp                DOUBLE PRECISION,
    p_effective_drivetrain_id INTEGER,
    p_parts                   physics.t_selected_parts DEFAULT NULL
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p               physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_clutch_friction DOUBLE PRECISION := 1.0;
    v_tire_comp_id    INTEGER;
    v_tire_grip       DOUBLE PRECISION := 1.0;
    v_grip_score      DOUBLE PRECISION;
    v_drive_mul       DOUBLE PRECISION;
    v_pw_ratio        DOUBLE PRECISION;
    v_pw_factor       DOUBLE PRECISION;
    v_first           DOUBLE PRECISION;
BEGIN
    IF v_p.clutch_part_id IS NOT NULL THEN
        SELECT COALESCE(cl.clutch_friction, 1.0) INTO v_clutch_friction FROM core.upgrade_clutches cl WHERE cl.id = v_p.clutch_part_id;
    ELSE
        SELECT COALESCE(cl.clutch_friction, 1.0) INTO v_clutch_friction
          FROM core.upgrade_clutches cl
         WHERE cl.drivetrain_id = p_effective_drivetrain_id
         ORDER BY cl.is_stock DESC, cl.id ASC LIMIT 1;
    END IF;
    v_clutch_friction := COALESCE(v_clutch_friction, 1.0);

    IF v_p.tire_compound_part_id IS NOT NULL THEN
        SELECT utc.tire_compound_id INTO v_tire_comp_id FROM core.upgrade_tire_compounds utc WHERE utc.id = v_p.tire_compound_part_id;
    ELSE
        SELECT utc.tire_compound_id INTO v_tire_comp_id
          FROM core.upgrade_tire_compounds utc WHERE utc.ordinal = p_car_id ORDER BY utc.is_stock DESC, utc.id ASC LIMIT 1;
    END IF;
    IF COALESCE(v_tire_comp_id, 0) > 0 THEN
        SELECT COALESCE(tc.torque_free_long_friction_scale_accel0, 1.0) INTO v_tire_grip
          FROM core.tire_compounds tc WHERE tc.tire_compound_id = v_tire_comp_id;
    END IF;
    v_tire_grip := COALESCE(v_tire_grip, 1.0);

    v_grip_score := GREATEST(v_clutch_friction * v_tire_grip, 0.01);
    v_drive_mul := CASE UPPER(COALESCE(TRIM(p_drive_type), 'RWD'))
        WHEN 'AWD' THEN 1.25
        WHEN 'FWD' THEN 0.70
        ELSE 1.00
    END;
    v_pw_ratio := p_power_hp / GREATEST(p_total_mass_kg / 1000.0, 0.1);
    v_pw_factor := physics.fn_clamp(1.0 + (v_pw_ratio - 150.0) / 300.0, 0.50, 1.80);
    IF LOWER(COALESCE(TRIM(p_fuel_type), 'gasoline')) = 'diesel' THEN
        v_pw_factor := GREATEST(v_pw_factor, 1.20);
    END IF;

    v_first := 3.5 * v_drive_mul / (v_grip_score * v_pw_factor);
    RETURN physics.fn_clamp(v_first, 1.5, 5.5);
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_build_discipline_ratios(
    p_first         DOUBLE PRECISION,
    p_step_min      DOUBLE PRECISION,
    p_step_max      DOUBLE PRECISION,
    p_count         INTEGER,
    p_top_floor     DOUBLE PRECISION DEFAULT 0.0,
    p_top_ceiling   DOUBLE PRECISION DEFAULT 0.0,
    p_resolved_step DOUBLE PRECISION DEFAULT NULL,
    p_shape_count   INTEGER DEFAULT NULL
)
RETURNS DOUBLE PRECISION[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_list       DOUBLE PRECISION[] := ARRAY[]::double precision[];
    v_first      DOUBLE PRECISION;
    v_single     DOUBLE PRECISION;
    v_lo_single  DOUBLE PRECISION;
    v_hi_single  DOUBLE PRECISION;
    v_min_top    DOUBLE PRECISION;
    v_max_top    DOUBLE PRECISION;
    v_shape      INTEGER;
    v_raw        DOUBLE PRECISION[];
    v_t          DOUBLE PRECISION;
    v_step       DOUBLE PRECISION;
    v_spread     DOUBLE PRECISION;
    v_raw_top    DOUBLE PRECISION;
    v_top        DOUBLE PRECISION;
    v_log_first  DOUBLE PRECISION;
    v_denom      DOUBLE PRECISION;
    v_ratio      DOUBLE PRECISION;
    v_next       DOUBLE PRECISION;
    i            INTEGER;
BEGIN
    IF COALESCE(p_count, 0) <= 0 THEN
        RETURN v_list;
    END IF;

    v_first := physics.fn_clamp(p_first, 0.48, 6.00);
    IF p_count = 1 THEN
        v_single := v_first;
        IF p_top_floor > 0.0 OR p_top_ceiling > 0.0 THEN
            v_lo_single := GREATEST(0.48, p_top_floor);
            v_hi_single := CASE WHEN p_top_ceiling > 0.0 THEN p_top_ceiling ELSE 6.00 END;
            IF v_hi_single < v_lo_single THEN v_hi_single := v_lo_single; END IF;
            v_single := physics.fn_clamp(v_first, v_lo_single, v_hi_single);
        END IF;
        RETURN ARRAY[physics.fn_round_even(v_single, 2)];
    END IF;

    v_min_top := LEAST(GREATEST(0.48, p_top_floor), v_first - 0.01);
    v_max_top := CASE WHEN p_top_ceiling > 0.0 THEN LEAST(p_top_ceiling, v_first - 0.01) ELSE v_first - 0.01 END;
    IF v_max_top < v_min_top THEN v_max_top := v_min_top; END IF;

    v_shape := CASE WHEN p_shape_count IS NOT NULL
        THEN GREATEST(2, LEAST(p_count, p_shape_count))
        ELSE p_count END;

    v_raw := ARRAY[v_first];
    FOR i IN 1 .. (v_shape - 1) LOOP
        v_t := CASE WHEN v_shape > 2 THEN (i - 1)::double precision / (v_shape - 2)::double precision ELSE 0.5 END;
        v_t := physics.fn_clamp(v_t, 0.0, 1.0);
        IF p_resolved_step IS NOT NULL THEN
            v_spread := p_step_max - p_step_min;
            v_step := physics.fn_clamp(p_resolved_step + (v_t - 0.5) * v_spread, p_step_min, p_step_max);
        ELSE
            v_step := p_step_min + (p_step_max - p_step_min) * v_t;
        END IF;
        v_raw := array_append(v_raw, v_raw[i] * v_step);
    END LOOP;

    v_raw_top := v_raw[v_shape];
    v_top := physics.fn_clamp(v_raw_top, v_min_top, v_max_top);

    v_log_first := LN(v_first);
    v_denom := v_log_first - LN(GREATEST(v_raw_top, 1e-9));

    FOR i IN 0 .. (v_shape - 1) LOOP
        IF ABS(v_denom) < 1e-9 THEN
            v_ratio := v_first;
        ELSE
            v_ratio := EXP(v_log_first - (v_log_first - LN(GREATEST(v_raw[i + 1], 1e-9))) / v_denom * (v_log_first - LN(GREATEST(v_top, 1e-9))));
        END IF;
        v_list := array_append(v_list, physics.fn_round_even(physics.fn_clamp(v_ratio, 0.48, 6.00), 2));
    END LOOP;

    FOR i IN v_shape .. (p_count - 1) LOOP
        v_next := physics.fn_round_even(physics.fn_clamp(v_list[array_length(v_list, 1)] * p_step_max, 0.48, 6.00), 2);
        IF v_next >= v_list[array_length(v_list, 1)] THEN
            v_next := physics.fn_round_even(GREATEST(0.48, v_list[array_length(v_list, 1)] - 0.01), 2);
        END IF;
        v_list := array_append(v_list, v_next);
    END LOOP;

    RETURN v_list;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_recommended_gear_count(
    p_car_id                  INTEGER,
    p_discipline              TEXT,
    p_drag_distance           TEXT,
    p_powertrain_type         TEXT,
    p_aspiration_type         TEXT,
    p_anti_lag                BOOLEAN,
    p_fuel_type               TEXT,
    p_total_mass_kg           DOUBLE PRECISION,
    p_power_hp                DOUBLE PRECISION,
    p_max_rpm                 INTEGER,
    p_torque_peak_rpm         INTEGER,
    p_torque_curve            DOUBLE PRECISION[],
    p_driven_wheel_diam_in    DOUBLE PRECISION,
    p_effective_max_kmh       DOUBLE PRECISION,
    p_effective_drivetrain_id INTEGER,
    p_max_avail_gears         INTEGER,
    p_parts                   physics.t_selected_parts DEFAULT NULL,
    p_constraints             physics.t_tuning_constraints DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p           physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c           physics.t_tuning_constraints := COALESCE(p_constraints, physics.fn_default_constraints());
    v_hard_max    INTEGER;
    v_disc        TEXT := LOWER(COALESCE(TRIM(p_discipline), 'road'));
    v_asp         TEXT := COALESCE(TRIM(p_aspiration_type), 'Natural');
    v_rpm_shift   DOUBLE PRECISION;
    v_pw_ratio    DOUBLE PRECISION;
    v_first       DOUBLE PRECISION;
    v_smin        DOUBLE PRECISION;
    v_smax        DOUBLE PRECISION;
    v_x_step      DOUBLE PRECISION;
    v_band        DOUBLE PRECISION;
    v_avg_step    DOUBLE PRECISION;
    v_band_disc   DOUBLE PRECISION;
    v_tq_ratio    DOUBLE PRECISION;
    v_eng_fac     DOUBLE PRECISION;
    v_tire_circ   DOUBLE PRECISION;
    v_vtop        DOUBLE PRECISION;
    v_trans_fd    DOUBLE PRECISION;
    v_fd_nom      DOUBLE PRECISION;
    v_rpm_first   DOUBLE PRECISION;
    v_k_first     DOUBLE PRECISION;
    v_v_first     DOUBLE PRECISION;
    v_n           DOUBLE PRECISION;
BEGIN
    v_hard_max := CASE WHEN COALESCE(p_max_avail_gears, 0) > 0 THEN LEAST(p_max_avail_gears, 10) ELSE 10 END;
    IF COALESCE(TRIM(p_powertrain_type), 'ICE') = 'Electric' THEN
        RETURN 1;
    END IF;

    v_rpm_shift := GREATEST(p_max_rpm::double precision * 0.95, 1000.0);
    v_pw_ratio := p_power_hp / GREATEST(p_total_mass_kg / 1000.0, 0.1);

    SELECT gp.first_g, gp.step_min, gp.step_max INTO v_first, v_smin, v_smax
      FROM physics.fn_get_discipline_gear_params(v_disc, v_pw_ratio, p_fuel_type) gp;

    -- ApplyAspirationStepAdjustment
    CASE v_asp
        WHEN 'Centrifugal' THEN v_smax := v_smax - 0.08;
        WHEN 'SingleTurbo' THEN v_smax := v_smax - CASE WHEN COALESCE(p_anti_lag, FALSE) THEN 0.02 ELSE 0.04 END;
        WHEN 'TwinTurbo'   THEN v_smax := v_smax - CASE WHEN COALESCE(p_anti_lag, FALSE) THEN 0.01 ELSE 0.02 END;
        WHEN 'Electric'    THEN v_smin := v_smin + 0.05; v_smax := v_smax + 0.05;
        ELSE NULL;
    END CASE;

    IF v_disc = 'drag' THEN
        CASE LOWER(COALESCE(TRIM(p_drag_distance), 'quarter'))
            WHEN 'quarter' THEN v_smin := v_smin + 0.03; v_smax := v_smax + 0.03;
            WHEN 'mile'    THEN v_smin := v_smin - 0.03; v_smax := v_smax - 0.03;
            ELSE NULL;
        END CASE;
    END IF;

    v_x_step := physics.fn_solve_crossover_step(p_torque_curve, p_max_rpm::double precision, v_rpm_shift, v_smin, v_smax);
    IF v_x_step IS NOT NULL THEN
        v_band := physics.fn_clamp(1.0 / v_x_step, 1.28, 1.62);
    ELSE
        v_avg_step := physics.fn_clamp((v_smin + v_smax) / 2.0, 0.55, 0.90);
        v_band_disc := 1.0 / v_avg_step;
        v_tq_ratio := CASE WHEN p_max_rpm > 0 AND COALESCE(p_torque_peak_rpm, 0) > 0
            THEN p_torque_peak_rpm::double precision / p_max_rpm::double precision ELSE 0.55 END;
        v_eng_fac := physics.fn_clamp(1.0 + (0.55 - v_tq_ratio) * 0.45, 0.90, 1.12);
        v_band := physics.fn_clamp(v_band_disc * v_eng_fac, 1.28, 1.62);
    END IF;

    v_tire_circ := PI() * p_driven_wheel_diam_in * 0.0254;
    v_vtop := CASE WHEN v_disc = 'drag'
        THEN physics.fn_calc_drag_trap_speed_kmh(p_total_mass_kg, p_power_hp, p_drag_distance, p_effective_max_kmh)
        ELSE p_effective_max_kmh END;
    IF COALESCE(v_vtop, 0.0) < 1.0 THEN
        RETURN GREATEST(2, LEAST(v_hard_max, 6));
    END IF;

    IF v_p.transmission_part_id IS NOT NULL THEN
        SELECT tr.final_drive_ratio INTO v_trans_fd FROM core.upgrade_transmissions tr WHERE tr.id = v_p.transmission_part_id;
    ELSE
        SELECT tr.final_drive_ratio INTO v_trans_fd
          FROM core.upgrade_transmissions tr
         WHERE tr.drivetrain_id = p_effective_drivetrain_id
         ORDER BY tr.is_stock DESC, tr.id ASC LIMIT 1;
    END IF;

    v_fd_nom := physics.fn_clamp(
        CASE WHEN COALESCE(v_trans_fd, 0.0) > 0.0 THEN v_trans_fd ELSE 3.5 END,
        COALESCE(v_c.final_drive_min, 2.2),
        COALESCE(v_c.final_drive_max, 6.1)
    );
    v_rpm_first := LEAST(v_rpm_shift, 7500.0);
    v_k_first := v_rpm_first * v_tire_circ * 3.6 / 60.0;
    v_v_first := GREATEST(v_k_first / (v_fd_nom * GREATEST(v_first, 0.1)), 1.0);

    v_vtop := GREATEST(v_vtop, v_v_first * 1.05);
    v_n := 1.0 + LN(v_vtop / v_v_first) / LN(v_band);
    RETURN GREATEST(2, LEAST(v_hard_max, physics.fn_round_even(v_n, 0)::integer));
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_gearing(
    p_car_id                  INTEGER,
    p_discipline              TEXT,
    p_drag_distance           TEXT,
    p_powertrain_type         TEXT,
    p_aspiration_type         TEXT,
    p_anti_lag                BOOLEAN,
    p_fuel_type               TEXT,
    p_total_mass_kg           DOUBLE PRECISION,
    p_power_hp                DOUBLE PRECISION,
    p_max_rpm                 INTEGER,
    p_torque_peak_rpm         INTEGER,
    p_torque_curve            DOUBLE PRECISION[],
    p_driven_wheel_diam_in    DOUBLE PRECISION,
    p_effective_max_kmh       DOUBLE PRECISION,
    p_effective_drivetrain_id INTEGER,
    p_allow_gear_calc         BOOLEAN,
    p_only_fd_calc            BOOLEAN,
    p_max_avail_gears         INTEGER,
    p_parts                   physics.t_selected_parts DEFAULT NULL,
    p_constraints             physics.t_tuning_constraints DEFAULT NULL,
    p_force_first_gear        DOUBLE PRECISION DEFAULT NULL,
    OUT final_drive           DOUBLE PRECISION,
    OUT gear_ratios           DOUBLE PRECISION[],
    OUT recommended_gear_count INTEGER,
    OUT actual_max_speed_kmh  DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p            physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c            physics.t_tuning_constraints := COALESCE(p_constraints, physics.fn_default_constraints());
    v_disc         TEXT := LOWER(COALESCE(TRIM(p_discipline), 'road'));
    v_asp          TEXT := COALESCE(TRIM(p_aspiration_type), 'Natural');
    v_fd_min       DOUBLE PRECISION := COALESCE(v_c.final_drive_min, 2.2);
    v_fd_max       DOUBLE PRECISION := COALESCE(v_c.final_drive_max, 6.1);
    v_trans        core.upgrade_transmissions%ROWTYPE;
    v_has_trans    BOOLEAN := FALSE;
    v_car_gears    INTEGER;
    v_rpm_frac     DOUBLE PRECISION;
    v_target_kmh   DOUBLE PRECISION;
    v_tire_circ    DOUBLE PRECISION;
    v_gear_count   INTEGER;
    v_pw_ratio     DOUBLE PRECISION;
    v_first        DOUBLE PRECISION;
    v_smin         DOUBLE PRECISION;
    v_smax         DOUBLE PRECISION;
    v_kfd          DOUBLE PRECISION;
    v_top_floor    DOUBLE PRECISION;
    v_top_ceil     DOUBLE PRECISION;
    v_shift_rpm    DOUBLE PRECISION;
    v_res_step     DOUBLE PRECISION;
    v_shape_cnt    INTEGER := NULL;
    v_ratios       DOUBLE PRECISION[];
    v_top_gear     DOUBLE PRECISION;
    v_curr_fd      DOUBLE PRECISION;
    v_actual_top   DOUBLE PRECISION;
    v_new_fd       DOUBLE PRECISION;
BEGIN
    final_drive := 0.0;
    gear_ratios := ARRAY[]::double precision[];
    recommended_gear_count := 0;
    actual_max_speed_kmh := 0.0;

    IF NOT COALESCE(p_allow_gear_calc, TRUE) THEN
        RETURN;
    END IF;

    IF v_p.transmission_part_id IS NOT NULL THEN
        SELECT tr.* INTO v_trans FROM core.upgrade_transmissions tr WHERE tr.id = v_p.transmission_part_id;
        v_has_trans := FOUND;
    END IF;
    IF NOT v_has_trans THEN
        SELECT tr.* INTO v_trans
          FROM core.upgrade_transmissions tr
         WHERE tr.drivetrain_id = p_effective_drivetrain_id
         ORDER BY tr.is_stock DESC, tr.id ASC LIMIT 1;
        v_has_trans := FOUND;
    END IF;
    IF NOT v_has_trans THEN
        SELECT COALESCE(c.num_gears, 6) INTO v_car_gears FROM core.cars c WHERE c.car_id = p_car_id;
        v_car_gears := GREATEST(1, LEAST(10, COALESCE(v_car_gears, 6)));
        v_trans.final_drive_ratio := 3.5;
        v_trans.num_gears         := v_car_gears;
        v_trans.gear_ratio0       := 3.50;
        v_trans.gear_ratio1       := ROUND((3.50 * POWER(0.75, 1))::numeric, 2)::double precision;
        v_trans.gear_ratio2       := ROUND((3.50 * POWER(0.75, 2))::numeric, 2)::double precision;
        v_trans.gear_ratio3       := ROUND((3.50 * POWER(0.75, 3))::numeric, 2)::double precision;
        v_trans.gear_ratio4       := ROUND((3.50 * POWER(0.75, 4))::numeric, 2)::double precision;
        v_trans.gear_ratio5       := ROUND((3.50 * POWER(0.75, 5))::numeric, 2)::double precision;
        v_trans.gear_ratio6       := ROUND((3.50 * POWER(0.75, 6))::numeric, 2)::double precision;
        v_trans.gear_ratio7       := ROUND((3.50 * POWER(0.75, 7))::numeric, 2)::double precision;
        v_trans.gear_ratio8       := ROUND((3.50 * POWER(0.75, 8))::numeric, 2)::double precision;
        v_trans.gear_ratio9       := ROUND((3.50 * POWER(0.75, 9))::numeric, 2)::double precision;
        v_trans.gear_ratio10      := 0.0;
    END IF;

    v_rpm_frac := CASE WHEN COALESCE(v_p.is_manual_transmission, FALSE) THEN 1.0 ELSE 0.95 END;
    v_target_kmh := CASE WHEN v_disc = 'drag'
        THEN physics.fn_calc_drag_trap_speed_kmh(p_total_mass_kg, p_power_hp, p_drag_distance, p_effective_max_kmh)
        ELSE LEAST(p_effective_max_kmh, 700.0) END;
    v_tire_circ := PI() * p_driven_wheel_diam_in * 0.0254;

    recommended_gear_count := physics.fn_calc_recommended_gear_count(
        p_car_id, p_discipline, p_drag_distance, p_powertrain_type, p_aspiration_type, p_anti_lag,
        p_fuel_type, p_total_mass_kg, p_power_hp, p_max_rpm, p_torque_peak_rpm, p_torque_curve,
        p_driven_wheel_diam_in, p_effective_max_kmh, p_effective_drivetrain_id, p_max_avail_gears,
        v_p, v_c
    );

    IF COALESCE(v_c.force_recommended_gears, FALSE) THEN
        v_gear_count := recommended_gear_count;
    ELSE
        SELECT COUNT(*) INTO v_gear_count
          FROM unnest(ARRAY[
              v_trans.gear_ratio0, v_trans.gear_ratio1, v_trans.gear_ratio2,
              v_trans.gear_ratio3, v_trans.gear_ratio4, v_trans.gear_ratio5,
              v_trans.gear_ratio6, v_trans.gear_ratio7, v_trans.gear_ratio8,
              v_trans.gear_ratio9, v_trans.gear_ratio10
          ]) WITH ORDINALITY AS t(g, ord)
         WHERE ord <= COALESCE(v_trans.num_gears, 6) AND g > 0.0;
    END IF;

    v_pw_ratio := p_power_hp / GREATEST(p_total_mass_kg / 1000.0, 0.1);
    SELECT gp.first_g, gp.step_min, gp.step_max INTO v_first, v_smin, v_smax
      FROM physics.fn_get_discipline_gear_params(v_disc, v_pw_ratio, p_fuel_type) gp;

    CASE v_asp
        WHEN 'Centrifugal' THEN v_smax := v_smax - 0.08;
        WHEN 'SingleTurbo' THEN v_smax := v_smax - CASE WHEN COALESCE(p_anti_lag, FALSE) THEN 0.02 ELSE 0.04 END;
        WHEN 'TwinTurbo'   THEN v_smax := v_smax - CASE WHEN COALESCE(p_anti_lag, FALSE) THEN 0.01 ELSE 0.02 END;
        WHEN 'Electric'    THEN v_smin := v_smin + 0.05; v_smax := v_smax + 0.05;
        ELSE NULL;
    END CASE;

    IF v_disc = 'drag' THEN
        CASE LOWER(COALESCE(TRIM(p_drag_distance), 'quarter'))
            WHEN 'quarter' THEN v_smin := v_smin + 0.03; v_smax := v_smax + 0.03;
            WHEN 'mile'    THEN v_smin := v_smin - 0.03; v_smax := v_smax - 0.03;
            ELSE NULL;
        END CASE;
    END IF;

    IF p_force_first_gear IS NOT NULL THEN
        v_first := p_force_first_gear;
    END IF;

    v_kfd := p_max_rpm::double precision * v_rpm_frac * v_tire_circ * 3.6 / 60.0;
    v_top_floor := CASE WHEN v_target_kmh > 1.0 THEN v_kfd / (v_fd_max * v_target_kmh) ELSE 0.0 END;
    v_top_ceil := CASE WHEN v_target_kmh > 1.0 AND v_fd_min > 0.01 THEN v_kfd / (v_fd_min * v_target_kmh) ELSE 0.0 END;

    v_shift_rpm := p_max_rpm::double precision * v_rpm_frac;
    v_res_step := physics.fn_solve_crossover_step(p_torque_curve, p_max_rpm::double precision, v_shift_rpm, v_smin, v_smax);

    IF v_disc = 'drag' AND recommended_gear_count >= 2 AND recommended_gear_count < v_gear_count THEN
        v_shape_cnt := recommended_gear_count;
    END IF;

    v_ratios := physics.fn_build_discipline_ratios(v_first, v_smin, v_smax, v_gear_count, v_top_floor, v_top_ceil, v_res_step, v_shape_cnt);

    IF COALESCE(array_length(v_ratios, 1), 0) = 0 THEN
        final_drive := physics.fn_round_even(physics.fn_clamp(COALESCE(v_trans.final_drive_ratio, 3.5), v_fd_min, v_fd_max), 2);
        RETURN;
    END IF;

    v_top_gear := v_ratios[array_length(v_ratios, 1)];
    v_curr_fd := CASE WHEN COALESCE(v_trans.final_drive_ratio, 0.0) > 0.0 THEN v_trans.final_drive_ratio ELSE 3.5 END;
    v_actual_top := CASE WHEN p_max_rpm > 0 AND v_top_gear > 0.0
        THEN p_max_rpm::double precision * v_rpm_frac * v_tire_circ / (60.0 * v_curr_fd * v_top_gear) * 3.6
        ELSE v_target_kmh END;
    v_new_fd := CASE WHEN v_actual_top > 0.0 AND v_target_kmh > 0.0 THEN v_curr_fd * v_actual_top / v_target_kmh ELSE v_curr_fd END;
    final_drive := physics.fn_round_even(physics.fn_clamp(v_new_fd, v_fd_min, v_fd_max), 2);

    IF COALESCE(p_only_fd_calc, FALSE) THEN
        gear_ratios := ARRAY[]::double precision[];
    ELSE
        gear_ratios := v_ratios;
    END IF;

    IF COALESCE(array_length(gear_ratios, 1), 0) > 0 AND final_drive > 0.0 AND gear_ratios[array_length(gear_ratios, 1)] > 0.0 THEN
        actual_max_speed_kmh := physics.fn_round_even(
            p_max_rpm::double precision * 0.95 * v_tire_circ / (60.0 * final_drive * gear_ratios[array_length(gear_ratios, 1)]) * 3.6,
            0
        );
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_rpm_drop_fix(
    p_allow_gear_calc BOOLEAN,
    p_max_rpm         INTEGER,
    p_torque_peak_rpm INTEGER,
    p_power_peak_rpm  INTEGER,
    p_gear_ratios     DOUBLE PRECISION[],
    OUT changed       BOOLEAN,
    OUT gear_ratios   DOUBLE PRECISION[]
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_len       INTEGER;
    v_shift_rpm DOUBLE PRECISION;
    v_min_safe  DOUBLE PRECISION;
    v_pass      INTEGER;
    v_any_drop  BOOLEAN;
    v_rpm_after DOUBLE PRECISION;
    v_min_ratio DOUBLE PRECISION;
    v_max_allow DOUBLE PRECISION;
    v_clamped   DOUBLE PRECISION;
    v_new_ratio DOUBLE PRECISION;
    i           INTEGER;
BEGIN
    changed := FALSE;
    gear_ratios := COALESCE(p_gear_ratios, ARRAY[]::double precision[]);
    v_len := COALESCE(array_length(gear_ratios, 1), 0);

    IF NOT COALESCE(p_allow_gear_calc, TRUE) OR v_len < 2 THEN
        RETURN;
    END IF;
    IF COALESCE(p_max_rpm, 0) <= 0 OR COALESCE(p_torque_peak_rpm, 0) <= 0 OR COALESCE(p_power_peak_rpm, 0) <= 0 THEN
        RETURN;
    END IF;

    v_shift_rpm := p_power_peak_rpm::double precision;
    v_min_safe := LEAST(p_torque_peak_rpm::double precision * 0.90, v_shift_rpm * 0.65);

    FOR v_pass IN 0..4 LOOP
        v_any_drop := FALSE;
        FOR i IN REVERSE (v_len - 2) .. 0 LOOP
            IF gear_ratios[i + 1] <> 0.0 AND gear_ratios[i + 2] <> 0.0 THEN
                v_rpm_after := v_shift_rpm * gear_ratios[i + 2] / gear_ratios[i + 1];
                IF v_rpm_after < v_min_safe THEN
                    v_min_ratio := gear_ratios[i + 2] * (v_min_safe / v_rpm_after);
                    v_max_allow := LEAST(gear_ratios[i + 1] - 0.01, gear_ratios[i + 2] * 1.25);
                    v_clamped := physics.fn_clamp(v_min_ratio, 0.48, v_max_allow);
                    v_new_ratio := physics.fn_round_even(v_clamped, 2);
                    IF v_new_ratio <> gear_ratios[i + 2] THEN
                        gear_ratios[i + 2] := v_new_ratio;
                        v_any_drop := TRUE;
                        changed := TRUE;
                    END IF;
                END IF;
            END IF;
        END LOOP;
        EXIT WHEN NOT v_any_drop;
    END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION physics.fn_calc_launch_control(
    p_car_id                  INTEGER,
    p_discipline              TEXT,
    p_powertrain_type         TEXT,
    p_aspiration_type         TEXT,
    p_anti_lag                BOOLEAN,
    p_drive_type              TEXT,
    p_torque_nm               DOUBLE PRECISION,
    p_max_rpm                 INTEGER,
    p_torque_peak_rpm         INTEGER,
    p_effective_engine_id     INTEGER,
    p_effective_drivetrain_id INTEGER,
    p_final_drive             DOUBLE PRECISION,
    p_gear_ratios             DOUBLE PRECISION[],
    p_parts                   physics.t_selected_parts DEFAULT NULL
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_p               physics.t_selected_parts := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_tq_peak         DOUBLE PRECISION := COALESCE(p_torque_peak_rpm, 0)::double precision;
    v_max_rpm         DOUBLE PRECISION := COALESCE(p_max_rpm, 7000)::double precision;
    v_asp             TEXT := COALESCE(TRIM(p_aspiration_type), 'Natural');
    v_drv             TEXT := UPPER(COALESCE(TRIM(p_drive_type), 'RWD'));
    v_base_launch     DOUBLE PRECISION;
    v_drive_adj       DOUBLE PRECISION;
    v_excess_tq       DOUBLE PRECISION;
    v_tq_fac          DOUBLE PRECISION;
    v_tire_comp_id    INTEGER;
    v_long_grip       DOUBLE PRECISION := 1.0;
    v_tire_fac        DOUBLE PRECISION;
    v_disc_fac        DOUBLE PRECISION;
    v_launch          DOUBLE PRECISION;
    v_clutch_fric     DOUBLE PRECISION := 1.0;
    v_clutch_fac      DOUBLE PRECISION;
    v_trans_mi        DOUBLE PRECISION := 0.3;
    v_inertia_fac     DOUBLE PRECISION;
    v_cam_stall       DOUBLE PRECISION := 0.0;
    v_stall_floor     DOUBLE PRECISION;
    v_gear_fac        DOUBLE PRECISION := 1.0;
    v_eff_first       DOUBLE PRECISION;
BEGIN
    IF COALESCE(TRIM(p_powertrain_type), 'ICE') = 'Electric' THEN
        RETURN NULL;
    END IF;

    IF v_asp = 'TwinTurbo' AND COALESCE(p_anti_lag, FALSE) THEN
        v_base_launch := GREATEST(v_max_rpm * 0.40, v_tq_peak * 0.65);
    ELSIF v_asp = 'TwinTurbo' THEN
        v_base_launch := GREATEST(v_max_rpm * 0.35, v_tq_peak * 0.60);
    ELSIF v_asp = 'SingleTurbo' AND COALESCE(p_anti_lag, FALSE) THEN
        v_base_launch := GREATEST(v_max_rpm * 0.45, v_tq_peak * 0.70);
    ELSIF v_asp = 'SingleTurbo' THEN
        v_base_launch := GREATEST(v_max_rpm * 0.40, v_tq_peak * 0.65);
    ELSIF v_asp = 'PositiveDisplacement' THEN
        v_base_launch := GREATEST(v_max_rpm * 0.30, v_tq_peak * 0.65);
    ELSE
        v_base_launch := GREATEST(v_max_rpm * 0.30, v_tq_peak * 0.75);
    END IF;

    v_drive_adj := CASE v_drv WHEN 'AWD' THEN 1.15 WHEN 'RWD' THEN 1.00 WHEN 'FWD' THEN 0.75 ELSE 1.00 END;
    v_excess_tq := GREATEST(0.0, COALESCE(p_torque_nm, 400.0) - 400.0);
    IF v_drv = 'AWD' THEN
        v_tq_fac := physics.fn_clamp(1.0 - v_excess_tq / 4000.0, 0.85, 1.0);
    ELSE
        v_tq_fac := physics.fn_clamp(1.0 - v_excess_tq / 1200.0, 0.60, 1.0);
    END IF;

    IF v_p.tire_compound_part_id IS NOT NULL THEN
        SELECT utc.tire_compound_id INTO v_tire_comp_id FROM core.upgrade_tire_compounds utc WHERE utc.id = v_p.tire_compound_part_id;
    ELSE
        SELECT utc.tire_compound_id INTO v_tire_comp_id
          FROM core.upgrade_tire_compounds utc WHERE utc.ordinal = p_car_id ORDER BY utc.is_stock DESC, utc.id ASC LIMIT 1;
    END IF;
    IF COALESCE(v_tire_comp_id, 0) > 0 THEN
        SELECT COALESCE(tc.torque_free_long_friction_scale_accel0, 1.0) INTO v_long_grip
          FROM core.tire_compounds tc WHERE tc.tire_compound_id = v_tire_comp_id;
    END IF;
    v_tire_fac := 0.85 + COALESCE(v_long_grip, 1.0) * 0.15;

    v_disc_fac := CASE WHEN LOWER(COALESCE(TRIM(p_discipline), 'road')) = 'drag' THEN 1.15 ELSE 1.00 END;
    v_launch := v_base_launch * v_drive_adj * v_tq_fac * v_tire_fac * v_disc_fac;

    IF v_p.clutch_part_id IS NOT NULL THEN
        SELECT COALESCE(cl.clutch_friction, 1.0) INTO v_clutch_fric FROM core.upgrade_clutches cl WHERE cl.id = v_p.clutch_part_id;
    ELSE
        SELECT COALESCE(cl.clutch_friction, 1.0) INTO v_clutch_fric
          FROM core.upgrade_clutches cl WHERE cl.drivetrain_id = p_effective_drivetrain_id ORDER BY cl.is_stock DESC, cl.id ASC LIMIT 1;
    END IF;
    v_clutch_fac := 0.85 + COALESCE(v_clutch_fric, 1.0) * 0.15;
    v_launch := v_launch * v_clutch_fac;

    IF v_p.transmission_part_id IS NOT NULL THEN
        SELECT COALESCE(tr.moment_inertia, 0.3) INTO v_trans_mi FROM core.upgrade_transmissions tr WHERE tr.id = v_p.transmission_part_id;
    ELSE
        SELECT COALESCE(tr.moment_inertia, 0.3) INTO v_trans_mi
          FROM core.upgrade_transmissions tr WHERE tr.drivetrain_id = p_effective_drivetrain_id ORDER BY tr.is_stock DESC, tr.id ASC LIMIT 1;
    END IF;
    v_trans_mi := COALESCE(v_trans_mi, 0.3);
    v_inertia_fac := CASE WHEN v_trans_mi > 0.001 THEN physics.fn_clamp(0.3 / v_trans_mi, 0.90, 1.10) ELSE 1.0 END;
    v_launch := v_launch * v_inertia_fac;

    IF v_p.camshaft_part_id IS NOT NULL THEN
        SELECT COALESCE(uc.stall_rpm, 800.0) INTO v_cam_stall FROM core.upgrade_camshafts uc WHERE uc.id = v_p.camshaft_part_id;
    ELSE
        SELECT COALESCE(uc.stall_rpm, 800.0) INTO v_cam_stall
          FROM core.upgrade_camshafts uc WHERE uc.engine_id = p_effective_engine_id ORDER BY uc.is_stock DESC, uc.id ASC LIMIT 1;
    END IF;
    v_stall_floor := GREATEST(1200.0, COALESCE(v_cam_stall, 800.0));

    IF COALESCE(array_length(p_gear_ratios, 1), 0) > 0 AND COALESCE(p_final_drive, 0.0) > 0.0 THEN
        v_eff_first := p_gear_ratios[1] * p_final_drive;
        IF v_eff_first > 0.0 THEN
            v_gear_fac := physics.fn_clamp(12.0 / v_eff_first, 0.82, 1.18);
        END IF;
    END IF;
    v_launch := v_launch * v_gear_fac;

    v_launch := physics.fn_clamp(v_launch, v_stall_floor, v_max_rpm * 0.80);
    RETURN (physics.fn_round_even(v_launch / 100.0, 0) * 100.0);
END;
$$;

-- -----------------------------------------------------------------------------
-- 9. Master Pipeline: physics.fn_generate_tune (TuneGeneratorService.cs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION physics.fn_generate_tune(
    p_car_id        INTEGER,
    p_discipline    TEXT DEFAULT 'Road',
    p_season        TEXT DEFAULT 'Summer',
    p_drag_distance TEXT DEFAULT 'Quarter',
    p_parts         physics.t_selected_parts DEFAULT NULL,
    p_constraints   physics.t_tuning_constraints DEFAULT NULL
)
RETURNS physics.t_tune_result
LANGUAGE plpgsql
STABLE
SET search_path = physics, core, public
AS $$
DECLARE
    v_car              core.cars%ROWTYPE;
    v_p                physics.t_selected_parts;
    v_c                physics.t_tuning_constraints;
    v_def_c            physics.t_tuning_constraints := physics.fn_default_constraints();
    v_disc             TEXT := COALESCE(NULLIF(TRIM(p_discipline), ''), 'Road');
    v_seas             TEXT := COALESCE(NULLIF(TRIM(p_season), ''), 'Summer');
    v_ddist            TEXT := COALESCE(NULLIF(TRIM(p_drag_distance), ''), 'Quarter');
    v_mass_bal         physics.t_mass_and_balance;
    v_stock_pwr        physics.t_power_result;
    v_pwr              physics.t_power_result;
    v_eff_body_id      INTEGER;
    v_eff_eng_id       INTEGER := 0;
    v_eff_dt_id        INTEGER := 0;
    v_drive_type_id    INTEGER;
    v_drive_type       TEXT;
    v_engine_pos       TEXT;
    v_powertrain       TEXT;
    v_fuel_type        TEXT := 'Gasoline';
    v_aspiration       TEXT;
    v_anti_lag         BOOLEAN := FALSE;
    v_fi_kind          TEXT;
    v_fi_level         INTEGER;
    v_tire_type        TEXT;
    v_tire_comp_lvl    INTEGER;
    v_tire_comp_id     INTEGER;
    v_susp_upgrade     TEXT;
    v_susp_lvl         INTEGER;
    v_susp_adv         BOOLEAN;
    v_has_rear_aero    BOOLEAN;
    v_has_front_aero   BOOLEAN := FALSE;
    v_fb_aero_id       INTEGER;
    v_fb_phys          core.aero_physics%ROWTYPE;
    v_has_front_arb    BOOLEAN;
    v_has_rear_arb     BOOLEAN;
    v_allow_gear       BOOLEAN;
    v_only_fd          BOOLEAN;
    v_max_gears        INTEGER;
    v_body             core.car_bodies%ROWTYPE;
    v_wheelbase_mm     DOUBLE PRECISION := 2700.0;
    v_f_track_mm       DOUBLE PRECISION := 1550.0;
    v_r_track_mm       DOUBLE PRECISION := 1570.0;
    v_f_spacer_m       DOUBLE PRECISION := 0.0;
    v_r_spacer_m       DOUBLE PRECISION := 0.0;
    v_f_width_mm       INTEGER;
    v_r_width_mm       INTEGER;
    v_f_rim_in         INTEGER;
    v_r_rim_in         INTEGER;
    v_f_base_prof      INTEGER;
    v_r_base_prof      INTEGER;
    v_f_asp_off        DOUBLE PRECISION := 0.0;
    v_r_asp_off        DOUBLE PRECISION := 0.0;
    v_f_prof           INTEGER;
    v_r_prof           INTEGER;
    v_driven_diam_in   DOUBLE PRECISION;
    v_tire_circ        DOUBLE PRECISION;
    v_cda_body         DOUBLE PRECISION;
    v_eff_max_kmh      DOUBLE PRECISION;
    v_prev_max_kmh     DOUBLE PRECISION;
    v_game_drag_scale  DOUBLE PRECISION;

    -- ApplyPhysicsBounds helpers
    v_sd_row           core.upgrade_spring_dampers%ROWTYPE;
    v_has_sd           BOOLEAN := FALSE;
    v_f_sp             core.spring_damper_physics%ROWTYPE;
    v_r_sp             core.spring_damper_physics%ROWTYPE;

    -- Intermediate tune fields
    v_aero_f           DOUBLE PRECISION := 0.0;
    v_aero_r           DOUBLE PRECISION := 0.0;
    v_tp_f             DOUBLE PRECISION;
    v_tp_r             DOUBLE PRECISION;
    v_cam_f            DOUBLE PRECISION;
    v_cam_r            DOUBLE PRECISION;
    v_toe_f            DOUBLE PRECISION;
    v_toe_r            DOUBLE PRECISION;
    v_caster           DOUBLE PRECISION;
    v_arb_f            DOUBLE PRECISION;
    v_arb_r            DOUBLE PRECISION;
    v_spr_f            DOUBLE PRECISION;
    v_spr_r            DOUBLE PRECISION;
    v_rh_f             DOUBLE PRECISION;
    v_rh_r             DOUBLE PRECISION;
    v_reb_f            DOUBLE PRECISION;
    v_reb_r            DOUBLE PRECISION;
    v_bmp_f            DOUBLE PRECISION;
    v_bmp_r            DOUBLE PRECISION;
    v_brk_bal          DOUBLE PRECISION;
    v_brk_press        DOUBLE PRECISION;
    v_diff_acc         DOUBLE PRECISION;
    v_diff_dec         DOUBLE PRECISION;
    v_diff_f_acc       DOUBLE PRECISION;
    v_diff_f_dec       DOUBLE PRECISION;
    v_center_bias      DOUBLE PRECISION;
    v_has_decel        BOOLEAN;
    v_fd               DOUBLE PRECISION;
    v_gears            DOUBLE PRECISION[];
    v_rec_gears        INTEGER;
    v_act_speed        DOUBLE PRECISION;
    v_launch_rpm       DOUBLE PRECISION := NULL;

    -- Drag iteration variables
    v_first_gear       DOUBLE PRECISION;
    v_best_first       DOUBLE PRECISION;
    v_best_dev         DOUBLE PRECISION := 1e300;
    v_prev_dev         DOUBLE PRECISION := 1e300;
    v_stall_floor      DOUBLE PRECISION;
    v_cam_stall        DOUBLE PRECISION;
    v_ceiling          DOUBLE PRECISION;
    v_optimal          DOUBLE PRECISION;
    v_ratio            DOUBLE PRECISION;
    v_dev              DOUBLE PRECISION;
    v_new_first        DOUBLE PRECISION;
    v_iter             INTEGER;

    -- PostValidateAndRecalculate variables
    v_changed          BOOLEAN;
    v_pv_target        DOUBLE PRECISION;
    v_pv_ratio         DOUBLE PRECISION;
    v_pv_new_fd        DOUBLE PRECISION;
    v_rpm_changed      BOOLEAN;
    v_rpm_gears        DOUBLE PRECISION[];
    v_srh_changed      BOOLEAN;
    v_srh_f            DOUBLE PRECISION;
    v_srh_r            DOUBLE PRECISION;
    v_new_eff          DOUBLE PRECISION;
    v_res              physics.t_tune_result;
BEGIN
    SELECT c.* INTO v_car FROM core.cars c WHERE c.car_id = p_car_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Car % not found in core.cars', p_car_id;
    END IF;
    IF NOT v_car.has_full_physics THEN
        RAISE EXCEPTION 'Car % (%) has has_full_physics = false (html_only); upgrade/torque/suspension physics tables are unavailable.',
            p_car_id, COALESCE(v_car.display_name, v_car.media_name, '');
    END IF;

    v_p := COALESCE(p_parts, physics.fn_default_selected_parts());
    v_c := COALESCE(p_constraints, v_def_c);

    -- Fill NULL constraint fields with TuningConstraints defaults
    v_c.apply_db_bounds         := COALESCE(v_c.apply_db_bounds, v_def_c.apply_db_bounds);
    v_c.tire_pressure_front_min := COALESCE(v_c.tire_pressure_front_min, v_def_c.tire_pressure_front_min);
    v_c.tire_pressure_front_max := COALESCE(v_c.tire_pressure_front_max, v_def_c.tire_pressure_front_max);
    v_c.tire_pressure_rear_min  := COALESCE(v_c.tire_pressure_rear_min,  v_def_c.tire_pressure_rear_min);
    v_c.tire_pressure_rear_max  := COALESCE(v_c.tire_pressure_rear_max,  v_def_c.tire_pressure_rear_max);
    v_c.final_drive_min         := GREATEST(0.1, COALESCE(v_c.final_drive_min, v_def_c.final_drive_min));
    v_c.final_drive_max         := GREATEST(v_c.final_drive_min, COALESCE(v_c.final_drive_max, v_def_c.final_drive_max));
    v_c.force_recommended_gears := COALESCE(v_c.force_recommended_gears, FALSE);
    v_c.aero_balance            := physics.fn_clamp(COALESCE(v_c.aero_balance, 0.0), -1.0, 1.0);
    v_c.chassis_rotation        := physics.fn_clamp(COALESCE(v_c.chassis_rotation, 0.0), -1.0, 1.0);

    v_allow_gear := COALESCE(v_p.allow_gear_calculation, TRUE);
    v_only_fd    := COALESCE(v_p.only_final_drive_calculation, FALSE);
    v_max_gears  := COALESCE(v_p.max_available_gear_count, 10);

    -- 1. Resolve effective body, engine, drivetrain
    v_eff_body_id := p_car_id * 1000;
    IF v_p.body_kit_part_id IS NOT NULL THEN
        SELECT COALESCE(ucb.car_body_id, v_eff_body_id) INTO v_eff_body_id
          FROM core.upgrade_car_bodies ucb WHERE ucb.id = v_p.body_kit_part_id;
        v_eff_body_id := COALESCE(v_eff_body_id, p_car_id * 1000);
    END IF;

    IF v_p.engine_swap_part_id IS NOT NULL THEN
        SELECT ue.engine_id INTO v_eff_eng_id FROM core.upgrade_engines ue WHERE ue.id = v_p.engine_swap_part_id;
    END IF;
    IF COALESCE(v_eff_eng_id, 0) <= 0 THEN
        SELECT ue.engine_id INTO v_eff_eng_id FROM core.upgrade_engines ue WHERE ue.ordinal = p_car_id AND ue.is_stock = TRUE ORDER BY ue.id LIMIT 1;
    END IF;
    IF COALESCE(v_eff_eng_id, 0) <= 0 THEN
        v_eff_eng_id := COALESCE(v_car.engine_config_id, 0);
    END IF;

    IF v_p.drivetrain_swap_part_id IS NOT NULL THEN
        SELECT ud.drivetrain_id, dt.drive_type_id INTO v_eff_dt_id, v_drive_type_id
          FROM core.upgrade_drivetrains ud
          JOIN core.drivetrains dt ON dt.drivetrain_id = ud.drivetrain_id
         WHERE ud.id = v_p.drivetrain_swap_part_id;
    END IF;
    IF COALESCE(v_eff_dt_id, 0) <= 0 THEN
        SELECT ud.drivetrain_id, dt.drive_type_id INTO v_eff_dt_id, v_drive_type_id
          FROM core.upgrade_drivetrains ud
          JOIN core.drivetrains dt ON dt.drivetrain_id = ud.drivetrain_id
         WHERE ud.ordinal = p_car_id AND ud.is_stock = TRUE
         ORDER BY ud.id LIMIT 1;
    END IF;
    v_eff_dt_id := COALESCE(v_eff_dt_id, 0);
    v_drive_type_id := COALESCE(v_drive_type_id, v_car.drive_type_id, 2);

    v_drive_type := CASE v_drive_type_id WHEN 1 THEN 'FWD' WHEN 3 THEN 'AWD' ELSE 'RWD' END;
    v_engine_pos := CASE COALESCE(v_car.engine_placement_id, 1) WHEN 1 THEN 'Front' WHEN 2 THEN 'Mid' WHEN 3 THEN 'Rear' ELSE 'Front' END;
    v_powertrain := CASE WHEN v_car.aspiration_type_id = 8 THEN 'Electric' ELSE 'ICE' END;

    IF v_eff_eng_id > 0 THEN
        SELECT CASE WHEN COALESCE(e.diesel, 0) <> 0 THEN 'Diesel' ELSE 'Gasoline' END INTO v_fuel_type
          FROM core.engines e WHERE e.engine_id = v_eff_eng_id;
        v_fuel_type := COALESCE(v_fuel_type, 'Gasoline');
    END IF;

    IF v_powertrain = 'Electric' THEN
        v_aspiration := 'Electric';
        v_anti_lag := FALSE;
    ELSIF v_p.forced_induction_part_id IS NOT NULL THEN
        SELECT fi.fi_kind, fi.level INTO v_fi_kind, v_fi_level FROM core.upgrade_forced_induction fi WHERE fi.fi_id = v_p.forced_induction_part_id;
        IF FOUND THEN
            v_aspiration := CASE v_fi_kind
                WHEN 'SingleTurbo' THEN 'SingleTurbo'
                WHEN 'TwinTurbo'   THEN 'TwinTurbo'
                WHEN 'CSC'         THEN 'Centrifugal'
                WHEN 'DSC'         THEN 'PositiveDisplacement'
                ELSE 'Natural'
            END;
            v_anti_lag := COALESCE(v_p.anti_lag_override, (v_fi_kind IN ('SingleTurbo', 'TwinTurbo') AND COALESCE(v_fi_level, 0) >= 4));
        ELSE
            v_aspiration := 'Natural';
            v_anti_lag := COALESCE(v_p.anti_lag_override, FALSE);
        END IF;
    ELSE
        v_aspiration := CASE COALESCE(v_car.aspiration_type_id, 1)
            WHEN 2 THEN 'SingleTurbo'
            WHEN 3 THEN 'TwinTurbo'
            WHEN 5 THEN 'PositiveDisplacement'
            WHEN 6 THEN 'Centrifugal'
            WHEN 8 THEN 'Electric'
            ELSE 'Natural'
        END;
        v_anti_lag := COALESCE(v_p.anti_lag_override, FALSE);
    END IF;

    -- 2. Body geometry, track spacers, tire fitment & plus-sizing
    SELECT cb.* INTO v_body
      FROM core.car_bodies cb WHERE cb.car_body_id = v_eff_body_id;
    IF FOUND THEN
        v_wheelbase_mm := COALESCE(v_body.wheelbase * 1000.0, 2700.0);
        v_f_track_mm   := COALESCE(v_body.model_front_track_outer * 1000.0, 1550.0);
        v_r_track_mm   := COALESCE(v_body.model_rear_track_outer * 1000.0, 1570.0);
    END IF;

    IF v_p.track_spacing_front_part_id IS NOT NULL THEN
        SELECT COALESCE(ts.spacing_m, 0.0) INTO v_f_spacer_m FROM core.upgrade_track_spacings ts WHERE ts.axle = 'front' AND ts.id = v_p.track_spacing_front_part_id;
        v_f_track_mm := v_f_track_mm + COALESCE(v_f_spacer_m, 0.0) * 1000.0;
    END IF;
    IF v_p.track_spacing_rear_part_id IS NOT NULL THEN
        SELECT COALESCE(ts.spacing_m, 0.0) INTO v_r_spacer_m FROM core.upgrade_track_spacings ts WHERE ts.axle = 'rear' AND ts.id = v_p.track_spacing_rear_part_id;
        v_r_track_mm := v_r_track_mm + COALESCE(v_r_spacer_m, 0.0) * 1000.0;
    END IF;

    v_f_width_mm := COALESCE(
        (SELECT tw.tire_width_mm FROM core.upgrade_tire_widths tw WHERE tw.axle = 'front' AND tw.id = v_p.tire_width_front_part_id),
        v_car.front_tire_width_mm, 235
    );
    v_r_width_mm := COALESCE(
        (SELECT tw.tire_width_mm FROM core.upgrade_tire_widths tw WHERE tw.axle = 'rear' AND tw.id = v_p.tire_width_rear_part_id),
        v_car.rear_tire_width_mm, 265
    );
    v_f_rim_in := COALESCE(
        (SELECT rm.wheel_diameter_in FROM core.upgrade_rim_sizes rm WHERE rm.axle = 'front' AND rm.id = v_p.rim_front_part_id),
        v_car.front_wheel_diameter_in, 19
    );
    v_r_rim_in := COALESCE(
        (SELECT rm.wheel_diameter_in FROM core.upgrade_rim_sizes rm WHERE rm.axle = 'rear' AND rm.id = v_p.rim_rear_part_id),
        v_car.rear_wheel_diameter_in, 19
    );

    v_f_base_prof := physics.fn_equivalent_profile(v_car.front_tire_width_mm, v_car.front_tire_aspect, v_f_width_mm);
    v_r_base_prof := physics.fn_equivalent_profile(v_car.rear_tire_width_mm, v_car.rear_tire_aspect, v_r_width_mm);
    IF v_p.tire_aspect_ratio_front_part_id IS NOT NULL THEN
        SELECT COALESCE(ar.aspect_ratio_offset, 0.0) INTO v_f_asp_off FROM core.upgrade_tire_aspect_ratios ar WHERE ar.axle = 'front' AND ar.id = v_p.tire_aspect_ratio_front_part_id;
    END IF;
    IF v_p.tire_aspect_ratio_rear_part_id IS NOT NULL THEN
        SELECT COALESCE(ar.aspect_ratio_offset, 0.0) INTO v_r_asp_off FROM core.upgrade_tire_aspect_ratios ar WHERE ar.axle = 'rear' AND ar.id = v_p.tire_aspect_ratio_rear_part_id;
    END IF;
    v_f_prof := v_f_base_prof + TRUNC(COALESCE(v_f_asp_off, 0.0))::integer;
    v_r_prof := v_r_base_prof + TRUNC(COALESCE(v_r_asp_off, 0.0))::integer;

    v_driven_diam_in := CASE WHEN v_drive_type = 'FWD'
        THEN v_f_rim_in::double precision + 2.0 * v_f_width_mm::double precision * v_f_prof::double precision / 100.0 / 25.4
        ELSE v_r_rim_in::double precision + 2.0 * v_r_width_mm::double precision * v_r_prof::double precision / 100.0 / 25.4
    END;
    v_tire_circ := PI() * v_driven_diam_in * 0.0254;

    -- 3. Resolve MainViewModel enum mappings (TireType, SuspensionUpgrade, Aero/ARB flags)
    IF v_p.tire_type_override IS NOT NULL THEN
        v_tire_type := v_p.tire_type_override;
    ELSIF v_p.tire_compound_part_id IS NOT NULL THEN
        SELECT utc.level, utc.tire_compound_id INTO v_tire_comp_lvl, v_tire_comp_id
          FROM core.upgrade_tire_compounds utc WHERE utc.id = v_p.tire_compound_part_id;
        v_tire_type := CASE
            WHEN v_tire_comp_id IN (17, 20) THEN 'Drift'
            WHEN v_tire_comp_id = 14        THEN 'Drag'
            ELSE CASE COALESCE(v_tire_comp_lvl, 0)
                WHEN 0  THEN 'Street'
                WHEN 1  THEN 'Street'
                WHEN 2  THEN 'Sport'
                WHEN 3  THEN 'SemiSlick'
                WHEN 4  THEN 'SemiSlick'
                WHEN 5  THEN 'Rally'
                WHEN 6  THEN 'Slick'
                WHEN 7  THEN 'Offroad'
                WHEN 8  THEN 'Winter'
                WHEN 9  THEN 'Drag'
                WHEN 10 THEN 'Sport'
                WHEN 11 THEN 'Sport'
                WHEN 12 THEN 'Sport'
                WHEN 15 THEN 'Drift'
                ELSE 'Street'
            END
        END;
    ELSE
        v_tire_type := 'Sport';
    END IF;

    IF v_p.suspension_upgrade_override IS NOT NULL THEN
        v_susp_upgrade := v_p.suspension_upgrade_override;
    ELSIF v_p.spring_damper_part_id IS NOT NULL THEN
        SELECT sd.level INTO v_susp_lvl FROM core.upgrade_spring_dampers sd WHERE sd.id = v_p.spring_damper_part_id;
        v_susp_upgrade := CASE GREATEST(0, LEAST(6, COALESCE(v_susp_lvl, 0)))
            WHEN 0 THEN 'Stock'
            WHEN 1 THEN 'Street'
            WHEN 2 THEN 'Sport'
            WHEN 3 THEN 'Race'
            WHEN 4 THEN 'Rally'
            WHEN 5 THEN 'Drift'
            ELSE 'Offroad'
        END;
    ELSE
        v_susp_upgrade := 'Stock';
    END IF;
    v_susp_adv := v_susp_upgrade IN ('Race', 'Rally', 'Drift', 'Offroad');

    v_has_rear_aero := COALESCE(v_p.has_rear_aero_override, v_p.rear_wing_part_id IS NOT NULL);
    IF v_p.has_front_aero_override IS NOT NULL THEN
        v_has_front_aero := v_p.has_front_aero_override;
    ELSIF v_p.front_bumper_part_id IS NOT NULL THEN
        SELECT ba.aero_physics_id INTO v_fb_aero_id
          FROM core.upgrade_body_aero_parts ba WHERE ba.part_kind = 'front_bumper' AND ba.id = v_p.front_bumper_part_id;
        IF COALESCE(v_fb_aero_id, 0) > 0 THEN
            SELECT ap.* INTO v_fb_phys FROM core.aero_physics ap WHERE ap.aero_physics_id = v_fb_aero_id;
            v_has_front_aero := FOUND AND (ABS(COALESCE(v_fb_phys.downforce0, 0.0)) > 1e-6 OR ABS(COALESCE(v_fb_phys.downforce1, 0.0)) > 1e-6);
        END IF;
    END IF;

    v_has_front_arb := COALESCE(v_p.has_front_arb_override, v_p.anti_sway_front_part_id IS NOT NULL);
    v_has_rear_arb  := COALESCE(v_p.has_rear_arb_override,  v_p.anti_sway_rear_part_id IS NOT NULL);

    -- 4. Mass, Stock Power (for CdA), Upgraded Power
    v_mass_bal := physics.fn_compute_mass_and_balance(p_car_id, v_p);
    v_stock_pwr := physics.fn_calculate_power(p_car_id, NULL);
    v_pwr := physics.fn_calculate_power(p_car_id, v_p);

    -- ApplyPhysicsBounds when enabled
    IF COALESCE(v_c.apply_db_bounds, TRUE) THEN
        IF v_p.spring_damper_part_id IS NOT NULL THEN
            SELECT sd.* INTO v_sd_row
              FROM core.upgrade_spring_dampers sd WHERE sd.id = v_p.spring_damper_part_id;
            v_has_sd := FOUND;
        ELSE
            SELECT sd.* INTO v_sd_row
              FROM core.upgrade_spring_dampers sd WHERE sd.ordinal = p_car_id ORDER BY sd.is_stock DESC, sd.id ASC LIMIT 1;
            v_has_sd := FOUND;
        END IF;
        IF v_has_sd THEN
            SELECT sp.* INTO v_f_sp FROM core.spring_damper_physics sp WHERE sp.spring_damper_physics_id = v_sd_row.front_spring_damper_physics_id;
            IF FOUND THEN
                v_c.ride_height_front_min := COALESCE(CASE WHEN p_constraints IS NOT NULL THEN p_constraints.ride_height_front_min ELSE NULL END, v_f_sp.min_ride_height * 1000.0);
                v_c.ride_height_front_max := COALESCE(CASE WHEN p_constraints IS NOT NULL THEN p_constraints.ride_height_front_max ELSE NULL END, v_f_sp.max_ride_height * 1000.0);
            END IF;
            SELECT sp.* INTO v_r_sp FROM core.spring_damper_physics sp WHERE sp.spring_damper_physics_id = v_sd_row.rear_spring_damper_physics_id;
            IF FOUND THEN
                v_c.ride_height_rear_min := COALESCE(CASE WHEN p_constraints IS NOT NULL THEN p_constraints.ride_height_rear_min ELSE NULL END, v_r_sp.min_ride_height * 1000.0);
                v_c.ride_height_rear_max := COALESCE(CASE WHEN p_constraints IS NOT NULL THEN p_constraints.ride_height_rear_max ELSE NULL END, v_r_sp.max_ride_height * 1000.0);
            END IF;
        END IF;
    END IF;

    -- CdA anchored to stock PowerHP & stock MaxRPM (CarSpecController.cs)
    v_cda_body := physics.fn_compute_cda_estimate(
        p_car_id, v_mass_bal.total_mass_kg, v_f_prof, v_r_prof,
        v_stock_pwr.power_hp, v_stock_pwr.max_rpm
    );
    v_game_drag_scale := CASE WHEN COALESCE(v_car.game_drag_scale, 0.0) > 0.0 THEN v_car.game_drag_scale ELSE 1.0 END;

    -- 5. Iterative Aero & Effective Max Speed (up to 3x, TuneGeneratorService.cs)
    SELECT a.aero_front, a.aero_rear INTO v_aero_f, v_aero_r
      FROM physics.fn_calc_aero(p_car_id, v_disc, v_drive_type, v_pwr.power_hp, v_mass_bal.total_mass_kg,
                                v_has_front_aero, v_has_rear_aero, v_eff_body_id, v_p, v_c) a;

    v_eff_max_kmh := physics.fn_compute_effective_max_speed_kmh(
        v_pwr.power_hp, v_mass_bal.total_mass_kg, v_cda_body, v_aero_f, v_aero_r, v_game_drag_scale, v_tire_type
    );

    SELECT a.aero_front, a.aero_rear INTO v_aero_f, v_aero_r
      FROM physics.fn_calc_aero(p_car_id, v_disc, v_drive_type, v_pwr.power_hp, v_mass_bal.total_mass_kg,
                                v_has_front_aero, v_has_rear_aero, v_eff_body_id, v_p, v_c) a;
    v_prev_max_kmh := v_eff_max_kmh;
    v_eff_max_kmh := physics.fn_compute_effective_max_speed_kmh(
        v_pwr.power_hp, v_mass_bal.total_mass_kg, v_cda_body, v_aero_f, v_aero_r, v_game_drag_scale, v_tire_type
    );

    IF ABS(v_eff_max_kmh - v_prev_max_kmh) > 1.0 THEN
        SELECT a.aero_front, a.aero_rear INTO v_aero_f, v_aero_r
          FROM physics.fn_calc_aero(p_car_id, v_disc, v_drive_type, v_pwr.power_hp, v_mass_bal.total_mass_kg,
                                    v_has_front_aero, v_has_rear_aero, v_eff_body_id, v_p, v_c) a;
        v_eff_max_kmh := physics.fn_compute_effective_max_speed_kmh(
            v_pwr.power_hp, v_mass_bal.total_mass_kg, v_cda_body, v_aero_f, v_aero_r, v_game_drag_scale, v_tire_type
        );
    END IF;

    -- 6. Tire, Alignment, Suspension, Brakes, Differential
    SELECT tp.tire_pressure_front, tp.tire_pressure_rear INTO v_tp_f, v_tp_r
      FROM physics.fn_calc_tire_pressure(p_car_id, v_disc, v_ddist, v_seas, v_mass_bal.total_mass_kg,
                                         v_pwr.power_hp, v_mass_bal.weight_dist_front_pct, v_f_width_mm, v_r_width_mm, v_p, v_c) tp;

    SELECT al.camber_front, al.camber_rear, al.toe_front, al.toe_rear, al.caster
      INTO v_cam_f, v_cam_r, v_toe_f, v_toe_r, v_caster
      FROM physics.fn_calc_alignment(p_car_id, v_disc, v_drive_type, v_engine_pos, v_mass_bal.total_mass_kg,
                                     v_pwr.power_hp, v_mass_bal.weight_dist_front_pct, v_susp_adv,
                                     v_has_front_aero, v_has_rear_aero, v_aero_f, v_aero_r, v_eff_max_kmh, v_p, v_c) al;

    SELECT susp.arb_front, susp.arb_rear, susp.spring_front, susp.spring_rear,
           susp.ride_height_front, susp.ride_height_rear,
           susp.rebound_front, susp.rebound_rear, susp.bump_front, susp.bump_rear
      INTO v_arb_f, v_arb_r, v_spr_f, v_spr_r, v_rh_f, v_rh_r, v_reb_f, v_reb_r, v_bmp_f, v_bmp_r
      FROM physics.fn_calc_suspension(p_car_id, v_disc, v_seas, v_drive_type, v_engine_pos, v_powertrain,
                                      v_aspiration, v_anti_lag, v_susp_upgrade, v_susp_adv,
                                      v_has_front_arb, v_has_rear_arb, v_mass_bal.total_mass_kg,
                                      v_pwr.power_hp, v_mass_bal.weight_dist_front_pct,
                                      v_f_track_mm, v_r_track_mm, v_f_rim_in, v_r_rim_in, v_p, v_c) susp;

    SELECT br.brake_balance, br.brake_pressure INTO v_brk_bal, v_brk_press
      FROM physics.fn_calc_brakes(p_car_id, v_disc, v_drive_type, v_engine_pos, v_mass_bal.total_mass_kg,
                                  v_mass_bal.weight_dist_front_pct, v_eff_max_kmh, v_p, v_c) br;

    SELECT df.diff_accel, df.diff_decel, df.diff_front_accel, df.diff_front_decel, df.center_diff_bias, df.has_decel
      INTO v_diff_acc, v_diff_dec, v_diff_f_acc, v_diff_f_dec, v_center_bias, v_has_decel
      FROM physics.fn_calc_differential(p_car_id, v_disc, v_seas, v_drive_type, v_mass_bal.total_mass_kg,
                                        v_pwr.power_hp, v_wheelbase_mm, v_eff_dt_id, v_p, v_c) df;

    -- 7. Gearing & Drag Launch Control Loop
    IF LOWER(v_disc) = 'drag' THEN
        v_first_gear := physics.fn_calc_drag_initial_first_gear(
            p_car_id, v_drive_type, v_fuel_type, v_mass_bal.total_mass_kg, v_pwr.power_hp, v_eff_dt_id, v_p
        );
        v_best_first := v_first_gear;

        IF v_p.camshaft_part_id IS NOT NULL THEN
            SELECT COALESCE(uc.stall_rpm, 800.0) INTO v_cam_stall FROM core.upgrade_camshafts uc WHERE uc.id = v_p.camshaft_part_id;
        ELSE
            SELECT COALESCE(uc.stall_rpm, 800.0) INTO v_cam_stall FROM core.upgrade_camshafts uc WHERE uc.engine_id = v_eff_eng_id ORDER BY uc.is_stock DESC, uc.id ASC LIMIT 1;
        END IF;
        v_stall_floor := GREATEST(1200.0, COALESCE(v_cam_stall, 800.0));
        v_ceiling := v_pwr.max_rpm::double precision * 0.80;
        v_optimal := v_stall_floor + (v_ceiling - v_stall_floor) * 0.45;

        FOR v_iter IN 0..2 LOOP
            SELECT gr.final_drive, gr.gear_ratios, gr.recommended_gear_count, gr.actual_max_speed_kmh
              INTO v_fd, v_gears, v_rec_gears, v_act_speed
              FROM physics.fn_calc_gearing(
                  p_car_id, v_disc, v_ddist, v_powertrain, v_aspiration, v_anti_lag, v_fuel_type,
                  v_mass_bal.total_mass_kg, v_pwr.power_hp, v_pwr.max_rpm, v_pwr.torque_peak_rpm,
                  v_pwr.torque_curve_nm, v_driven_diam_in, v_eff_max_kmh, v_eff_dt_id,
                  v_allow_gear, v_only_fd, v_max_gears, v_p, v_c, v_first_gear
              ) gr;

            v_launch_rpm := physics.fn_calc_launch_control(
                p_car_id, v_disc, v_powertrain, v_aspiration, v_anti_lag, v_drive_type,
                v_pwr.torque_nm, v_pwr.max_rpm, v_pwr.torque_peak_rpm,
                v_eff_eng_id, v_eff_dt_id, v_fd, v_gears, v_p
            );

            EXIT WHEN v_launch_rpm IS NULL OR COALESCE(array_length(v_gears, 1), 0) = 0;

            v_ratio := v_optimal / NULLIF(v_launch_rpm, 0.0);
            v_dev := ABS(v_ratio - 1.0);
            IF v_dev < v_best_dev THEN
                v_best_dev := v_dev;
                v_best_first := v_first_gear;
            END IF;

            EXIT WHEN v_dev < 0.04;
            EXIT WHEN v_iter > 0 AND (v_prev_dev - v_dev) < 0.02;
            v_prev_dev := v_dev;

            v_new_first := physics.fn_clamp(v_first_gear / NULLIF(v_ratio, 0.0), 1.5, 5.5);
            EXIT WHEN ABS(v_new_first - v_first_gear) < 0.05;
            v_first_gear := v_new_first;
        END LOOP;

        IF ABS(v_best_first - v_first_gear) > 0.001 THEN
            SELECT gr.final_drive, gr.gear_ratios, gr.recommended_gear_count, gr.actual_max_speed_kmh
              INTO v_fd, v_gears, v_rec_gears, v_act_speed
              FROM physics.fn_calc_gearing(
                  p_car_id, v_disc, v_ddist, v_powertrain, v_aspiration, v_anti_lag, v_fuel_type,
                  v_mass_bal.total_mass_kg, v_pwr.power_hp, v_pwr.max_rpm, v_pwr.torque_peak_rpm,
                  v_pwr.torque_curve_nm, v_driven_diam_in, v_eff_max_kmh, v_eff_dt_id,
                  v_allow_gear, v_only_fd, v_max_gears, v_p, v_c, v_best_first
              ) gr;

            v_launch_rpm := physics.fn_calc_launch_control(
                p_car_id, v_disc, v_powertrain, v_aspiration, v_anti_lag, v_drive_type,
                v_pwr.torque_nm, v_pwr.max_rpm, v_pwr.torque_peak_rpm,
                v_eff_eng_id, v_eff_dt_id, v_fd, v_gears, v_p
            );
        END IF;
    ELSE
        SELECT gr.final_drive, gr.gear_ratios, gr.recommended_gear_count, gr.actual_max_speed_kmh
          INTO v_fd, v_gears, v_rec_gears, v_act_speed
          FROM physics.fn_calc_gearing(
              p_car_id, v_disc, v_ddist, v_powertrain, v_aspiration, v_anti_lag, v_fuel_type,
              v_mass_bal.total_mass_kg, v_pwr.power_hp, v_pwr.max_rpm, v_pwr.torque_peak_rpm,
              v_pwr.torque_curve_nm, v_driven_diam_in, v_eff_max_kmh, v_eff_dt_id,
              v_allow_gear, v_only_fd, v_max_gears, v_p, v_c, NULL
          ) gr;
    END IF;

    -- 8. PostValidateAndRecalculate (up to 2 iterations)
    FOR v_iter IN 0..1 LOOP
        v_changed := FALSE;

        IF v_allow_gear AND COALESCE(array_length(v_gears, 1), 0) > 0 AND COALESCE(v_fd, 0.0) > 0.0 THEN
            v_act_speed := physics.fn_round_even(
                v_pwr.max_rpm::double precision * 0.95 * v_tire_circ / (60.0 * v_fd * v_gears[array_length(v_gears, 1)]) * 3.6,
                0
            );
            v_pv_target := CASE WHEN LOWER(v_disc) = 'drag'
                THEN physics.fn_calc_drag_trap_speed_kmh(v_mass_bal.total_mass_kg, v_pwr.power_hp, v_ddist, v_eff_max_kmh)
                ELSE LEAST(v_eff_max_kmh, 700.0) END;

            IF v_act_speed > 0.0 AND v_pv_target > 0.0 AND (v_act_speed < v_pv_target * 0.97 OR v_act_speed > v_pv_target * 1.05) THEN
                v_pv_ratio := v_act_speed / v_pv_target;
                v_pv_new_fd := physics.fn_clamp(v_fd * v_pv_ratio, v_c.final_drive_min, v_c.final_drive_max);
                IF ABS(v_pv_new_fd - v_fd) > 0.01 THEN
                    v_fd := physics.fn_round_even(v_pv_new_fd, 2);
                    v_changed := TRUE;
                END IF;
            END IF;
        END IF;

        SELECT rf.changed, rf.gear_ratios INTO v_rpm_changed, v_rpm_gears
          FROM physics.fn_rpm_drop_fix(v_allow_gear, v_pwr.max_rpm, v_pwr.torque_peak_rpm, v_pwr.power_peak_rpm, v_gears) rf;
        IF v_rpm_changed THEN
            v_gears := v_rpm_gears;
            v_changed := TRUE;
        END IF;

        SELECT sf.changed, sf.spring_front, sf.spring_rear INTO v_srh_changed, v_srh_f, v_srh_r
          FROM physics.fn_spring_ride_height_fix(p_car_id, v_disc, v_susp_adv, v_spr_f, v_spr_r, v_rh_f, v_rh_r, v_p) sf;
        IF v_srh_changed THEN
            v_spr_f := v_srh_f;
            v_spr_r := v_srh_r;
            v_changed := TRUE;
        END IF;

        IF v_changed THEN
            v_new_eff := physics.fn_compute_effective_max_speed_kmh(
                v_pwr.power_hp, v_mass_bal.total_mass_kg, v_cda_body, v_aero_f, v_aero_r, v_game_drag_scale, v_tire_type
            );
            IF ABS(v_new_eff - v_eff_max_kmh) > 1.0 THEN
                v_eff_max_kmh := v_new_eff;
                SELECT a.aero_front, a.aero_rear INTO v_aero_f, v_aero_r
                  FROM physics.fn_calc_aero(p_car_id, v_disc, v_drive_type, v_pwr.power_hp, v_mass_bal.total_mass_kg,
                                            v_has_front_aero, v_has_rear_aero, v_eff_body_id, v_p, v_c) a;
                v_eff_max_kmh := physics.fn_compute_effective_max_speed_kmh(
                    v_pwr.power_hp, v_mass_bal.total_mass_kg, v_cda_body, v_aero_f, v_aero_r, v_game_drag_scale, v_tire_type
                );
                SELECT al.camber_front, al.camber_rear INTO v_cam_f, v_cam_r
                  FROM physics.fn_calc_alignment(p_car_id, v_disc, v_drive_type, v_engine_pos, v_mass_bal.total_mass_kg,
                                                 v_pwr.power_hp, v_mass_bal.weight_dist_front_pct, v_susp_adv,
                                                 v_has_front_aero, v_has_rear_aero, v_aero_f, v_aero_r, v_eff_max_kmh, v_p, v_c) al;
            END IF;
        END IF;

        EXIT WHEN NOT v_changed;
    END LOOP;

    IF COALESCE(array_length(v_gears, 1), 0) > 0 AND COALESCE(v_fd, 0.0) > 0.0 AND v_gears[array_length(v_gears, 1)] > 0.0 THEN
        v_act_speed := physics.fn_round_even(
            v_pwr.max_rpm::double precision * 0.95 * v_tire_circ / (60.0 * v_fd * v_gears[array_length(v_gears, 1)]) * 3.6,
            0
        );
    ELSE
        v_act_speed := 0.0;
    END IF;

    -- Populate output record
    v_res.car_id                    := p_car_id;
    v_res.discipline                := v_disc;
    v_res.drag_distance             := v_ddist;
    v_res.season                    := v_seas;
    v_res.total_mass_kg             := v_mass_bal.total_mass_kg;
    v_res.weight_dist_front_pct     := v_mass_bal.weight_dist_front_pct;
    v_res.power_hp                  := v_pwr.power_hp;
    v_res.torque_nm                 := v_pwr.torque_nm;
    v_res.max_rpm                   := v_pwr.max_rpm;
    v_res.power_is_estimated        := v_pwr.power_is_estimated;
    v_res.rotational_inertia_factor := v_pwr.rotational_inertia_factor;
    v_res.effective_max_speed_kmh   := v_eff_max_kmh;
    v_res.tire_pressure_front       := v_tp_f;
    v_res.tire_pressure_rear        := v_tp_r;
    v_res.camber_front              := v_cam_f;
    v_res.camber_rear               := v_cam_r;
    v_res.toe_front                 := v_toe_f;
    v_res.toe_rear                  := v_toe_r;
    v_res.caster                    := v_caster;
    v_res.arb_front                 := v_arb_f;
    v_res.arb_rear                  := v_arb_r;
    v_res.spring_front              := v_spr_f;
    v_res.spring_rear               := v_spr_r;
    v_res.ride_height_front         := v_rh_f;
    v_res.ride_height_rear          := v_rh_r;
    v_res.rebound_front             := v_reb_f;
    v_res.rebound_rear              := v_reb_r;
    v_res.bump_front                := v_bmp_f;
    v_res.bump_rear                 := v_bmp_r;
    v_res.aero_front                := v_aero_f;
    v_res.aero_rear                 := v_aero_r;
    v_res.diff_accel                := v_diff_acc;
    v_res.diff_decel                := v_diff_dec;
    v_res.diff_front_accel          := v_diff_f_acc;
    v_res.diff_front_decel          := v_diff_f_dec;
    v_res.center_diff_bias          := v_center_bias;
    v_res.brake_balance             := v_brk_bal;
    v_res.brake_pressure            := v_brk_press;
    v_res.final_drive               := v_fd;
    v_res.gear_ratios               := v_gears;
    v_res.recommended_gear_count    := v_rec_gears;
    v_res.actual_max_speed_kmh      := v_act_speed;
    v_res.launch_control_rpm        := v_launch_rpm;
    -- Intentional x10 display scale on N/mm and kgf/mm (not lbs/in) per Converters.cs
    v_res.spring_front_display_nmm  := physics.fn_round_even(v_spr_f * 10.0, 1);
    v_res.spring_rear_display_nmm   := physics.fn_round_even(v_spr_r * 10.0, 1);
    v_res.spring_front_display_kgf  := physics.fn_round_even(v_spr_f / 9.807 * 10.0, 2);
    v_res.spring_rear_display_kgf   := physics.fn_round_even(v_spr_r / 9.807 * 10.0, 2);
    v_res.spring_front_display_lbs  := physics.fn_round_even(v_spr_f * 5.710, 1);
    v_res.spring_rear_display_lbs   := physics.fn_round_even(v_spr_r * 5.710, 1);

    v_res.explanations := jsonb_build_object(
        'TirePressure', format('F: %s bar | R: %s bar (%s)', v_tp_f, v_tp_r, v_tire_type),
        'Camber',       CASE WHEN v_susp_adv THEN format('F: %s deg | R: %s deg', v_cam_f, v_cam_r) ELSE 'Disabled (non-adjustable suspension)' END,
        'Toe',          format('F: %s deg | R: %s deg', v_toe_f, v_toe_r),
        'Caster',       format('%s deg', v_caster),
        'ARB',          format('F: %s | R: %s', v_arb_f, v_arb_r),
        'Springs',      CASE WHEN v_susp_adv THEN format('F: %s N/mm | R: %s N/mm', v_spr_f, v_spr_r) ELSE 'Disabled (non-adjustable suspension)' END,
        'RideHeight',   CASE WHEN v_susp_adv THEN format('F: %s mm | R: %s mm', v_rh_f, v_rh_r) ELSE 'Disabled (non-adjustable suspension)' END,
        'Dampers',      CASE WHEN v_susp_adv THEN format('Reb F/R: %s/%s | Bump F/R: %s/%s', v_reb_f, v_reb_r, v_bmp_f, v_bmp_r) ELSE 'Disabled (non-adjustable suspension)' END,
        'Aero',         format('F: %s kg | R: %s kg @ %s km/h', v_aero_f, v_aero_r, v_eff_max_kmh),
        'Brakes',       format('Balance: %s%% | Pressure: %s%%', v_brk_bal, v_brk_press),
        'Differential', CASE WHEN v_drive_type = 'AWD' THEN format('R %s/%s%% | F %s/%s%% | Center %s%%', v_diff_acc, v_diff_dec, v_diff_f_acc, COALESCE(v_diff_f_dec, 0), v_center_bias)
                             ELSE format('%s/%s%%', v_diff_acc, v_diff_dec) END,
        'FinalDrive',   format('FD: %s | Gears: %s | Rec: %s | Max: %s km/h', v_fd, COALESCE(array_to_string(v_gears, ', '), 'N/A'), v_rec_gears, v_act_speed),
        'Inertia',      CASE WHEN ABS(v_pwr.rotational_inertia_factor - 1.0) > 0.005 THEN format('Factor: %s (peak power unchanged)', ROUND(v_pwr.rotational_inertia_factor::numeric, 3)) ELSE NULL END
    );

    RETURN v_res;
END;
$$;

-- -----------------------------------------------------------------------------
-- 10. Views (physics.*) — Filtered strictly to has_full_physics = TRUE
-- -----------------------------------------------------------------------------

CREATE OR REPLACE VIEW physics.v_car_stock_vs_max_upgrades AS
WITH car_base AS (
    SELECT
        c.car_id,
        c.display_name,
        c.make_name,
        c.year,
        c.aspiration_type_id,
        c.engine_config_id,
        (SELECT ue.engine_id FROM core.upgrade_engines ue WHERE ue.ordinal = c.car_id AND ue.is_stock = TRUE ORDER BY ue.id LIMIT 1) AS stock_engine_id,
        (SELECT um.motor_id  FROM core.upgrade_motors  um WHERE um.ordinal = c.car_id AND um.is_stock = TRUE ORDER BY um.id LIMIT 1) AS stock_motor_id
    FROM core.cars c
    WHERE c.has_full_physics = TRUE
),
max_parts AS (
    SELECT
        cb.car_id,
        COALESCE(cb.stock_engine_id, cb.engine_config_id, 0) AS eff_engine_id,
        cb.stock_motor_id,
        ROW(
            NULL::integer, NULL::integer,
            (SELECT fi.fi_id::integer FROM core.upgrade_forced_induction fi
              WHERE fi.engine_id = COALESCE(cb.stock_engine_id, cb.engine_config_id, 0) AND fi.is_stock = FALSE
              ORDER BY GREATEST(COALESCE(fi.max_scale, 1.0), COALESCE(fi.redline_rpm_scale, 1.0)) DESC, fi.fi_id ASC LIMIT 1),
            NULL::integer, NULL::integer, NULL::integer, NULL::integer, NULL::integer,
            NULL::integer, NULL::integer,
            (SELECT wr.id FROM core.upgrade_body_weights wr
              WHERE wr.car_body_id = cb.car_id * 1000 AND wr.is_stock = FALSE
              ORDER BY COALESCE(wr.mass_diff, wr.mass - wr.initial_mass) ASC, wr.id ASC LIMIT 1),
            (SELECT cs.id FROM core.upgrade_chassis_stiffness cs
              WHERE cs.car_body_id = cb.car_id * 1000 AND cs.is_stock = FALSE
              ORDER BY COALESCE(cs.mass_diff, 0.0) ASC, cs.id ASC LIMIT 1),
            (SELECT uc.id FROM core.upgrade_camshafts uc
              WHERE uc.engine_id = COALESCE(cb.stock_engine_id, cb.engine_config_id, 0)
              ORDER BY COALESCE(uc.redline_rpm, 0.0) DESC, uc.level DESC, uc.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='displacement' AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='valves'       AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='pistons'      AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='fuel_system'  AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='ignition'     AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='exhaust'      AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='intake'       AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            NULL::integer,
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='manifold'     AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='oil_cooling'  AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT b.id FROM core.upgrade_engine_bolt_ons b WHERE b.category='restrictor'   AND b.engine_id=COALESCE(cb.stock_engine_id,cb.engine_config_id,0) AND b.is_stock=FALSE AND COALESCE(b.torque_scale,1.0)>1.0 ORDER BY b.torque_scale DESC, b.id ASC LIMIT 1),
            (SELECT ic.id FROM core.upgrade_intercoolers ic
              WHERE ic.engine_id = COALESCE(cb.stock_engine_id, cb.engine_config_id, 0) AND ic.is_stock = FALSE
              ORDER BY COALESCE(ic.max_scale_scale, 1.0) DESC, ic.id ASC LIMIT 1),
            NULL::integer,
            NULL::integer, NULL::integer, NULL::integer, NULL::integer, NULL::integer, NULL::integer, NULL::integer,
            NULL::double precision, NULL::double precision, NULL::double precision, NULL::double precision, NULL::double precision, NULL::double precision,
            NULL::integer, NULL::integer, NULL::integer, NULL::integer, NULL::integer, FALSE,
            NULL::integer, NULL::integer, NULL::integer, NULL::integer, NULL::integer, NULL::integer, NULL::integer,
            NULL::integer,
            (SELECT mp.id FROM core.upgrade_motor_parts mp
              WHERE mp.motor_id = COALESCE(cb.stock_motor_id, 0) AND mp.is_stock = FALSE
              ORDER BY COALESCE(mp.torque_scale, 1.0) DESC, mp.id ASC LIMIT 1),
            NULL::text, NULL::text, NULL::text, NULL::text,
            NULL::boolean, NULL::boolean, NULL::boolean, NULL::boolean,
            TRUE, FALSE, 10, NULL::boolean
        )::physics.t_selected_parts AS parts_max
    FROM car_base cb
)
SELECT
    cb.car_id,
    cb.year,
    cb.make_name,
    cb.display_name,
    (cb.aspiration_type_id = 8) AS is_electric,
    mp.eff_engine_id AS stock_engine_id,
    mp.stock_motor_id,
    sm.total_mass_kg AS stock_mass_kg,
    sm.weight_dist_front_pct AS stock_weight_dist_front_pct,
    sp.power_hp AS stock_power_hp,
    sp.torque_nm AS stock_torque_nm,
    sp.max_rpm AS stock_redline_rpm,
    mm.total_mass_kg AS max_upgrade_mass_kg,
    mm.weight_dist_front_pct AS max_upgrade_weight_dist_front_pct,
    xp.power_hp AS max_upgrade_power_hp,
    xp.torque_nm AS max_upgrade_torque_nm,
    xp.max_rpm AS max_upgrade_redline_rpm,
    CASE WHEN cb.aspiration_type_id = 8
         THEN (SELECT m.motor_graphing_max_power * 1.341 FROM core.motors m WHERE m.motor_id = mp.stock_motor_id)
         ELSE (SELECT e.engine_graphing_max_power * 1.341 FROM core.engines e WHERE e.engine_id = mp.eff_engine_id)
    END AS ceiling_power_hp,
    ROUND((xp.power_hp - sp.power_hp)::numeric, 1)::double precision AS power_gain_hp,
    ROUND((sm.total_mass_kg - mm.total_mass_kg)::numeric, 1)::double precision AS weight_saved_kg
FROM car_base cb
JOIN max_parts mp ON mp.car_id = cb.car_id
CROSS JOIN LATERAL physics.fn_compute_mass_and_balance(cb.car_id, NULL) sm
CROSS JOIN LATERAL physics.fn_calculate_power(cb.car_id, NULL) sp
CROSS JOIN LATERAL physics.fn_compute_mass_and_balance(cb.car_id, mp.parts_max) mm
CROSS JOIN LATERAL physics.fn_calculate_power(cb.car_id, mp.parts_max) xp;

CREATE OR REPLACE VIEW physics.v_car_tuning_bounds AS
SELECT
    c.car_id,
    c.year,
    c.make_name,
    c.display_name,
    sd_max.level AS max_suspension_level,
    sp_f.min_spring_rate AS spring_front_min_nmm,
    sp_f.max_spring_rate AS spring_front_max_nmm,
    ROUND((sp_f.min_spring_rate * 10.0)::numeric, 1)::double precision AS spring_front_min_display_nmm,
    ROUND((sp_f.max_spring_rate * 10.0)::numeric, 1)::double precision AS spring_front_max_display_nmm,
    sp_r.min_spring_rate AS spring_rear_min_nmm,
    sp_r.max_spring_rate AS spring_rear_max_nmm,
    ROUND((sp_f.min_ride_height * 1000.0)::numeric, 1)::double precision AS ride_height_front_min_mm,
    ROUND((sp_f.max_ride_height * 1000.0)::numeric, 1)::double precision AS ride_height_front_max_mm,
    ROUND((sp_r.min_ride_height * 1000.0)::numeric, 1)::double precision AS ride_height_rear_min_mm,
    ROUND((sp_r.max_ride_height * 1000.0)::numeric, 1)::double precision AS ride_height_rear_max_mm,
    arb_f_p.min_swaybar_stiffness AS arb_front_min,
    arb_f_p.max_swaybar_stiffness AS arb_front_max,
    arb_r_p.min_swaybar_stiffness AS arb_rear_min,
    arb_r_p.max_swaybar_stiffness AS arb_rear_max,
    COALESCE(c.front_downforce_clamp_kg, 0.0) AS aero_front_max_kg,
    COALESCE(c.rear_downforce_clamp_kg, 0.0) AS aero_rear_max_kg,
    COALESCE(df_best.level IN (3, 5, 6, 7), FALSE) AS diff_full_tuning_available,
    COALESCE(
        (df_best.level IN (3, 5, 6, 7))
        OR GREATEST(COALESCE(df_best.rear_limited_slip_torque_decel, 0.0), COALESCE(df_best.front_limited_slip_torque_decel, 0.0)) > 0.01,
        FALSE
    ) AS diff_decel_available,
    physics.fn_spring_display_scale(c.car_id, c.curb_weight * 100.0) AS fh6_db_py_spring_scale
FROM core.cars c
LEFT JOIN LATERAL (
    SELECT sd.level, sd.front_spring_damper_physics_id, sd.rear_spring_damper_physics_id
      FROM core.upgrade_spring_dampers sd
     WHERE sd.ordinal = c.car_id
     ORDER BY (sd.level IN (3, 4, 5, 6)) DESC, sd.level DESC, sd.id ASC
     LIMIT 1
) sd_max ON TRUE
LEFT JOIN core.spring_damper_physics sp_f ON sp_f.spring_damper_physics_id = sd_max.front_spring_damper_physics_id
LEFT JOIN core.spring_damper_physics sp_r ON sp_r.spring_damper_physics_id = sd_max.rear_spring_damper_physics_id
LEFT JOIN LATERAL (
    SELECT sw.anti_sway_physics_id FROM core.upgrade_anti_sway sw
     WHERE sw.axle = 'front' AND sw.ordinal = c.car_id ORDER BY sw.level DESC, sw.id ASC LIMIT 1
) arb_f ON TRUE
LEFT JOIN core.anti_sway_physics arb_f_p ON arb_f_p.anti_sway_physics_id = arb_f.anti_sway_physics_id
LEFT JOIN LATERAL (
    SELECT sw.anti_sway_physics_id FROM core.upgrade_anti_sway sw
     WHERE sw.axle = 'rear' AND sw.ordinal = c.car_id ORDER BY sw.level DESC, sw.id ASC LIMIT 1
) arb_r ON TRUE
LEFT JOIN core.anti_sway_physics arb_r_p ON arb_r_p.anti_sway_physics_id = arb_r.anti_sway_physics_id
LEFT JOIN LATERAL (
    SELECT df.level, df.front_limited_slip_torque_decel, df.rear_limited_slip_torque_decel
      FROM core.upgrade_drivetrains ud
      JOIN core.upgrade_differentials df ON df.drivetrain_id = ud.drivetrain_id
     WHERE ud.ordinal = c.car_id AND ud.is_stock = TRUE
     ORDER BY (df.level IN (3, 5, 6, 7)) DESC, df.level DESC, df.id ASC
     LIMIT 1
) df_best ON TRUE
WHERE c.has_full_physics = TRUE;

CREATE OR REPLACE VIEW physics.v_car_stock_road_tune AS
SELECT
    c.car_id,
    c.year,
    c.make_name,
    c.display_name,
    t.total_mass_kg,
    t.weight_dist_front_pct,
    t.power_hp,
    t.torque_nm,
    t.max_rpm,
    t.effective_max_speed_kmh,
    t.tire_pressure_front,
    t.tire_pressure_rear,
    t.camber_front,
    t.camber_rear,
    t.toe_front,
    t.toe_rear,
    t.caster,
    t.arb_front,
    t.arb_rear,
    t.spring_front,
    t.spring_rear,
    t.spring_front_display_nmm,
    t.spring_rear_display_nmm,
    t.ride_height_front,
    t.ride_height_rear,
    t.rebound_front,
    t.rebound_rear,
    t.bump_front,
    t.bump_rear,
    t.aero_front,
    t.aero_rear,
    t.diff_accel,
    t.diff_decel,
    t.diff_front_accel,
    t.diff_front_decel,
    t.center_diff_bias,
    t.brake_balance,
    t.brake_pressure,
    t.final_drive,
    t.gear_ratios,
    t.recommended_gear_count,
    t.actual_max_speed_kmh,
    t.explanations
FROM core.cars c
CROSS JOIN LATERAL physics.fn_generate_tune(c.car_id, 'Road', 'Summer', 'Quarter', NULL, NULL) AS t
WHERE c.has_full_physics = TRUE;

COMMIT;
