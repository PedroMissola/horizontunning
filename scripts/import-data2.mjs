#!/usr/bin/env node
/**
 * CLI manual para importação da base unificada FH6 (data2/unified_db_sql).
 * Substitui a execução automática no boot do servidor (risco de OOM em 1 GB).
 *
 * Uso:
 *   npm run db:import-data2
 *   node scripts/import-data2.mjs --status
 *   node scripts/import-data2.mjs --force
 *   node scripts/import-data2.mjs --files=00_schema_extensions_and_types.sql,03_merge_core.sql
 */

import 'dotenv/config';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { initDatabase, closeDatabase } = require('../src/shared/db');
const { logger } = require('../src/shared/logger');
const { importarData2, statusImportacao } = require('../src/database/importarData2');

function parseArgs(argv) {
    const args = { forcar: false, status: false, arquivos: null };
    for (const raw of argv) {
        if (raw === '--force' || raw === '--forcar') args.forcar = true;
        else if (raw === '--status') args.status = true;
        else if (raw.startsWith('--files=')) {
            const list = raw.slice('--files='.length).split(',').map((s) => s.trim()).filter(Boolean);
            args.arquivos = list.length ? list : null;
        }
    }
    return args;
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    await initDatabase();

    if (args.status) {
        const arquivos = await statusImportacao();
        logger.info({ component: 'cli-data2', count: arquivos.length, arquivos }, 'data2_status');
        return;
    }

    const resumo = await importarData2({ forcar: args.forcar, arquivos: args.arquivos });
    const erros = resumo.filter((r) => r.status === 'erro');
    logger.info({ component: 'cli-data2', resumo }, 'data2_import_finished');

    if (erros.length > 0) {
        process.exitCode = 1;
    }
}

main()
    .catch((erro) => {
        logger.error({ component: 'cli-data2', err: erro && erro.message ? erro.message : String(erro) }, 'data2_cli_failed');
        process.exitCode = 1;
    })
    .finally(async () => {
        await closeDatabase();
    });
