-- =============================================================================
-- 00_schema_extensions_and_types.sql
-- FH6 Unified Physics & Car Database — PostgreSQL 16+ DDL & Types
-- Owner: Equipe 2 — Modelagem & Unificacao (Core Schema)
-- Idempotent: Safe for repeated execution via psql -v ON_ERROR_STOP=1
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Extensions
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS plpgsql;

-- -----------------------------------------------------------------------------
-- 1. Schemas
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS raw_sqlite;
CREATE SCHEMA IF NOT EXISTS raw_html;
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS physics;

-- -----------------------------------------------------------------------------
-- 2. Composite Types (physics.*)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'physics' AND t.typname = 't_selected_parts'
    ) THEN
        CREATE TYPE physics.t_selected_parts AS (
            -- Swaps & Body
            engine_swap_part_id              INTEGER,
            body_kit_part_id                 INTEGER,
            forced_induction_part_id         INTEGER,
            rear_wing_part_id                INTEGER,
            front_bumper_part_id             INTEGER,
            rear_bumper_part_id              INTEGER,
            side_skirt_part_id               INTEGER,
            hood_part_id                     INTEGER,
            wheel_front_id                   INTEGER,
            wheel_rear_id                    INTEGER,
            weight_reduction_part_id         INTEGER,
            chassis_stiffness_part_id        INTEGER,
            -- Engine parts
            camshaft_part_id                 INTEGER,
            displacement_part_id             INTEGER,
            valves_part_id                   INTEGER,
            pistons_part_id                  INTEGER,
            fuel_system_part_id              INTEGER,
            ignition_part_id                 INTEGER,
            exhaust_part_id                  INTEGER,
            intake_part_id                   INTEGER,
            flywheel_part_id                 INTEGER,
            manifold_part_id                 INTEGER,
            oil_cooling_part_id              INTEGER,
            restrictor_part_id               INTEGER,
            intercooler_part_id              INTEGER,
            max_rpm_override                 INTEGER,
            -- Suspension & Brakes
            spring_damper_part_id            INTEGER,
            tire_compound_part_id            INTEGER,
            tire_width_front_part_id         INTEGER,
            tire_width_rear_part_id          INTEGER,
            brake_part_id                    INTEGER,
            anti_sway_front_part_id          INTEGER,
            anti_sway_rear_part_id           INTEGER,
            spring_front_min_override        DOUBLE PRECISION,
            spring_front_max_override        DOUBLE PRECISION,
            spring_rear_min_override         DOUBLE PRECISION,
            spring_rear_max_override         DOUBLE PRECISION,
            ride_height_front_override       DOUBLE PRECISION,
            ride_height_rear_override        DOUBLE PRECISION,
            -- Transmission & Drivetrain
            drivetrain_swap_part_id          INTEGER,
            transmission_part_id             INTEGER,
            clutch_part_id                   INTEGER,
            driveline_part_id                INTEGER,
            differential_part_id             INTEGER,
            is_manual_transmission           BOOLEAN,
            -- Wheels & Fitment
            tire_profile_part_id             INTEGER,
            tire_aspect_ratio_front_part_id  INTEGER,
            tire_aspect_ratio_rear_part_id   INTEGER,
            rim_front_part_id                INTEGER,
            rim_rear_part_id                 INTEGER,
            track_spacing_front_part_id      INTEGER,
            track_spacing_rear_part_id       INTEGER,
            -- Electric Motor
            motor_swap_part_id               INTEGER,
            motor_part_id                    INTEGER,
            -- CarCard / MainViewModel State & Test-Harness Overrides
            tire_type_override               TEXT,
            suspension_upgrade_override      TEXT,
            differential_upgrade_override    TEXT,
            brakes_upgrade_override          TEXT,
            has_front_arb_override           BOOLEAN,
            has_rear_arb_override            BOOLEAN,
            has_front_aero_override          BOOLEAN,
            has_rear_aero_override           BOOLEAN,
            allow_gear_calculation           BOOLEAN,
            only_final_drive_calculation     BOOLEAN,
            max_available_gear_count         INTEGER,
            anti_lag_override                BOOLEAN
        );
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'physics' AND t.typname = 't_tuning_constraints'
    ) THEN
        CREATE TYPE physics.t_tuning_constraints AS (
            apply_db_bounds          BOOLEAN,
            tire_pressure_front_min  DOUBLE PRECISION,
            tire_pressure_front_max  DOUBLE PRECISION,
            tire_pressure_rear_min   DOUBLE PRECISION,
            tire_pressure_rear_max   DOUBLE PRECISION,
            camber_front_min         DOUBLE PRECISION,
            camber_front_max         DOUBLE PRECISION,
            camber_rear_min          DOUBLE PRECISION,
            camber_rear_max          DOUBLE PRECISION,
            toe_front_min            DOUBLE PRECISION,
            toe_front_max            DOUBLE PRECISION,
            toe_rear_min             DOUBLE PRECISION,
            toe_rear_max             DOUBLE PRECISION,
            caster_min               DOUBLE PRECISION,
            caster_max               DOUBLE PRECISION,
            arb_front_min            DOUBLE PRECISION,
            arb_front_max            DOUBLE PRECISION,
            arb_rear_min             DOUBLE PRECISION,
            arb_rear_max             DOUBLE PRECISION,
            spring_front_min         DOUBLE PRECISION,
            spring_front_max         DOUBLE PRECISION,
            spring_rear_min          DOUBLE PRECISION,
            spring_rear_max          DOUBLE PRECISION,
            ride_height_front_min    DOUBLE PRECISION,
            ride_height_front_max    DOUBLE PRECISION,
            ride_height_rear_min     DOUBLE PRECISION,
            ride_height_rear_max     DOUBLE PRECISION,
            rebound_front_min        DOUBLE PRECISION,
            rebound_front_max        DOUBLE PRECISION,
            rebound_rear_min         DOUBLE PRECISION,
            rebound_rear_max         DOUBLE PRECISION,
            bump_front_min           DOUBLE PRECISION,
            bump_front_max           DOUBLE PRECISION,
            bump_rear_min            DOUBLE PRECISION,
            bump_rear_max            DOUBLE PRECISION,
            aero_front_min           DOUBLE PRECISION,
            aero_front_max           DOUBLE PRECISION,
            aero_rear_min            DOUBLE PRECISION,
            aero_rear_max            DOUBLE PRECISION,
            diff_accel_min           DOUBLE PRECISION,
            diff_accel_max           DOUBLE PRECISION,
            diff_decel_min           DOUBLE PRECISION,
            diff_decel_max           DOUBLE PRECISION,
            brake_balance_min        DOUBLE PRECISION,
            brake_balance_max        DOUBLE PRECISION,
            brake_pressure_min       DOUBLE PRECISION,
            brake_pressure_max       DOUBLE PRECISION,
            final_drive_min          DOUBLE PRECISION,
            final_drive_max          DOUBLE PRECISION,
            force_recommended_gears  BOOLEAN,
            center_diff_bias         DOUBLE PRECISION,
            aero_balance             DOUBLE PRECISION,
            chassis_rotation         DOUBLE PRECISION
        );
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'physics' AND t.typname = 't_mass_and_balance'
    ) THEN
        CREATE TYPE physics.t_mass_and_balance AS (
            total_mass_kg          DOUBLE PRECISION,
            weight_dist_front_pct  DOUBLE PRECISION
        );
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'physics' AND t.typname = 't_power_result'
    ) THEN
        CREATE TYPE physics.t_power_result AS (
            max_rpm                    INTEGER,
            power_hp                   DOUBLE PRECISION,
            torque_nm                  DOUBLE PRECISION,
            power_is_estimated         BOOLEAN,
            rotational_inertia_factor  DOUBLE PRECISION,
            torque_curve_nm            DOUBLE PRECISION[],
            power_curve_hp             DOUBLE PRECISION[],
            closed_throttle_curve_nm   DOUBLE PRECISION[],
            power_peak_rpm             INTEGER,
            torque_peak_rpm            INTEGER
        );
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'physics' AND t.typname = 't_tune_result'
    ) THEN
        CREATE TYPE physics.t_tune_result AS (
            car_id                     INTEGER,
            discipline                 TEXT,
            drag_distance              TEXT,
            season                     TEXT,
            total_mass_kg              DOUBLE PRECISION,
            weight_dist_front_pct      DOUBLE PRECISION,
            power_hp                   DOUBLE PRECISION,
            torque_nm                  DOUBLE PRECISION,
            max_rpm                    INTEGER,
            power_is_estimated         BOOLEAN,
            rotational_inertia_factor  DOUBLE PRECISION,
            effective_max_speed_kmh    DOUBLE PRECISION,
            tire_pressure_front        DOUBLE PRECISION,
            tire_pressure_rear         DOUBLE PRECISION,
            camber_front               DOUBLE PRECISION,
            camber_rear                DOUBLE PRECISION,
            toe_front                  DOUBLE PRECISION,
            toe_rear                   DOUBLE PRECISION,
            caster                     DOUBLE PRECISION,
            arb_front                  DOUBLE PRECISION,
            arb_rear                   DOUBLE PRECISION,
            spring_front               DOUBLE PRECISION,
            spring_rear                DOUBLE PRECISION,
            ride_height_front          DOUBLE PRECISION,
            ride_height_rear           DOUBLE PRECISION,
            rebound_front              DOUBLE PRECISION,
            rebound_rear               DOUBLE PRECISION,
            bump_front                 DOUBLE PRECISION,
            bump_rear                  DOUBLE PRECISION,
            aero_front                 DOUBLE PRECISION,
            aero_rear                  DOUBLE PRECISION,
            diff_accel                 DOUBLE PRECISION,
            diff_decel                 DOUBLE PRECISION,
            diff_front_accel           DOUBLE PRECISION,
            diff_front_decel           DOUBLE PRECISION,
            center_diff_bias           DOUBLE PRECISION,
            brake_balance              DOUBLE PRECISION,
            brake_pressure             DOUBLE PRECISION,
            final_drive                DOUBLE PRECISION,
            gear_ratios                DOUBLE PRECISION[],
            recommended_gear_count     INTEGER,
            actual_max_speed_kmh       DOUBLE PRECISION,
            launch_control_rpm         DOUBLE PRECISION,
            spring_front_display_nmm   DOUBLE PRECISION,
            spring_rear_display_nmm    DOUBLE PRECISION,
            spring_front_display_kgf   DOUBLE PRECISION,
            spring_rear_display_kgf    DOUBLE PRECISION,
            spring_front_display_lbs   DOUBLE PRECISION,
            spring_rear_display_lbs    DOUBLE PRECISION,
            explanations               JSONB
        );
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- 3. raw_sqlite Schema (60 SQLite tables + 3 fh6-tuner-main JSON mirror tables)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS raw_sqlite."CarPartNames" (
    "ID" INTEGER NOT NULL PRIMARY KEY,
    "PartName" TEXT NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."Data_Car" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Year" INTEGER NULL,
    "MakeID" INTEGER NULL,
    "DisplayName" TEXT NULL,
    "ModelShort" TEXT NULL,
    "MediaName" TEXT NULL,
    "ClassID" INTEGER NULL,
    "CarTypeID" INTEGER NULL,
    "CarClassModifier" DOUBLE PRECISION NULL,
    "FamilyModelID" INTEGER NULL,
    "FamilyBodyID" INTEGER NULL,
    "EnginePlacementID" INTEGER NULL,
    "MaterialTypeID" INTEGER NULL,
    "PowertrainID" INTEGER NULL,
    "CurbWeight" DOUBLE PRECISION NULL,
    "WeightDistribution" DOUBLE PRECISION NULL,
    "NumGears" INTEGER NULL,
    "TireBrandID" INTEGER NULL,
    "BaseRarity" DOUBLE PRECISION NULL,
    "FrontTireWidthMM" INTEGER NULL,
    "FrontTireAspect" INTEGER NULL,
    "FrontWheelDiameterIN" INTEGER NULL,
    "RearTireWidthMM" INTEGER NULL,
    "RearTireAspect" INTEGER NULL,
    "RearWheelDiameterIN" INTEGER NULL,
    "Time:0-60-sec" DOUBLE PRECISION NULL,
    "Time:0-100-sec" DOUBLE PRECISION NULL,
    "QuarterMileTime-sec" DOUBLE PRECISION NULL,
    "QuarterMileSpeed-mph" DOUBLE PRECISION NULL,
    "TopSpeed-mph" DOUBLE PRECISION NULL,
    "SpeedLimiterID" INTEGER NULL,
    "BaseCost" INTEGER NULL,
    "PerformanceIndex" DOUBLE PRECISION NULL,
    "AutoSteerOverrideID" INTEGER NULL,
    "FixListingRearFricScale" DOUBLE PRECISION NULL,
    "FixListingNormSlip0" DOUBLE PRECISION NULL,
    "FixListingNormSlip1" DOUBLE PRECISION NULL,
    "FixListingSteerAngle0" DOUBLE PRECISION NULL,
    "FixListingSteerAngle1" DOUBLE PRECISION NULL,
    "BodyAeroLongitudinalDrag" DOUBLE PRECISION NULL,
    "BodyAeroVerticalDrag" DOUBLE PRECISION NULL,
    "BodyAeroLateralDragFront" DOUBLE PRECISION NULL,
    "BodyAeroLateralDragRear" DOUBLE PRECISION NULL,
    "BodyAeroForwardDownforceFront" DOUBLE PRECISION NULL,
    "BodyAeroForwardDownforceRear" DOUBLE PRECISION NULL,
    "BodyAeroAngleZeroDownforce" DOUBLE PRECISION NULL,
    "BodyAeroWIForceScale" DOUBLE PRECISION NULL,
    "TireAeroHackShouldApply" INTEGER NULL,
    "TireAeroHackMinSpringLoad" DOUBLE PRECISION NULL,
    "TireAeroHackMaxSpringLoad" DOUBLE PRECISION NULL,
    "AIPlayerID" INTEGER NULL,
    "SimPeakPower" DOUBLE PRECISION NULL,
    "SimPeakAngVel" DOUBLE PRECISION NULL,
    "SimPeakTorque" DOUBLE PRECISION NULL,
    "SimPeakTorqueAngVel" DOUBLE PRECISION NULL,
    "SimRedlineAngVel" DOUBLE PRECISION NULL,
    "SimTimeTo60MPH" DOUBLE PRECISION NULL,
    "SimTimeTo100MPH" DOUBLE PRECISION NULL,
    "SimTimeQuarterMile" DOUBLE PRECISION NULL,
    "SimTopSpeed" DOUBLE PRECISION NULL,
    "SimBrakeDistance100MPH" DOUBLE PRECISION NULL,
    "SimLatGees60MPH" DOUBLE PRECISION NULL,
    "SimLatGees120MPH" DOUBLE PRECISION NULL,
    "SimSpeedQuarterMile" DOUBLE PRECISION NULL,
    "SimBrakeDistance60MPH" DOUBLE PRECISION NULL,
    "HandlingRating" DOUBLE PRECISION NULL,
    "SpeedRating" DOUBLE PRECISION NULL,
    "AccelerationRating" DOUBLE PRECISION NULL,
    "BrakingRating" DOUBLE PRECISION NULL,
    "LaunchRating" DOUBLE PRECISION NULL,
    "OffroadRating" DOUBLE PRECISION NULL,
    "MinOffRoadPerfRating" DOUBLE PRECISION NULL,
    "GameTorqueScale" DOUBLE PRECISION NULL,
    "GameDragScale" DOUBLE PRECISION NULL,
    "GameDownforceScale" DOUBLE PRECISION NULL,
    "GameDownforceScaleOffroad" DOUBLE PRECISION NULL,
    "CaliperAngleFront" DOUBLE PRECISION NULL,
    "CaliperAngleRear" DOUBLE PRECISION NULL,
    "Thumbnail" TEXT NULL,
    "ContentId" INTEGER NULL,
    "IsPurchased" INTEGER NULL,
    "IsUnicorn" INTEGER NULL,
    "HasLivery" INTEGER NULL,
    "WingMask" INTEGER NULL,
    "CaliperRGBFront" INTEGER NULL,
    "CaliperRGBRear" INTEGER NULL,
    "StockWheelID" INTEGER NULL,
    "IsArcade" INTEGER NULL,
    "IsInstalled" INTEGER NULL,
    "GaugeID" INTEGER NULL,
    "FamilySpecialID" INTEGER NULL,
    "EngineConfigID" INTEGER NULL,
    "DriveTypeID" INTEGER NULL,
    "RegionID" INTEGER NULL,
    "CountryID" INTEGER NULL,
    "MakeName" TEXT NULL,
    "MakeIcon" TEXT NULL,
    "CylinderID" INTEGER NULL,
    "AspirationTypeId" INTEGER NULL,
    "Displacement" INTEGER NULL,
    "ModelId" INTEGER NULL,
    "IsCarExperienceUnlocked" INTEGER NULL,
    "HasCarExperience" INTEGER NULL,
    "FrontStockRideHeight" DOUBLE PRECISION NULL,
    "RearStockRideHeight" DOUBLE PRECISION NULL,
    "IsDrivable" INTEGER NULL,
    "HasRaceLivery" INTEGER NULL,
    "IsOpenCockpit" INTEGER NULL,
    "IsOpenWheel" INTEGER NULL,
    "MaxUpgradeWizardPerfRating" DOUBLE PRECISION NULL,
    "LatFrontScalarMax" DOUBLE PRECISION NULL,
    "LatFrontScalarClamp" DOUBLE PRECISION NULL,
    "LatRearScalarMax" DOUBLE PRECISION NULL,
    "LatRearScalarClamp" DOUBLE PRECISION NULL,
    "LongAccelFrontScalarMax" DOUBLE PRECISION NULL,
    "LongAccelFrontScalarClamp" DOUBLE PRECISION NULL,
    "LongAccelRearScalarMax" DOUBLE PRECISION NULL,
    "LongAccelRearScalarClamp" DOUBLE PRECISION NULL,
    "LongBrakeFrontScalarMax" DOUBLE PRECISION NULL,
    "LongBrakeFrontScalarClamp" DOUBLE PRECISION NULL,
    "LongBrakeRearScalarMax" DOUBLE PRECISION NULL,
    "LongBrakeRearScalarClamp" DOUBLE PRECISION NULL,
    "IsCameraCollidable" INTEGER NULL,
    "UseBoxCameraCollision" INTEGER NULL,
    "PuddleScale" DOUBLE PRECISION NULL,
    "NotAvailableInAutoshow" INTEGER NULL,
    "FrontDownforceClampKG" DOUBLE PRECISION NULL,
    "RearDownforceClampKG" DOUBLE PRECISION NULL,
    "AssistsTCSSlipDefTakeoff" DOUBLE PRECISION NULL,
    "AssistsTCSSlipDefMoving" DOUBLE PRECISION NULL,
    "AssistsTCSControlSpeed" INTEGER NULL,
    "AssistsTCSFullEffectFricDiff" DOUBLE PRECISION NULL,
    "AssistsTCSFullSteerSlipScaleRWD" DOUBLE PRECISION NULL,
    "AssistsTCSFullSteerSlipScaleFWD" DOUBLE PRECISION NULL,
    "AssistsTCSFullSteerSlipScaleAWD" DOUBLE PRECISION NULL,
    "DoNotAllowRemovalFromGarage" INTEGER NULL,
    "NotAvailableInAuctionHouse" INTEGER NULL,
    "VisibleOnlyIfOwned" INTEGER NULL,
    "ConvertibleType" INTEGER NULL,
    "UseTireRigidBodies" INTEGER NULL,
    "UseMultiRaycastTireCollision" INTEGER NULL,
    "SprungForcesApplyToFullCarMass" INTEGER NULL,
    "BrakeProfile" INTEGER NULL,
    "RaceMode" INTEGER NULL,
    "UseForcePropLongTorque" INTEGER NULL,
    "Traction_Road" DOUBLE PRECISION NULL,
    "Traction_OffRoad" DOUBLE PRECISION NULL,
    "Traction_Snow" DOUBLE PRECISION NULL,
    "TurnOffHeadlightsInAutoShow" INTEGER NULL,
    "PI" INTEGER NULL,
    "ShowDriverInExteriorCamera" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."Data_CarBody" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Height" DOUBLE PRECISION NULL,
    "Length" DOUBLE PRECISION NULL,
    "Width" DOUBLE PRECISION NULL,
    "Wheelbase" DOUBLE PRECISION NULL,
    "ModelWheelbase" DOUBLE PRECISION NULL,
    "ModelFrontTrackOuter" DOUBLE PRECISION NULL,
    "ModelRearTrackOuter" DOUBLE PRECISION NULL,
    "ModelFrontStockRideHeight" DOUBLE PRECISION NULL,
    "ModelRearStockRideHeight" DOUBLE PRECISION NULL,
    "BottomCenterWheelbasePosx" DOUBLE PRECISION NULL,
    "BottomCenterWheelbasePosy" DOUBLE PRECISION NULL,
    "BottomCenterWheelbasePosZ" DOUBLE PRECISION NULL,
    "PristineBoundingBoxMinX" DOUBLE PRECISION NULL,
    "PristineBoundingBoxMinY" DOUBLE PRECISION NULL,
    "PristineBoundingBoxMinZ" DOUBLE PRECISION NULL,
    "PristineBoundingBoxMaxX" DOUBLE PRECISION NULL,
    "PristineBoundingBoxMaxY" DOUBLE PRECISION NULL,
    "PristineBoundingBoxMaxZ" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."Data_Drivetrain" (
    "DrivetrainID" INTEGER NOT NULL PRIMARY KEY,
    "DrivetypeID" INTEGER NULL,
    "EngineMountingDirection" INTEGER NULL,
    "ShiftSystemID" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."Data_Engine" (
    "EngineID" INTEGER NOT NULL PRIMARY KEY,
    "EngineMass-kg" DOUBLE PRECISION NULL,
    "MediaName" TEXT NULL,
    "ConfigID" INTEGER NULL,
    "CylinderID" INTEGER NULL,
    "Compression" DOUBLE PRECISION NULL,
    "VariableTimingID" INTEGER NULL,
    "AspirationID_Stock" INTEGER NULL,
    "StockBoost-bar" DOUBLE PRECISION NULL,
    "MomentInertia" DOUBLE PRECISION NULL,
    "GasTankSize" DOUBLE PRECISION NULL,
    "FuelBurnPerHorsepowerHour" DOUBLE PRECISION NULL,
    "TorqueSteerLeftSpeedScale" DOUBLE PRECISION NULL,
    "TorqueSteerRightSpeedScale" DOUBLE PRECISION NULL,
    "EngineGraphingMaxTorque" DOUBLE PRECISION NULL,
    "EngineGraphingMaxPower" DOUBLE PRECISION NULL,
    "EngineGraphingAspirationID" INTEGER NULL,
    "EngineName" TEXT NULL,
    "EngineRotation" INTEGER NULL,
    "Carbureted" INTEGER NULL,
    "Diesel" INTEGER NULL,
    "Rotary" INTEGER NULL,
    "BackfireIntensityScalar" DOUBLE PRECISION NULL,
    "BackfireSootToFireRatioScalar" DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."Data_Motor" (
    "MotorID" INTEGER NOT NULL PRIMARY KEY,
    "MotorMass-kg" DOUBLE PRECISION NULL,
    "MediaName" TEXT NULL,
    "MomentInertia" DOUBLE PRECISION NULL,
    "MotorGraphingMaxTorque" DOUBLE PRECISION NULL,
    "MotorGraphingMaxPower" DOUBLE PRECISION NULL,
    "MotorName" TEXT NULL,
    "RedlineRPM" DOUBLE PRECISION NULL,
    "NumRPMEntriesArray" INTEGER NULL,
    "TorqueCurveFullThrottleID" INTEGER NULL,
    "BatteryCapacity" DOUBLE PRECISION NULL,
    "ConfigID" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."Data_UpgradePart" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "TableName" TEXT NULL,
    "CategoryName" TEXT NULL,
    "PartName" TEXT NULL,
    "CameraName" TEXT NULL,
    "OkIfNoStockPart" INTEGER NULL,
    "HasRequiresGraphics" INTEGER NULL,
    "HasManufacturerId" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_AeroPhysics" (
    "AeroPhysicsID" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "DefaultTuneSlider" DOUBLE PRECISION NULL,
    "Drag0" DOUBLE PRECISION NULL,
    "Downforce0" DOUBLE PRECISION NULL,
    "Drag1" DOUBLE PRECISION NULL,
    "Downforce1" DOUBLE PRECISION NULL,
    "AngleZeroDownforce" DOUBLE PRECISION NULL,
    "LateralDrag" DOUBLE PRECISION NULL,
    "DFTorqueScaleOneSliderInput0" DOUBLE PRECISION NULL,
    "DFTorqueScaleOneSliderInput1" DOUBLE PRECISION NULL,
    "DFTorqueScaleOneSliderInput2" DOUBLE PRECISION NULL,
    "DFTorqueScaleOneTorqueScaleOutput0" DOUBLE PRECISION NULL,
    "DFTorqueScaleOneTorqueScaleOutput1" DOUBLE PRECISION NULL,
    "DFTorqueScaleOneTorqueScaleOutput2" DOUBLE PRECISION NULL,
    "DFTorqueScaleTwoSliderInput0" DOUBLE PRECISION NULL,
    "DFTorqueScaleTwoSliderInput1" DOUBLE PRECISION NULL,
    "DFTorqueScaleTwoSliderInput2" DOUBLE PRECISION NULL,
    "DFTorqueScaleTwoTorqueScaleOutput0" DOUBLE PRECISION NULL,
    "DFTorqueScaleTwoTorqueScaleOutput1" DOUBLE PRECISION NULL,
    "DFTorqueScaleTwoTorqueScaleOutput2" DOUBLE PRECISION NULL,
    "DownforceOffThrottleOffset" DOUBLE PRECISION NULL,
    "DragOffThrottleOffset" DOUBLE PRECISION NULL,
    "DownforceBrakingOffset" DOUBLE PRECISION NULL,
    "DragBrakingOffset" DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_AntiSwayPhysics" (
    "AntiSwayPhysicsID" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "DefSwaybarStiffness" DOUBLE PRECISION NULL,
    "MinSwaybarStiffness" DOUBLE PRECISION NULL,
    "MaxSwaybarStiffness" DOUBLE PRECISION NULL,
    "SwaybarDamping" DOUBLE PRECISION NULL,
    "BeamStiffness" DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_CarMake" (
    "ID" INTEGER NOT NULL PRIMARY KEY,
    "DisplayName" TEXT NULL,
    "ManufacturerCode" TEXT NULL,
    "CountryID" INTEGER NULL,
    "IconPath" TEXT NULL,
    "IconPathLarge" TEXT NULL,
    "IconPathBase" TEXT NULL,
    "Profile" TEXT NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_SpringDamperPhysics" (
    "SpringDamperPhysicsID" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "SuspensionPhysicsTypeID" INTEGER NULL,
    "UseProgressiveSpring" INTEGER NULL,
    "DefRideHeight" DOUBLE PRECISION NULL,
    "MinRideHeight" DOUBLE PRECISION NULL,
    "MaxRideHeight" DOUBLE PRECISION NULL,
    "MaxCompressHeight" DOUBLE PRECISION NULL,
    "DefSpringRate" DOUBLE PRECISION NULL,
    "MinSpringRate" DOUBLE PRECISION NULL,
    "MaxSpringRate" DOUBLE PRECISION NULL,
    "DefDampenBumpRate" DOUBLE PRECISION NULL,
    "MinDampenBumpRate" DOUBLE PRECISION NULL,
    "MaxDampenBumpRate" DOUBLE PRECISION NULL,
    "MinDampenBumpRateHighVelocity" DOUBLE PRECISION NULL,
    "MaxDampenBumpRateHighVelocity" DOUBLE PRECISION NULL,
    "DampenBumpHighVelocityThreshold" DOUBLE PRECISION NULL,
    "MinDampenBumpRateSuperHighVelocity" DOUBLE PRECISION NULL,
    "MaxDampenBumpRateSuperHighVelocity" DOUBLE PRECISION NULL,
    "DampenBumpSuperHighVelocityThreshold" DOUBLE PRECISION NULL,
    "DefDampenReboundRate" DOUBLE PRECISION NULL,
    "MinDampenReboundRate" DOUBLE PRECISION NULL,
    "MaxDampenReboundRate" DOUBLE PRECISION NULL,
    "MinDampenReboundRateHighVelocity" DOUBLE PRECISION NULL,
    "MaxDampenReboundRateHighVelocity" DOUBLE PRECISION NULL,
    "DampenReboundHighVelocityThreshold" DOUBLE PRECISION NULL,
    "MinDampenReboundRateSuperHighVelocity" DOUBLE PRECISION NULL,
    "MaxDampenReboundRateSuperHighVelocity" DOUBLE PRECISION NULL,
    "DampenReboundSuperHighVelocityThreshold" DOUBLE PRECISION NULL,
    "StaticToe" DOUBLE PRECISION NULL,
    "StaticCamber" DOUBLE PRECISION NULL,
    "Caster" DOUBLE PRECISION NULL,
    "MaxStretchDeltaFromRideHeight" DOUBLE PRECISION NULL,
    "BumpStopLength" DOUBLE PRECISION NULL,
    "BumpStopSpringK" DOUBLE PRECISION NULL,
    "BumpStopSpringKMax" DOUBLE PRECISION NULL,
    "BumpStopBumpD" DOUBLE PRECISION NULL,
    "BumpStopBumpDMax" DOUBLE PRECISION NULL,
    "BumpStopReboundD" DOUBLE PRECISION NULL,
    "BumpStopReboundDMax" DOUBLE PRECISION NULL,
    "BumpStopPowerK" DOUBLE PRECISION NULL,
    "BumpStopPowerBump" DOUBLE PRECISION NULL,
    "BumpStopPowerReb" DOUBLE PRECISION NULL,
    "BumpStopGForceClamp" DOUBLE PRECISION NULL,
    "RollCentreHeight" DOUBLE PRECISION NULL,
    "AntiGeometryPercent" DOUBLE PRECISION NULL,
    "UseBlowOffDamper" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_TireCompound" (
    "TireCompoundID" INTEGER NOT NULL PRIMARY KEY,
    "DisplayName" TEXT NULL,
    "TorqueFreeLatFrictionScale" DOUBLE PRECISION NULL,
    "TorqueFreeLatFrictionScale_Offroad" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleBrake" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleBrake_Offroad" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccel0" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccel0_Offroad" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccel1" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccel1_Offroad" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccelSpeed0" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccelSpeed0_Offroad" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccelSpeed1" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccelSpeed1_Offroad" DOUBLE PRECISION NULL,
    "TorqueFreeLatFrictionScale_Snow" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleBrake_Snow" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccel0_Snow" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccel1_Snow" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccelSpeed0_Snow" DOUBLE PRECISION NULL,
    "TorqueFreeLongFrictionScaleAccelSpeed1_Snow" DOUBLE PRECISION NULL,
    "WetFrictionModFrictionScale" DOUBLE PRECISION NULL,
    "WetFrictionModSlipScale" DOUBLE PRECISION NULL,
    "MomentInertia" DOUBLE PRECISION NULL,
    "WidthAffectFrictionWidth0" DOUBLE PRECISION NULL,
    "WidthAffectFrictionWidth1" DOUBLE PRECISION NULL,
    "WidthAffectFrictionWidth2" DOUBLE PRECISION NULL,
    "WidthAffectFrictionScale0" DOUBLE PRECISION NULL,
    "WidthAffectFrictionScale1" DOUBLE PRECISION NULL,
    "WidthAffectFrictionScale2" DOUBLE PRECISION NULL,
    "WidthAffectLoadWidth0" DOUBLE PRECISION NULL,
    "WidthAffectLoadWidth1" DOUBLE PRECISION NULL,
    "WidthAffectLoadWidth2" DOUBLE PRECISION NULL,
    "WidthAffectLoadScale0" DOUBLE PRECISION NULL,
    "WidthAffectLoadScale1" DOUBLE PRECISION NULL,
    "WidthAffectLoadScale2" DOUBLE PRECISION NULL,
    "DiameterAffectFrictionDiameter0" DOUBLE PRECISION NULL,
    "DiameterAffectFrictionDiameter1" DOUBLE PRECISION NULL,
    "DiameterAffectFrictionDiameter2" DOUBLE PRECISION NULL,
    "DiameterAffectFrictionScale0" DOUBLE PRECISION NULL,
    "DiameterAffectFrictionScale1" DOUBLE PRECISION NULL,
    "DiameterAffectFrictionScale2" DOUBLE PRECISION NULL,
    "SurfaceDragNormalisedLoadCap" DOUBLE PRECISION NULL,
    "AirTempDiffHeatTransfer" DOUBLE PRECISION NULL,
    "AirTempDiffHeatTransferOverheated" DOUBLE PRECISION NULL,
    "OverheatedTemp" DOUBLE PRECISION NULL,
    "AirSpeedToDoubleHeatTransfer" DOUBLE PRECISION NULL,
    "RollResistanceHeatTransfer" DOUBLE PRECISION NULL,
    "FrictionHeatTransfer" DOUBLE PRECISION NULL,
    "FrictionWear" DOUBLE PRECISION NULL,
    "RelTireSpeedToDoubleHeatTransfer" DOUBLE PRECISION NULL,
    "LoadToDoubleHeatTransfer" DOUBLE PRECISION NULL,
    "HeatSlipMagToSlipPercentIn0" DOUBLE PRECISION NULL,
    "HeatSlipMagToSlipPercentOut0" DOUBLE PRECISION NULL,
    "HeatSlipMagToSlipPercentIn1" DOUBLE PRECISION NULL,
    "HeatSlipMagToSlipPercentOut1" DOUBLE PRECISION NULL,
    "HeatSlipMagToSlipPercentIn2" DOUBLE PRECISION NULL,
    "HeatSlipMagToSlipPercentOut2" DOUBLE PRECISION NULL,
    "PressureChangeSpeed" DOUBLE PRECISION NULL,
    "SlidingFrictionHeatTransfer" DOUBLE PRECISION NULL,
    "SlidingOffsetCooling" DOUBLE PRECISION NULL,
    "SlidingOffsetOverheatedTemp" DOUBLE PRECISION NULL,
    "SlidingOffsetCoolingOverheated" DOUBLE PRECISION NULL,
    "SlidingSlipIn0" DOUBLE PRECISION NULL,
    "SlidingSlipOut0" DOUBLE PRECISION NULL,
    "SlidingSlipIn1" DOUBLE PRECISION NULL,
    "SlidingSlipOut1" DOUBLE PRECISION NULL,
    "SlidingOffsetAddToTemp" DOUBLE PRECISION NULL,
    "SlidingOffsetAddToTempClamp" DOUBLE PRECISION NULL,
    "CamberAffectOutsideHeatIn" DOUBLE PRECISION NULL,
    "CamberAffectOutsideHeatOut" DOUBLE PRECISION NULL,
    "HUDTemps0" DOUBLE PRECISION NULL,
    "HUDTemps1" DOUBLE PRECISION NULL,
    "HUDTemps2" DOUBLE PRECISION NULL,
    "HUDTemps3" DOUBLE PRECISION NULL,
    "FrictionMultiCurveLateralID" INTEGER NULL,
    "FrictionMultiCurveLateralID_Offroad" INTEGER NULL,
    "FrictionMultiCurveLongitudinalAccelID" INTEGER NULL,
    "FrictionMultiCurveLongitudinalAccelID_Offroad" INTEGER NULL,
    "FrictionMultiCurveLongitudinalBrakeID" INTEGER NULL,
    "FrictionMultiCurveLongitudinalBrakeID_Offroad" INTEGER NULL,
    "AffectCurveTempAffectFrictionID" INTEGER NULL,
    "AffectCurveTempAffectWearID" INTEGER NULL,
    "AffectCurvePressureAffectFrictionID" INTEGER NULL,
    "AffectCurvePressureAffectFrictionID_Offroad" INTEGER NULL,
    "AffectCurvePressureAffectWearID" INTEGER NULL,
    "AffectCurveStartPressureAffectPeakSASRID" INTEGER NULL,
    "AffectCurveCamberAffectLatFrictionID" INTEGER NULL,
    "AffectCurveCamberAffectLongFrictionID" INTEGER NULL,
    "AffectCurveWearAffectFrictionID" INTEGER NULL,
    "AffectCurveSpeedAffectFrictionID" INTEGER NULL,
    "FrictionMultiCurveLateralID_Snow" INTEGER NULL,
    "FrictionMultiCurveLongitudinalAccelID_Snow" INTEGER NULL,
    "FrictionMultiCurveLongitudinalBrakeID_Snow" INTEGER NULL,
    "AffectCurvePressureAffectFrictionID_Snow" INTEGER NULL,
    "CompoundStiffness" DOUBLE PRECISION NULL,
    "Asphalt_PneumaticTrail_Peak" DOUBLE PRECISION NULL,
    "Offroad_PneumaticTrail_Peak" DOUBLE PRECISION NULL,
    "Snow_PneumaticTrail_Peak" DOUBLE PRECISION NULL,
    "LatStiffnessForPneumaticScrub" DOUBLE PRECISION NULL,
    "LightestNormLoadForPneumaticTrailCurve" DOUBLE PRECISION NULL,
    "HeaviestNormLoadForPneumaticTrailCurve" DOUBLE PRECISION NULL,
    "AffectCurveNormSlipAngleAffectPneumaticTrailAtLightestLoadID" INTEGER NULL,
    "AffectCurveNormSlipAngleAffectPneumaticTrailAtHeaviestLoadID" INTEGER NULL,
    "IsOffroad" INTEGER NULL,
    "CarcassSpring" DOUBLE PRECISION NULL,
    "TireCompression" DOUBLE PRECISION NULL,
    "CarcassBumpD" DOUBLE PRECISION NULL,
    "CarcassReboundD" DOUBLE PRECISION NULL,
    "AirSpring" DOUBLE PRECISION NULL,
    "MinSpringKMultiplier" DOUBLE PRECISION NULL,
    "MaxSpringKMultiplier" DOUBLE PRECISION NULL,
    "PowerSpringK" DOUBLE PRECISION NULL,
    "UseTyreSpringProgressive" INTEGER NULL,
    "TireRollResistance" DOUBLE PRECISION NULL,
    "DefaultPressure" DOUBLE PRECISION NULL,
    "PressureIncreaseWithMassScaler" DOUBLE PRECISION NULL,
    "DownforceMult0" DOUBLE PRECISION NULL,
    "DownforceMult1" DOUBLE PRECISION NULL,
    "DownforceSpeed0" DOUBLE PRECISION NULL,
    "DownforceSpeed1" DOUBLE PRECISION NULL,
    "WetOffroadFrictionScale" DOUBLE PRECISION NULL,
    "WetOffroadSlipScale" DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_TorqueCurve" (
    "TorqueCurveID" INTEGER NOT NULL PRIMARY KEY,
    "TorqueScale" DOUBLE PRECISION NULL,
    "NumTorqueValues" INTEGER NULL,
    "v0" DOUBLE PRECISION NULL,
    "v1" DOUBLE PRECISION NULL,
    "v2" DOUBLE PRECISION NULL,
    "v3" DOUBLE PRECISION NULL,
    "v4" DOUBLE PRECISION NULL,
    "v5" DOUBLE PRECISION NULL,
    "v6" DOUBLE PRECISION NULL,
    "v7" DOUBLE PRECISION NULL,
    "v8" DOUBLE PRECISION NULL,
    "v9" DOUBLE PRECISION NULL,
    "v10" DOUBLE PRECISION NULL,
    "v11" DOUBLE PRECISION NULL,
    "v12" DOUBLE PRECISION NULL,
    "v13" DOUBLE PRECISION NULL,
    "v14" DOUBLE PRECISION NULL,
    "v15" DOUBLE PRECISION NULL,
    "v16" DOUBLE PRECISION NULL,
    "v17" DOUBLE PRECISION NULL,
    "v18" DOUBLE PRECISION NULL,
    "v19" DOUBLE PRECISION NULL,
    "v20" DOUBLE PRECISION NULL,
    "v21" DOUBLE PRECISION NULL,
    "v22" DOUBLE PRECISION NULL,
    "v23" DOUBLE PRECISION NULL,
    "v24" DOUBLE PRECISION NULL,
    "v25" DOUBLE PRECISION NULL,
    "v26" DOUBLE PRECISION NULL,
    "v27" DOUBLE PRECISION NULL,
    "v28" DOUBLE PRECISION NULL,
    "v29" DOUBLE PRECISION NULL,
    "v30" DOUBLE PRECISION NULL,
    "v31" DOUBLE PRECISION NULL,
    "v32" DOUBLE PRECISION NULL,
    "v33" DOUBLE PRECISION NULL,
    "v34" DOUBLE PRECISION NULL,
    "v35" DOUBLE PRECISION NULL,
    "v36" DOUBLE PRECISION NULL,
    "v37" DOUBLE PRECISION NULL,
    "v38" DOUBLE PRECISION NULL,
    "v39" DOUBLE PRECISION NULL,
    "v40" DOUBLE PRECISION NULL,
    "v41" DOUBLE PRECISION NULL,
    "v42" DOUBLE PRECISION NULL,
    "v43" DOUBLE PRECISION NULL,
    "v44" DOUBLE PRECISION NULL,
    "v45" DOUBLE PRECISION NULL,
    "v46" DOUBLE PRECISION NULL,
    "v47" DOUBLE PRECISION NULL,
    "v48" DOUBLE PRECISION NULL,
    "v49" DOUBLE PRECISION NULL,
    "v50" DOUBLE PRECISION NULL,
    "v51" DOUBLE PRECISION NULL,
    "v52" DOUBLE PRECISION NULL,
    "v53" DOUBLE PRECISION NULL,
    "v54" DOUBLE PRECISION NULL,
    "v55" DOUBLE PRECISION NULL,
    "v56" DOUBLE PRECISION NULL,
    "v57" DOUBLE PRECISION NULL,
    "v58" DOUBLE PRECISION NULL,
    "v59" DOUBLE PRECISION NULL,
    "v60" DOUBLE PRECISION NULL,
    "v61" DOUBLE PRECISION NULL,
    "v62" DOUBLE PRECISION NULL,
    "v63" DOUBLE PRECISION NULL,
    "v64" DOUBLE PRECISION NULL,
    "v65" DOUBLE PRECISION NULL,
    "v66" DOUBLE PRECISION NULL,
    "v67" DOUBLE PRECISION NULL,
    "v68" DOUBLE PRECISION NULL,
    "v69" DOUBLE PRECISION NULL,
    "v70" DOUBLE PRECISION NULL,
    "v71" DOUBLE PRECISION NULL,
    "v72" DOUBLE PRECISION NULL,
    "v73" DOUBLE PRECISION NULL,
    "v74" DOUBLE PRECISION NULL,
    "v75" DOUBLE PRECISION NULL,
    "v76" DOUBLE PRECISION NULL,
    "v77" DOUBLE PRECISION NULL,
    "v78" DOUBLE PRECISION NULL,
    "v79" DOUBLE PRECISION NULL,
    "v80" DOUBLE PRECISION NULL,
    "v81" DOUBLE PRECISION NULL,
    "v82" DOUBLE PRECISION NULL,
    "v83" DOUBLE PRECISION NULL,
    "v84" DOUBLE PRECISION NULL,
    "v85" DOUBLE PRECISION NULL,
    "v86" DOUBLE PRECISION NULL,
    "v87" DOUBLE PRECISION NULL,
    "v88" DOUBLE PRECISION NULL,
    "v89" DOUBLE PRECISION NULL,
    "v90" DOUBLE PRECISION NULL,
    "v91" DOUBLE PRECISION NULL,
    "v92" DOUBLE PRECISION NULL,
    "v93" DOUBLE PRECISION NULL,
    "v94" DOUBLE PRECISION NULL,
    "v95" DOUBLE PRECISION NULL,
    "v96" DOUBLE PRECISION NULL,
    "v97" DOUBLE PRECISION NULL,
    "v98" DOUBLE PRECISION NULL,
    "v99" DOUBLE PRECISION NULL,
    "v100" DOUBLE PRECISION NULL,
    "v101" DOUBLE PRECISION NULL,
    "v102" DOUBLE PRECISION NULL,
    "v103" DOUBLE PRECISION NULL,
    "v104" DOUBLE PRECISION NULL,
    "v105" DOUBLE PRECISION NULL,
    "v106" DOUBLE PRECISION NULL,
    "v107" DOUBLE PRECISION NULL,
    "v108" DOUBLE PRECISION NULL,
    "v109" DOUBLE PRECISION NULL,
    "v110" DOUBLE PRECISION NULL,
    "v111" DOUBLE PRECISION NULL,
    "v112" DOUBLE PRECISION NULL,
    "v113" DOUBLE PRECISION NULL,
    "v114" DOUBLE PRECISION NULL,
    "v115" DOUBLE PRECISION NULL,
    "v116" DOUBLE PRECISION NULL,
    "v117" DOUBLE PRECISION NULL,
    "v118" DOUBLE PRECISION NULL,
    "v119" DOUBLE PRECISION NULL,
    "v120" DOUBLE PRECISION NULL,
    "v121" DOUBLE PRECISION NULL,
    "v122" DOUBLE PRECISION NULL,
    "v123" DOUBLE PRECISION NULL,
    "v124" DOUBLE PRECISION NULL,
    "v125" DOUBLE PRECISION NULL,
    "v126" DOUBLE PRECISION NULL,
    "v127" DOUBLE PRECISION NULL,
    "v128" DOUBLE PRECISION NULL,
    "v129" DOUBLE PRECISION NULL,
    "v130" DOUBLE PRECISION NULL,
    "v131" DOUBLE PRECISION NULL,
    "v132" DOUBLE PRECISION NULL,
    "v133" DOUBLE PRECISION NULL,
    "v134" DOUBLE PRECISION NULL,
    "v135" DOUBLE PRECISION NULL,
    "v136" DOUBLE PRECISION NULL,
    "v137" DOUBLE PRECISION NULL,
    "v138" DOUBLE PRECISION NULL,
    "v139" DOUBLE PRECISION NULL,
    "v140" DOUBLE PRECISION NULL,
    "v141" DOUBLE PRECISION NULL,
    "v142" DOUBLE PRECISION NULL,
    "v143" DOUBLE PRECISION NULL,
    "v144" DOUBLE PRECISION NULL,
    "v145" DOUBLE PRECISION NULL,
    "v146" DOUBLE PRECISION NULL,
    "v147" DOUBLE PRECISION NULL,
    "v148" DOUBLE PRECISION NULL,
    "v149" DOUBLE PRECISION NULL,
    "v150" DOUBLE PRECISION NULL,
    "v151" DOUBLE PRECISION NULL,
    "v152" DOUBLE PRECISION NULL,
    "v153" DOUBLE PRECISION NULL,
    "v154" DOUBLE PRECISION NULL,
    "v155" DOUBLE PRECISION NULL,
    "v156" DOUBLE PRECISION NULL,
    "v157" DOUBLE PRECISION NULL,
    "v158" DOUBLE PRECISION NULL,
    "v159" DOUBLE PRECISION NULL,
    "v160" DOUBLE PRECISION NULL,
    "v161" DOUBLE PRECISION NULL,
    "v162" DOUBLE PRECISION NULL,
    "v163" DOUBLE PRECISION NULL,
    "v164" DOUBLE PRECISION NULL,
    "v165" DOUBLE PRECISION NULL,
    "v166" DOUBLE PRECISION NULL,
    "v167" DOUBLE PRECISION NULL,
    "v168" DOUBLE PRECISION NULL,
    "v169" DOUBLE PRECISION NULL,
    "v170" DOUBLE PRECISION NULL,
    "v171" DOUBLE PRECISION NULL,
    "v172" DOUBLE PRECISION NULL,
    "v173" DOUBLE PRECISION NULL,
    "v174" DOUBLE PRECISION NULL,
    "v175" DOUBLE PRECISION NULL,
    "v176" DOUBLE PRECISION NULL,
    "v177" DOUBLE PRECISION NULL,
    "v178" DOUBLE PRECISION NULL,
    "v179" DOUBLE PRECISION NULL,
    "v180" DOUBLE PRECISION NULL,
    "v181" DOUBLE PRECISION NULL,
    "v182" DOUBLE PRECISION NULL,
    "v183" DOUBLE PRECISION NULL,
    "v184" DOUBLE PRECISION NULL,
    "v185" DOUBLE PRECISION NULL,
    "v186" DOUBLE PRECISION NULL,
    "v187" DOUBLE PRECISION NULL,
    "v188" DOUBLE PRECISION NULL,
    "v189" DOUBLE PRECISION NULL,
    "v190" DOUBLE PRECISION NULL,
    "v191" DOUBLE PRECISION NULL,
    "v192" DOUBLE PRECISION NULL,
    "v193" DOUBLE PRECISION NULL,
    "v194" DOUBLE PRECISION NULL,
    "v195" DOUBLE PRECISION NULL,
    "v196" DOUBLE PRECISION NULL,
    "v197" DOUBLE PRECISION NULL,
    "v198" DOUBLE PRECISION NULL,
    "v199" DOUBLE PRECISION NULL,
    "v200" DOUBLE PRECISION NULL,
    "v201" DOUBLE PRECISION NULL,
    "v202" DOUBLE PRECISION NULL,
    "v203" DOUBLE PRECISION NULL,
    "v204" DOUBLE PRECISION NULL,
    "v205" DOUBLE PRECISION NULL,
    "v206" DOUBLE PRECISION NULL,
    "v207" DOUBLE PRECISION NULL,
    "v208" DOUBLE PRECISION NULL,
    "v209" DOUBLE PRECISION NULL,
    "v210" DOUBLE PRECISION NULL,
    "v211" DOUBLE PRECISION NULL,
    "v212" DOUBLE PRECISION NULL,
    "v213" DOUBLE PRECISION NULL,
    "v214" DOUBLE PRECISION NULL,
    "v215" DOUBLE PRECISION NULL,
    "v216" DOUBLE PRECISION NULL,
    "v217" DOUBLE PRECISION NULL,
    "v218" DOUBLE PRECISION NULL,
    "v219" DOUBLE PRECISION NULL,
    "v220" DOUBLE PRECISION NULL,
    "v221" DOUBLE PRECISION NULL,
    "v222" DOUBLE PRECISION NULL,
    "v223" DOUBLE PRECISION NULL,
    "v224" DOUBLE PRECISION NULL,
    "v225" DOUBLE PRECISION NULL,
    "v226" DOUBLE PRECISION NULL,
    "v227" DOUBLE PRECISION NULL,
    "v228" DOUBLE PRECISION NULL,
    "v229" DOUBLE PRECISION NULL,
    "v230" DOUBLE PRECISION NULL,
    "v231" DOUBLE PRECISION NULL,
    "v232" DOUBLE PRECISION NULL,
    "v233" DOUBLE PRECISION NULL,
    "v234" DOUBLE PRECISION NULL,
    "v235" DOUBLE PRECISION NULL,
    "v236" DOUBLE PRECISION NULL,
    "v237" DOUBLE PRECISION NULL,
    "v238" DOUBLE PRECISION NULL,
    "v239" DOUBLE PRECISION NULL,
    "v240" DOUBLE PRECISION NULL,
    "v241" DOUBLE PRECISION NULL,
    "v242" DOUBLE PRECISION NULL,
    "v243" DOUBLE PRECISION NULL,
    "v244" DOUBLE PRECISION NULL,
    "v245" DOUBLE PRECISION NULL,
    "ZeroThrottleTorqueScale" DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeAntiSwayFront" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "AntiSwayPhysicsID" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeAntiSwayRear" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "AntiSwayPhysicsID" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeBrakes" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "FrontBrakeSize" INTEGER NULL,
    "FrontBrakeSizeMM" DOUBLE PRECISION NULL,
    "FrontBrakeRotorThicknessMM" DOUBLE PRECISION NULL,
    "FrontBrakeDrumDepthMM" DOUBLE PRECISION NULL,
    "FrontBrakeNonSpinningMass" DOUBLE PRECISION NULL,
    "FrontBrakeTypeID" INTEGER NULL,
    "FrontCaliperPistons" INTEGER NULL,
    "RearBrakeSize" INTEGER NULL,
    "RearBrakeSizeMM" DOUBLE PRECISION NULL,
    "RearBrakeRotorThicknessMM" DOUBLE PRECISION NULL,
    "RearBrakeDrumDepthMM" DOUBLE PRECISION NULL,
    "RearBrakeNonSpinningMass" DOUBLE PRECISION NULL,
    "RearBrakeTypeID" INTEGER NULL,
    "RearCaliperPistons" INTEGER NULL,
    "GameFrictionScaleBraking" DOUBLE PRECISION NULL,
    "BrakeTorqueSlider" DOUBLE PRECISION NULL,
    "BrakeBiasSlider" DOUBLE PRECISION NULL,
    "BiasHandbrake" DOUBLE PRECISION NULL,
    "ReleasePointABS" DOUBLE PRECISION NULL,
    "FrontBrakeTorqueClamp" DOUBLE PRECISION NULL,
    "RearBrakeTorqueClamp" DOUBLE PRECISION NULL,
    "DamageModDefID" INTEGER NULL,
    "RequiresGraphics" INTEGER NULL,
    "BrakesProfileID" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBody" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "CarBodyID" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyChassisStiffness" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarbodyId" INTEGER NULL,
    "Level" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "CMHeightDiff" DOUBLE PRECISION NULL,
    "IsStock" INTEGER NULL,
    "FrontLatFrictionScale" DOUBLE PRECISION NULL,
    "RearLatFrictionScale" DOUBLE PRECISION NULL,
    "FrontLongFrictionScale" DOUBLE PRECISION NULL,
    "RearLongFrictionScale" DOUBLE PRECISION NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyFrontBumper" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "Sequence" INTEGER NULL,
    "ManufacturerId" INTEGER NULL,
    "PartsStringId" TEXT NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "AeroPhysicsID" INTEGER NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyHood" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "Sequence" INTEGER NULL,
    "ManufacturerId" INTEGER NULL,
    "PartsStringId" TEXT NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyRearBumper" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "Sequence" INTEGER NULL,
    "ManufacturerId" INTEGER NULL,
    "PartsStringId" TEXT NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "BodyAeroForwardDownforceFront" DOUBLE PRECISION NULL,
    "BodyAeroForwardDownforceRear" DOUBLE PRECISION NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodySideSkirt" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "Sequence" INTEGER NULL,
    "ManufacturerId" INTEGER NULL,
    "PartsStringId" TEXT NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyTireAspectRatioFront" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyId" INTEGER NULL,
    "FrontTireAspectRatioOffset" DOUBLE PRECISION NULL,
    "IsStock" INTEGER NULL,
    "Level" INTEGER NULL,
    "Price" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyTireAspectRatioRear" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyId" INTEGER NULL,
    "RearTireAspectRatioOffset" DOUBLE PRECISION NULL,
    "IsStock" INTEGER NULL,
    "Level" INTEGER NULL,
    "Price" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyTireWidthFront" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyId" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "FrontTireWidth" INTEGER NULL,
    "Price" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyTireWidthRear" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyId" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "RearTireWidth" INTEGER NULL,
    "Price" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyTrackSpacingFront" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyId" INTEGER NULL,
    "Spacing" DOUBLE PRECISION NULL,
    "IsStock" INTEGER NULL,
    "Level" INTEGER NULL,
    "Price" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyTrackSpacingRear" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyId" INTEGER NULL,
    "Spacing" DOUBLE PRECISION NULL,
    "IsStock" INTEGER NULL,
    "Level" INTEGER NULL,
    "Price" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeCarBodyWeight" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "CarBodyId" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "Mass" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "InitialMass" DOUBLE PRECISION NULL,
    "CMHeight" DOUBLE PRECISION NULL,
    "CMBackFront" DOUBLE PRECISION NULL,
    "CMLeftRight" DOUBLE PRECISION NULL,
    "BlockDimX" DOUBLE PRECISION NULL,
    "BlockDimY" DOUBLE PRECISION NULL,
    "BlockDimZ" DOUBLE PRECISION NULL,
    "RequiresGraphics" INTEGER NULL,
    "YawOverride" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeDrivetrain" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "DrivetrainID" INTEGER NULL,
    "PowertrainId" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "Level" INTEGER NULL,
    "ManufacturerId" INTEGER NULL,
    "Price" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeDrivetrainClutch" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "DrivetrainID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "ClutchFriction" DOUBLE PRECISION NULL,
    "ClutchInTime" DOUBLE PRECISION NULL,
    "ClutchOutTime" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeDrivetrainDifferential" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "DrivetrainID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "FrontLimitedSlipTorqueAccel" DOUBLE PRECISION NULL,
    "FrontLimitedSlipTorqueDecel" DOUBLE PRECISION NULL,
    "FrontLimitedSlipRelVelClamp" DOUBLE PRECISION NULL,
    "FrontLimitedSlipAccelDefInputTorque" DOUBLE PRECISION NULL,
    "RearLimitedSlipTorqueAccel" DOUBLE PRECISION NULL,
    "RearLimitedSlipTorqueDecel" DOUBLE PRECISION NULL,
    "RearLimitedSlipRelVelClamp" DOUBLE PRECISION NULL,
    "RearLimitedSlipAccelDefInputTorque" DOUBLE PRECISION NULL,
    "CenterLimitedSlipTorqueAccel" DOUBLE PRECISION NULL,
    "CenterLimitedSlipTorqueDecel" DOUBLE PRECISION NULL,
    "CenterLimitedSlipRelVelClamp" DOUBLE PRECISION NULL,
    "CenterLimitedSlipAccelDefInputTorque" DOUBLE PRECISION NULL,
    "RearToqueSplit" DOUBLE PRECISION NULL,
    "TCProfileID" INTEGER NULL,
    "DifferentialProfileID" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeDrivetrainDriveline" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "DrivetrainId" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "MomentInertia" DOUBLE PRECISION NULL,
    "OneOverSpringConstant" DOUBLE PRECISION NULL,
    "MultipleOfEngineTorqueForSpring" DOUBLE PRECISION NULL,
    "FlexMaxAngle" DOUBLE PRECISION NULL,
    "FlexSpringMin" DOUBLE PRECISION NULL,
    "FlexSpringMax" DOUBLE PRECISION NULL,
    "FlexDamperMin" DOUBLE PRECISION NULL,
    "FlexDamperMax" DOUBLE PRECISION NULL,
    "FlexDamperMinOffroad" DOUBLE PRECISION NULL,
    "FlexDamperMaxOffroad" DOUBLE PRECISION NULL,
    "FlexSpringMinWheelTorque" DOUBLE PRECISION NULL,
    "FlexSpringMaxWheelTorque" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeDrivetrainTransmission" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "DrivetrainID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "MomentInertia" DOUBLE PRECISION NULL,
    "GearShiftTime" DOUBLE PRECISION NULL,
    "RequiresClutchWhenShifting" INTEGER NULL,
    "FinalDriveRatio" DOUBLE PRECISION NULL,
    "NumGears" INTEGER NULL,
    "GearRatio0" DOUBLE PRECISION NULL,
    "GearRatio1" DOUBLE PRECISION NULL,
    "GearRatio2" DOUBLE PRECISION NULL,
    "GearRatio3" DOUBLE PRECISION NULL,
    "GearRatio4" DOUBLE PRECISION NULL,
    "GearRatio5" DOUBLE PRECISION NULL,
    "GearRatio6" DOUBLE PRECISION NULL,
    "GearRatio7" DOUBLE PRECISION NULL,
    "GearRatio8" DOUBLE PRECISION NULL,
    "CVTShiftTime" DOUBLE PRECISION NULL,
    "GearRatio9" DOUBLE PRECISION NULL,
    "GearRatio10" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngine" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "EngineID" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "Price" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineCSC" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "ZeroRPMScale" DOUBLE PRECISION NULL,
    "RedlineRPMScale" DOUBLE PRECISION NULL,
    "RobScale" DOUBLE PRECISION NULL,
    "TorqueDropOffRPM0" DOUBLE PRECISION NULL,
    "TorqueDropOffRPM1" DOUBLE PRECISION NULL,
    "TorqueDropOffScale0" DOUBLE PRECISION NULL,
    "TorqueDropOffScale1" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineCamshaft" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "RedlineRPM" DOUBLE PRECISION NULL,
    "StallRPM" DOUBLE PRECISION NULL,
    "StartRPM" DOUBLE PRECISION NULL,
    "RedlineWearSpeed" DOUBLE PRECISION NULL,
    "TorqueCurveMaxRPM" DOUBLE PRECISION NULL,
    "NumRPMEntriesArray" INTEGER NULL,
    "TorqueCurveFullThrottleID" INTEGER NULL,
    "CutThrottleRPM" INTEGER NULL,
    "CutThrottleTime" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineDSC" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "ZeroRPMScale" DOUBLE PRECISION NULL,
    "RedlineRPMScale" DOUBLE PRECISION NULL,
    "RobScale" DOUBLE PRECISION NULL,
    "TorqueDropOffRPM0" DOUBLE PRECISION NULL,
    "TorqueDropOffRPM1" DOUBLE PRECISION NULL,
    "TorqueDropOffScale0" DOUBLE PRECISION NULL,
    "TorqueDropOffScale1" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineDisplacement" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "Disp" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineExhaust" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineFlywheel" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerId" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "MomentInertia" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineFuelSystem" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineIgnition" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineIntake" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineIntercooler" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "PartsStringID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "MaxScaleScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineManifold" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineOilCooling" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEnginePistonsCompression" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineRestrictorPlate" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineTurboSingle" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "MomentInertia" DOUBLE PRECISION NULL,
    "OffThrottleMomentInertia" DOUBLE PRECISION NULL,
    "MaxScale" DOUBLE PRECISION NULL,
    "PowerMaxScale" DOUBLE PRECISION NULL,
    "MinScale" DOUBLE PRECISION NULL,
    "PowerMinScale" DOUBLE PRECISION NULL,
    "RobScale" DOUBLE PRECISION NULL,
    "TorqueDropOffRPM0" DOUBLE PRECISION NULL,
    "TorqueDropOffRPM1" DOUBLE PRECISION NULL,
    "TorqueDropOffScale0" DOUBLE PRECISION NULL,
    "TorqueDropOffScale1" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineTurboTwin" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "MomentInertia" DOUBLE PRECISION NULL,
    "OffThrottleMomentInertia" DOUBLE PRECISION NULL,
    "MaxScale" DOUBLE PRECISION NULL,
    "PowerMaxScale" DOUBLE PRECISION NULL,
    "MinScale" DOUBLE PRECISION NULL,
    "PowerMinScale" DOUBLE PRECISION NULL,
    "RobScale" DOUBLE PRECISION NULL,
    "TorqueDropOffRPM0" DOUBLE PRECISION NULL,
    "TorqueDropOffRPM1" DOUBLE PRECISION NULL,
    "TorqueDropOffScale0" DOUBLE PRECISION NULL,
    "TorqueDropOffScale1" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeEngineValves" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "EngineID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeMotor" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "MotorID" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "Price" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeMotorParts" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "MotorID" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "WeightDistDiff" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "TorqueScale" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeRearWing" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "Sequence" INTEGER NULL,
    "ManufacturerId" INTEGER NULL,
    "PartsStringId" TEXT NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "AeroPhysicsID" INTEGER NULL,
    "RequiresGraphics" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeRimSizeFront" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "FrontWheelDiameter" INTEGER NULL,
    "Price" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "RequiresGraphics" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeRimSizeRear" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "RearWheelDiameter" INTEGER NULL,
    "Price" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "RequiresGraphics" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeSpringDamper" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "Price" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "SuspensionDamageModDefID" INTEGER NULL,
    "TiresDamageModDefID" INTEGER NULL,
    "FrontSpringDamperPhysicsID" INTEGER NULL,
    "RearSpringDamperPhysicsID" INTEGER NULL,
    "SteerMaxAngle" DOUBLE PRECISION NULL,
    "SteerMaxAngleFiltered" DOUBLE PRECISION NULL,
    "SteeringSettingsProfileID" INTEGER NULL,
    "RearSteeringSettingsID" INTEGER NULL,
    "FrontThirdSpringID" INTEGER NULL,
    "RearThirdSpringID" INTEGER NULL,
    "PreloadAndDroopDamperID" INTEGER NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_UpgradeTireCompound" (
    "Id" INTEGER NOT NULL PRIMARY KEY,
    "Ordinal" INTEGER NULL,
    "Level" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "TireCompoundID" INTEGER NULL,
    "ManufacturerID" INTEGER NULL,
    "Price" INTEGER NULL,
    "MassDiff" DOUBLE PRECISION NULL,
    "DragScale" DOUBLE PRECISION NULL,
    "WindInstabilityScale" DOUBLE PRECISION NULL,
    "RequiresGraphics" INTEGER NULL,
    "TireModelName" TEXT NULL,
    "WetTireModelName" TEXT NULL,
    "FrontTirePressure" DOUBLE PRECISION NULL,
    "RearTirePressure" DOUBLE PRECISION NULL,
    "FrontTrackSpacerOffset" DOUBLE PRECISION NULL,
    "RearTrackSpacerOffset" DOUBLE PRECISION NULL,
    "releaseOrder" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."List_Wheels" (
    "ID" INTEGER NOT NULL PRIMARY KEY,
    "MediaName" TEXT NULL,
    "DisplayName" TEXT NULL,
    "PartManufacturerID" INTEGER NULL,
    "Mass" DOUBLE PRECISION NULL,
    "MassLevel" INTEGER NULL,
    "Price" INTEGER NULL,
    "IsStock" INTEGER NULL,
    "Type" TEXT NULL,
    "Lip" INTEGER NULL,
    "CenterCap" INTEGER NULL,
    "Logo" INTEGER NULL,
    "ActualColor" TEXT NULL,
    "WheelColor" TEXT NULL,
    "RGB" INTEGER NULL,
    "BrakeDrawOffset" DOUBLE PRECISION NULL,
    "IconPath" TEXT NULL,
    "releaseOrder" INTEGER NULL
);

-- Auxiliary fh6-tuner-main JSON Mirror Tables
CREATE TABLE IF NOT EXISTS raw_sqlite."Tuner_CarNames" (
    media_name    TEXT NOT NULL PRIMARY KEY,
    display_name  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."Tuner_CarBuckets" (
    id           INTEGER NOT NULL PRIMARY KEY,
    hash         TEXT NOT NULL,
    name         TEXT NOT NULL,
    wheelbase    DOUBLE PRECISION NOT NULL,
    front_track  DOUBLE PRECISION NOT NULL,
    rear_track   DOUBLE PRECISION NOT NULL,
    hidden       BOOLEAN NOT NULL
);

CREATE TABLE IF NOT EXISTS raw_sqlite."Tuner_CarBucketMap" (
    car_id        INTEGER NOT NULL PRIMARY KEY,
    bucket_names  TEXT[] NOT NULL
);

-- Explicit Indexes on raw_sqlite
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_car_make_id ON raw_sqlite."Data_Car" ("MakeID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_car_media_name ON raw_sqlite."Data_Car" ("MediaName");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_car_powertrain_id ON raw_sqlite."Data_Car" ("PowertrainID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_car_stock_wheel_id ON raw_sqlite."Data_Car" ("StockWheelID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_car_drive_type_id ON raw_sqlite."Data_Car" ("DriveTypeID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_car_country_id ON raw_sqlite."Data_Car" ("CountryID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_drivetrain_drivetype_id ON raw_sqlite."Data_Drivetrain" ("DrivetypeID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_engine_media_name ON raw_sqlite."Data_Engine" ("MediaName");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_motor_media_name ON raw_sqlite."Data_Motor" ("MediaName");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_data_motor_torque_curve_full_throttle_id ON raw_sqlite."Data_Motor" ("TorqueCurveFullThrottleID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_aerophysics_ordinal ON raw_sqlite."List_AeroPhysics" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_antiswayphysics_ordinal ON raw_sqlite."List_AntiSwayPhysics" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_carmake_country_id ON raw_sqlite."List_CarMake" ("CountryID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_springdamperphysics_ordinal ON raw_sqlite."List_SpringDamperPhysics" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeantiswayfront_ordinal ON raw_sqlite."List_UpgradeAntiSwayFront" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeantiswayfront_anti_sway_physics_id ON raw_sqlite."List_UpgradeAntiSwayFront" ("AntiSwayPhysicsID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeantiswayrear_ordinal ON raw_sqlite."List_UpgradeAntiSwayRear" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeantiswayrear_anti_sway_physics_id ON raw_sqlite."List_UpgradeAntiSwayRear" ("AntiSwayPhysicsID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradebrakes_ordinal ON raw_sqlite."List_UpgradeBrakes" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbody_ordinal ON raw_sqlite."List_UpgradeCarBody" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbody_car_body_id ON raw_sqlite."List_UpgradeCarBody" ("CarBodyID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodychassisstiffness_car_body_id ON raw_sqlite."List_UpgradeCarBodyChassisStiffness" ("CarbodyId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodyfrontbumper_car_body_id ON raw_sqlite."List_UpgradeCarBodyFrontBumper" ("CarBodyID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodyfrontbumper_aero_physics_id ON raw_sqlite."List_UpgradeCarBodyFrontBumper" ("AeroPhysicsID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodyhood_car_body_id ON raw_sqlite."List_UpgradeCarBodyHood" ("CarBodyID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodyrearbumper_car_body_id ON raw_sqlite."List_UpgradeCarBodyRearBumper" ("CarBodyID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodysideskirt_car_body_id ON raw_sqlite."List_UpgradeCarBodySideSkirt" ("CarBodyID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodytireaspectratiofront_car_body ON raw_sqlite."List_UpgradeCarBodyTireAspectRatioFront" ("CarBodyId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodytireaspectratiorear_car_body ON raw_sqlite."List_UpgradeCarBodyTireAspectRatioRear" ("CarBodyId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodytirewidthfront_car_body_id ON raw_sqlite."List_UpgradeCarBodyTireWidthFront" ("CarBodyId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodytirewidthrear_car_body_id ON raw_sqlite."List_UpgradeCarBodyTireWidthRear" ("CarBodyId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodytrackspacingfront_car_body_id ON raw_sqlite."List_UpgradeCarBodyTrackSpacingFront" ("CarBodyId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodytrackspacingrear_car_body_id ON raw_sqlite."List_UpgradeCarBodyTrackSpacingRear" ("CarBodyId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradecarbodyweight_car_body_id ON raw_sqlite."List_UpgradeCarBodyWeight" ("CarBodyId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradedrivetrain_ordinal ON raw_sqlite."List_UpgradeDrivetrain" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradedrivetrain_drivetrain_id ON raw_sqlite."List_UpgradeDrivetrain" ("DrivetrainID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradedrivetrain_powertrain_id ON raw_sqlite."List_UpgradeDrivetrain" ("PowertrainId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradedrivetrainclutch_drivetrain_id ON raw_sqlite."List_UpgradeDrivetrainClutch" ("DrivetrainID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradedrivetraindifferential_drivetrain_id ON raw_sqlite."List_UpgradeDrivetrainDifferential" ("DrivetrainID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradedrivetraindriveline_drivetrain_id ON raw_sqlite."List_UpgradeDrivetrainDriveline" ("DrivetrainId");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradedrivetraintransmission_drivetrain_id ON raw_sqlite."List_UpgradeDrivetrainTransmission" ("DrivetrainID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengine_ordinal ON raw_sqlite."List_UpgradeEngine" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengine_engine_id ON raw_sqlite."List_UpgradeEngine" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginecsc_engine_id ON raw_sqlite."List_UpgradeEngineCSC" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginecamshaft_engine_id ON raw_sqlite."List_UpgradeEngineCamshaft" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginecamshaft_torque_curve_full_thr ON raw_sqlite."List_UpgradeEngineCamshaft" ("TorqueCurveFullThrottleID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginedsc_engine_id ON raw_sqlite."List_UpgradeEngineDSC" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginedisplacement_engine_id ON raw_sqlite."List_UpgradeEngineDisplacement" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengineexhaust_engine_id ON raw_sqlite."List_UpgradeEngineExhaust" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengineflywheel_engine_id ON raw_sqlite."List_UpgradeEngineFlywheel" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginefuelsystem_engine_id ON raw_sqlite."List_UpgradeEngineFuelSystem" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengineignition_engine_id ON raw_sqlite."List_UpgradeEngineIgnition" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengineintake_engine_id ON raw_sqlite."List_UpgradeEngineIntake" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengineintercooler_engine_id ON raw_sqlite."List_UpgradeEngineIntercooler" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginemanifold_engine_id ON raw_sqlite."List_UpgradeEngineManifold" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengineoilcooling_engine_id ON raw_sqlite."List_UpgradeEngineOilCooling" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginepistonscompression_engine_id ON raw_sqlite."List_UpgradeEnginePistonsCompression" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginerestrictorplate_engine_id ON raw_sqlite."List_UpgradeEngineRestrictorPlate" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengineturbosingle_engine_id ON raw_sqlite."List_UpgradeEngineTurboSingle" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeengineturbotwin_engine_id ON raw_sqlite."List_UpgradeEngineTurboTwin" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradeenginevalves_engine_id ON raw_sqlite."List_UpgradeEngineValves" ("EngineID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgrademotor_ordinal ON raw_sqlite."List_UpgradeMotor" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgrademotor_motor_id ON raw_sqlite."List_UpgradeMotor" ("MotorID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgrademotorparts_motor_id ON raw_sqlite."List_UpgradeMotorParts" ("MotorID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgraderearwing_ordinal ON raw_sqlite."List_UpgradeRearWing" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgraderearwing_aero_physics_id ON raw_sqlite."List_UpgradeRearWing" ("AeroPhysicsID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgraderimsizefront_ordinal ON raw_sqlite."List_UpgradeRimSizeFront" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgraderimsizerear_ordinal ON raw_sqlite."List_UpgradeRimSizeRear" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradespringdamper_ordinal ON raw_sqlite."List_UpgradeSpringDamper" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradespringdamper_front_spring_damper_phy ON raw_sqlite."List_UpgradeSpringDamper" ("FrontSpringDamperPhysicsID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradespringdamper_rear_spring_damper_phys ON raw_sqlite."List_UpgradeSpringDamper" ("RearSpringDamperPhysicsID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_springdamper_phys ON raw_sqlite."List_UpgradeSpringDamper" ("FrontSpringDamperPhysicsID", "RearSpringDamperPhysicsID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradetirecompound_ordinal ON raw_sqlite."List_UpgradeTireCompound" ("Ordinal");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_upgradetirecompound_tire_compound_id ON raw_sqlite."List_UpgradeTireCompound" ("TireCompoundID");
CREATE INDEX IF NOT EXISTS idx_raw_sqlite_list_wheels_media_name ON raw_sqlite."List_Wheels" ("MediaName");

-- -----------------------------------------------------------------------------
-- 4. raw_html Schema (28 tables covering 100% of zh-hans.html DATA)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS raw_html.html_bundle_meta (
    bundle_id        TEXT NOT NULL PRIMARY KEY,
    game_version     TEXT NULL,
    updated_at       TEXT NULL,
    source_name      TEXT NULL,
    total_cars       INTEGER NULL,
    brands_count     INTEGER NULL,
    compounds_count  INTEGER NULL,
    meta_json        JSONB NOT NULL,
    file_sha256      TEXT NULL
);

CREATE TABLE IF NOT EXISTS raw_html.raw_json_sections (
    section_key     TEXT NOT NULL PRIMARY KEY,
    json_type       TEXT NOT NULL,
    item_count      INTEGER NOT NULL,
    payload         JSONB NOT NULL,
    payload_sha256  TEXT NULL
);

CREATE TABLE IF NOT EXISTS raw_html.cars (
    car_id    INTEGER NOT NULL PRIMARY KEY,
    year      INTEGER NULL,
    name      TEXT NULL,
    brand     TEXT NULL,
    cls       TEXT NULL,
    pi        INTEGER NULL,
    hp        INTEGER NULL,
    nm        INTEGER NULL,
    kg        INTEGER NULL,
    pwr       DOUBLE PRECISION NULL,
    t60       DOUBLE PRECISION NULL,
    tsm       INTEGER NULL,
    latg      DOUBLE PRECISION NULL,
    brk       DOUBLE PRECISION NULL,
    drv       TEXT NULL,
    eng       TEXT NULL,
    ntire     INTEGER NULL,
    code      TEXT NULL,
    name_en   TEXT NULL,
    brand_en  TEXT NULL,
    mkid      INTEGER NULL,
    logo      TEXT NULL,
    bk        INTEGER NULL,
    npc       INTEGER NULL,
    dt        TEXT NULL,
    mh        INTEGER NULL,
    mh2       INTEGER NULL,
    latg120   DOUBLE PRECISION NULL,
    ctry      INTEGER NULL,
    eg        INTEGER NULL,
    acq       TEXT NULL,
    sea       INTEGER[] NULL,
    cp        INTEGER NULL,
    place     INTEGER NULL,
    wide      INTEGER NULL,
    csc       INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_html.car_full_fields (
    car_id INTEGER NOT NULL PRIMARY KEY,
    "BodyAeroLongitudinalDrag" DOUBLE PRECISION NULL,
    "BodyAeroVerticalDrag" DOUBLE PRECISION NULL,
    "BodyAeroLateralDragFront" DOUBLE PRECISION NULL,
    "BodyAeroLateralDragRear" DOUBLE PRECISION NULL,
    "BodyAeroForwardDownforceFront" DOUBLE PRECISION NULL,
    "BodyAeroForwardDownforceRear" DOUBLE PRECISION NULL,
    "BodyAeroAngleZeroDownforce" DOUBLE PRECISION NULL,
    "BodyAeroWIForceScale" DOUBLE PRECISION NULL,
    "FrontDownforceClampKG" DOUBLE PRECISION NULL,
    "RearDownforceClampKG" DOUBLE PRECISION NULL,
    "TireAeroHackShouldApply" INTEGER NULL,
    "TireAeroHackMinSpringLoad" DOUBLE PRECISION NULL,
    "TireAeroHackMaxSpringLoad" DOUBLE PRECISION NULL,
    "FixListingRearFricScale" DOUBLE PRECISION NULL,
    "FixListingNormSlip0" DOUBLE PRECISION NULL,
    "FixListingNormSlip1" DOUBLE PRECISION NULL,
    "FixListingSteerAngle0" DOUBLE PRECISION NULL,
    "FixListingSteerAngle1" DOUBLE PRECISION NULL,
    "Traction_Road" DOUBLE PRECISION NULL,
    "Traction_OffRoad" DOUBLE PRECISION NULL,
    "Traction_Snow" DOUBLE PRECISION NULL,
    "MinOffRoadPerfRating" DOUBLE PRECISION NULL,
    "LatFrontScalarMax" DOUBLE PRECISION NULL,
    "LatFrontScalarClamp" DOUBLE PRECISION NULL,
    "LatRearScalarMax" DOUBLE PRECISION NULL,
    "LatRearScalarClamp" DOUBLE PRECISION NULL,
    "LongAccelFrontScalarMax" DOUBLE PRECISION NULL,
    "LongAccelFrontScalarClamp" DOUBLE PRECISION NULL,
    "LongAccelRearScalarMax" DOUBLE PRECISION NULL,
    "LongAccelRearScalarClamp" DOUBLE PRECISION NULL,
    "LongBrakeFrontScalarMax" DOUBLE PRECISION NULL,
    "LongBrakeFrontScalarClamp" DOUBLE PRECISION NULL,
    "LongBrakeRearScalarMax" DOUBLE PRECISION NULL,
    "LongBrakeRearScalarClamp" DOUBLE PRECISION NULL,
    "GameTorqueScale" DOUBLE PRECISION NULL,
    "GameDragScale" DOUBLE PRECISION NULL,
    "GameDownforceScale" DOUBLE PRECISION NULL,
    "GameDownforceScaleOffroad" DOUBLE PRECISION NULL,
    "AssistsTCSSlipDefTakeoff" DOUBLE PRECISION NULL,
    "AssistsTCSSlipDefMoving" DOUBLE PRECISION NULL,
    "AssistsTCSControlSpeed" INTEGER NULL,
    "AssistsTCSFullEffectFricDiff" DOUBLE PRECISION NULL,
    "AssistsTCSFullSteerSlipScaleRWD" DOUBLE PRECISION NULL,
    "AssistsTCSFullSteerSlipScaleFWD" DOUBLE PRECISION NULL,
    "AssistsTCSFullSteerSlipScaleAWD" DOUBLE PRECISION NULL,
    "AutoSteerOverrideID" INTEGER NULL,
    "AIPlayerID" INTEGER NULL,
    "SpeedLimiterID" INTEGER NULL,
    "UseTireRigidBodies" INTEGER NULL,
    "UseMultiRaycastTireCollision" INTEGER NULL,
    "SprungForcesApplyToFullCarMass" INTEGER NULL,
    "UseForcePropLongTorque" INTEGER NULL,
    "ClassID" INTEGER NULL,
    "CarTypeID" INTEGER NULL,
    "CarClassModifier" DOUBLE PRECISION NULL,
    "FamilyModelID" INTEGER NULL,
    "FamilyBodyID" INTEGER NULL,
    "FamilySpecialID" INTEGER NULL,
    "RegionID" INTEGER NULL,
    "CountryID" INTEGER NULL,
    "MaterialTypeID" INTEGER NULL,
    "PowertrainID" INTEGER NULL,
    "DriveTypeID" INTEGER NULL,
    "EnginePlacementID" INTEGER NULL,
    "EngineConfigID" INTEGER NULL,
    "CylinderID" INTEGER NULL,
    "AspirationTypeId" INTEGER NULL,
    "Displacement" INTEGER NULL,
    "NumGears" INTEGER NULL,
    "BrakeProfile" INTEGER NULL,
    "CurbWeight" DOUBLE PRECISION NULL,
    "WeightDistribution" DOUBLE PRECISION NULL,
    "TireBrandID" INTEGER NULL,
    "FrontTireWidthMM" INTEGER NULL,
    "FrontTireAspect" INTEGER NULL,
    "FrontWheelDiameterIN" INTEGER NULL,
    "RearTireWidthMM" INTEGER NULL,
    "RearTireAspect" INTEGER NULL,
    "RearWheelDiameterIN" INTEGER NULL,
    "StockWheelID" INTEGER NULL,
    "FrontStockRideHeight" DOUBLE PRECISION NULL,
    "RearStockRideHeight" DOUBLE PRECISION NULL,
    "Time:0-60-sec" DOUBLE PRECISION NULL,
    "Time:0-100-sec" DOUBLE PRECISION NULL,
    "QuarterMileTime-sec" DOUBLE PRECISION NULL,
    "QuarterMileSpeed-mph" DOUBLE PRECISION NULL,
    "TopSpeed-mph" DOUBLE PRECISION NULL,
    "SimPeakPower" DOUBLE PRECISION NULL,
    "SimPeakAngVel" INTEGER NULL,
    "SimPeakTorque" DOUBLE PRECISION NULL,
    "SimPeakTorqueAngVel" INTEGER NULL,
    "SimRedlineAngVel" INTEGER NULL,
    "SimTimeTo60MPH" DOUBLE PRECISION NULL,
    "SimTimeTo100MPH" DOUBLE PRECISION NULL,
    "SimTimeQuarterMile" DOUBLE PRECISION NULL,
    "SimTopSpeed" DOUBLE PRECISION NULL,
    "SimSpeedQuarterMile" DOUBLE PRECISION NULL,
    "SimBrakeDistance60MPH" DOUBLE PRECISION NULL,
    "SimBrakeDistance100MPH" DOUBLE PRECISION NULL,
    "SimLatGees60MPH" DOUBLE PRECISION NULL,
    "SimLatGees120MPH" DOUBLE PRECISION NULL,
    "HandlingRating" DOUBLE PRECISION NULL,
    "SpeedRating" DOUBLE PRECISION NULL,
    "AccelerationRating" DOUBLE PRECISION NULL,
    "BrakingRating" DOUBLE PRECISION NULL,
    "LaunchRating" DOUBLE PRECISION NULL,
    "OffroadRating" DOUBLE PRECISION NULL,
    "PI" INTEGER NULL,
    "PerformanceIndex" DOUBLE PRECISION NULL,
    "BaseCost" INTEGER NULL,
    "BaseRarity" DOUBLE PRECISION NULL,
    "MaxUpgradeWizardPerfRating" DOUBLE PRECISION NULL,
    "ContentId" INTEGER NULL,
    "IsPurchased" INTEGER NULL,
    "IsUnicorn" INTEGER NULL,
    "IsArcade" INTEGER NULL,
    "IsDrivable" INTEGER NULL,
    "NotAvailableInAutoshow" INTEGER NULL,
    "NotAvailableInAuctionHouse" INTEGER NULL,
    "DoNotAllowRemovalFromGarage" INTEGER NULL,
    "VisibleOnlyIfOwned" INTEGER NULL,
    "IsCarExperienceUnlocked" INTEGER NULL,
    "HasCarExperience" INTEGER NULL,
    "Year" INTEGER NULL,
    "MakeID" INTEGER NULL,
    "MakeName" TEXT NULL,
    "DisplayName" TEXT NULL,
    "ModelShort" TEXT NULL,
    "MediaName" TEXT NULL,
    "ModelId" INTEGER NULL,
    "Thumbnail" TEXT NULL,
    "CaliperRGBFront" INTEGER NULL,
    "CaliperRGBRear" INTEGER NULL,
    "CaliperAngleFront" DOUBLE PRECISION NULL,
    "CaliperAngleRear" DOUBLE PRECISION NULL,
    "HasLivery" INTEGER NULL,
    "HasRaceLivery" INTEGER NULL,
    "WingMask" INTEGER NULL,
    "IsOpenCockpit" INTEGER NULL,
    "IsOpenWheel" INTEGER NULL,
    "ConvertibleType" INTEGER NULL,
    "RaceMode" INTEGER NULL,
    "PuddleScale" DOUBLE PRECISION NULL,
    "GaugeID" INTEGER NULL,
    "MakeIcon" TEXT NULL,
    "IsCameraCollidable" INTEGER NULL,
    "UseBoxCameraCollision" INTEGER NULL,
    "TurnOffHeadlightsInAutoShow" INTEGER NULL,
    "ShowDriverInExteriorCamera" INTEGER NULL,
    "IsInstalled" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_html.tire_curves (
    tire_compound_id  INTEGER NOT NULL PRIMARY KEY,
    display_name      TEXT NULL,
    curve_name        TEXT NULL,
    asph_latslippeak0 DOUBLE PRECISION NULL,
    asph_latslippeak1 DOUBLE PRECISION NULL,
    asph_longslippeak0 DOUBLE PRECISION NULL,
    asph_longslippeak1 DOUBLE PRECISION NULL,
    asph_brkslippeak0 DOUBLE PRECISION NULL,
    asph_brkslippeak1 DOUBLE PRECISION NULL,
    asph_latcurveshape0 DOUBLE PRECISION NULL,
    asph_latcurveshape1 DOUBLE PRECISION NULL,
    asph_accelcurveshape0 DOUBLE PRECISION NULL,
    asph_accelcurveshape1 DOUBLE PRECISION NULL,
    asph_brkcurveshape0 DOUBLE PRECISION NULL,
    asph_brkcurveshape1 DOUBLE PRECISION NULL,
    asph_latend0 DOUBLE PRECISION NULL,
    asph_latend1 DOUBLE PRECISION NULL,
    asph_accend0 DOUBLE PRECISION NULL,
    asph_accend1 DOUBLE PRECISION NULL,
    asph_brkend0 DOUBLE PRECISION NULL,
    asph_brkend1 DOUBLE PRECISION NULL,
    asph_prelat0 DOUBLE PRECISION NULL,
    asph_prelat1 DOUBLE PRECISION NULL,
    asph_preacc0 DOUBLE PRECISION NULL,
    asph_preacc1 DOUBLE PRECISION NULL,
    asph_prebrk0 DOUBLE PRECISION NULL,
    asph_prebrk1 DOUBLE PRECISION NULL,
    asph_latflat0 DOUBLE PRECISION NULL,
    asph_latflat1 DOUBLE PRECISION NULL,
    asph_accflat0 DOUBLE PRECISION NULL,
    asph_accflat1 DOUBLE PRECISION NULL,
    asph_brkflat0 DOUBLE PRECISION NULL,
    asph_brkflat1 DOUBLE PRECISION NULL,
    off_latslippeak0 DOUBLE PRECISION NULL,
    off_latslippeak1 DOUBLE PRECISION NULL,
    off_longslippeak0 DOUBLE PRECISION NULL,
    off_longslippeak1 DOUBLE PRECISION NULL,
    off_brkslippeak0 DOUBLE PRECISION NULL,
    off_brkslippeak1 DOUBLE PRECISION NULL,
    off_latcurveshape0 DOUBLE PRECISION NULL,
    off_latcurveshape1 DOUBLE PRECISION NULL,
    off_accelcurveshape0 DOUBLE PRECISION NULL,
    off_accelcurveshape1 DOUBLE PRECISION NULL,
    off_brkcurveshape0 DOUBLE PRECISION NULL,
    off_brkcurveshape1 DOUBLE PRECISION NULL,
    off_latend0 DOUBLE PRECISION NULL,
    off_latend1 DOUBLE PRECISION NULL,
    off_accend0 DOUBLE PRECISION NULL,
    off_accend1 DOUBLE PRECISION NULL,
    off_brkend0 DOUBLE PRECISION NULL,
    off_brkend1 DOUBLE PRECISION NULL,
    off_prelat0 DOUBLE PRECISION NULL,
    off_prelat1 DOUBLE PRECISION NULL,
    off_preacc0 DOUBLE PRECISION NULL,
    off_preacc1 DOUBLE PRECISION NULL,
    off_prebrk0 DOUBLE PRECISION NULL,
    off_prebrk1 DOUBLE PRECISION NULL,
    off_latflat0 DOUBLE PRECISION NULL,
    off_latflat1 DOUBLE PRECISION NULL,
    off_accflat0 DOUBLE PRECISION NULL,
    off_accflat1 DOUBLE PRECISION NULL,
    off_brkflat0 DOUBLE PRECISION NULL,
    off_brkflat1 DOUBLE PRECISION NULL,
    snow_latslippeak0 DOUBLE PRECISION NULL,
    snow_latslippeak1 DOUBLE PRECISION NULL,
    snow_longslippeak0 DOUBLE PRECISION NULL,
    snow_longslippeak1 DOUBLE PRECISION NULL,
    snow_brkslippeak0 DOUBLE PRECISION NULL,
    snow_brkslippeak1 DOUBLE PRECISION NULL,
    snow_latcurveshape0 DOUBLE PRECISION NULL,
    snow_latcurveshape1 DOUBLE PRECISION NULL,
    snow_accelcurveshape0 DOUBLE PRECISION NULL,
    snow_accelcurveshape1 DOUBLE PRECISION NULL,
    snow_brkcurveshape0 DOUBLE PRECISION NULL,
    snow_brkcurveshape1 DOUBLE PRECISION NULL,
    snow_latend0 DOUBLE PRECISION NULL,
    snow_latend1 DOUBLE PRECISION NULL,
    snow_accend0 DOUBLE PRECISION NULL,
    snow_accend1 DOUBLE PRECISION NULL,
    snow_brkend0 DOUBLE PRECISION NULL,
    snow_brkend1 DOUBLE PRECISION NULL,
    snow_prelat0 DOUBLE PRECISION NULL,
    snow_prelat1 DOUBLE PRECISION NULL,
    snow_preacc0 DOUBLE PRECISION NULL,
    snow_preacc1 DOUBLE PRECISION NULL,
    snow_prebrk0 DOUBLE PRECISION NULL,
    snow_prebrk1 DOUBLE PRECISION NULL,
    snow_latflat0 DOUBLE PRECISION NULL,
    snow_latflat1 DOUBLE PRECISION NULL,
    snow_accflat0 DOUBLE PRECISION NULL,
    snow_accflat1 DOUBLE PRECISION NULL,
    snow_brkflat0 DOUBLE PRECISION NULL,
    snow_brkflat1 DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_html.tire_curve_schema (
    field_index  INTEGER NOT NULL PRIMARY KEY,
    field_name   TEXT NOT NULL,
    cn_name      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS raw_html.car_tires (
    car_id               INTEGER NOT NULL,
    seq_idx              INTEGER NOT NULL,
    level                INTEGER NULL,
    tire_compound_id     INTEGER NULL,
    tire_model_name      TEXT NULL,
    wet_tire_model_name  TEXT NULL,
    front_tire_pressure  DOUBLE PRECISION NULL,
    rear_tire_pressure   DOUBLE PRECISION NULL,
    price                INTEGER NULL,
    is_stock             INTEGER NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.car_swaps (
    car_id        INTEGER NOT NULL,
    seq_idx       INTEGER NOT NULL,
    level         INTEGER NULL,
    engine_name   TEXT NULL,
    donor_car_id  INTEGER NULL,
    price         INTEGER NULL,
    mass_diff     DOUBLE PRECISION NULL,
    is_stock      INTEGER NULL,
    max_power     INTEGER NULL,
    max_torque    INTEGER NULL,
    engine_id     INTEGER NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.engine_aspiration_map (
    engine_id  INTEGER NOT NULL PRIMARY KEY,
    ts         INTEGER[] NULL,
    tt         INTEGER[] NULL,
    dsc        INTEGER[] NULL,
    csc        INTEGER[] NULL
);

CREATE TABLE IF NOT EXISTS raw_html.car_widebodies (
    car_id         INTEGER NOT NULL,
    seq_idx        INTEGER NOT NULL,
    level          INTEGER NULL,
    price          INTEGER NULL,
    width_diff_cm  INTEGER NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.car_widebody_stock (
    car_id                        INTEGER NOT NULL PRIMARY KEY,
    width                         DOUBLE PRECISION NULL,
    length                        DOUBLE PRECISION NULL,
    height                        DOUBLE PRECISION NULL,
    wheelbase                     DOUBLE PRECISION NULL,
    model_front_track_outer       DOUBLE PRECISION NULL,
    model_rear_track_outer        DOUBLE PRECISION NULL,
    model_front_stock_ride_height DOUBLE PRECISION NULL,
    model_rear_stock_ride_height  DOUBLE PRECISION NULL,
    sf                            INTEGER NULL,
    sr                            INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_html.car_widebody_kits (
    car_id                        INTEGER NOT NULL,
    seq_idx                       INTEGER NOT NULL,
    level                         INTEGER NULL,
    price                         INTEGER NULL,
    mass_diff                     DOUBLE PRECISION NULL,
    width                         DOUBLE PRECISION NULL,
    length                        DOUBLE PRECISION NULL,
    height                        DOUBLE PRECISION NULL,
    wheelbase                     DOUBLE PRECISION NULL,
    model_front_track_outer       DOUBLE PRECISION NULL,
    model_rear_track_outer        DOUBLE PRECISION NULL,
    model_front_stock_ride_height DOUBLE PRECISION NULL,
    model_rear_stock_ride_height  DOUBLE PRECISION NULL,
    wf                            INTEGER NULL,
    wr                            INTEGER NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.car_aero_rear (
    car_id                INTEGER NOT NULL,
    is_stock              BOOLEAN NOT NULL,
    seq_idx               INTEGER NOT NULL,
    level                 INTEGER NULL,
    price                 INTEGER NULL,
    mass_diff             DOUBLE PRECISION NULL,
    drag_scale            DOUBLE PRECISION NULL,
    wind_instability_scale DOUBLE PRECISION NULL,
    drag0                 DOUBLE PRECISION NULL,
    drag1                 DOUBLE PRECISION NULL,
    downforce0            DOUBLE PRECISION NULL,
    downforce1            DOUBLE PRECISION NULL,
    angle_zero_downforce  DOUBLE PRECISION NULL,
    PRIMARY KEY (car_id, is_stock, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.car_aero_front (
    car_id                INTEGER NOT NULL,
    is_stock              BOOLEAN NOT NULL,
    seq_idx               INTEGER NOT NULL,
    level                 INTEGER NULL,
    price                 INTEGER NULL,
    mass_diff             DOUBLE PRECISION NULL,
    drag_scale            DOUBLE PRECISION NULL,
    wind_instability_scale DOUBLE PRECISION NULL,
    drag0                 DOUBLE PRECISION NULL,
    drag1                 DOUBLE PRECISION NULL,
    downforce0            DOUBLE PRECISION NULL,
    downforce1            DOUBLE PRECISION NULL,
    angle_zero_downforce  DOUBLE PRECISION NULL,
    PRIMARY KEY (car_id, is_stock, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.car_tire_widths (
    car_id  INTEGER NOT NULL PRIMARY KEY,
    sf      INTEGER NULL,
    sr      INTEGER NULL,
    wf      INTEGER NULL,
    wr      INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_html.car_suspension_links (
    car_id  INTEGER NOT NULL PRIMARY KEY,
    f       INTEGER NULL,
    r       INTEGER NULL,
    st      INTEGER NULL,
    rs      INTEGER NULL,
    a       DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_html.suspension_types (
    susp_type_id  INTEGER NOT NULL PRIMARY KEY,
    name          TEXT NULL,
    profile_code  TEXT NULL
);

CREATE TABLE IF NOT EXISTS raw_html.rear_steer_profiles (
    rear_steer_id  INTEGER NOT NULL PRIMARY KEY,
    name           TEXT NULL,
    frac           DOUBLE PRECISION NULL,
    ls             DOUBLE PRECISION NULL,
    hs             DOUBLE PRECISION NULL,
    cs             DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_html.steer_settings (
    steer_set_id  INTEGER NOT NULL PRIMARY KEY,
    name          TEXT NULL,
    turn          DOUBLE PRECISION NULL,
    gees          DOUBLE PRECISION NULL,
    fast          DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS raw_html.drive_modes (
    car_id   INTEGER NOT NULL PRIMARY KEY,
    mode_id  INTEGER NULL,
    mods     TEXT[] NULL,
    ov       JSONB NULL,
    drag     DOUBLE PRECISION NULL,
    df       DOUBLE PRECISION NULL,
    dof      DOUBLE PRECISION NULL,
    dt       TEXT NULL
);

CREATE TABLE IF NOT EXISTS raw_html.car_games (
    car_id      INTEGER NOT NULL,
    seq_idx     INTEGER NOT NULL,
    game_title  TEXT NOT NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.car_tiers (
    car_id      INTEGER NOT NULL,
    seq_idx     INTEGER NOT NULL,
    tier_idx    INTEGER NULL,
    group_idx   INTEGER NULL,
    tier_name   TEXT NULL,
    group_name  TEXT NULL,
    drive       TEXT NULL,
    difficulty  TEXT NULL,
    tire        TEXT NULL,
    role        TEXT NULL,
    note        TEXT NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.car_tier_summary (
    car_id     INTEGER NOT NULL,
    seq_idx    INTEGER NOT NULL,
    tier_idx   INTEGER NULL,
    group_idx  INTEGER NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS raw_html.countries (
    country_id   INTEGER NOT NULL PRIMARY KEY,
    name         TEXT NULL,
    region_id    INTEGER NULL,
    region_name  TEXT NULL,
    car_count    INTEGER NULL
);

CREATE TABLE IF NOT EXISTS raw_html.buckets (
    bucket_id  INTEGER NOT NULL PRIMARY KEY,
    p          INTEGER NULL,
    o          INTEGER NULL,
    zh         TEXT NULL,
    tw         TEXT NULL,
    en         TEXT NULL
);

CREATE TABLE IF NOT EXISTS raw_html.glossary (
    seq_idx      INTEGER NOT NULL PRIMARY KEY,
    table_name   TEXT NULL,
    field_name   TEXT NULL,
    cn_name      TEXT NULL,
    unit         TEXT NULL,
    description  TEXT NULL
);

CREATE TABLE IF NOT EXISTS raw_html.fk_dictionaries (
    field_name  TEXT NOT NULL,
    code_id     INTEGER NOT NULL,
    label       TEXT NULL,
    PRIMARY KEY (field_name, code_id)
);

CREATE TABLE IF NOT EXISTS raw_html.field_metadata (
    meta_kind    TEXT NOT NULL,
    seq_idx      INTEGER NOT NULL,
    field_key    TEXT NULL,
    cn_name      TEXT NULL,
    unit         TEXT NULL,
    short_unit   TEXT NULL,
    group_idx    INTEGER NULL,
    group_name   TEXT NULL,
    description  TEXT NULL,
    extra        JSONB NULL,
    PRIMARY KEY (meta_kind, seq_idx)
);

-- Indexes on raw_html
CREATE INDEX IF NOT EXISTS idx_raw_html_cars_mkid ON raw_html.cars (mkid);
CREATE INDEX IF NOT EXISTS idx_raw_html_cars_ctry ON raw_html.cars (ctry);
CREATE INDEX IF NOT EXISTS idx_raw_html_cars_bk ON raw_html.cars (bk);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_tires_car_id ON raw_html.car_tires (car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_tires_compound_id ON raw_html.car_tires (tire_compound_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_swaps_car_id ON raw_html.car_swaps (car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_swaps_engine_id ON raw_html.car_swaps (engine_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_swaps_donor_car_id ON raw_html.car_swaps (donor_car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_widebodies_car_id ON raw_html.car_widebodies (car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_widebody_kits_car_id ON raw_html.car_widebody_kits (car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_aero_rear_car_id ON raw_html.car_aero_rear (car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_aero_front_car_id ON raw_html.car_aero_front (car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_games_car_id ON raw_html.car_games (car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_tiers_car_id ON raw_html.car_tiers (car_id);
CREATE INDEX IF NOT EXISTS idx_raw_html_car_tier_summary_car_id ON raw_html.car_tier_summary (car_id);

-- -----------------------------------------------------------------------------
-- 5. core Schema (Consolidated Unified Domain Model)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS core.cars (
    car_id                          INTEGER NOT NULL PRIMARY KEY,
    data_source                     TEXT NOT NULL CHECK (data_source IN ('sqlite+html', 'html_only')),
    has_full_physics                BOOLEAN NOT NULL,
    sqlite_html_diff                JSONB NULL,
    year INTEGER NULL,
    make_id INTEGER NULL,
    display_name TEXT NULL,
    model_short TEXT NULL,
    media_name TEXT NULL,
    class_id INTEGER NULL,
    car_type_id INTEGER NULL,
    car_class_modifier DOUBLE PRECISION NULL,
    family_model_id INTEGER NULL,
    family_body_id INTEGER NULL,
    engine_placement_id INTEGER NULL,
    material_type_id INTEGER NULL,
    powertrain_id INTEGER NULL,
    curb_weight DOUBLE PRECISION NULL,
    weight_distribution DOUBLE PRECISION NULL,
    num_gears INTEGER NULL,
    tire_brand_id INTEGER NULL,
    base_rarity DOUBLE PRECISION NULL,
    front_tire_width_mm INTEGER NULL,
    front_tire_aspect INTEGER NULL,
    front_wheel_diameter_in INTEGER NULL,
    rear_tire_width_mm INTEGER NULL,
    rear_tire_aspect INTEGER NULL,
    rear_wheel_diameter_in INTEGER NULL,
    time_0_60_sec DOUBLE PRECISION NULL,
    time_0_100_sec DOUBLE PRECISION NULL,
    quarter_mile_time_sec DOUBLE PRECISION NULL,
    quarter_mile_speed_mph DOUBLE PRECISION NULL,
    top_speed_mph DOUBLE PRECISION NULL,
    speed_limiter_id INTEGER NULL,
    base_cost INTEGER NULL,
    performance_index DOUBLE PRECISION NULL,
    auto_steer_override_id INTEGER NULL,
    fix_listing_rear_fric_scale DOUBLE PRECISION NULL,
    fix_listing_norm_slip0 DOUBLE PRECISION NULL,
    fix_listing_norm_slip1 DOUBLE PRECISION NULL,
    fix_listing_steer_angle0 DOUBLE PRECISION NULL,
    fix_listing_steer_angle1 DOUBLE PRECISION NULL,
    body_aero_longitudinal_drag DOUBLE PRECISION NULL,
    body_aero_vertical_drag DOUBLE PRECISION NULL,
    body_aero_lateral_drag_front DOUBLE PRECISION NULL,
    body_aero_lateral_drag_rear DOUBLE PRECISION NULL,
    body_aero_forward_downforce_front DOUBLE PRECISION NULL,
    body_aero_forward_downforce_rear DOUBLE PRECISION NULL,
    body_aero_angle_zero_downforce DOUBLE PRECISION NULL,
    body_aero_wi_force_scale DOUBLE PRECISION NULL,
    tire_aero_hack_should_apply INTEGER NULL,
    tire_aero_hack_min_spring_load DOUBLE PRECISION NULL,
    tire_aero_hack_max_spring_load DOUBLE PRECISION NULL,
    ai_player_id INTEGER NULL,
    sim_peak_power DOUBLE PRECISION NULL,
    sim_peak_ang_vel DOUBLE PRECISION NULL,
    sim_peak_torque DOUBLE PRECISION NULL,
    sim_peak_torque_ang_vel DOUBLE PRECISION NULL,
    sim_redline_ang_vel DOUBLE PRECISION NULL,
    sim_time_to60_mph DOUBLE PRECISION NULL,
    sim_time_to100_mph DOUBLE PRECISION NULL,
    sim_time_quarter_mile DOUBLE PRECISION NULL,
    sim_top_speed DOUBLE PRECISION NULL,
    sim_brake_distance100_mph DOUBLE PRECISION NULL,
    sim_lat_gees60_mph DOUBLE PRECISION NULL,
    sim_lat_gees120_mph DOUBLE PRECISION NULL,
    sim_speed_quarter_mile DOUBLE PRECISION NULL,
    sim_brake_distance60_mph DOUBLE PRECISION NULL,
    handling_rating DOUBLE PRECISION NULL,
    speed_rating DOUBLE PRECISION NULL,
    acceleration_rating DOUBLE PRECISION NULL,
    braking_rating DOUBLE PRECISION NULL,
    launch_rating DOUBLE PRECISION NULL,
    offroad_rating DOUBLE PRECISION NULL,
    min_offroad_perf_rating DOUBLE PRECISION NULL,
    game_torque_scale DOUBLE PRECISION NULL,
    game_drag_scale DOUBLE PRECISION NULL,
    game_downforce_scale DOUBLE PRECISION NULL,
    game_downforce_scale_offroad DOUBLE PRECISION NULL,
    caliper_angle_front DOUBLE PRECISION NULL,
    caliper_angle_rear DOUBLE PRECISION NULL,
    thumbnail TEXT NULL,
    content_id INTEGER NULL,
    is_purchased INTEGER NULL,
    is_unicorn INTEGER NULL,
    has_livery INTEGER NULL,
    wing_mask INTEGER NULL,
    caliper_rgb_front INTEGER NULL,
    caliper_rgb_rear INTEGER NULL,
    stock_wheel_id INTEGER NULL,
    is_arcade INTEGER NULL,
    is_installed INTEGER NULL,
    gauge_id INTEGER NULL,
    family_special_id INTEGER NULL,
    engine_config_id INTEGER NULL,
    drive_type_id INTEGER NULL,
    region_id INTEGER NULL,
    country_id INTEGER NULL,
    make_name TEXT NULL,
    make_icon TEXT NULL,
    cylinder_id INTEGER NULL,
    aspiration_type_id INTEGER NULL,
    displacement INTEGER NULL,
    model_id INTEGER NULL,
    is_car_experience_unlocked INTEGER NULL,
    has_car_experience INTEGER NULL,
    front_stock_ride_height DOUBLE PRECISION NULL,
    rear_stock_ride_height DOUBLE PRECISION NULL,
    is_drivable INTEGER NULL,
    has_race_livery INTEGER NULL,
    is_open_cockpit INTEGER NULL,
    is_open_wheel INTEGER NULL,
    max_upgrade_wizard_perf_rating DOUBLE PRECISION NULL,
    lat_front_scalar_max DOUBLE PRECISION NULL,
    lat_front_scalar_clamp DOUBLE PRECISION NULL,
    lat_rear_scalar_max DOUBLE PRECISION NULL,
    lat_rear_scalar_clamp DOUBLE PRECISION NULL,
    long_accel_front_scalar_max DOUBLE PRECISION NULL,
    long_accel_front_scalar_clamp DOUBLE PRECISION NULL,
    long_accel_rear_scalar_max DOUBLE PRECISION NULL,
    long_accel_rear_scalar_clamp DOUBLE PRECISION NULL,
    long_brake_front_scalar_max DOUBLE PRECISION NULL,
    long_brake_front_scalar_clamp DOUBLE PRECISION NULL,
    long_brake_rear_scalar_max DOUBLE PRECISION NULL,
    long_brake_rear_scalar_clamp DOUBLE PRECISION NULL,
    is_camera_collidable INTEGER NULL,
    use_box_camera_collision INTEGER NULL,
    puddle_scale DOUBLE PRECISION NULL,
    not_available_in_autoshow INTEGER NULL,
    front_downforce_clamp_kg DOUBLE PRECISION NULL,
    rear_downforce_clamp_kg DOUBLE PRECISION NULL,
    assists_tcs_slip_def_takeoff DOUBLE PRECISION NULL,
    assists_tcs_slip_def_moving DOUBLE PRECISION NULL,
    assists_tcs_control_speed INTEGER NULL,
    assists_tcs_full_effect_fric_diff DOUBLE PRECISION NULL,
    assists_tcs_full_steer_slip_scale_rwd DOUBLE PRECISION NULL,
    assists_tcs_full_steer_slip_scale_fwd DOUBLE PRECISION NULL,
    assists_tcs_full_steer_slip_scale_awd DOUBLE PRECISION NULL,
    do_not_allow_removal_from_garage INTEGER NULL,
    not_available_in_auction_house INTEGER NULL,
    visible_only_if_owned INTEGER NULL,
    convertible_type INTEGER NULL,
    use_tire_rigid_bodies INTEGER NULL,
    use_multi_raycast_tire_collision INTEGER NULL,
    sprung_forces_apply_to_full_car_mass INTEGER NULL,
    brake_profile INTEGER NULL,
    race_mode INTEGER NULL,
    use_force_prop_long_torque INTEGER NULL,
    traction_road DOUBLE PRECISION NULL,
    traction_offroad DOUBLE PRECISION NULL,
    traction_snow DOUBLE PRECISION NULL,
    turn_off_headlights_in_auto_show INTEGER NULL,
    pi INTEGER NULL,
    show_driver_in_exterior_camera INTEGER NULL,
    name_zh                         TEXT NULL,
    brand_zh                        TEXT NULL,
    name_en                         TEXT NULL,
    brand_en                        TEXT NULL,
    tuner_display_name              TEXT NULL,
    class_letter                    TEXT NULL,
    drive_label                     TEXT NULL,
    engine_label                    TEXT NULL,
    manufacturer_code               TEXT NULL,
    logo_stem                       TEXT NULL,
    bucket_id                       INTEGER NULL,
    is_npc                          BOOLEAN NULL,
    release_date                    TEXT NULL,
    acquisition                     TEXT NULL,
    seasons                         INTEGER[] NULL,
    is_car_pass                     BOOLEAN NULL,
    supports_csc                    BOOLEAN NULL,
    sim_peak_rpm_html               INTEGER NULL,
    sim_peak_torque_rpm_html        INTEGER NULL,
    sim_redline_rpm_html            INTEGER NULL,
    html_wide_count                 INTEGER NULL,
    html_ntire_count                INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.car_makes (
    make_id INTEGER NOT NULL PRIMARY KEY,
    display_name TEXT NULL,
    manufacturer_code TEXT NULL,
    country_id INTEGER NULL,
    icon_path TEXT NULL,
    icon_path_large TEXT NULL,
    icon_path_base TEXT NULL,
    profile TEXT NULL,
    html_label TEXT NULL
);

CREATE TABLE IF NOT EXISTS core.car_part_names (
    id INTEGER NOT NULL PRIMARY KEY,
    part_name TEXT NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_part_catalog (
    id INTEGER NOT NULL PRIMARY KEY,
    table_name TEXT NULL,
    category_name TEXT NULL,
    part_name TEXT NULL,
    camera_name TEXT NULL,
    ok_if_no_stock_part INTEGER NULL,
    has_requires_graphics INTEGER NULL,
    has_manufacturer_id INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.car_bodies (
    car_body_id INTEGER NOT NULL PRIMARY KEY,
    height DOUBLE PRECISION NULL,
    length DOUBLE PRECISION NULL,
    width DOUBLE PRECISION NULL,
    wheelbase DOUBLE PRECISION NULL,
    model_wheelbase DOUBLE PRECISION NULL,
    model_front_track_outer DOUBLE PRECISION NULL,
    model_rear_track_outer DOUBLE PRECISION NULL,
    model_front_stock_ride_height DOUBLE PRECISION NULL,
    model_rear_stock_ride_height DOUBLE PRECISION NULL,
    bottom_center_wheelbase_posx DOUBLE PRECISION NULL,
    bottom_center_wheelbase_posy DOUBLE PRECISION NULL,
    bottom_center_wheelbase_pos_z DOUBLE PRECISION NULL,
    pristine_bounding_box_min_x DOUBLE PRECISION NULL,
    pristine_bounding_box_min_y DOUBLE PRECISION NULL,
    pristine_bounding_box_min_z DOUBLE PRECISION NULL,
    pristine_bounding_box_max_x DOUBLE PRECISION NULL,
    pristine_bounding_box_max_y DOUBLE PRECISION NULL,
    pristine_bounding_box_max_z DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.drivetrains (
    drivetrain_id INTEGER NOT NULL PRIMARY KEY,
    drive_type_id INTEGER NULL,
    engine_mounting_direction INTEGER NULL,
    shift_system_id INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.engines (
    engine_id INTEGER NOT NULL PRIMARY KEY,
    engine_mass_kg DOUBLE PRECISION NULL,
    media_name TEXT NULL,
    config_id INTEGER NULL,
    cylinder_id INTEGER NULL,
    compression DOUBLE PRECISION NULL,
    variable_timing_id INTEGER NULL,
    aspiration_id_stock INTEGER NULL,
    stock_boost_bar DOUBLE PRECISION NULL,
    moment_inertia DOUBLE PRECISION NULL,
    gas_tank_size DOUBLE PRECISION NULL,
    fuel_burn_per_horsepower_hour DOUBLE PRECISION NULL,
    torque_steer_left_speed_scale DOUBLE PRECISION NULL,
    torque_steer_right_speed_scale DOUBLE PRECISION NULL,
    engine_graphing_max_torque DOUBLE PRECISION NULL,
    engine_graphing_max_power DOUBLE PRECISION NULL,
    engine_graphing_aspiration_id INTEGER NULL,
    engine_name TEXT NULL,
    engine_rotation INTEGER NULL,
    carbureted INTEGER NULL,
    diesel INTEGER NULL,
    rotary INTEGER NULL,
    backfire_intensity_scalar DOUBLE PRECISION NULL,
    backfire_soot_to_fire_ratio_scalar DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS core.motors (
    motor_id INTEGER NOT NULL PRIMARY KEY,
    motor_mass_kg DOUBLE PRECISION NULL,
    media_name TEXT NULL,
    moment_inertia DOUBLE PRECISION NULL,
    motor_graphing_max_torque DOUBLE PRECISION NULL,
    motor_graphing_max_power DOUBLE PRECISION NULL,
    motor_name TEXT NULL,
    redline_rpm DOUBLE PRECISION NULL,
    num_rpm_entries_array INTEGER NULL,
    torque_curve_full_throttle_id INTEGER NULL,
    battery_capacity DOUBLE PRECISION NULL,
    config_id INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.wheels (
    wheel_id INTEGER NOT NULL PRIMARY KEY,
    media_name TEXT NULL,
    display_name TEXT NULL,
    part_manufacturer_id INTEGER NULL,
    mass DOUBLE PRECISION NULL,
    mass_level INTEGER NULL,
    price INTEGER NULL,
    is_stock BOOLEAN NULL,
    type TEXT NULL,
    lip INTEGER NULL,
    center_cap INTEGER NULL,
    logo INTEGER NULL,
    actual_color TEXT NULL,
    wheel_color TEXT NULL,
    rgb INTEGER NULL,
    brake_draw_offset DOUBLE PRECISION NULL,
    icon_path TEXT NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.aero_physics (
    aero_physics_id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    default_tune_slider DOUBLE PRECISION NULL,
    drag0 DOUBLE PRECISION NULL,
    downforce0 DOUBLE PRECISION NULL,
    drag1 DOUBLE PRECISION NULL,
    downforce1 DOUBLE PRECISION NULL,
    angle_zero_downforce DOUBLE PRECISION NULL,
    lateral_drag DOUBLE PRECISION NULL,
    df_torque_scale_one_slider_input0 DOUBLE PRECISION NULL,
    df_torque_scale_one_slider_input1 DOUBLE PRECISION NULL,
    df_torque_scale_one_slider_input2 DOUBLE PRECISION NULL,
    df_torque_scale_one_torque_scale_output0 DOUBLE PRECISION NULL,
    df_torque_scale_one_torque_scale_output1 DOUBLE PRECISION NULL,
    df_torque_scale_one_torque_scale_output2 DOUBLE PRECISION NULL,
    df_torque_scale_two_slider_input0 DOUBLE PRECISION NULL,
    df_torque_scale_two_slider_input1 DOUBLE PRECISION NULL,
    df_torque_scale_two_slider_input2 DOUBLE PRECISION NULL,
    df_torque_scale_two_torque_scale_output0 DOUBLE PRECISION NULL,
    df_torque_scale_two_torque_scale_output1 DOUBLE PRECISION NULL,
    df_torque_scale_two_torque_scale_output2 DOUBLE PRECISION NULL,
    downforce_off_throttle_offset DOUBLE PRECISION NULL,
    drag_off_throttle_offset DOUBLE PRECISION NULL,
    downforce_braking_offset DOUBLE PRECISION NULL,
    drag_braking_offset DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS core.anti_sway_physics (
    anti_sway_physics_id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    def_swaybar_stiffness DOUBLE PRECISION NULL,
    min_swaybar_stiffness DOUBLE PRECISION NULL,
    max_swaybar_stiffness DOUBLE PRECISION NULL,
    swaybar_damping DOUBLE PRECISION NULL,
    beam_stiffness DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS core.spring_damper_physics (
    spring_damper_physics_id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    suspension_physics_type_id INTEGER NULL,
    use_progressive_spring INTEGER NULL,
    def_ride_height DOUBLE PRECISION NULL,
    min_ride_height DOUBLE PRECISION NULL,
    max_ride_height DOUBLE PRECISION NULL,
    max_compress_height DOUBLE PRECISION NULL,
    def_spring_rate DOUBLE PRECISION NULL,
    min_spring_rate DOUBLE PRECISION NULL,
    max_spring_rate DOUBLE PRECISION NULL,
    def_dampen_bump_rate DOUBLE PRECISION NULL,
    min_dampen_bump_rate DOUBLE PRECISION NULL,
    max_dampen_bump_rate DOUBLE PRECISION NULL,
    min_dampen_bump_rate_high_velocity DOUBLE PRECISION NULL,
    max_dampen_bump_rate_high_velocity DOUBLE PRECISION NULL,
    dampen_bump_high_velocity_threshold DOUBLE PRECISION NULL,
    min_dampen_bump_rate_super_high_velocity DOUBLE PRECISION NULL,
    max_dampen_bump_rate_super_high_velocity DOUBLE PRECISION NULL,
    dampen_bump_super_high_velocity_threshold DOUBLE PRECISION NULL,
    def_dampen_rebound_rate DOUBLE PRECISION NULL,
    min_dampen_rebound_rate DOUBLE PRECISION NULL,
    max_dampen_rebound_rate DOUBLE PRECISION NULL,
    min_dampen_rebound_rate_high_velocity DOUBLE PRECISION NULL,
    max_dampen_rebound_rate_high_velocity DOUBLE PRECISION NULL,
    dampen_rebound_high_velocity_threshold DOUBLE PRECISION NULL,
    min_dampen_rebound_rate_super_high_velocity DOUBLE PRECISION NULL,
    max_dampen_rebound_rate_super_high_velocity DOUBLE PRECISION NULL,
    dampen_rebound_super_high_velocity_threshold DOUBLE PRECISION NULL,
    static_toe DOUBLE PRECISION NULL,
    static_camber DOUBLE PRECISION NULL,
    caster DOUBLE PRECISION NULL,
    max_stretch_delta_from_ride_height DOUBLE PRECISION NULL,
    bump_stop_length DOUBLE PRECISION NULL,
    bump_stop_spring_k DOUBLE PRECISION NULL,
    bump_stop_spring_k_max DOUBLE PRECISION NULL,
    bump_stop_bump_d DOUBLE PRECISION NULL,
    bump_stop_bump_d_max DOUBLE PRECISION NULL,
    bump_stop_rebound_d DOUBLE PRECISION NULL,
    bump_stop_rebound_d_max DOUBLE PRECISION NULL,
    bump_stop_power_k DOUBLE PRECISION NULL,
    bump_stop_power_bump DOUBLE PRECISION NULL,
    bump_stop_power_reb DOUBLE PRECISION NULL,
    bump_stop_g_force_clamp DOUBLE PRECISION NULL,
    roll_centre_height DOUBLE PRECISION NULL,
    anti_geometry_percent DOUBLE PRECISION NULL,
    use_blow_off_damper INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.tire_compounds (
    tire_compound_id INTEGER NOT NULL PRIMARY KEY,
    display_name TEXT NULL,
    torque_free_lat_friction_scale DOUBLE PRECISION NULL,
    torque_free_lat_friction_scale_offroad DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_brake DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_brake_offroad DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel0 DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel0_offroad DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel1 DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel1_offroad DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel_speed0 DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel_speed0_offroad DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel_speed1 DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel_speed1_offroad DOUBLE PRECISION NULL,
    torque_free_lat_friction_scale_snow DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_brake_snow DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel0_snow DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel1_snow DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel_speed0_snow DOUBLE PRECISION NULL,
    torque_free_long_friction_scale_accel_speed1_snow DOUBLE PRECISION NULL,
    wet_friction_mod_friction_scale DOUBLE PRECISION NULL,
    wet_friction_mod_slip_scale DOUBLE PRECISION NULL,
    moment_inertia DOUBLE PRECISION NULL,
    width_affect_friction_width0 DOUBLE PRECISION NULL,
    width_affect_friction_width1 DOUBLE PRECISION NULL,
    width_affect_friction_width2 DOUBLE PRECISION NULL,
    width_affect_friction_scale0 DOUBLE PRECISION NULL,
    width_affect_friction_scale1 DOUBLE PRECISION NULL,
    width_affect_friction_scale2 DOUBLE PRECISION NULL,
    width_affect_load_width0 DOUBLE PRECISION NULL,
    width_affect_load_width1 DOUBLE PRECISION NULL,
    width_affect_load_width2 DOUBLE PRECISION NULL,
    width_affect_load_scale0 DOUBLE PRECISION NULL,
    width_affect_load_scale1 DOUBLE PRECISION NULL,
    width_affect_load_scale2 DOUBLE PRECISION NULL,
    diameter_affect_friction_diameter0 DOUBLE PRECISION NULL,
    diameter_affect_friction_diameter1 DOUBLE PRECISION NULL,
    diameter_affect_friction_diameter2 DOUBLE PRECISION NULL,
    diameter_affect_friction_scale0 DOUBLE PRECISION NULL,
    diameter_affect_friction_scale1 DOUBLE PRECISION NULL,
    diameter_affect_friction_scale2 DOUBLE PRECISION NULL,
    surface_drag_normalised_load_cap DOUBLE PRECISION NULL,
    air_temp_diff_heat_transfer DOUBLE PRECISION NULL,
    air_temp_diff_heat_transfer_overheated DOUBLE PRECISION NULL,
    overheated_temp DOUBLE PRECISION NULL,
    air_speed_to_double_heat_transfer DOUBLE PRECISION NULL,
    roll_resistance_heat_transfer DOUBLE PRECISION NULL,
    friction_heat_transfer DOUBLE PRECISION NULL,
    friction_wear DOUBLE PRECISION NULL,
    rel_tire_speed_to_double_heat_transfer DOUBLE PRECISION NULL,
    load_to_double_heat_transfer DOUBLE PRECISION NULL,
    heat_slip_mag_to_slip_percent_in0 DOUBLE PRECISION NULL,
    heat_slip_mag_to_slip_percent_out0 DOUBLE PRECISION NULL,
    heat_slip_mag_to_slip_percent_in1 DOUBLE PRECISION NULL,
    heat_slip_mag_to_slip_percent_out1 DOUBLE PRECISION NULL,
    heat_slip_mag_to_slip_percent_in2 DOUBLE PRECISION NULL,
    heat_slip_mag_to_slip_percent_out2 DOUBLE PRECISION NULL,
    pressure_change_speed DOUBLE PRECISION NULL,
    sliding_friction_heat_transfer DOUBLE PRECISION NULL,
    sliding_offset_cooling DOUBLE PRECISION NULL,
    sliding_offset_overheated_temp DOUBLE PRECISION NULL,
    sliding_offset_cooling_overheated DOUBLE PRECISION NULL,
    sliding_slip_in0 DOUBLE PRECISION NULL,
    sliding_slip_out0 DOUBLE PRECISION NULL,
    sliding_slip_in1 DOUBLE PRECISION NULL,
    sliding_slip_out1 DOUBLE PRECISION NULL,
    sliding_offset_add_to_temp DOUBLE PRECISION NULL,
    sliding_offset_add_to_temp_clamp DOUBLE PRECISION NULL,
    camber_affect_outside_heat_in DOUBLE PRECISION NULL,
    camber_affect_outside_heat_out DOUBLE PRECISION NULL,
    hud_temps0 DOUBLE PRECISION NULL,
    hud_temps1 DOUBLE PRECISION NULL,
    hud_temps2 DOUBLE PRECISION NULL,
    hud_temps3 DOUBLE PRECISION NULL,
    friction_multi_curve_lateral_id INTEGER NULL,
    friction_multi_curve_lateral_id_offroad INTEGER NULL,
    friction_multi_curve_longitudinal_accel_id INTEGER NULL,
    friction_multi_curve_longitudinal_accel_id_offroad INTEGER NULL,
    friction_multi_curve_longitudinal_brake_id INTEGER NULL,
    friction_multi_curve_longitudinal_brake_id_offroad INTEGER NULL,
    affect_curve_temp_affect_friction_id INTEGER NULL,
    affect_curve_temp_affect_wear_id INTEGER NULL,
    affect_curve_pressure_affect_friction_id INTEGER NULL,
    affect_curve_pressure_affect_friction_id_offroad INTEGER NULL,
    affect_curve_pressure_affect_wear_id INTEGER NULL,
    affect_curve_start_pressure_affect_peak_sasrid INTEGER NULL,
    affect_curve_camber_affect_lat_friction_id INTEGER NULL,
    affect_curve_camber_affect_long_friction_id INTEGER NULL,
    affect_curve_wear_affect_friction_id INTEGER NULL,
    affect_curve_speed_affect_friction_id INTEGER NULL,
    friction_multi_curve_lateral_id_snow INTEGER NULL,
    friction_multi_curve_longitudinal_accel_id_snow INTEGER NULL,
    friction_multi_curve_longitudinal_brake_id_snow INTEGER NULL,
    affect_curve_pressure_affect_friction_id_snow INTEGER NULL,
    compound_stiffness DOUBLE PRECISION NULL,
    asphalt_pneumatic_trail_peak DOUBLE PRECISION NULL,
    offroad_pneumatic_trail_peak DOUBLE PRECISION NULL,
    snow_pneumatic_trail_peak DOUBLE PRECISION NULL,
    lat_stiffness_for_pneumatic_scrub DOUBLE PRECISION NULL,
    lightest_norm_load_for_pneumatic_trail_curve DOUBLE PRECISION NULL,
    heaviest_norm_load_for_pneumatic_trail_curve DOUBLE PRECISION NULL,
    affect_curve_norm_slip_pneumatic_trail_lightest_load_id INTEGER NULL,
    affect_curve_norm_slip_pneumatic_trail_heaviest_load_id INTEGER NULL,
    is_offroad INTEGER NULL,
    carcass_spring DOUBLE PRECISION NULL,
    tire_compression DOUBLE PRECISION NULL,
    carcass_bump_d DOUBLE PRECISION NULL,
    carcass_rebound_d DOUBLE PRECISION NULL,
    air_spring DOUBLE PRECISION NULL,
    min_spring_k_multiplier DOUBLE PRECISION NULL,
    max_spring_k_multiplier DOUBLE PRECISION NULL,
    power_spring_k DOUBLE PRECISION NULL,
    use_tyre_spring_progressive INTEGER NULL,
    tire_roll_resistance DOUBLE PRECISION NULL,
    default_pressure DOUBLE PRECISION NULL,
    pressure_increase_with_mass_scaler DOUBLE PRECISION NULL,
    downforce_mult0 DOUBLE PRECISION NULL,
    downforce_mult1 DOUBLE PRECISION NULL,
    downforce_speed0 DOUBLE PRECISION NULL,
    downforce_speed1 DOUBLE PRECISION NULL,
    wet_offroad_friction_scale DOUBLE PRECISION NULL,
    wet_offroad_slip_scale DOUBLE PRECISION NULL,
    curve_name TEXT NULL,
    asph_latslippeak0 DOUBLE PRECISION NULL,
    asph_latslippeak1 DOUBLE PRECISION NULL,
    asph_longslippeak0 DOUBLE PRECISION NULL,
    asph_longslippeak1 DOUBLE PRECISION NULL,
    asph_brkslippeak0 DOUBLE PRECISION NULL,
    asph_brkslippeak1 DOUBLE PRECISION NULL,
    asph_latcurveshape0 DOUBLE PRECISION NULL,
    asph_latcurveshape1 DOUBLE PRECISION NULL,
    asph_accelcurveshape0 DOUBLE PRECISION NULL,
    asph_accelcurveshape1 DOUBLE PRECISION NULL,
    asph_brkcurveshape0 DOUBLE PRECISION NULL,
    asph_brkcurveshape1 DOUBLE PRECISION NULL,
    asph_latend0 DOUBLE PRECISION NULL,
    asph_latend1 DOUBLE PRECISION NULL,
    asph_accend0 DOUBLE PRECISION NULL,
    asph_accend1 DOUBLE PRECISION NULL,
    asph_brkend0 DOUBLE PRECISION NULL,
    asph_brkend1 DOUBLE PRECISION NULL,
    asph_prelat0 DOUBLE PRECISION NULL,
    asph_prelat1 DOUBLE PRECISION NULL,
    asph_preacc0 DOUBLE PRECISION NULL,
    asph_preacc1 DOUBLE PRECISION NULL,
    asph_prebrk0 DOUBLE PRECISION NULL,
    asph_prebrk1 DOUBLE PRECISION NULL,
    asph_latflat0 DOUBLE PRECISION NULL,
    asph_latflat1 DOUBLE PRECISION NULL,
    asph_accflat0 DOUBLE PRECISION NULL,
    asph_accflat1 DOUBLE PRECISION NULL,
    asph_brkflat0 DOUBLE PRECISION NULL,
    asph_brkflat1 DOUBLE PRECISION NULL,
    off_latslippeak0 DOUBLE PRECISION NULL,
    off_latslippeak1 DOUBLE PRECISION NULL,
    off_longslippeak0 DOUBLE PRECISION NULL,
    off_longslippeak1 DOUBLE PRECISION NULL,
    off_brkslippeak0 DOUBLE PRECISION NULL,
    off_brkslippeak1 DOUBLE PRECISION NULL,
    off_latcurveshape0 DOUBLE PRECISION NULL,
    off_latcurveshape1 DOUBLE PRECISION NULL,
    off_accelcurveshape0 DOUBLE PRECISION NULL,
    off_accelcurveshape1 DOUBLE PRECISION NULL,
    off_brkcurveshape0 DOUBLE PRECISION NULL,
    off_brkcurveshape1 DOUBLE PRECISION NULL,
    off_latend0 DOUBLE PRECISION NULL,
    off_latend1 DOUBLE PRECISION NULL,
    off_accend0 DOUBLE PRECISION NULL,
    off_accend1 DOUBLE PRECISION NULL,
    off_brkend0 DOUBLE PRECISION NULL,
    off_brkend1 DOUBLE PRECISION NULL,
    off_prelat0 DOUBLE PRECISION NULL,
    off_prelat1 DOUBLE PRECISION NULL,
    off_preacc0 DOUBLE PRECISION NULL,
    off_preacc1 DOUBLE PRECISION NULL,
    off_prebrk0 DOUBLE PRECISION NULL,
    off_prebrk1 DOUBLE PRECISION NULL,
    off_latflat0 DOUBLE PRECISION NULL,
    off_latflat1 DOUBLE PRECISION NULL,
    off_accflat0 DOUBLE PRECISION NULL,
    off_accflat1 DOUBLE PRECISION NULL,
    off_brkflat0 DOUBLE PRECISION NULL,
    off_brkflat1 DOUBLE PRECISION NULL,
    snow_latslippeak0 DOUBLE PRECISION NULL,
    snow_latslippeak1 DOUBLE PRECISION NULL,
    snow_longslippeak0 DOUBLE PRECISION NULL,
    snow_longslippeak1 DOUBLE PRECISION NULL,
    snow_brkslippeak0 DOUBLE PRECISION NULL,
    snow_brkslippeak1 DOUBLE PRECISION NULL,
    snow_latcurveshape0 DOUBLE PRECISION NULL,
    snow_latcurveshape1 DOUBLE PRECISION NULL,
    snow_accelcurveshape0 DOUBLE PRECISION NULL,
    snow_accelcurveshape1 DOUBLE PRECISION NULL,
    snow_brkcurveshape0 DOUBLE PRECISION NULL,
    snow_brkcurveshape1 DOUBLE PRECISION NULL,
    snow_latend0 DOUBLE PRECISION NULL,
    snow_latend1 DOUBLE PRECISION NULL,
    snow_accend0 DOUBLE PRECISION NULL,
    snow_accend1 DOUBLE PRECISION NULL,
    snow_brkend0 DOUBLE PRECISION NULL,
    snow_brkend1 DOUBLE PRECISION NULL,
    snow_prelat0 DOUBLE PRECISION NULL,
    snow_prelat1 DOUBLE PRECISION NULL,
    snow_preacc0 DOUBLE PRECISION NULL,
    snow_preacc1 DOUBLE PRECISION NULL,
    snow_prebrk0 DOUBLE PRECISION NULL,
    snow_prebrk1 DOUBLE PRECISION NULL,
    snow_latflat0 DOUBLE PRECISION NULL,
    snow_latflat1 DOUBLE PRECISION NULL,
    snow_accflat0 DOUBLE PRECISION NULL,
    snow_accflat1 DOUBLE PRECISION NULL,
    snow_brkflat0 DOUBLE PRECISION NULL,
    snow_brkflat1 DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS core.torque_curves (
    torque_curve_id            INTEGER NOT NULL PRIMARY KEY,
    torque_scale               DOUBLE PRECISION NULL,
    num_torque_values          INTEGER NULL,
    zero_throttle_torque_scale DOUBLE PRECISION NULL,
    torque_values              DOUBLE PRECISION[] NOT NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_engines (
    id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    level INTEGER NULL,
    engine_id INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    price INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    weight_dist_diff DOUBLE PRECISION NULL,
    drag_scale DOUBLE PRECISION NULL,
    wind_instability_scale DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_forced_induction (
    fi_id                       BIGINT NOT NULL PRIMARY KEY,
    raw_id                      INTEGER NOT NULL,
    fi_kind                     TEXT NOT NULL CHECK (fi_kind IN ('SingleTurbo','TwinTurbo','CSC','DSC')),
    fi_stride_offset            INTEGER NOT NULL,
    engine_id                   INTEGER NOT NULL,
    level                       INTEGER NULL,
    is_stock                    BOOLEAN NULL,
    mass_diff                   DOUBLE PRECISION NULL,
    weight_dist_diff            DOUBLE PRECISION NULL,
    moment_inertia              DOUBLE PRECISION NULL,
    off_throttle_moment_inertia DOUBLE PRECISION NULL,
    max_scale                   DOUBLE PRECISION NULL,
    power_max_scale             DOUBLE PRECISION NULL,
    min_scale                   DOUBLE PRECISION NULL,
    power_min_scale             DOUBLE PRECISION NULL,
    zero_rpm_scale              DOUBLE PRECISION NULL,
    redline_rpm_scale           DOUBLE PRECISION NULL,
    rob_scale                   DOUBLE PRECISION NULL,
    torque_drop_off_rpm0        DOUBLE PRECISION NULL,
    torque_drop_off_rpm1        DOUBLE PRECISION NULL,
    torque_drop_off_scale0      DOUBLE PRECISION NULL,
    torque_drop_off_scale1      DOUBLE PRECISION NULL,
    drag_scale                  DOUBLE PRECISION NULL,
    wind_instability_scale      DOUBLE PRECISION NULL,
    manufacturer_id             INTEGER NULL,
    parts_string_id             INTEGER NULL,
    price                       INTEGER NULL,
    release_order               INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_camshafts (
    id INTEGER NOT NULL PRIMARY KEY,
    engine_id INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    redline_rpm DOUBLE PRECISION NULL,
    stall_rpm DOUBLE PRECISION NULL,
    start_rpm DOUBLE PRECISION NULL,
    redline_wear_speed DOUBLE PRECISION NULL,
    torque_curve_max_rpm DOUBLE PRECISION NULL,
    num_rpm_entries_array INTEGER NULL,
    torque_curve_full_throttle_id INTEGER NULL,
    cut_throttle_rpm INTEGER NULL,
    cut_throttle_time DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_intercoolers (
    id INTEGER NOT NULL PRIMARY KEY,
    engine_id INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    parts_string_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    weight_dist_diff DOUBLE PRECISION NULL,
    drag_scale DOUBLE PRECISION NULL,
    wind_instability_scale DOUBLE PRECISION NULL,
    price INTEGER NULL,
    max_scale_scale DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_engine_bolt_ons (
    category                TEXT NOT NULL CHECK (category IN (
        'displacement','valves','pistons','fuel_system','ignition',
        'exhaust','intake','flywheel','manifold','oil_cooling','restrictor'
    )),
    id                      INTEGER NOT NULL,
    engine_id               INTEGER NOT NULL,
    level                   INTEGER NULL,
    is_stock                BOOLEAN NULL,
    manufacturer_id         INTEGER NULL,
    parts_string_id         INTEGER NULL,
    mass_diff               DOUBLE PRECISION NULL,
    weight_dist_diff        DOUBLE PRECISION NULL,
    drag_scale              DOUBLE PRECISION NULL,
    wind_instability_scale  DOUBLE PRECISION NULL,
    moment_inertia          DOUBLE PRECISION NULL,
    torque_scale            DOUBLE PRECISION NULL,
    disp                    INTEGER NULL,
    price                   INTEGER NULL,
    release_order           INTEGER NULL,
    PRIMARY KEY (category, id)
);

CREATE TABLE IF NOT EXISTS core.upgrade_motors (
    id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    level INTEGER NULL,
    motor_id INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    price INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    weight_dist_diff DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_motor_parts (
    id INTEGER NOT NULL PRIMARY KEY,
    motor_id INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    weight_dist_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    torque_scale DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_drivetrains (
    id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    drivetrain_id INTEGER NULL,
    powertrain_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    weight_dist_diff DOUBLE PRECISION NULL,
    level INTEGER NULL,
    manufacturer_id INTEGER NULL,
    price INTEGER NULL,
    is_stock BOOLEAN NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_transmissions (
    id INTEGER NOT NULL PRIMARY KEY,
    drivetrain_id INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    moment_inertia DOUBLE PRECISION NULL,
    gear_shift_time DOUBLE PRECISION NULL,
    requires_clutch_when_shifting INTEGER NULL,
    final_drive_ratio DOUBLE PRECISION NULL,
    num_gears INTEGER NULL,
    gear_ratio0 DOUBLE PRECISION NULL,
    gear_ratio1 DOUBLE PRECISION NULL,
    gear_ratio2 DOUBLE PRECISION NULL,
    gear_ratio3 DOUBLE PRECISION NULL,
    gear_ratio4 DOUBLE PRECISION NULL,
    gear_ratio5 DOUBLE PRECISION NULL,
    gear_ratio6 DOUBLE PRECISION NULL,
    gear_ratio7 DOUBLE PRECISION NULL,
    gear_ratio8 DOUBLE PRECISION NULL,
    cvt_shift_time DOUBLE PRECISION NULL,
    gear_ratio9 DOUBLE PRECISION NULL,
    gear_ratio10 DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_clutches (
    id INTEGER NOT NULL PRIMARY KEY,
    drivetrain_id INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    clutch_friction DOUBLE PRECISION NULL,
    clutch_in_time DOUBLE PRECISION NULL,
    clutch_out_time DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_drivelines (
    id INTEGER NOT NULL PRIMARY KEY,
    drivetrain_id INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    moment_inertia DOUBLE PRECISION NULL,
    one_over_spring_constant DOUBLE PRECISION NULL,
    multiple_of_engine_torque_for_spring DOUBLE PRECISION NULL,
    flex_max_angle DOUBLE PRECISION NULL,
    flex_spring_min DOUBLE PRECISION NULL,
    flex_spring_max DOUBLE PRECISION NULL,
    flex_damper_min DOUBLE PRECISION NULL,
    flex_damper_max DOUBLE PRECISION NULL,
    flex_damper_min_offroad DOUBLE PRECISION NULL,
    flex_damper_max_offroad DOUBLE PRECISION NULL,
    flex_spring_min_wheel_torque DOUBLE PRECISION NULL,
    flex_spring_max_wheel_torque DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_differentials (
    id INTEGER NOT NULL PRIMARY KEY,
    drivetrain_id INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    front_limited_slip_torque_accel DOUBLE PRECISION NULL,
    front_limited_slip_torque_decel DOUBLE PRECISION NULL,
    front_limited_slip_rel_vel_clamp DOUBLE PRECISION NULL,
    front_limited_slip_accel_def_input_torque DOUBLE PRECISION NULL,
    rear_limited_slip_torque_accel DOUBLE PRECISION NULL,
    rear_limited_slip_torque_decel DOUBLE PRECISION NULL,
    rear_limited_slip_rel_vel_clamp DOUBLE PRECISION NULL,
    rear_limited_slip_accel_def_input_torque DOUBLE PRECISION NULL,
    center_limited_slip_torque_accel DOUBLE PRECISION NULL,
    center_limited_slip_torque_decel DOUBLE PRECISION NULL,
    center_limited_slip_rel_vel_clamp DOUBLE PRECISION NULL,
    center_limited_slip_accel_def_input_torque DOUBLE PRECISION NULL,
    rear_torque_split DOUBLE PRECISION NULL,
    tc_profile_id INTEGER NULL,
    differential_profile_id INTEGER NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_tire_compounds (
    id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    tire_compound_id INTEGER NULL,
    manufacturer_id INTEGER NULL,
    price INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    drag_scale DOUBLE PRECISION NULL,
    wind_instability_scale DOUBLE PRECISION NULL,
    requires_graphics INTEGER NULL,
    tire_model_name TEXT NULL,
    wet_tire_model_name TEXT NULL,
    front_tire_pressure DOUBLE PRECISION NULL,
    rear_tire_pressure DOUBLE PRECISION NULL,
    front_track_spacer_offset DOUBLE PRECISION NULL,
    rear_track_spacer_offset DOUBLE PRECISION NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_spring_dampers (
    id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    level INTEGER NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    drag_scale DOUBLE PRECISION NULL,
    wind_instability_scale DOUBLE PRECISION NULL,
    price INTEGER NULL,
    is_stock BOOLEAN NULL,
    suspension_damage_mod_def_id INTEGER NULL,
    tires_damage_mod_def_id INTEGER NULL,
    front_spring_damper_physics_id INTEGER NULL,
    rear_spring_damper_physics_id INTEGER NULL,
    steer_max_angle DOUBLE PRECISION NULL,
    steer_max_angle_filtered DOUBLE PRECISION NULL,
    steering_settings_profile_id INTEGER NULL,
    rear_steering_settings_id INTEGER NULL,
    front_third_spring_id INTEGER NULL,
    rear_third_spring_id INTEGER NULL,
    preload_and_droop_damper_id INTEGER NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_brakes (
    id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    front_brake_size INTEGER NULL,
    front_brake_size_mm DOUBLE PRECISION NULL,
    front_brake_rotor_thickness_mm DOUBLE PRECISION NULL,
    front_brake_drum_depth_mm DOUBLE PRECISION NULL,
    front_brake_non_spinning_mass DOUBLE PRECISION NULL,
    front_brake_type_id INTEGER NULL,
    front_caliper_pistons INTEGER NULL,
    rear_brake_size INTEGER NULL,
    rear_brake_size_mm DOUBLE PRECISION NULL,
    rear_brake_rotor_thickness_mm DOUBLE PRECISION NULL,
    rear_brake_drum_depth_mm DOUBLE PRECISION NULL,
    rear_brake_non_spinning_mass DOUBLE PRECISION NULL,
    rear_brake_type_id INTEGER NULL,
    rear_caliper_pistons INTEGER NULL,
    game_friction_scale_braking DOUBLE PRECISION NULL,
    brake_torque_slider DOUBLE PRECISION NULL,
    brake_bias_slider DOUBLE PRECISION NULL,
    bias_handbrake DOUBLE PRECISION NULL,
    release_point_abs DOUBLE PRECISION NULL,
    front_brake_torque_clamp DOUBLE PRECISION NULL,
    rear_brake_torque_clamp DOUBLE PRECISION NULL,
    damage_mod_def_id INTEGER NULL,
    requires_graphics INTEGER NULL,
    brakes_profile_id INTEGER NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_anti_sway (
    axle                  TEXT NOT NULL CHECK (axle IN ('front','rear')),
    id                    INTEGER NOT NULL,
    ordinal               INTEGER NULL,
    level                 INTEGER NULL,
    is_stock              BOOLEAN NULL,
    manufacturer_id       INTEGER NULL,
    mass_diff             DOUBLE PRECISION NULL,
    price                 INTEGER NULL,
    anti_sway_physics_id  INTEGER NULL,
    release_order         INTEGER NULL,
    PRIMARY KEY (axle, id)
);

CREATE TABLE IF NOT EXISTS core.upgrade_rear_wings (
    id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    sequence INTEGER NULL,
    manufacturer_id INTEGER NULL,
    parts_string_id TEXT NULL,
    mass_diff DOUBLE PRECISION NULL,
    drag_scale DOUBLE PRECISION NULL,
    wind_instability_scale DOUBLE PRECISION NULL,
    price INTEGER NULL,
    aero_physics_id INTEGER NULL,
    requires_graphics INTEGER NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_car_bodies (
    id INTEGER NOT NULL PRIMARY KEY,
    ordinal INTEGER NULL,
    level INTEGER NULL,
    car_body_id INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    requires_graphics INTEGER NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_body_weights (
    id INTEGER NOT NULL PRIMARY KEY,
    car_body_id INTEGER NULL,
    level INTEGER NULL,
    is_stock BOOLEAN NULL,
    manufacturer_id INTEGER NULL,
    mass DOUBLE PRECISION NULL,
    price INTEGER NULL,
    parts_string_id INTEGER NULL,
    initial_mass DOUBLE PRECISION NULL,
    cm_height DOUBLE PRECISION NULL,
    cm_back_front DOUBLE PRECISION NULL,
    cm_left_right DOUBLE PRECISION NULL,
    block_dim_x DOUBLE PRECISION NULL,
    block_dim_y DOUBLE PRECISION NULL,
    block_dim_z DOUBLE PRECISION NULL,
    requires_graphics INTEGER NULL,
    yaw_override DOUBLE PRECISION NULL,
    release_order INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_chassis_stiffness (
    id INTEGER NOT NULL PRIMARY KEY,
    car_body_id INTEGER NULL,
    level INTEGER NULL,
    manufacturer_id INTEGER NULL,
    mass_diff DOUBLE PRECISION NULL,
    weight_dist_diff DOUBLE PRECISION NULL,
    price INTEGER NULL,
    parts_string_id INTEGER NULL,
    cm_height_diff DOUBLE PRECISION NULL,
    is_stock BOOLEAN NULL,
    front_lat_friction_scale DOUBLE PRECISION NULL,
    rear_lat_friction_scale DOUBLE PRECISION NULL,
    front_long_friction_scale DOUBLE PRECISION NULL,
    rear_long_friction_scale DOUBLE PRECISION NULL,
    requires_graphics INTEGER NULL,
    release_order INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.upgrade_body_aero_parts (
    part_kind                       TEXT NOT NULL CHECK (part_kind IN ('front_bumper','rear_bumper','side_skirt','hood')),
    id                              INTEGER NOT NULL,
    car_body_id                     INTEGER NULL,
    level                           INTEGER NULL,
    is_stock                        BOOLEAN NULL,
    sequence                        INTEGER NULL,
    manufacturer_id                 INTEGER NULL,
    parts_string_id                 TEXT NULL,
    mass_diff                       DOUBLE PRECISION NULL,
    weight_dist_diff                DOUBLE PRECISION NULL,
    drag_scale                      DOUBLE PRECISION NULL,
    wind_instability_scale          DOUBLE PRECISION NULL,
    price                           INTEGER NULL,
    aero_physics_id                 INTEGER NULL,
    body_aero_forward_downforce_front DOUBLE PRECISION NULL,
    body_aero_forward_downforce_rear  DOUBLE PRECISION NULL,
    requires_graphics               INTEGER NULL,
    release_order                   INTEGER NULL,
    PRIMARY KEY (part_kind, id)
);

CREATE TABLE IF NOT EXISTS core.upgrade_tire_widths (
    axle                    TEXT NOT NULL CHECK (axle IN ('front','rear')),
    id                      INTEGER NOT NULL,
    car_body_id             INTEGER NULL,
    level                   INTEGER NULL,
    is_stock                BOOLEAN NULL,
    tire_width_mm           INTEGER NULL,
    price                   INTEGER NULL,
    mass_diff               DOUBLE PRECISION NULL,
    drag_scale              DOUBLE PRECISION NULL,
    wind_instability_scale  DOUBLE PRECISION NULL,
    requires_graphics       INTEGER NULL,
    release_order           INTEGER NULL,
    PRIMARY KEY (axle, id)
);

CREATE TABLE IF NOT EXISTS core.upgrade_tire_aspect_ratios (
    axle                 TEXT NOT NULL CHECK (axle IN ('front','rear')),
    id                   INTEGER NOT NULL,
    car_body_id          INTEGER NULL,
    aspect_ratio_offset  DOUBLE PRECISION NULL,
    is_stock             BOOLEAN NULL,
    level                INTEGER NULL,
    price                INTEGER NULL,
    release_order        INTEGER NULL,
    PRIMARY KEY (axle, id)
);

CREATE TABLE IF NOT EXISTS core.upgrade_track_spacings (
    axle           TEXT NOT NULL CHECK (axle IN ('front','rear')),
    id             INTEGER NOT NULL,
    car_body_id    INTEGER NULL,
    spacing_m      DOUBLE PRECISION NULL,
    is_stock       BOOLEAN NULL,
    level          INTEGER NULL,
    price          INTEGER NULL,
    release_order  INTEGER NULL,
    PRIMARY KEY (axle, id)
);

CREATE TABLE IF NOT EXISTS core.upgrade_rim_sizes (
    axle                    TEXT NOT NULL CHECK (axle IN ('front','rear')),
    id                      INTEGER NOT NULL,
    ordinal                 INTEGER NULL,
    level                   INTEGER NULL,
    is_stock                BOOLEAN NULL,
    wheel_diameter_in       INTEGER NULL,
    price                   INTEGER NULL,
    mass_diff               DOUBLE PRECISION NULL,
    drag_scale              DOUBLE PRECISION NULL,
    wind_instability_scale  DOUBLE PRECISION NULL,
    requires_graphics       INTEGER NULL,
    PRIMARY KEY (axle, id)
);

-- Core HTML-Supplemental & Tuner Tables
CREATE TABLE IF NOT EXISTS core.html_extra_swaps (
    car_id              INTEGER NOT NULL REFERENCES core.cars(car_id),
    seq_idx             INTEGER NOT NULL,
    level               INTEGER NULL,
    engine_name         TEXT NULL,
    donor_car_id        INTEGER NULL,
    price               INTEGER NULL,
    mass_diff           DOUBLE PRECISION NULL,
    is_stock            BOOLEAN NULL,
    max_power           INTEGER NULL,
    max_torque          INTEGER NULL,
    engine_id           INTEGER NULL,
    in_sqlite_upgrades  BOOLEAN NOT NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS core.html_extra_tires (
    car_id               INTEGER NOT NULL REFERENCES core.cars(car_id),
    seq_idx              INTEGER NOT NULL,
    level                INTEGER NULL,
    tire_compound_id     INTEGER NULL,
    tire_model_name      TEXT NULL,
    wet_tire_model_name  TEXT NULL,
    front_tire_pressure  DOUBLE PRECISION NULL,
    rear_tire_pressure   DOUBLE PRECISION NULL,
    price                INTEGER NULL,
    is_stock             BOOLEAN NULL,
    in_sqlite_upgrades   BOOLEAN NOT NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS core.html_widebody_kits (
    car_id                              INTEGER NOT NULL REFERENCES core.cars(car_id),
    seq_idx                             INTEGER NOT NULL,
    level                               INTEGER NULL,
    price                               INTEGER NULL,
    mass_diff                           DOUBLE PRECISION NULL,
    width                               DOUBLE PRECISION NULL,
    length                              DOUBLE PRECISION NULL,
    height                              DOUBLE PRECISION NULL,
    wheelbase                           DOUBLE PRECISION NULL,
    model_front_track_outer             DOUBLE PRECISION NULL,
    model_rear_track_outer              DOUBLE PRECISION NULL,
    model_front_stock_ride_height       DOUBLE PRECISION NULL,
    model_rear_stock_ride_height        DOUBLE PRECISION NULL,
    wf                                  INTEGER NULL,
    wr                                  INTEGER NULL,
    stock_width                         DOUBLE PRECISION NULL,
    stock_length                        DOUBLE PRECISION NULL,
    stock_height                        DOUBLE PRECISION NULL,
    stock_wheelbase                     DOUBLE PRECISION NULL,
    stock_model_front_track_outer       DOUBLE PRECISION NULL,
    stock_model_rear_track_outer        DOUBLE PRECISION NULL,
    stock_model_front_stock_ride_height DOUBLE PRECISION NULL,
    stock_model_rear_stock_ride_height  DOUBLE PRECISION NULL,
    sf                                  INTEGER NULL,
    sr                                  INTEGER NULL,
    width_diff_cm                       INTEGER NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS core.html_drive_modes (
    raw_car_id   INTEGER NOT NULL PRIMARY KEY,
    core_car_id  INTEGER NULL REFERENCES core.cars(car_id),
    mode_id      INTEGER NULL,
    mods         TEXT[] NULL,
    ov           JSONB NULL,
    drag         DOUBLE PRECISION NULL,
    df           DOUBLE PRECISION NULL,
    dof          DOUBLE PRECISION NULL,
    dt           TEXT NULL
);

CREATE TABLE IF NOT EXISTS core.html_tiers (
    car_id      INTEGER NOT NULL REFERENCES core.cars(car_id),
    seq_idx     INTEGER NOT NULL,
    tier_idx    INTEGER NULL,
    group_idx   INTEGER NULL,
    tier_name   TEXT NULL,
    group_name  TEXT NULL,
    drive       TEXT NULL,
    difficulty  TEXT NULL,
    tire        TEXT NULL,
    role        TEXT NULL,
    note        TEXT NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS core.html_tier_summary (
    car_id     INTEGER NOT NULL REFERENCES core.cars(car_id),
    seq_idx    INTEGER NOT NULL,
    tier_idx   INTEGER NULL,
    group_idx  INTEGER NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS core.html_suspension_links (
    car_id                   INTEGER NOT NULL PRIMARY KEY REFERENCES core.cars(car_id),
    front_susp_type_id       INTEGER NULL,
    front_susp_type_name     TEXT NULL,
    front_susp_profile_code  TEXT NULL,
    rear_susp_type_id        INTEGER NULL,
    rear_susp_type_name      TEXT NULL,
    rear_susp_profile_code   TEXT NULL,
    steer_set_id             INTEGER NULL,
    steer_set_name           TEXT NULL,
    steer_turn               DOUBLE PRECISION NULL,
    steer_gees               DOUBLE PRECISION NULL,
    steer_fast               DOUBLE PRECISION NULL,
    rear_steer_id            INTEGER NULL,
    rear_steer_name          TEXT NULL,
    rear_steer_frac          DOUBLE PRECISION NULL,
    rear_steer_ls            DOUBLE PRECISION NULL,
    rear_steer_hs            DOUBLE PRECISION NULL,
    rear_steer_cs            DOUBLE PRECISION NULL,
    steer_max_angle          DOUBLE PRECISION NULL
);

CREATE TABLE IF NOT EXISTS core.html_car_games (
    car_id      INTEGER NOT NULL REFERENCES core.cars(car_id),
    seq_idx     INTEGER NOT NULL,
    game_title  TEXT NOT NULL,
    PRIMARY KEY (car_id, seq_idx)
);

CREATE TABLE IF NOT EXISTS core.buckets (
    bucket_id             INTEGER NOT NULL PRIMARY KEY,
    p                     INTEGER NULL,
    o                     INTEGER NULL,
    zh                    TEXT NULL,
    tw                    TEXT NULL,
    en                    TEXT NULL,
    tuner_hash            TEXT NULL,
    tuner_wheelbase_mm    DOUBLE PRECISION NULL,
    tuner_front_track_mm  DOUBLE PRECISION NULL,
    tuner_rear_track_mm   DOUBLE PRECISION NULL,
    tuner_hidden          BOOLEAN NULL
);

CREATE TABLE IF NOT EXISTS core.tuner_car_bucket_map (
    car_id        INTEGER NOT NULL PRIMARY KEY REFERENCES core.cars(car_id),
    bucket_names  TEXT[] NOT NULL
);

CREATE TABLE IF NOT EXISTS core.countries (
    country_id   INTEGER NOT NULL PRIMARY KEY,
    name         TEXT NULL,
    region_id    INTEGER NULL,
    region_name  TEXT NULL,
    car_count    INTEGER NULL
);

CREATE TABLE IF NOT EXISTS core.glossary (
    seq_idx      INTEGER NOT NULL PRIMARY KEY,
    table_name   TEXT NULL,
    field_name   TEXT NULL,
    cn_name      TEXT NULL,
    unit         TEXT NULL,
    description  TEXT NULL
);

CREATE TABLE IF NOT EXISTS core.fk_dictionaries (
    field_name  TEXT NOT NULL,
    code_id     INTEGER NOT NULL,
    label       TEXT NULL,
    PRIMARY KEY (field_name, code_id)
);

-- Explicit Indexes on core Foreign Keys & Lookup Columns
CREATE INDEX IF NOT EXISTS idx_core_cars_media_name ON core.cars (media_name);
CREATE INDEX IF NOT EXISTS idx_core_cars_make_id ON core.cars (make_id);
CREATE INDEX IF NOT EXISTS idx_core_cars_stock_wheel_id ON core.cars (stock_wheel_id);
CREATE INDEX IF NOT EXISTS idx_core_cars_country_id ON core.cars (country_id);
CREATE INDEX IF NOT EXISTS idx_core_cars_bucket_id ON core.cars (bucket_id);
CREATE INDEX IF NOT EXISTS idx_core_cars_data_source ON core.cars (data_source, has_full_physics);
CREATE INDEX IF NOT EXISTS idx_core_wheels_media_name ON core.wheels (media_name);
CREATE INDEX IF NOT EXISTS idx_core_motors_torque_curve_id ON core.motors (torque_curve_full_throttle_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_engines_ordinal ON core.upgrade_engines (ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_engines_engine_id ON core.upgrade_engines (engine_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_fi_engine_id ON core.upgrade_forced_induction (engine_id, fi_kind, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_fi_kind ON core.upgrade_forced_induction (fi_kind);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_camshafts_engine_id ON core.upgrade_camshafts (engine_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_camshafts_curve_id ON core.upgrade_camshafts (torque_curve_full_throttle_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_intercoolers_engine_id ON core.upgrade_intercoolers (engine_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_bolt_ons_cat_eng ON core.upgrade_engine_bolt_ons (category, engine_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_bolt_ons_engine_id ON core.upgrade_engine_bolt_ons (engine_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_motors_ordinal ON core.upgrade_motors (ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_motors_motor_id ON core.upgrade_motors (motor_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_motor_parts_motor_id ON core.upgrade_motor_parts (motor_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_drivetrains_ordinal ON core.upgrade_drivetrains (ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_drivetrains_dt_id ON core.upgrade_drivetrains (drivetrain_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_transmissions_dt_id ON core.upgrade_transmissions (drivetrain_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_clutches_dt_id ON core.upgrade_clutches (drivetrain_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_drivelines_dt_id ON core.upgrade_drivelines (drivetrain_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_differentials_dt_id ON core.upgrade_differentials (drivetrain_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_tire_compounds_ord ON core.upgrade_tire_compounds (ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_tire_compounds_cid ON core.upgrade_tire_compounds (tire_compound_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_spring_dampers_ord ON core.upgrade_spring_dampers (ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_spring_dampers_phys ON core.upgrade_spring_dampers (front_spring_damper_physics_id, rear_spring_damper_physics_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_brakes_ordinal ON core.upgrade_brakes (ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_anti_sway_ord ON core.upgrade_anti_sway (axle, ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_anti_sway_phys ON core.upgrade_anti_sway (anti_sway_physics_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_rear_wings_ord ON core.upgrade_rear_wings (ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_rear_wings_aero ON core.upgrade_rear_wings (aero_physics_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_car_bodies_ord ON core.upgrade_car_bodies (ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_car_bodies_cb_id ON core.upgrade_car_bodies (car_body_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_body_weights_cb_id ON core.upgrade_body_weights (car_body_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_chassis_stiff_cb_id ON core.upgrade_chassis_stiffness (car_body_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_body_aero_cb_id ON core.upgrade_body_aero_parts (part_kind, car_body_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_body_aero_phys ON core.upgrade_body_aero_parts (aero_physics_id);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_tire_widths_cb_id ON core.upgrade_tire_widths (axle, car_body_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_tire_aspect_cb_id ON core.upgrade_tire_aspect_ratios (axle, car_body_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_track_spacings_cb_id ON core.upgrade_track_spacings (axle, car_body_id, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_upgrade_rim_sizes_ord ON core.upgrade_rim_sizes (axle, ordinal, is_stock);
CREATE INDEX IF NOT EXISTS idx_core_html_extra_swaps_car_id ON core.html_extra_swaps (car_id);
CREATE INDEX IF NOT EXISTS idx_core_html_extra_swaps_eng_id ON core.html_extra_swaps (engine_id);
CREATE INDEX IF NOT EXISTS idx_core_html_extra_tires_car_id ON core.html_extra_tires (car_id);
CREATE INDEX IF NOT EXISTS idx_core_html_extra_tires_cid ON core.html_extra_tires (tire_compound_id);
CREATE INDEX IF NOT EXISTS idx_core_html_drive_modes_core_car ON core.html_drive_modes (core_car_id);

-- -----------------------------------------------------------------------------
-- 6. physics Metadata Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS physics.constants (
    constant_key   TEXT PRIMARY KEY,
    category       TEXT NOT NULL,
    numeric_value  DOUBLE PRECISION NULL,
    exact_numeric  NUMERIC NULL,
    unit           TEXT NOT NULL,
    source_file    TEXT NOT NULL,
    description    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS physics.domain_annotations (
    annotation_key  TEXT PRIMARY KEY,
    category        TEXT NOT NULL CHECK (category IN ('schema_gotcha','validated_rule','blind_spot','pending_gap','data_anomaly')),
    severity        TEXT NOT NULL CHECK (severity IN ('critical','high','medium','low')),
    source_ref      TEXT NOT NULL,
    affected_tables TEXT[] NOT NULL,
    summary         TEXT NOT NULL,
    details         TEXT NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('active_rule','calibrated','open_blind_spot','pending_gap','documented_anomaly'))
);

COMMIT;
