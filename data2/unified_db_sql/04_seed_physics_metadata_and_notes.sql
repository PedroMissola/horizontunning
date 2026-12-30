-- =============================================================================
-- 04_seed_physics_metadata_and_notes.sql
-- FH6 Unified Physics & Car Database — Physics Constants & Domain Annotations
-- Owner: Equipe 3 — Engenharia de Fisica & PL/pgSQL (Physics Engine)
-- Idempotent: Safe for repeated execution via psql -v ON_ERROR_STOP=1
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. physics.constants
-- -----------------------------------------------------------------------------
INSERT INTO physics.constants (
    constant_key, category, numeric_value, exact_numeric, unit, source_file, description
) VALUES
    -- Unit conversions & physical constants (PhysicsConstants.cs, UnitConverter.cs, Converters.cs, fh6_db.py)
    ('InchToMeter', 'unit_conversion', 0.0254::double precision, 0.0254, 'm/in', 'Services/PhysicsConstants.cs', 'Length conversion: inches to meters'),
    ('MmPerInch', 'unit_conversion', 25.4::double precision, 25.4, 'mm/in', 'Services/PhysicsConstants.cs', 'Length conversion: millimeters per inch'),
    ('MmToM', 'unit_conversion', 0.001::double precision, 0.001, 'm/mm', 'Services/SuspensionCalculator.cs', 'Length conversion: millimeters to meters'),
    ('MToMm', 'unit_conversion', 1000.0::double precision, 1000.0, 'mm/m', 'ViewModels/CarSpecController.cs', 'Length conversion: meters (Data_CarBody, RideHeight, TrackSpacing) to millimeters'),
    ('HpToWatt', 'unit_conversion', 745.7::double precision, 745.7, 'W/HP', 'Services/PhysicsConstants.cs', 'Power conversion: mechanical HP to Watts'),
    ('KwToHp', 'unit_conversion', 1.341::double precision, 1.341, 'HP/kW', 'Services/PhysicsConstants.cs', 'Power conversion: kW (EngineGraphingMaxPower) to HP'),
    ('DeciKwToHp', 'unit_conversion', 0.1341::double precision, 0.1341, 'HP/(0.1kW)', 'Services/PhysicsConstants.cs', 'Power conversion: game 0.1-kW units (SimPeakPower) to HP (1.341 * 0.1)'),
    ('NmRpmToHp', 'unit_conversion', 7121.07::double precision, 7121.07, '(Nm*RPM)/HP', 'Services/PhysicsConstants.cs', 'Torque * RPM to HP divisor (HpToWatt * 60 / (2 * pi))'),
    ('PowerKwFactor', 'unit_conversion', 9549.0::double precision, 9549.0, '(Nm*RPM)/kW', 'MIGRATION_CHECKLIST.md', 'Torque * RPM to kW divisor (note PowerCalculator.cs uses NmRpmToHp=7121.07 for HP)'),
    ('MsToKmh', 'unit_conversion', 3.6::double precision, 3.6, '(km/h)/(m/s)', 'Services/PhysicsConstants.cs', 'Speed conversion: m/s to km/h'),
    ('MphToMs', 'unit_conversion', 0.44704::double precision, 0.44704, '(m/s)/mph', 'ViewModels/CarSpecController.cs', 'Speed conversion: mph (TopSpeed-mph) to m/s'),
    ('MphToKmh', 'unit_conversion', 1.60934::double precision, 1.60934, '(km/h)/mph', 'Services/GearingCalculator.cs', 'Speed conversion: mph (Hale trap speed) to km/h'),
    ('KmhToMph', 'unit_conversion', 0.6214::double precision, 0.6214, 'mph/(km/h)', 'Services/UnitConverter.cs', 'Display speed conversion: km/h to mph'),
    ('NmmToNm', 'unit_conversion', 1000.0::double precision, 1000.0, '(N/m)/(N/mm)', 'Services/PhysicsConstants.cs', 'Spring rate conversion: N/mm to N/m'),
    ('NmmToLbsIn', 'unit_conversion', 5.710::double precision, 5.710, '(lbs/in)/(N/mm)', 'Services/PhysicsConstants.cs', 'Spring rate display conversion: N/mm to lbs/in (no x10 factor)'),
    ('KgfToN', 'unit_conversion', 9.807::double precision, 9.807, '(N/mm)/(kgf/mm)', 'Converters/Converters.cs', 'Display-only conversion factor between N/mm and kgf/mm (never applied to DB spring rates)'),
    ('SpringDisplayScaleFactor', 'display_scale', 10.0::double precision, 10.0, 'dimensionless', 'Converters/Converters.cs', 'Intentional x10 display multiplier applied to N/mm and kgf/mm spring displays (not lbs/in)'),
    ('SPRING_DISPLAY_SCALE', 'display_scale', 1.6667::double precision, 1.6667, 'dimensionless', 'fh6_db.py', 'Python helper default DB N/mm to game UI display scale when mass unknown'),
    ('SPRING_SCALE_FIT_INTERCEPT', 'display_scale', 0.342::double precision, 0.342, 'dimensionless', 'fh6_db.py', 'Python helper spring_display_scale linear fit intercept'),
    ('SPRING_SCALE_FIT_SLOPE', 'display_scale', 0.000647::double precision, 0.000647, '1/kg', 'fh6_db.py', 'Python helper spring_display_scale linear fit slope vs mass_kg'),
    ('SPRING_SCALE_KNOWN_3250', 'display_scale', 1.667::double precision, 1.667, 'dimensionless', 'fh6_db.py', 'Measured game spring display scale for Car 3250 (MER_E63SAMG_18)'),
    ('SPRING_SCALE_KNOWN_2542', 'display_scale', 1.51::double precision, 1.51, 'dimensionless', 'fh6_db.py', 'Measured game spring display scale for Car 2542 (ALF_Giulia_16)'),
    ('SPRING_SCALE_KNOWN_3369', 'display_scale', 1.41::double precision, 1.41, 'dimensionless', 'fh6_db.py', 'Measured game spring display scale for Car 3369 (CHE_Corvette_20)'),
    ('SPRING_SCALE_KNOWN_3413', 'display_scale', 1.28::double precision, 1.28, 'dimensionless', 'fh6_db.py', 'Measured game spring display scale for Car 3413 (VW_GolfR_19)'),
    ('PsiToBar', 'unit_conversion', 0.0689476::double precision, 0.0689476, 'bar/PSI', 'Services/TireCalculator.cs', 'Tire pressure conversion: PSI to bar'),
    ('BarToPsi', 'unit_conversion', 14.504::double precision, 14.504, 'PSI/bar', 'Services/UnitConverter.cs', 'Tire pressure display conversion: bar to PSI'),
    ('KgToLb', 'unit_conversion', 2.2046::double precision, 2.2046, 'lb/kg', 'Services/UnitConverter.cs', 'Display mass conversion: kg to lb'),
    ('KgToLbPrecise', 'unit_conversion', 2.20462::double precision, 2.20462, 'lb/kg', 'Services/GearingCalculator.cs', 'Mass conversion kg to lb in Hale drag trap speed formula'),
    ('NmToLbFt', 'unit_conversion', 0.73756::double precision, 0.73756, '(lb*ft)/Nm', 'Services/UnitConverter.cs', 'Display torque conversion: Nm to lb-ft'),
    ('HpToKwDisplay', 'unit_conversion', 0.7457::double precision, 0.7457, 'kW/HP', 'Services/UnitConverter.cs', 'Display power conversion: HP to kW'),
    ('HpToPsDisplay', 'unit_conversion', 1.01387::double precision, 1.01387, 'PS/HP', 'Services/UnitConverter.cs', 'Display power conversion: HP to metric PS'),
    ('RadSToRPM', 'unit_conversion', 9.549296585513721::double precision, NULL, 'RPM/(rad/s)', 'Services/PowerCalculator.cs', 'Angular velocity conversion: 60 / (2 * pi)'),
    ('GravityMs2', 'physical', 9.81::double precision, 9.81, 'm/s^2', 'Services/PhysicsConstants.cs', 'Standard gravitational acceleration'),
    ('AirDensity', 'physical', 1.225::double precision, 1.225, 'kg/m^3', 'Services/PhysicsConstants.cs', 'Standard sea-level air density at 15 C'),
    ('CurbWeightToKg', 'unit_conversion', 100.0::double precision, 100.0, 'kg/unit', 'ViewModels/CarSpecController.cs', 'Data_Car.CurbWeight multiplier to kg'),
    ('SimTorqueToNm', 'unit_conversion', 100.0::double precision, 100.0, 'Nm/unit', 'Services/PowerCalculator.cs', 'Data_Car.SimPeakTorque multiplier (centi-Nm to Nm)'),
    ('PtwReferenceHpPerKg', 'empirical_ref', 0.25::double precision, 0.25, 'HP/kg', 'Services/PhysicsConstants.cs', 'Power-to-weight threshold above which aero/alignment/suspension add power bias'),
    ('RefMassKg', 'empirical_ref', 1500.0::double precision, 1500.0, 'kg', 'Services/PhysicsConstants.cs', 'Reference vehicle mass used to scale mass-dependent factors'),

    -- DB Keying & Empirical Mass/Inertia Calibration (Fh6DatabaseService.cs, SelectedParts.cs, TuningPhysicsContext.cs)
    ('FiKindStride', 'db_keying', 100000000.0::double precision, 100000000, 'id_offset', 'Services/Fh6DatabaseService.cs', 'ID stride disambiguating forced-induction tables'),
    ('FiOffsetSingle', 'db_keying', 100000000.0::double precision, 100000000, 'id_offset', 'Services/Fh6DatabaseService.cs', 'ID offset for List_UpgradeEngineTurboSingle (1 * FiKindStride)'),
    ('FiOffsetTwin', 'db_keying', 200000000.0::double precision, 200000000, 'id_offset', 'Services/Fh6DatabaseService.cs', 'ID offset for List_UpgradeEngineTurboTwin (2 * FiKindStride)'),
    ('FiOffsetCsc', 'db_keying', 300000000.0::double precision, 300000000, 'id_offset', 'Services/Fh6DatabaseService.cs', 'ID offset for List_UpgradeEngineCSC (3 * FiKindStride)'),
    ('FiOffsetDsc', 'db_keying', 400000000.0::double precision, 400000000, 'id_offset', 'Services/Fh6DatabaseService.cs', 'ID offset for List_UpgradeEngineDSC (4 * FiKindStride)'),
    ('CarBodyIdMultiplier', 'db_keying', 1000.0::double precision, 1000, 'multiplier', 'Models/SelectedParts.cs', 'Stock CarBodyId = CarDbId * 1000'),
    ('WheelTierMassCoef', 'mass_calibration', 0.0000499::double precision, 0.0000499, 'kg/(tier*in^2*mm)', 'Models/SelectedParts.cs', 'Wheel-style weight delta coef per axle: (stockTier - tier) * 4.99e-5 * d^2 * w * 0.5'),
    ('TireWidthMassCoef', 'mass_calibration', 2.6::double precision, 2.6, 'dimensionless', 'Models/SelectedParts.cs', 'Tire-width MassDiff calibration multiplier (applied only when axle wheel style is stock)'),
    ('RimSizeMassCoef', 'mass_calibration', 1.10::double precision, 1.10, 'dimensionless', 'Models/SelectedParts.cs', 'Rim-diameter MassDiff calibration multiplier (applied only when axle wheel style is stock)'),
    ('WheelInertiaShapeFactor', 'inertia', 0.6::double precision, 0.6, 'dimensionless', 'Services/TuningPhysicsContext.cs', 'Rotational inertia wheel geometry factor I = 0.6 * m * r^2'),
    ('RotationalInertiaMin', 'inertia', 0.7::double precision, 0.7, 'dimensionless', 'Services/TuningPhysicsContext.cs', 'Minimum clamp for RotationalInertiaFactor (feeds Expl_Inertia only)'),
    ('RotationalInertiaMax', 'inertia', 1.3::double precision, 1.3, 'dimensionless', 'Services/TuningPhysicsContext.cs', 'Maximum clamp for RotationalInertiaFactor (feeds Expl_Inertia only)'),
    ('WeightDistMinPct', 'mass_calibration', 10.0::double precision, 10.0, '%', 'ViewModels/MainViewModel.cs', 'Lower clamp for front weight distribution percentage after part WeightDistDiff'),
    ('WeightDistMaxPct', 'mass_calibration', 90.0::double precision, 90.0, '%', 'ViewModels/MainViewModel.cs', 'Upper clamp for front weight distribution percentage after part WeightDistDiff'),

    -- PowerCalculator constants
    ('GameRedlineScale', 'power_engine', 1.108::double precision, 1.108, 'dimensionless', 'Services/PowerCalculator.cs', 'In-game rev limiter sits 10.8% above DB RedlineRPM / SimRedlineAngVel'),
    ('MinValidValue', 'power_engine', 0.1::double precision, 0.1, 'HP/Nm/scale', 'Services/PowerCalculator.cs', 'Epsilon threshold below which power/torque/scale is treated as absent'),
    ('TorqueCurvePoints', 'power_engine', 96.0::double precision, 96, 'samples', 'Services/PowerCalculator.cs', 'Number of points in synthetic fallback torque curves'),
    ('ResampledCurvePoints', 'power_engine', 96.0::double precision, 96, 'samples', 'Services/PowerCalculator.cs', 'Number of points in resampled torque/power curves over 0..MaxRPM'),
    ('STBaseEff', 'power_engine', 0.935::double precision, 0.935, 'efficiency', 'Services/PowerCalculator.cs', 'SingleTurbo linear pressure-efficiency factor (calibrated on Fairlady Z 03)'),
    ('TTBaseEff', 'power_engine', 0.935::double precision, 0.935, 'efficiency', 'Services/PowerCalculator.cs', 'TwinTurbo linear pressure-efficiency factor (calibrated on Fairlady Z 03)'),
    ('CSCBaseEff', 'power_engine', 0.874::double precision, 0.874, 'efficiency', 'Services/PowerCalculator.cs', 'Centrifugal supercharger linear pressure-efficiency factor'),
    ('DSCBaseEff', 'power_engine', 0.904::double precision, 0.904, 'efficiency', 'Services/PowerCalculator.cs', 'Positive-displacement supercharger linear pressure-efficiency factor'),
    ('CscTorqueRatio', 'power_engine', 0.426::double precision, 0.426, 'dimensionless', 'Services/PowerCalculator.cs', 'CSC torque-vs-power efficiency ratio (less low-end torque gain)'),
    ('TurboSpoolFraction', 'power_engine', 0.35::double precision, 0.35, 'fraction_rpm', 'Services/PowerCalculator.cs', 'Normal turbo spool ramp fraction of MaxRPM'),
    ('TurboSpoolFractionAntiLag', 'power_engine', 0.15::double precision, 0.15, 'fraction_rpm', 'Services/PowerCalculator.cs', 'Anti-lag turbo spool ramp fraction of MaxRPM'),
    ('BaseScaleMaxCap', 'power_engine', 20.0::double precision, 20.0, 'dimensionless', 'Services/PowerCalculator.cs', 'Upper cap on combined torqueScale * partScale'),
    ('PartScaleMinClamp', 'power_engine', 0.1::double precision, 0.1, 'dimensionless', 'Services/PowerCalculator.cs', 'Lower clamp on accumulated bolt-on partScale'),
    ('PartScaleTolerance', 'power_engine', 0.005::double precision, 0.005, 'dimensionless', 'Services/PowerCalculator.cs', 'Minimum |TorqueScale - 1.0| required for a bolt-on part to be applied'),
    ('NoAnchorPowerCapFraction', 'power_engine', 0.3::double precision, 0.3, 'dimensionless', 'Services/PowerCalculator.cs', 'Fallback stock power fraction of EngineGraphingMaxPower when no anchor/curve exists'),
    ('NoAnchorTorqueCapFraction', 'power_engine', 0.5::double precision, 0.5, 'dimensionless', 'Services/PowerCalculator.cs', 'Fallback stock torque fraction of EngineGraphingMaxTorque when no anchor/curve exists'),

    -- Aero, CdA & Speed Solver (CalculationHelpers.cs, CarSpecController.cs, CarCard.cs, AeroCalculator.cs)
    ('RevLimitFraction', 'gearing', 0.95::double precision, 0.95, 'fraction_rpm', 'Services/CalculationHelpers.cs', 'Automatic-shift target fraction of MaxRPM'),
    ('TargetSpeedCapKmh', 'aero_speed', 700.0::double precision, 700.0, 'km/h', 'Services/CalculationHelpers.cs', 'Maximum target/effective speed clamp'),
    ('MinSpeedKmh', 'aero_speed', 60.0::double precision, 60.0, 'km/h', 'Services/CalculationHelpers.cs', 'Minimum effective/max speed clamp'),
    ('MaxNewtonIterations', 'aero_speed', 15.0::double precision, 15, 'iterations', 'Services/CalculationHelpers.cs', 'Newton-Raphson iteration cap for effective top-speed solve'),
    ('AeroDragFactor', 'aero_speed', 0.001787::double precision, 0.001787, 'm^2/kg', 'Services/CalculationHelpers.cs', 'Induced CdA per kg of wing downforce (scaled by GameDragScale)'),
    ('CdATotalFloor', 'aero_speed', 0.3::double precision, 0.3, 'm^2', 'Services/CalculationHelpers.cs', 'Minimum total CdA in Newton-Raphson solver'),
    ('CdACorrectionFactor', 'aero_speed', 0.80::double precision, 0.80, 'dimensionless', 'ViewModels/CarSpecController.cs', 'Strips rolling-resistance & drivetrain losses from stock top-speed CdA back-solve'),
    ('CdABackSolveMin', 'aero_speed', 0.15::double precision, 0.15, 'm^2', 'ViewModels/CarSpecController.cs', 'Lower clamp for back-solved stock body CdA'),
    ('CdABackSolveMax', 'aero_speed', 3.0::double precision, 3.0, 'm^2', 'ViewModels/CarSpecController.cs', 'Upper clamp for back-solved stock body CdA'),
    ('CdAFallbackMin', 'aero_speed', 0.30::double precision, 0.30, 'm^2', 'Models/CarCard.cs', 'Lower clamp for mass/tire-profile fallback CdABodyEstimate'),
    ('CdAFallbackMax', 'aero_speed', 2.00::double precision, 2.00, 'm^2', 'Models/CarCard.cs', 'Upper clamp for mass/tire-profile fallback CdABodyEstimate'),
    ('SeasonGrip_Winter', 'season', 0.85::double precision, 0.85, 'grip_factor', 'Services/CalculationHelpers.cs', 'Winter surface grip multiplier'),
    ('SeasonGrip_Autumn', 'season', 0.95::double precision, 0.95, 'grip_factor', 'Services/CalculationHelpers.cs', 'Autumn surface grip multiplier'),
    ('SeasonGrip_Spring', 'season', 1.00::double precision, 1.00, 'grip_factor', 'Services/CalculationHelpers.cs', 'Spring surface grip multiplier'),
    ('SeasonGrip_Summer', 'season', 1.05::double precision, 1.05, 'grip_factor', 'Services/CalculationHelpers.cs', 'Summer surface grip multiplier'),

    -- Tire, Alignment, Suspension, Brake, Differential, Gearing, LaunchControl constants
    ('TirePressureAbsoluteMin', 'tire', 1.0::double precision, 1.0, 'bar', 'Models/TuningConstraints.cs', 'Absolute minimum tire pressure constraint (bar)'),
    ('TirePressureAbsoluteMax', 'tire', 3.8::double precision, 3.8, 'bar', 'Models/TuningConstraints.cs', 'Absolute maximum tire pressure constraint (bar)'),
    ('TirePressureMassRef', 'tire', 1400.0::double precision, 1400.0, 'kg', 'Services/TireCalculator.cs', 'Reference mass for tire pressure load compensation'),
    ('TirePressureMassSlope', 'tire', 0.35::double precision, 0.35, 'bar/1000kg', 'Services/TireCalculator.cs', 'Tire pressure shift per 1000 kg mass delta'),
    ('TirePressureWidthRefMm', 'tire', 275.0::double precision, 275.0, 'mm', 'Services/TireCalculator.cs', 'Reference tire width for tanh width correction'),
    ('TirePressureWidthSlope', 'tire', 0.20::double precision, 0.20, 'bar', 'Services/TireCalculator.cs', 'Amplitude of tanh width pressure correction'),
    ('CamberMin', 'alignment', -5.0::double precision, -5.0, 'deg', 'Services/AlignmentCalculator.cs', 'Minimum camber angle'),
    ('CamberMax', 'alignment', 0.0::double precision, 0.0, 'deg', 'Services/AlignmentCalculator.cs', 'Maximum camber angle'),
    ('ToeMin', 'alignment', -1.0::double precision, -1.0, 'deg', 'Services/AlignmentCalculator.cs', 'Minimum toe angle'),
    ('ToeMax', 'alignment', 1.0::double precision, 1.0, 'deg', 'Services/AlignmentCalculator.cs', 'Maximum toe angle'),
    ('CasterMin', 'alignment', 3.0::double precision, 3.0, 'deg', 'Services/AlignmentCalculator.cs', 'Minimum caster angle'),
    ('CasterMax', 'alignment', 7.0::double precision, 7.0, 'deg', 'Services/AlignmentCalculator.cs', 'Maximum caster angle'),
    ('ReferenceReboundRatio', 'suspension', 0.65::double precision, 0.65, 'damping_ratio', 'Services/SuspensionCalculator.cs', 'Reference critical damping ratio mapped to DefDampenReboundRate'),
    ('ReferenceBumpRatio', 'suspension', 0.40::double precision, 0.40, 'damping_ratio', 'Services/SuspensionCalculator.cs', 'Reference critical damping ratio mapped to DefDampenBumpRate'),
    ('BaseBrakePressurePct', 'brakes', 125.0::double precision, 125.0, '%', 'Services/BrakeCalculator.cs', 'Baseline brake pressure percentage before friction/mass/speed/slider scaling'),
    ('BrakeBalanceMin', 'brakes', 30.0::double precision, 30.0, '%_front', 'Services/BrakeCalculator.cs', 'Minimum clamped front brake balance percentage'),
    ('BrakeBalanceMax', 'brakes', 70.0::double precision, 70.0, '%_front', 'Services/BrakeCalculator.cs', 'Maximum clamped front brake balance percentage'),
    ('BrakePressureMin', 'brakes', 50.0::double precision, 50.0, '%', 'Services/BrakeCalculator.cs', 'Minimum clamped brake pressure percentage'),
    ('BrakePressureMax', 'brakes', 200.0::double precision, 200.0, '%', 'Services/BrakeCalculator.cs', 'Maximum clamped brake pressure percentage'),
    ('BrakeTorqueSliderNeutral', 'brakes', 0.5::double precision, 0.5, 'slider', 'Services/BrakeCalculator.cs', 'Neutral BrakeTorqueSlider value (= 100% torque)'),
    ('DiffPtwThreshold', 'differential', 0.20::double precision, 0.20, 'HP/kg', 'Services/DifferentialCalculator.cs', 'Local power-to-weight threshold for differential lock scaling'),
    ('CenterDiffBiasMin', 'differential', 0.30::double precision, 0.30, 'fraction', 'Services/DifferentialCalculator.cs', 'Minimum AWD center diff rear bias fraction (30%)'),
    ('CenterDiffBiasMax', 'differential', 0.85::double precision, 0.85, 'fraction', 'Services/DifferentialCalculator.cs', 'Maximum AWD center diff rear bias fraction (85%)'),
    ('GearRatioMin', 'gearing', 0.48::double precision, 0.48, 'ratio', 'Services/CalculationHelpers.cs', 'Minimum legal Forza gear ratio'),
    ('GearRatioMax', 'gearing', 6.00::double precision, 6.00, 'ratio', 'Services/CalculationHelpers.cs', 'Maximum legal Forza gear ratio'),
    ('DefaultFinalDriveMin', 'gearing', 2.2::double precision, 2.2, 'ratio', 'Models/TuningConstraints.cs', 'Default minimum final drive ratio constraint'),
    ('DefaultFinalDriveMax', 'gearing', 6.1::double precision, 6.1, 'ratio', 'Models/TuningConstraints.cs', 'Default maximum final drive ratio constraint'),
    ('HardMaxGears', 'gearing', 10.0::double precision, 10, 'gears', 'Services/GearingCalculator.cs', 'Maximum supported gearbox speed count'),
    ('HaleDragTrapCoeff', 'gearing', 234.0::double precision, 234.0, 'mph/(HP/lb)^(1/3)', 'Services/GearingCalculator.cs', 'Hale empirical quarter-mile trap speed coefficient'),
    ('DragDistFactorQuarter', 'gearing', 1.00::double precision, 1.00, 'dimensionless', 'Services/GearingCalculator.cs', 'Drag trap speed distance multiplier for Quarter mile'),
    ('DragDistFactorHalf', 'gearing', 1.25::double precision, 1.25, 'dimensionless', 'Services/GearingCalculator.cs', 'Drag trap speed distance multiplier for Half mile'),
    ('DragDistFactorMile', 'gearing', 1.65::double precision, 1.65, 'dimensionless', 'Services/GearingCalculator.cs', 'Drag trap speed distance multiplier for Mile (recalibrated from 1.50)'),
    ('DragSpeedFactorQuarter', 'gearing', 0.82::double precision, 0.82, 'dimensionless', 'Services/GearingCalculator.cs', 'Physical ceiling fraction of effectiveMaxKmh for Quarter mile'),
    ('DragSpeedFactorHalf', 'gearing', 0.91::double precision, 0.91, 'dimensionless', 'Services/GearingCalculator.cs', 'Physical ceiling fraction of effectiveMaxKmh for Half mile'),
    ('DragSpeedFactorMile', 'gearing', 1.00::double precision, 1.00, 'dimensionless', 'Services/GearingCalculator.cs', 'Physical ceiling fraction of effectiveMaxKmh for Mile'),
    ('DragTrapSpeedFloorKmh', 'gearing', 80.0::double precision, 80.0, 'km/h', 'Services/GearingCalculator.cs', 'Minimum drag trap target speed'),
    ('GearBandMin', 'gearing', 1.28::double precision, 1.28, 'dimensionless', 'Services/GearingCalculator.cs', 'Minimum per-gear speed band factor in CalcRecommendedGearCount'),
    ('GearBandMax', 'gearing', 1.62::double precision, 1.62, 'dimensionless', 'Services/GearingCalculator.cs', 'Maximum per-gear speed band factor in CalcRecommendedGearCount'),
    ('RpmForFirstGearCountCap', 'gearing', 7500.0::double precision, 7500.0, 'RPM', 'Services/GearingCalculator.cs', 'RPM cap when estimating 1st-gear speed in CalcRecommendedGearCount'),
    ('RpmDropFixMaxRatioIncrease', 'gearing', 1.25::double precision, 1.25, 'dimensionless', 'Services/GearingCalculator.cs', 'Max per-pass gear ratio increase (25%) in RpmDropFix'),
    ('RpmDropFixShiftCapFrac', 'gearing', 0.65::double precision, 0.65, 'fraction_rpm', 'Services/GearingCalculator.cs', 'minSafeRpm upper cap fraction of PowerPeakRPM in RpmDropFix'),
    ('TorqueCrossoverBisectionMaxIter', 'gearing', 40.0::double precision, 40, 'iterations', 'Services/TorqueCurveSampler.cs', 'Maximum bisection iterations in SolveCrossoverStep'),
    ('TorqueCrossoverBisectionTol', 'gearing', 0.0001::double precision, 0.0001, 'step', 'Services/TorqueCurveSampler.cs', 'Bracket tolerance (1e-4) in SolveCrossoverStep'),
    ('TorqueBaselineNm', 'launch_control', 400.0::double precision, 400.0, 'Nm', 'Services/CalculationHelpers.cs', 'Torque baseline above which launch RPM reduces for traction'),
    ('BaselineTransMI', 'launch_control', 0.3::double precision, 0.3, 'kg*m^2', 'Services/LaunchControlCalculator.cs', 'Baseline transmission MomentInertia for launch control'),
    ('BaselineEffFirstGear', 'launch_control', 12.0::double precision, 12.0, 'ratio', 'Services/LaunchControlCalculator.cs', 'Baseline Gear1 * FinalDrive product for launch control'),
    ('MinStallFloorRpm', 'launch_control', 1200.0::double precision, 1200.0, 'RPM', 'Services/LaunchControlCalculator.cs', 'Minimum launch control RPM floor'),
    ('MaxLaunchFraction', 'launch_control', 0.80::double precision, 0.80, 'fraction_rpm', 'Services/LaunchControlCalculator.cs', 'Upper launch control clamp as fraction of MaxRPM')
ON CONFLICT (constant_key) DO UPDATE SET
    category      = EXCLUDED.category,
    numeric_value = EXCLUDED.numeric_value,
    exact_numeric = EXCLUDED.exact_numeric,
    unit          = EXCLUDED.unit,
    source_file   = EXCLUDED.source_file,
    description   = EXCLUDED.description;

-- -----------------------------------------------------------------------------
-- 2. physics.domain_annotations
-- -----------------------------------------------------------------------------
INSERT INTO physics.domain_annotations (
    annotation_key, category, severity, source_ref, affected_tables, summary, details, status
) VALUES
    (
        'keying_ordinal_vs_carbodyid',
        'schema_gotcha',
        'critical',
        'AGENTS.md, MIGRATION_CHECKLIST.md, Services/Fh6DatabaseService.cs',
        ARRAY['core.cars','core.car_bodies','core.upgrade_engines','core.upgrade_spring_dampers','core.upgrade_brakes','core.upgrade_tire_compounds','core.upgrade_anti_sway','core.upgrade_rear_wings','core.upgrade_rim_sizes','core.upgrade_car_bodies','core.upgrade_body_weights','core.upgrade_chassis_stiffness','core.upgrade_body_aero_parts','core.upgrade_tire_widths','core.upgrade_tire_aspect_ratios','core.upgrade_track_spacings'],
        'Ordinal (Data_Car.Id) vs CarBodyId (CarDbId * 1000 or widebody kit CarBodyID)',
        'Ordinal keys engine swaps, tire compounds, spring/dampers, brakes, anti-sway bars, rear wings, rims, motor swaps, drivetrains, and car-body kits. CarBodyId keys Data_CarBody, body weights, chassis stiffness, tire widths/aspect ratios, track spacings, bumpers, skirts, and hoods. Fitting a body kit re-keys all CarBodyId-scoped upgrades.',
        'active_rule'
    ),
    (
        'keying_drivetrain_id',
        'schema_gotcha',
        'critical',
        'AGENTS.md, Services/Fh6DatabaseService.cs, fh6_db.py',
        ARRAY['core.drivetrains','core.upgrade_drivetrains','core.upgrade_transmissions','core.upgrade_clutches','core.upgrade_drivelines','core.upgrade_differentials'],
        'Drivetrain parts are keyed by DrivetrainID, NOT DriveTypeID (1=FWD, 2=RWD, 3=AWD)',
        'Resolve Ordinal -> core.upgrade_drivetrains (stock or selected swap) -> drivetrain_id (joined to core.drivetrains for drive_type_id). fh6_db.py also falls back to PowertrainID or car_id if no List_UpgradeDrivetrain row exists.',
        'active_rule'
    ),
    (
        'fi_kind_stride_collision',
        'schema_gotcha',
        'critical',
        'CLAUDE.md, MIGRATION_CHECKLIST.md, Services/Fh6DatabaseService.cs',
        ARRAY['core.upgrade_forced_induction'],
        'Forced-induction IDs collide across TurboSingle/TurboTwin/CSC/DSC; disambiguated via FiKindStride = 100,000,000',
        'Raw IDs ~ EngineID*1000 + tier collide across tables (19 engines have Single+Twin, 45 have CSC+DSC). core.upgrade_forced_induction applies +100M (SingleTurbo), +200M (TwinTurbo), +300M (CSC), +400M (DSC) so fi_id is globally unique across all 2,940 rows.',
        'active_rule'
    ),
    (
        'spring_rate_units_nmm',
        'validated_rule',
        'critical',
        'CLAUDE.md, AGENTS.md, Services/SuspensionCalculator.cs',
        ARRAY['core.spring_damper_physics'],
        'DB spring rates (MinSpringRate/DefSpringRate/MaxSpringRate) are already in N/mm, NOT kgf/mm',
        'Do NOT multiply DB spring rates by 9.807. Early code mistook them for kgf/mm and inflated every spring ~9.8x, pinning results to the minimum bound.',
        'calibrated'
    ),
    (
        'spring_display_scale_x10',
        'validated_rule',
        'high',
        'CLAUDE.md, Converters/Converters.cs, ViewModels/MainViewModel.cs, fh6_db.py',
        ARRAY['core.spring_damper_physics','physics.constants'],
        'Spring-rate display multiplies N/mm by x10 for N/mm and kgf/mm (NOT lbs/in); fh6_db.py uses mass-fitted UI scale',
        'Confirmed intentional in TuneMaster (2026-07): NMm => val * 10.0, KgfMm => val / 9.807 * 10.0, LbsIn => val * 5.710. Independently, fh6_db.py models game UI spring display via SPRING_DISPLAY_SCALE=1.6667, SPRING_SCALE_KNOWN {3250:1.667, 2542:1.51, 3369:1.41, 3413:1.28}, and linear fit 0.342 + 0.000647 * mass_kg.',
        'calibrated'
    ),
    (
        'game_redline_scale_1108',
        'validated_rule',
        'high',
        'CLAUDE.md, Services/PowerCalculator.cs, fh6_db.py',
        ARRAY['core.cars','core.upgrade_camshafts'],
        'In-game ICE rev limiter sits 10.8% above DB RedlineRPM / SimRedlineAngVel (GameRedlineScale = 1.108)',
        'Measured across 3 cam tiers on Supra RZ (6800->7530, 7900->8750, 8500->9410) and verified against 620 DB cars (SimRedlineAngVel*60/2pi == stockCam.RedlineRPM). Applied universally to ICE, NOT Electric. Validated on one car; max_rpm_override provides manual escape hatch.',
        'calibrated'
    ),
    (
        'aero_body_drag_not_cda',
        'validated_rule',
        'critical',
        'CLAUDE.md, Services/CalculationHelpers.cs, ViewModels/CarSpecController.cs, Models/CarCard.cs',
        ARRAY['core.cars'],
        'Data_Car.BodyAeroLongitudinalDrag is NOT Cd*A; use CdABodyEstimate back-solved from stock top speed',
        'BodyAeroLongitudinalDrag is in game-internal units (52-1700, avg ~210). CdABodyEstimate back-solves 0.80 * 2 * StockPowerW / (1.225 * vMaxMs^3) clamped [0.15, 3.0] where vMaxMs = GREATEST(TopSpeedMph*0.44704, SimTopSpeed, stockKinematicMs), falling back to mass/tire-profile estimate [0.30, 2.00].',
        'calibrated'
    ),
    (
        'aero_game_drag_and_downforce_scales',
        'validated_rule',
        'medium',
        'Services/CalculationHelpers.cs, Services/AeroCalculator.cs, ViewModels/CarSpecController.cs',
        ARRAY['core.cars','core.aero_physics'],
        'GameDownforceScale scales wing downforce; GameDragScale scales wing-induced drag ONLY (not body CdA)',
        'Wing-induced drag is (AeroFront + AeroRear) * 0.001787 * GameDragScale. cdABody is NOT multiplied by GameDragScale because it is already back-solved from the car''s own recorded top speed.',
        'active_rule'
    ),
    (
        'aero_front_bumper_placeholder_ids',
        'schema_gotcha',
        'high',
        'Services/TuningPhysicsContext.cs, ViewModels/MainViewModel.cs',
        ARRAY['core.upgrade_body_aero_parts','core.aero_physics'],
        'Front bumper AeroPhysicsID IN (1, 2, 3, 20) are shared zero-downforce placeholders (750+ rows)',
        'Checking aero_physics_id > 0 is insufficient. HasRealAero requires Downforce0 > 0 OR Downforce1 > 0. Front and rear aero are evaluated independently so a front splitter still works without a rear wing.',
        'active_rule'
    ),
    (
        'wheel_mass_tier_vs_raw_mass',
        'validated_rule',
        'critical',
        'CLAUDE.md, Models/SelectedParts.cs, Services/DbSchema.cs',
        ARRAY['core.wheels','core.cars'],
        'Wheel-style weight delta uses List_Wheels.MassLevel (tier 0..4), NOT raw List_Wheels.Mass',
        'Same-tier wheels with different raw Mass (e.g. XD9 Mass=30 vs stock Mass=38, both MassLevel=4) show 0 kg change in-game. Per-axle formula: (stockTier - tier) * 4.99e-5 * d^2 * w * 0.5 using CURRENT rim diameter d and tire width w (refitted 2026-07 on 2018 FXXK Evo, residual <= 0.6 kg).',
        'calibrated'
    ),
    (
        'wheel_stock_tier_resolution_and_missing',
        'schema_gotcha',
        'high',
        'CLAUDE.md, Models/SelectedParts.cs, TuneMaster.Tests/Services/DbIntegrationCalculatorTests.cs',
        ARRAY['core.cars','core.wheels'],
        'Stock wheel tier must resolve via Data_Car.StockWheelID (12 cars have MediaName aliases in List_Wheels)',
        '12/651 drivable cars (including VW_GolfR_22, Maserati MC20, Acura Integra, BMW M2) use MediaName aliases/casing variants in List_Wheels. Use stock_wheel_id > 0 first, fallback to media_name; if still NULL, skip WheelTierMassDiff rather than guessing tier 0.',
        'active_rule'
    ),
    (
        'no_double_count_wheel_size_vs_style',
        'validated_rule',
        'critical',
        'CLAUDE.md, Models/SelectedParts.cs, TuneMaster.Tests/Services/DbIntegrationCalculatorTests.cs',
        ARRAY['core.wheels','core.upgrade_tire_widths','core.upgrade_rim_sizes'],
        'Never apply TireWidthMassCoef (2.6) or RimSizeMassCoef (1.10) on an axle with non-stock wheel style',
        'WheelTierMassDiff already uses the CURRENT rim diameter and tire width and was calibrated across both stock and upsized fitments. Adding flat TireWidth/RimSize MassDiff terms on top double-counts the size portion on non-stock wheels.',
        'active_rule'
    ),
    (
        'tire_width_mass_coef_2_6',
        'validated_rule',
        'high',
        'CLAUDE.md, Models/SelectedParts.cs',
        ARRAY['core.upgrade_tire_widths'],
        'TireWidth MassDiff undershoots real in-game weight growth by ~2.6x (TireWidthMassCoef = 2.6)',
        'Calibrated 2026-07 from 9 isolated width readings on Toyota GT86 (17"/215mm) and Ferrari FXXK Evo WP (19-20"/305-395mm), least-squares k=2.596. Applied when axle wheel style is stock.',
        'calibrated'
    ),
    (
        'rim_size_mass_coef_1_10',
        'validated_rule',
        'high',
        'CLAUDE.md, Models/SelectedParts.cs',
        ARRAY['core.upgrade_rim_sizes'],
        'RimSize MassDiff undershoots real growth by ~1.10x (RimSizeMassCoef = 1.10)',
        'Calibrated 2026-07 from 8-step Toyota Tacoma TRD Pro (16"->24") + GT86 (2 pts) + FXXK Evo (2 pts) on stock-tier wheels. DB MassDiff is a global 1.36 kg/inch-step constant for 573/584 cars (98%).',
        'calibrated'
    ),
    (
        'blind_spot_small_wheels_le_15in',
        'blind_spot',
        'high',
        'CLAUDE.md',
        ARRAY['core.cars','core.upgrade_tire_widths','core.upgrade_rim_sizes'],
        'Blind spot on cars with stock rim diameter <= 15" (172/651 = 26% of roster)',
        'The 2.6x width and 1.10x rim calibrations were fit only from 17-24"/215-395mm cars. DB flat-constant assumptions (0.054 kg/mm, 1.36 kg/in) break down <=15": 1985 Toyota Sprinter FE (id 4162, 13" stock) gives +6.0 kg real vs +3.0 kg predicted (2x outlier). Needs new in-game readings on <=15" cars.',
        'open_blind_spot'
    ),
    (
        'pending_tire_aspect_ratio_mass',
        'pending_gap',
        'medium',
        'CLAUDE.md, Services/DbSchema.cs',
        ARRAY['core.upgrade_tire_aspect_ratios'],
        'List_UpgradeCarBodyTireAspectRatioFront/Rear has no MassDiff column (~2-6 kg unmodeled)',
        'In-game tire aspect-ratio changes carry a real ~2-6 kg mass delta, but the extracted DB tables contain no MassDiff column for aspect-ratio parts.',
        'pending_gap'
    ),
    (
        'bodykit_mass_via_initial_mass',
        'validated_rule',
        'critical',
        'CLAUDE.md, Models/SelectedParts.cs, TuneMaster.Tests/Services/DbIntegrationCalculatorTests.cs',
        ARRAY['core.upgrade_car_bodies','core.upgrade_body_weights','core.upgrade_body_aero_parts'],
        'Body-kit mass delta lives in List_UpgradeCarBodyWeight IsStock InitialMass, NOT List_UpgradeCarBody.MassDiff',
        'List_UpgradeCarBody.MassDiff is ~always 0. Real body-kit delta = kit_stock_weight.initial_mass - orig_stock_weight.initial_mass (can differ 100+ kg). Stock body ID is always CarDbId*1000. Hood (List_UpgradeCarBodyHood) is a separate additive delta (e.g. Supra RZ 461 widebody stock hood = -5.0 kg).',
        'active_rule'
    ),
    (
        'stock_parts_nonzero_raw_mass_diff',
        'schema_gotcha',
        'high',
        'Models/SelectedParts.cs, TuneMaster.Tests/Services/DbIntegrationCalculatorTests.cs',
        ARRAY['core.upgrade_chassis_stiffness','core.upgrade_body_aero_parts'],
        'Some IsStock=true rows carry nonzero raw MassDiff/WeightDistDiff (cars 4168, 1599, 3072) and MUST be ignored',
        'CurbWeight and WeightDistribution already represent the complete stock vehicle. All IsStock=true selections must contribute 0 mass diff and NULL weight-dist diff.',
        'active_rule'
    ),
    (
        'intercooler_missing_isstock_row',
        'schema_gotcha',
        'critical',
        'CLAUDE.md, Models/SelectedParts.cs, Services/PowerCalculator.cs, TuneMaster.Tests/Services/DbIntegrationCalculatorTests.cs',
        ARRAY['core.upgrade_intercoolers'],
        '269/620 (43%) FI-capable engines have NO IsStock row in List_UpgradeEngineIntercooler',
        'Only 351/620 FI-capable engines have an IsStock intercooler row (MassDiff=0, MaxScaleScale=1.0). For the other 269 engines, every tier is a separately required ~20-35 kg part. Subtract ONLY the IsStock row (0 / 1.0 if absent), NEVER the lowest Level row.',
        'active_rule'
    ),
    (
        'turbo_mass_diff_adjacent_duplicate',
        'data_anomaly',
        'low',
        'CLAUDE.md',
        ARRAY['core.upgrade_forced_induction'],
        'Adjacent turbo levels sometimes share identical MassDiff and MaxScale (e.g. Engine 215 Lv3 & Lv4)',
        'Spot-checked on Engine 215 (Sprinter FE Rotary swap): TurboSingle Lv3 & Lv4 both have MassDiff=12.0 and MaxScale=2.5, while in-game Lv4 adds +16 kg from NA (~4 kg undercount). Single data point; no per-engine workaround.',
        'documented_anomaly'
    ),
    (
        'rotational_inertia_no_power_scaling',
        'validated_rule',
        'medium',
        'CLAUDE.md, Services/PowerCalculator.cs, Services/TuningPhysicsContext.cs',
        ARRAY['core.wheels','core.engines','core.motors','core.upgrade_engine_bolt_ons','core.upgrade_drivelines'],
        'RotationalInertiaFactor (clamped 0.7..1.3) feeds Expl_Inertia explanation ONLY; never scales PowerHP/TorqueNm',
        'Includes engine/motor MI, flywheel MI, driveline MI, and wheel inertia 0.6*m*r^2 (using List_Wheels.Mass, excluding turbo MI). Scaling PowerHP/TorqueNm was tried in 2026-07 and reverted because it pushed maxed builds above EngineGraphingMaxPower.',
        'active_rule'
    ),
    (
        'electric_marker_aspiration_id_8',
        'schema_gotcha',
        'critical',
        'CLAUDE.md, Services/PowerCalculator.cs, ViewModels/CarSpecController.cs, fh6_db.py',
        ARRAY['core.cars','core.motors','core.upgrade_motors','core.upgrade_motor_parts'],
        'Electric powertrain is marked by Data_Car.AspirationTypeId = 8 (fh6_db.py ASPIRATION dict has 6 and 8 inverted!)',
        'Verified C# & DB rule: AspirationTypeId 1=Natural, 2=SingleTurbo, 3=TwinTurbo, 5=PositiveDisplacement, 6=Centrifugal, 8=Electric (NOT PowertrainID=1). WARNING: fh6-tuner-main/fh6_db.py line 20 incorrectly defines ASPIRATION={6:"Electric", 8:"Centrifugal"} with 6 and 8 swapped.',
        'active_rule'
    ),
    (
        'power_units_and_curve_anchors',
        'schema_gotcha',
        'critical',
        'Services/PowerCalculator.cs, Services/DbSchema.cs, MIGRATION_CHECKLIST.md',
        ARRAY['core.cars','core.engines','core.motors','core.torque_curves','core.upgrade_camshafts'],
        'DB power/torque units differ between Data_Car (0.1kW, cNm) and Data_Engine/Data_Motor (kW ceiling, Nm ceiling)',
        'SimPeakPower is in 0.1 kW (*0.1341 -> HP); EngineGraphingMaxPower/MotorGraphingMaxPower are in kW (*1.341 -> HP, fully-upgraded ceiling); SimPeakTorque is in centi-Nm (*100 -> Nm); EngineGraphingMaxTorque is Nm ceiling. EngineOverrideCurveID does NOT exist; curves always resolve via camshaft.',
        'active_rule'
    ),
    (
        'power_is_na_to_fi_and_csc_dsc_routing',
        'validated_rule',
        'critical',
        'Services/PowerCalculator.cs, TuneMaster.Tests/Services/PowerCalculatorBoltOnTests.cs, TuneMaster.Tests/Services/DbIntegrationCalculatorTests.cs',
        ARRAY['core.upgrade_forced_induction','core.upgrade_intercoolers','core.upgrade_camshafts'],
        'PowerCalculator CalcIce: true-stock anchorRatio, isNaToFi intercooler folding, and CSC/DSC boosted routing',
        '1) naDeltaPowerHp compares selected cam+parts against TRUE stock cam+no-parts curve (naStkPeakHP) scaled by anchorRatio=stockHP/naStkPeakHP. 2) isNaToFi folds intercoolerMaxScale into pressureScale and skips mulPower/floor guard. 3) Factory CSC/DSC engines route via stockFi==NULL check across all 4 FI kinds to avoid double-boost.',
        'calibrated'
    ),
    (
        'donor_car_missing_for_race_swaps',
        'data_anomaly',
        'medium',
        'Models/CarCard.cs, Services/PowerCalculator.cs, Services/Fh6DatabaseService.cs',
        ARRAY['core.cars','core.engines','core.upgrade_engines'],
        '~30 race/rally swap engines have no drivable donor car (PowerIsEstimated = true)',
        'Engine swaps resolve stock anchor via core.cars.media_name = engine.media_name. When missing, EstimateStockFromCurve computes stock HP/Torque from the stock cam/FI curve (fallback 0.3*powerCapHP / 0.5*torqueCapNm) and sets power_is_estimated = true.',
        'active_rule'
    ),
    (
        'differential_full_tuning_level_rule',
        'validated_rule',
        'critical',
        'Services/TuningPhysicsContext.cs, Services/DifferentialCalculator.cs, TuneMaster.Tests/Services/DbIntegrationCalculatorTests.cs',
        ARRAY['core.upgrade_differentials'],
        'Adjustable differentials use Level IN (3, 5, 6, 7), NOT DifferentialProfileID (Level 4 skipped)',
        'Levels 3 (Race), 5 (Rally), 6 (Drift), 7 (Offroad) are fully adjustable (max=1.0; stored accel/decel are defaults). DifferentialProfileID=7 also appears on non-adjustable classic stock diffs (Level=1, e.g. Car 251). Decel is supported iff Level IN (3,5,6,7) OR max(RearDecel, FrontDecel) > 0.01.',
        'active_rule'
    ),
    (
        'tire_compound_level_and_id_overrides',
        'schema_gotcha',
        'high',
        'ViewModels/MainViewModel.cs, Services/PartDisplayNameResolver.cs, TuneMaster.Tests/Services/TireOptionsTests.cs',
        ARRAY['core.upgrade_tire_compounds','core.tire_compounds'],
        'TireCompound.Level is a game-wide code (0/1=Street..15=Drift) plus TireCompoundID 14/17/20 overrides',
        'Level mapping: 0/1->Street, 2->Sport, 3/4->SemiSlick, 5->Rally, 6->Slick, 7->Offroad, 8->Winter, 9->Drag, 10-12->Sport, 15->Drift (default Sport when NULL). ID overrides: 17 (DriftL1 mislabeled Street) & 20 (FormulaDrift mislabeled Street_OW) -> Drift; 14 (FE Drag mislabeled Slick_FE) -> Drag.',
        'active_rule'
    ),
    (
        'stock_part_level_inconsistent_across_swaps',
        'schema_gotcha',
        'medium',
        'CLAUDE.md, ViewModels/EnginePartsViewModel.cs',
        ARRAY['core.upgrade_engine_bolt_ons','core.upgrade_camshafts'],
        'Stock part Level varies across categories/engines; always reset swaps via IsStock=true, never Level',
        'E.g., stock displacement may be Level 2 while valves are Level 0 and cam is Level 1. Engine swap resets all engine parts to is_stock=true rather than matching Level.',
        'active_rule'
    ),
    (
        'brakes_no_physics_table_and_slider_norm',
        'schema_gotcha',
        'high',
        'MIGRATION_CHECKLIST.md, Services/BrakeCalculator.cs, Models/TuningConstraints.cs',
        ARRAY['core.upgrade_brakes'],
        'List_BrakesPhysics does not exist; BrakeTorqueSlider neutral is 0.5 and clamps use +-20% band',
        'All brake specs live on core.upgrade_brakes. Normalize slider via 0.5 / brake_torque_slider. Most cars have symmetric 250/250 Front/RearBrakeTorqueClamp, so balance bounds allow +-20% around front share within [30, 70] (or [20, 80] in constraints).',
        'active_rule'
    ),
    (
        'transmission_gear_ratios_inline',
        'schema_gotcha',
        'high',
        'MIGRATION_CHECKLIST.md, Services/DbSchema.cs, Services/PartDisplayNameResolver.cs',
        ARRAY['core.upgrade_transmissions'],
        'List_GearRatio does not exist; GearRatio0..10 live on List_UpgradeDrivetrainTransmission',
        'GearRatio0 is reverse (<0), GearRatio1..10 are forward (-1 when unused). Levels: 0=Stock, 1=Street, 2=Sport, 3=Race, 4=Rally, 6..10=Race 6..10-spd, 11=Drift 4-spd.',
        'active_rule'
    ),
    (
        'data_upgradepart_blank_tablename_junk',
        'data_anomaly',
        'low',
        'Services/PartDisplayNameResolver.cs',
        ARRAY['core.upgrade_part_catalog'],
        'Data_UpgradePart contains a junk row with blank TableName and PartName="Aspiration"',
        'Never query core.upgrade_part_catalog with an empty table_name.',
        'documented_anomaly'
    ),
    (
        'curb_weight_inaccuracies_roadmap_6',
        'pending_gap',
        'low',
        'ROADMAP.md (#6)',
        ARRAY['core.cars'],
        'Data_Car.CurbWeight * 100 has +-10 kg discrepancy vs in-game weight on some cars',
        'Roadmap #6: minor discrepancy vs in-game telemetry on a subset of cars; pending top-50 audit and optional override layer.',
        'pending_gap'
    ),
    (
        'pi_system_pending_roadmap_20',
        'pending_gap',
        'medium',
        'ROADMAP.md (#20), ORIGINAL_REQUEST.md',
        ARRAY['core.cars'],
        'Dynamic post-upgrade PI (Performance Index, D/C/B/A/S1/S2/X) formula is not implemented in TuneMaster',
        'core.cars preserves stock class_id, class_letter, and pi, but dynamic PI recalculation from upgraded parts does not exist in Services/.',
        'pending_gap'
    ),
    (
        'meter_units_and_percent_scales',
        'schema_gotcha',
        'high',
        'MIGRATION_CHECKLIST.md, ViewModels/CarSpecController.cs, Services/SuspensionCalculator.cs',
        ARRAY['core.cars','core.car_bodies','core.spring_damper_physics','core.upgrade_track_spacings','core.upgrade_tire_compounds'],
        'Raw DB unit conventions: CurbWeight*100=kg, WeightDistribution*100=%, Body/RideHeight/Spacer*1000=mm, TirePressure=PSI',
        'Data_CarBody wheelbase/track/ride-height, List_SpringDamperPhysics ride heights, and TrackSpacing.Spacing are in meters. Tire compound pressures are in PSI (*0.0689476 = bar).',
        'active_rule'
    ),
    (
        'weight_dist_50_engine_pos_fallback',
        'validated_rule',
        'medium',
        'AGENTS.md, Services/CalculationHelpers.cs, Models/CarCard.cs',
        ARRAY['core.cars'],
        'EffectiveWtDist defaults unexplicit 50% by EnginePosition (Front->55, Mid->48, Rear->40)',
        'When weight_distribution is populated from DB (explicitly set), that exact percentage is used; when unexplicit at default 50%, EnginePosition overrides to 55/48/40.',
        'active_rule'
    ),
    (
        'engine_mass_and_motor_mass_quoted_cols',
        'schema_gotcha',
        'low',
        'MIGRATION_CHECKLIST.md, Services/Fh6DatabaseService.cs',
        ARRAY['raw_sqlite.Data_Engine','raw_sqlite.Data_Motor','raw_sqlite.Data_Car','core.engines','core.motors','core.cars'],
        'SQLite raw columns contain hyphens/colons ("EngineMass-kg", "StockBoost-bar", "MotorMass-kg", "TopSpeed-mph", "Time:0-60-sec")',
        'raw_sqlite preserves exact double-quoted SQLite identifiers; core normalizes them to snake_case.',
        'active_rule'
    ),
    (
        'tire_width_plus_sizing_profile',
        'validated_rule',
        'medium',
        'Services/PartDisplayNameResolver.cs, ViewModels/MainViewModel.cs, TuneMaster.Tests/Services/TireOptionsTests.cs',
        ARRAY['core.upgrade_tire_widths','core.upgrade_tire_aspect_ratios'],
        'Tire width changes auto-adjust profile via plus-sizing: Round((stockW*stockProfile/newW)/5)*5 + aspectOffset',
        'Verified against Sprinter Trueno FE (215/50 stock -> 225/50, 235/45, 245/45 front; 245/45, 255/40, 265/40 rear). Feeds DrivenWheelDiameterInch for gearing and speed calculations.',
        'calibrated'
    )
ON CONFLICT (annotation_key) DO UPDATE SET
    category        = EXCLUDED.category,
    severity        = EXCLUDED.severity,
    source_ref      = EXCLUDED.source_ref,
    affected_tables = EXCLUDED.affected_tables,
    summary         = EXCLUDED.summary,
    details         = EXCLUDED.details,
    status          = EXCLUDED.status;

COMMIT;
