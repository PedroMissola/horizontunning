/**
 * Importador da base unificada FH6 (data2/unified_db_sql) para o PostgreSQL.
 *
 * Os arquivos foram gerados para o psql e trazem meta-comandos (\set, \encoding,
 * \ir) que o driver pg não entende. Aqui eles são removidos, o texto é dividido
 * em comandos respeitando strings, identificadores e blocos $$...$$, e cada
 * comando roda na mesma sessão (para preservar BEGIN/COMMIT e SET).
 *
 * O progresso fica em public.data2_import_log: um arquivo já concluído é pulado
 * nas próximas execuções, então a importação é retomável e idempotente.
 */

const fs = require('fs');
const path = require('path');
const { pool, query, AGORA_SQL } = require('../shared/db');
const { logger } = require('../shared/logger');

const DIR_SQL = path.join(__dirname, '..', '..', 'data2', 'unified_db_sql');

const ARQUIVOS = [
    { nome: '00_schema_extensions_and_types.sql', obrigatorio: true },
    { nome: '01_seed_raw_sqlite.sql', obrigatorio: true },
    { nome: '02_seed_raw_html.sql', obrigatorio: true },
    { nome: '03_merge_core.sql', obrigatorio: true },
    { nome: '04_seed_physics_metadata_and_notes.sql', obrigatorio: true },
    { nome: '05_physics_functions_and_views.sql', obrigatorio: true },
    { nome: '06_validation_checks.sql', obrigatorio: false }
];

function limparSql(texto) {
    return String(texto).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

/**
 * Divide um script PostgreSQL em comandos individuais.
 * Respeita: 'string' (com '' e E'\''), "identificador", comentários -- e /* *\/,
 * blocos com tag ($tag$ ... $tag$) e remove linhas de meta-comando do psql.
 */
function dividirStatements(sql) {
    const comandos = [];
    let atual = '';
    let i = 0;
    const n = sql.length;
    let estado = 'normal';
    let tagDolar = '';
    let escapeString = false;
    let inicioLinha = true;

    while (i < n) {
        const c = sql[i];
        const prox = sql[i + 1];

        if (estado === 'normal') {
            if (c === '\n') {
                atual += c;
                i++;
                inicioLinha = true;
                continue;
            }
            if (inicioLinha && (c === ' ' || c === '\t' || c === '\r')) {
                atual += c;
                i++;
                continue;
            }
            if (inicioLinha && c === '\\') {
                // meta-comando do psql (\set, \encoding, \ir): descarta a linha
                while (i < n && sql[i] !== '\n') i++;
                continue;
            }
            inicioLinha = false;

            if (c === '-' && prox === '-') {
                estado = 'comentarioLinha';
                atual += c + prox;
                i += 2;
                continue;
            }
            if (c === '/' && prox === '*') {
                estado = 'comentarioBloco';
                atual += c + prox;
                i += 2;
                continue;
            }
            if (c === "'") {
                escapeString = /[eE]$/.test(atual);
                estado = 'string';
                atual += c;
                i++;
                continue;
            }
            if (c === '"') {
                estado = 'identificador';
                atual += c;
                i++;
                continue;
            }
            if (c === '$') {
                const m = /^\$[A-Za-z_][A-Za-z_0-9]*\$|^\$\$/.exec(sql.slice(i, i + 64));
                if (m) {
                    tagDolar = m[0];
                    estado = 'dolar';
                    atual += tagDolar;
                    i += tagDolar.length;
                    continue;
                }
            }
            if (c === ';') {
                atual += c;
                comandos.push(atual);
                atual = '';
                i++;
                inicioLinha = true;
                continue;
            }
            atual += c;
            i++;
            continue;
        }

        if (estado === 'comentarioLinha') {
            atual += c;
            i++;
            if (c === '\n') {
                estado = 'normal';
                inicioLinha = true;
            }
            continue;
        }

        if (estado === 'comentarioBloco') {
            atual += c;
            i++;
            if (c === '*' && prox === '/') {
                atual += prox;
                i += 2;
                estado = 'normal';
            }
            continue;
        }

        if (estado === 'string') {
            if (escapeString && c === '\\') {
                atual += c + (prox || '');
                i += 2;
                continue;
            }
            if (c === "'") {
                if (prox === "'") {
                    atual += "''";
                    i += 2;
                    continue;
                }
                estado = 'normal';
                atual += c;
                i++;
                continue;
            }
            atual += c;
            i++;
            continue;
        }

        if (estado === 'identificador') {
            if (c === '"') {
                if (prox === '"') {
                    atual += '""';
                    i += 2;
                    continue;
                }
                estado = 'normal';
                atual += c;
                i++;
                continue;
            }
            atual += c;
            i++;
            continue;
        }

        if (estado === 'dolar') {
            if (sql.startsWith(tagDolar, i)) {
                atual += tagDolar;
                i += tagDolar.length;
                estado = 'normal';
                continue;
            }
            atual += c;
            i++;
            continue;
        }
    }

    if (atual.trim()) comandos.push(atual);

    return comandos
        .map(c => c.trim())
        .filter(c => c.length > 0 && c.replace(/--[^\n]*/g, '').trim().length > 0);
}

async function criarTabelaControle() {
    await query(`
        CREATE TABLE IF NOT EXISTS data2_import_log (
            arquivo TEXT PRIMARY KEY,
            status TEXT NOT NULL,
            comandos INTEGER NOT NULL DEFAULT 0,
            erro TEXT,
            "iniciadoEm" TEXT DEFAULT ${AGORA_SQL},
            "atualizadoEm" TEXT DEFAULT ${AGORA_SQL}
        )
    `);
}

async function registrar(arquivo, status, comandos, erro) {
    await query(
        `INSERT INTO data2_import_log (arquivo, status, comandos, erro, "iniciadoEm", "atualizadoEm")
         VALUES ($1, $2, $3, $4, ${AGORA_SQL}, ${AGORA_SQL})
         ON CONFLICT (arquivo) DO UPDATE
            SET status = EXCLUDED.status,
                comandos = EXCLUDED.comandos,
                erro = EXCLUDED.erro,
                "atualizadoEm" = ${AGORA_SQL}`,
        [arquivo, status, comandos, erro ? String(erro).slice(0, 1000) : null]
    );
}

async function statusImportacao() {
    await criarTabelaControle();
    const { rows } = await query(
        'SELECT arquivo, status, comandos, erro, "iniciadoEm", "atualizadoEm" FROM data2_import_log ORDER BY arquivo'
    );
    return rows;
}

async function importarData2(opcoes = {}) {
    const forcar = Boolean(opcoes.forcar);
    const alvo = Array.isArray(opcoes.arquivos) && opcoes.arquivos.length
        ? opcoes.arquivos
        : ARQUIVOS.map(a => a.nome);

    await criarTabelaControle();

    const existentes = await statusImportacao();
    const porArquivo = new Map(existentes.map(r => [r.arquivo, r]));

    const client = await pool.connect();
    const resumo = [];

    try {
        await client.query("SET client_encoding = 'UTF8'");

        for (const nome of alvo) {
            const def = ARQUIVOS.find(a => a.nome === nome) || { nome, obrigatorio: true };
            const anterior = porArquivo.get(nome);

            if (!forcar && anterior && (anterior.status === 'ok' || anterior.status === 'aviso')) {
                resumo.push({ arquivo: nome, status: 'ignorado', motivo: 'já importado' });
                continue;
            }

            const caminho = path.join(DIR_SQL, nome);
            if (!fs.existsSync(caminho)) {
                await registrar(nome, 'erro', 0, 'arquivo não encontrado em data2/unified_db_sql');
                resumo.push({ arquivo: nome, status: 'erro', erro: 'arquivo não encontrado' });
                if (def.obrigatorio) break;
                continue;
            }

            await registrar(nome, 'executando', 0, null);
            const inicio = Date.now();
            let feitos = 0;

            try {
                const bruto = fs.readFileSync(caminho, 'utf8');
                const comandos = dividirStatements(limparSql(bruto));

                for (const comando of comandos) {
                    try {
                        await client.query(comando);
                    } catch (erroComando) {
                        await client.query('ROLLBACK').catch(() => {});
                        const trecho = comando.replace(/\s+/g, ' ').slice(0, 180);
                        throw new Error(`${erroComando.message} | comando: ${trecho}`);
                    }
                    feitos++;
                    if (feitos % 200 === 0) {
                        logger.info({ component: 'data2', file: nome, done: feitos, total: comandos.length }, 'data2_progress');
                    }
                }

                // Garante o fechamento caso o arquivo não termine com COMMIT.
                await client.query('COMMIT').catch(() => {});

                const segundos = Number(((Date.now() - inicio) / 1000).toFixed(1));
                await registrar(nome, 'ok', feitos, null);
                logger.info({ component: 'data2', file: nome, commands: feitos, seconds: segundos }, 'data2_file_ok');
                resumo.push({ arquivo: nome, status: 'ok', comandos: feitos, segundos });
            } catch (erro) {
                await client.query('ROLLBACK').catch(() => {});
                const status = def.obrigatorio ? 'erro' : 'aviso';
                await registrar(nome, status, feitos, erro.message);
                logger.error({ component: 'data2', file: nome, status, err: erro.message }, 'data2_file_failed');
                resumo.push({ arquivo: nome, status, erro: erro.message });
                if (def.obrigatorio) break;
            }
        }
    } finally {
        client.release();
    }

    return resumo;
}

let emAndamento = null;

function iniciarImportacaoData2(opcoes = {}) {
    if (emAndamento) return emAndamento;
    emAndamento = importarData2(opcoes)
        .then(resumo => {
            const ok = resumo.filter(r => r.status === 'ok').length;
            logger.info({ component: 'data2', applied: ok }, 'data2_import_done');
            if (typeof opcoes.onFinish === 'function') {
                try { opcoes.onFinish(resumo); } catch { /* noop */ }
            }
            return resumo;
        })
        .catch(erro => {
            logger.error({ component: 'data2', err: erro.message }, 'data2_import_error');
            return [];
        })
        .finally(() => {
            emAndamento = null;
        });
    return emAndamento;
}

module.exports = {
    ARQUIVOS,
    dividirStatements,
    limparSql,
    importarData2,
    iniciarImportacaoData2,
    statusImportacao
};
