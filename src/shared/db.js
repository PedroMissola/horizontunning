'use strict';

/**
 * Camada de acesso ao banco PostgreSQL multi-tenant do Horizon Tunning.
 *
 * Conexão por variáveis de ambiente (padrão Square Cloud):
 *   DATABASE_URL (opcional; se ausente usa PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE)
 *   PGSSL_CA_BASE64, PGSSL_CERT_BASE64, PGSSL_KEY_BASE64 (certificados TLS em base64)
 *
 * Sem seed global mutável: toda garagem/setup/setting pertence a um user_id.
 */

const { Pool, Client } = require('pg');
const { DEFAULT_LIMITS } = require('./limites');
const { logger } = require('./logger');

// Timestamp local (America/Sao_Paulo) no formato legado YYYY-MM-DD HH24:MI:SS.
const AGORA_SQL = "to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI:SS')";

function decodificarCertificadoBase64(valor) {
    if (!valor) return null;
    let texto = String(valor).trim();
    if ((texto.startsWith('"') && texto.endsWith('"')) || (texto.startsWith("'") && texto.endsWith("'"))) {
        texto = texto.slice(1, -1);
    }
    texto = texto.replace(/\\n/g, '\n');
    if (texto.includes('-----BEGIN')) return texto;
    try {
        return Buffer.from(texto, 'base64').toString('utf8');
    } catch {
        return null;
    }
}

function montarSsl() {
    const ca = decodificarCertificadoBase64(process.env.PGSSL_CA_BASE64);
    const cert = decodificarCertificadoBase64(process.env.PGSSL_CERT_BASE64);
    const key = decodificarCertificadoBase64(process.env.PGSSL_KEY_BASE64);

    if (ca || cert || key) {
        const ssl = { rejectUnauthorized: true };
        if (ca) ssl.ca = ca;
        if (cert) ssl.cert = cert;
        if (key) ssl.key = key;
        return ssl;
    }

    const url = process.env.DATABASE_URL || '';
    const exigeSsl = /sslmode=(require|verify-ca|verify-full)/i.test(url)
        || String(process.env.PGSSLMODE || '').toLowerCase() === 'require';
    if (exigeSsl) return { rejectUnauthorized: false };
    return undefined;
}

const configPool = {
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: montarSsl()
};

function urlSemSslmode(url) {
    try {
        const u = new URL(url);
        u.searchParams.delete('sslmode');
        return u.toString();
    } catch {
        return url;
    }
}

function urlComBanco(url, banco) {
    try {
        const u = new URL(url);
        u.pathname = '/' + banco;
        return u.toString();
    } catch {
        return url;
    }
}

if (process.env.DATABASE_URL) {
    let urlBanco = configPool.ssl
        ? urlSemSslmode(process.env.DATABASE_URL)
        : process.env.DATABASE_URL;
    if (process.env.PGDATABASE) urlBanco = urlComBanco(urlBanco, process.env.PGDATABASE);
    configPool.connectionString = urlBanco;
} else {
    configPool.host = process.env.PGHOST || process.env.DB_HOST;
    configPool.port = parseInt(process.env.PGPORT || process.env.DB_PORT || '5432', 10);
    configPool.user = process.env.PGUSER || process.env.DB_USER;
    configPool.password = process.env.PGPASSWORD || process.env.DB_PASSWORD;
    configPool.database = process.env.PGDATABASE || process.env.DB_NAME;
}

const pool = new Pool(configPool);

pool.on('error', (erro) => {
    logger.error({ component: 'db', err: erro.message }, 'pg_pool_error');
});

function query(texto, params) {
    return pool.query(texto, params);
}

async function criarTabelas() {
    // 1. Tabela de Carros (Garagem multi-tenant isolada por user_id)
    await query(`
        CREATE TABLE IF NOT EXISTS cars (
            id SERIAL PRIMARY KEY,
            user_id TEXT,
            nome TEXT NOT NULL,
            descricao TEXT DEFAULT '',
            potencia DOUBLE PRECISION NOT NULL DEFAULT 955.0,
            "unidadePotencia" TEXT NOT NULL DEFAULT 'kW',
            torque DOUBLE PRECISION NOT NULL DEFAULT 1069.0,
            "unidadeTorque" TEXT NOT NULL DEFAULT 'Nm',
            peso DOUBLE PRECISION NOT NULL DEFAULT 1449.0,
            "pesoDianteira" DOUBLE PRECISION NOT NULL DEFAULT 55.0,
            cilindrada DOUBLE PRECISION NOT NULL DEFAULT 5.40,
            transmissao TEXT NOT NULL DEFAULT 'AWD',
            "posicaoMotor" TEXT NOT NULL DEFAULT 'Dianteiro',
            "velocidadeMaxima" DOUBLE PRECISION NOT NULL DEFAULT 394.0,
            acel0a97 DOUBLE PRECISION NOT NULL DEFAULT 1.750,
            acel0a161 DOUBLE PRECISION NOT NULL DEFAULT 3.567,
            "gLateral" DOUBLE PRECISION NOT NULL DEFAULT 1.28,
            "tipoPneu" TEXT NOT NULL DEFAULT 'Semi-Slick',
            "estiloPilotagem" TEXT NOT NULL DEFAULT 'Circuito e Rua',
            "usoUrbano" INTEGER NOT NULL DEFAULT 1,
            "corCarro" TEXT NOT NULL DEFAULT '#2563eb',
            "limitesJson" TEXT NOT NULL,
            "criadoEm" TEXT DEFAULT ${AGORA_SQL},
            "atualizadoEm" TEXT DEFAULT ${AGORA_SQL}
        )
    `);
    await query('ALTER TABLE cars ADD COLUMN IF NOT EXISTS user_id TEXT');
    await query('CREATE INDEX IF NOT EXISTS idx_cars_user_id ON cars (user_id)');

    // 2. Tabela de Setups (isolada por user_id)
    await query(`
        CREATE TABLE IF NOT EXISTS setups (
            id SERIAL PRIMARY KEY,
            user_id TEXT,
            "nomeSetup" TEXT NOT NULL,
            "dadosJson" TEXT NOT NULL,
            "carId" INTEGER DEFAULT NULL,
            "estiloPilotagem" TEXT DEFAULT 'Circuito e Rua',
            "scoreFinal" INTEGER DEFAULT 0,
            "geradoPorIa" INTEGER DEFAULT 0,
            "explicacaoIa" TEXT DEFAULT '',
            "criadoEm" TEXT DEFAULT ''
        )
    `);
    await query('ALTER TABLE setups ADD COLUMN IF NOT EXISTS user_id TEXT');
    await query('CREATE INDEX IF NOT EXISTS idx_setups_user_id ON setups (user_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_setups_user_car ON setups (user_id, "carId")');

    // 3. Tabela de Configurações por Usuário (substitui o singleton global settings id = 1)
    await query(`
        CREATE TABLE IF NOT EXISTS user_settings (
            user_id TEXT PRIMARY KEY,
            valor_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    `);
}

/**
 * Adiciona chaves estrangeiras user_id -> "user"(id) ON DELETE CASCADE de forma
 * idempotente após o Better Auth criar a tabela "user".
 */
async function garantirChavesEstrangeirasUsuario() {
    const check = await query(`SELECT to_regclass('public."user"') AS tabela`);
    if (!check.rows[0] || !check.rows[0].tabela) {
        logger.warn({ component: 'db' }, 'better_auth_user_table_missing_fk_skipped');
        return;
    }

    const fks = [
        { tabela: 'cars', constraint: 'fk_cars_user_id' },
        { tabela: 'setups', constraint: 'fk_setups_user_id' },
        { tabela: 'user_settings', constraint: 'fk_user_settings_user_id' }
    ];

    for (const fk of fks) {
        await query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = '${fk.constraint}'
                ) THEN
                    ALTER TABLE ${fk.tabela}
                        ADD CONSTRAINT ${fk.constraint}
                        FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE
                        NOT VALID;
                END IF;
            END
            $$;
        `);
    }
    logger.info({ component: 'db' }, 'multi_tenant_fks_verified');
}

const BANCO_ADMIN = 'squarecloud';

async function garantirBancoAlvo() {
    if (!configPool.connectionString) return;
    let alvo;
    try {
        alvo = new URL(configPool.connectionString).pathname.replace(/^\//, '');
    } catch {
        return;
    }
    if (!alvo || alvo === BANCO_ADMIN) return;

    const admin = new Client({
        connectionString: urlComBanco(configPool.connectionString, BANCO_ADMIN),
        ssl: configPool.ssl
    });
    try {
        await admin.connect();
        const { rows } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [alvo]);
        if (rows.length === 0) {
            await admin.query(`CREATE DATABASE "${alvo.replace(/"/g, '""')}"`);
            logger.info({ component: 'db', database: alvo }, 'database_created');
        }
    } catch (erro) {
        logger.warn({ component: 'db', database: alvo, err: erro.message }, 'ensure_database_skipped');
    } finally {
        await admin.end().catch(() => {});
    }
}

let initPromise = null;

async function initDatabase() {
    if (!initPromise) {
        initPromise = (async () => {
            await garantirBancoAlvo();
            const maxTentativas = 5;
            for (let i = 1; i <= maxTentativas; i++) {
                try {
                    await criarTabelas();
                    logger.info({ component: 'db' }, 'database_initialized');
                    return;
                } catch (erro) {
                    logger.error(
                        { component: 'db', attempt: i, maxAttempts: maxTentativas, err: erro.message },
                        'database_init_failed'
                    );
                    if (i === maxTentativas) {
                        initPromise = null;
                        throw erro;
                    }
                    await new Promise((resolve) => setTimeout(resolve, 3000));
                }
            }
        })();
    }
    return initPromise;
}

async function checkDatabaseHealth() {
    try {
        await query('SELECT 1');
        return true;
    } catch {
        return false;
    }
}

let closed = false;
async function closeDatabase() {
    if (closed) return;
    closed = true;
    try {
        await pool.end();
        logger.info({ component: 'db' }, 'pg_pool_closed');
    } catch (erro) {
        logger.error({ component: 'db', err: erro.message }, 'pg_pool_close_failed');
    }
}

module.exports = {
    pool,
    query,
    DEFAULT_LIMITS,
    AGORA_SQL,
    initDatabase,
    garantirChavesEstrangeirasUsuario,
    checkDatabaseHealth,
    closeDatabase
};
