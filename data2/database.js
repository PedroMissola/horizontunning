import pg from 'pg';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../src/utils/logger.js';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let pool;
let isOfflineMode = false;

async function loadSSLCertificates() {
    const certsDir = path.join(__dirname, 'certs', 'postegre');
    const caPath = path.join(certsDir, 'ca-certificate.crt');
    const certPath = path.join(certsDir, 'certificate.pem');
    const keyPath = path.join(certsDir, 'private-key.key');

    try {
        await fs.mkdir(certsDir, { recursive: true });
    } catch (error) {
        logger.warn({ err: error }, `[PostgreSQL] Não foi possível criar a pasta de certificados: ${error.message}`);
    }

    const sslConfig = { rejectUnauthorized: false };

    if (fsSync.existsSync(caPath)) {
        sslConfig.ca = fsSync.readFileSync(caPath, 'utf8');
    }
    if (fsSync.existsSync(certPath)) {
        sslConfig.cert = fsSync.readFileSync(certPath, 'utf8');
    }
    if (fsSync.existsSync(keyPath)) {
        sslConfig.key = fsSync.readFileSync(keyPath, 'utf8');
    }

    if (sslConfig.ca && sslConfig.cert && sslConfig.key) {
        sslConfig.rejectUnauthorized = true;
    }

    return sslConfig;
}

export async function connectDatabase() {
    const maxRetries = 5;
    const retryDelay = 3000;

    const dbConfig = {
        host: process.env.PGHOST || process.env.DB_HOST,
        port: parseInt(process.env.PGPORT || process.env.DB_PORT || '5432'),
        user: process.env.PGUSER || process.env.DB_USER,
        password: process.env.PGPASSWORD || process.env.DB_PASSWORD,
        database: process.env.PGDATABASE || process.env.DB_NAME,
        max: 10,
        min: 2,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
        allowExitOnIdle: true,
    };

    const sslConfig = await loadSSLCertificates();
    dbConfig.ssl = sslConfig;

    pool = new Pool(dbConfig);

    pool.on('error', (err) => {
        logger.warn({ err }, `[PostgreSQL] Desconectado. Operando em modo offline. ${err.message}`);
        setOfflineMode(true);
    });

    for (let i = 1; i <= maxRetries; i++) {
        try {
            logger.info(`[PostgreSQL] Tentativa de conexão ${i}/${maxRetries}...`);
            const client = await pool.connect();
            client.release();

            logger.info('[PostgreSQL] Conectado com sucesso.');
            setOfflineMode(false);
            return;
        } catch (error) {
            logger.error({ err: error }, `[PostgreSQL] Falha na tentativa ${i}: ${error.message}`);
            if (i === maxRetries) {
                logger.warn('[PostgreSQL] Limite atingido. Iniciando em modo fallback JSON.');
                setOfflineMode(true);
                return;
            }
            await new Promise(resolve => setTimeout(resolve, retryDelay));
        }
    }
}

export function setOfflineMode(status) {
    isOfflineMode = status;
}

export function startPingMonitor(intervalMs = 30000) {
    const handle = setInterval(async () => {
        if (isOfflineMode && pool) {
            try {
                const client = await pool.connect();
                await client.query('SELECT 1');
                client.release();
                setOfflineMode(false);
                logger.info('[PostgreSQL] Conexão restabelecida pelo monitor automático. Modo fallback desativado.');

                const { processSyncQueue } = await import('../src/database/fallback/index.js');
                await processSyncQueue();
            } catch (error) {
                // silencioso
            }
        }
    }, intervalMs);
    handle.unref?.();
    return handle;
}

export { pool, isOfflineMode };
export const getPool = () => pool;
export const getOfflineMode = () => isOfflineMode;

