'use strict';

const { query } = require('../../shared/db');
const { catalogCache } = require('../../shared/cache');
const {
    CARROS,
    buscarMotor,
    classificarPI,
    hpParaKw,
    lbftParaNm
} = require('../../data/catalogoFH6');

const SCHEMA_CHECK_KEY = '__meta:pg_core_available__';

function slugify(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120) || 'car';
}

function extrairMarcaEModeloStatic(nomeCompleto) {
    const semAno = String(nomeCompleto || '').replace(/^\d{4}\s+/, '').trim();
    const anoMatch = String(nomeCompleto || '').match(/^(\d{4})\s+/);
    const year = anoMatch ? Number(anoMatch[1]) : null;
    const makePrefixes = [
        'AMG Transport Dynamics',
        'Alfa Romeo',
        'Aston Martin',
        'Mercedes-Benz',
        'Land Rover',
        'Rolls-Royce'
    ];
    for (const prefix of makePrefixes) {
        if (semAno.toLowerCase().startsWith(prefix.toLowerCase() + ' ')) {
            return {
                year,
                make: prefix,
                model: semAno.slice(prefix.length).trim()
            };
        }
    }
    const partes = semAno.split(/\s+/);
    return {
        year,
        make: partes[0] || null,
        model: partes.slice(1).join(' ') || semAno
    };
}

function buildStaticCatalog() {
    return CARROS.map((carro, idx) => {
        const { year, make, model } = extrairMarcaEModeloStatic(carro.nome);
        const motor = carro.motorEstoque ? buscarMotor(carro.motorEstoque) : null;
        const swaps = (carro.swaps || [])
            .map((id) => buscarMotor(id))
            .filter(Boolean)
            .map((m) => ({
                id: m.id,
                nome: m.nome,
                dispL: m.dispL,
                layout: m.layout,
                cil: m.cil,
                asp: m.asp,
                hp: m.hp,
                kw: Math.round(hpParaKw(m.hp) * 10) / 10,
                torqueNm: Math.round(lbftParaNm(m.torqueLbFt))
            }));

        return {
            id: idx + 1,
            slug: slugify(carro.nome),
            year,
            make,
            model,
            displayName: carro.nome,
            pi: carro.pi,
            classLetter: classificarPI(carro.pi),
            carType: carro.tipo,
            drivetrain: null,
            hasFullPhysics: false,
            stockEngine: motor
                ? {
                    id: motor.id,
                    nome: motor.nome,
                    dispL: motor.dispL,
                    layout: motor.layout,
                    cil: motor.cil,
                    asp: motor.asp,
                    hp: motor.hp,
                    kw: Math.round(hpParaKw(motor.hp) * 10) / 10,
                    torqueNm: Math.round(lbftParaNm(motor.torqueLbFt))
                }
                : null,
            swaps
        };
    });
}

const STATIC_CATALOG = buildStaticCatalog();
const STATIC_BY_SLUG = new Map(STATIC_CATALOG.map((c) => [c.slug, c]));

async function checkPgCoreAvailability() {
    const cached = catalogCache.get(SCHEMA_CHECK_KEY);
    if (cached !== undefined) return cached;

    let availability = { hasCoreView: false, hasBoundsView: false };
    try {
        const { rows } = await query(`
            SELECT
                (to_regclass('core.v_car_complete_profile') IS NOT NULL) AS has_core_view,
                (to_regclass('physics.v_car_tuning_bounds') IS NOT NULL) AS has_bounds_view
        `);
        if (rows[0]) {
            availability = {
                hasCoreView: Boolean(rows[0].has_core_view),
                hasBoundsView: Boolean(rows[0].has_bounds_view)
            };
        }
    } catch {
        availability = { hasCoreView: false, hasBoundsView: false };
    }

    catalogCache.set(SCHEMA_CHECK_KEY, availability, { ttl: 60 * 1000 });
    return availability;
}

function mapPgSummaryRow(row) {
    const make = row.make_display_name || row.make_name || row.brand_en || null;
    const name = row.tuner_display_name || row.display_name || row.name_en || row.model_short || `Car ${row.car_id}`;
    const slug = `${slugify(`${row.year || ''} ${make || ''} ${name}`)}-${row.car_id}`;

    return {
        id: row.car_id,
        slug,
        mediaName: row.media_name || null,
        year: row.year || null,
        make,
        displayName: name,
        pi: row.pi !== null && row.pi !== undefined ? Number(row.pi) : null,
        classLetter: row.class_letter || (row.pi ? classificarPI(row.pi) : null),
        drivetrain: row.drive_label || null,
        curbWeightKg: row.curb_weight !== null && row.curb_weight !== undefined ? Number(row.curb_weight) : null,
        weightDistFront: row.weight_distribution !== null && row.weight_distribution !== undefined ? Number(row.weight_distribution) : null,
        numGears: row.num_gears || null,
        hasFullPhysics: Boolean(row.has_full_physics)
    };
}

function buildListCacheKey(filters) {
    return `list:${filters.page}:${filters.limit}:${(filters.q || '').toLowerCase()}:${(filters.make || '').toLowerCase()}:${(filters.drivetrain || '').toLowerCase()}:${(filters.class || '').toLowerCase()}`;
}

async function listCatalogCars(filters) {
    const key = buildListCacheKey(filters);
    const hit = catalogCache.get(key);
    if (hit) {
        return { ...hit, meta: { ...hit.meta, cache: 'hit' } };
    }

    const { hasCoreView } = await checkPgCoreAvailability();
    const { page, limit, q, make, drivetrain } = filters;
    const carClass = filters.class;
    const offset = (page - 1) * limit;

    let result;
    if (hasCoreView) {
        const where = ['COALESCE(is_npc, FALSE) = FALSE'];
        const params = [];

        if (q) {
            params.push(`%${q}%`);
            const idx = params.length;
            where.push(`(COALESCE(display_name, '') ILIKE $${idx} OR COALESCE(tuner_display_name, '') ILIKE $${idx} OR COALESCE(name_en, '') ILIKE $${idx} OR COALESCE(make_name, '') ILIKE $${idx} OR COALESCE(make_display_name, '') ILIKE $${idx})`);
        }
        if (make) {
            params.push(`%${make}%`);
            const idx = params.length;
            where.push(`(COALESCE(make_display_name, '') ILIKE $${idx} OR COALESCE(make_name, '') ILIKE $${idx} OR COALESCE(brand_en, '') ILIKE $${idx})`);
        }
        if (drivetrain) {
            params.push(drivetrain.toUpperCase());
            where.push(`UPPER(COALESCE(drive_label, '')) = $${params.length}`);
        }
        if (carClass) {
            params.push(carClass.toUpperCase());
            where.push(`UPPER(COALESCE(class_letter, '')) = $${params.length}`);
        }

        const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
        const countRes = await query(
            `SELECT COUNT(*)::int AS total FROM core.v_car_complete_profile ${whereSql}`,
            params
        );
        const total = countRes.rows[0] ? countRes.rows[0].total : 0;

        params.push(limit, offset);
        const dataRes = await query(
            `SELECT
                car_id, year, make_name, make_display_name, brand_en,
                display_name, tuner_display_name, name_en, model_short, media_name,
                pi, class_letter, drive_label, curb_weight, weight_distribution,
                num_gears, has_full_physics
             FROM core.v_car_complete_profile
             ${whereSql}
             ORDER BY make_display_name NULLS LAST, make_name NULLS LAST, year DESC NULLS LAST, display_name ASC NULLS LAST
             LIMIT $${params.length - 1} OFFSET $${params.length}`,
            params
        );

        result = {
            data: dataRes.rows.map(mapPgSummaryRow),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit))
            },
            meta: {
                source: 'pg_core',
                cache: 'miss'
            }
        };
    } else {
        const qNorm = q ? q.toLowerCase() : '';
        const makeNorm = make ? make.toLowerCase() : '';
        const driveNorm = drivetrain ? drivetrain.toUpperCase() : '';
        const classNorm = carClass ? carClass.toUpperCase() : '';

        const filtrados = STATIC_CATALOG.filter((item) => {
            if (qNorm && !item.displayName.toLowerCase().includes(qNorm) && !(item.make || '').toLowerCase().includes(qNorm)) {
                return false;
            }
            if (makeNorm && !(item.make || '').toLowerCase().includes(makeNorm)) {
                return false;
            }
            if (driveNorm && (item.drivetrain || '').toUpperCase() !== driveNorm) {
                return false;
            }
            if (classNorm && (item.classLetter || '').toUpperCase() !== classNorm) {
                return false;
            }
            return true;
        });

        const total = filtrados.length;
        const pageItems = filtrados.slice(offset, offset + limit).map(({ stockEngine: _se, swaps: _sw, ...summary }) => summary);

        result = {
            data: pageItems,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit))
            },
            meta: {
                source: 'fallback_static',
                cache: 'miss'
            }
        };
    }

    catalogCache.set(key, result);
    return result;
}

async function getCatalogCarBySlug(rawSlug) {
    const slug = String(rawSlug || '').trim().toLowerCase();
    const key = `detail:${slug}`;
    const hit = catalogCache.get(key);
    if (hit) {
        return { ...hit, meta: { ...hit.meta, cache: 'hit' } };
    }

    const { hasCoreView, hasBoundsView } = await checkPgCoreAvailability();
    let result = null;

    if (hasCoreView) {
        let carIdCandidate = null;
        if (/^\d+$/.test(slug)) {
            carIdCandidate = Number(slug);
        } else {
            const suffix = slug.match(/-(\d+)$/);
            if (suffix) carIdCandidate = Number(suffix[1]);
        }

        let rows = [];
        if (carIdCandidate && Number.isInteger(carIdCandidate)) {
            const qRes = await query(
                `SELECT * FROM core.v_car_complete_profile WHERE car_id = $1 AND COALESCE(is_npc, FALSE) = FALSE LIMIT 1`,
                [carIdCandidate]
            );
            rows = qRes.rows;
        }

        if (!rows.length) {
            const qRes = await query(
                `SELECT * FROM core.v_car_complete_profile WHERE LOWER(COALESCE(media_name, '')) = $1 AND COALESCE(is_npc, FALSE) = FALSE LIMIT 1`,
                [slug]
            );
            rows = qRes.rows;
        }

        if (rows[0]) {
            const row = rows[0];
            let tuningBounds = null;
            if (hasBoundsView && row.has_full_physics) {
                const bRes = await query(
                    `SELECT * FROM physics.v_car_tuning_bounds WHERE car_id = $1 LIMIT 1`,
                    [row.car_id]
                );
                tuningBounds = bRes.rows[0] || null;
            }

            result = {
                data: {
                    ...mapPgSummaryRow(row),
                    country: row.country_name || null,
                    bucket: row.bucket_name_en || row.bucket_name_zh || null,
                    specs: {
                        wheelbaseM: row.stock_wheelbase_m,
                        frontTrackM: row.stock_front_track_m,
                        rearTrackM: row.stock_rear_track_m,
                        frontTireWidthMm: row.front_tire_width_mm,
                        frontTireAspect: row.front_tire_aspect,
                        frontWheelDiameterIn: row.front_wheel_diameter_in,
                        rearTireWidthMm: row.rear_tire_width_mm,
                        rearTireAspect: row.rear_tire_aspect,
                        rearWheelDiameterIn: row.rear_wheel_diameter_in,
                        time0to60Sec: row.time_0_60_sec,
                        time0to100Sec: row.time_0_100_sec,
                        topSpeedMph: row.top_speed_mph,
                        stockEngineName: row.stock_engine_name || null,
                        stockEnginePowerKw: row.stock_engine_graphing_max_power_kw || null,
                        stockEngineTorqueNm: row.stock_engine_graphing_max_torque_nm || null,
                        frontDownforceClampKg: row.front_downforce_clamp_kg,
                        rearDownforceClampKg: row.rear_downforce_clamp_kg
                    },
                    tuningBounds
                },
                meta: {
                    source: 'pg_core',
                    cache: 'miss'
                }
            };
        }
    } else {
        const item = STATIC_BY_SLUG.get(slug);
        if (item) {
            result = {
                data: item,
                meta: {
                    source: 'fallback_static',
                    cache: 'miss'
                }
            };
        }
    }

    if (result) {
        catalogCache.set(key, result);
    }
    return result;
}

module.exports = {
    listCatalogCars,
    getCatalogCarBySlug,
    slugify
};
