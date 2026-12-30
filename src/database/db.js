/**
 * Camada de acesso ao banco PostgreSQL do Horizon Tunning.
 *
 * Conexão por variáveis de ambiente (padrão Square Cloud):
 *   DATABASE_URL (opcional; se ausente usa PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE)
 *   PGSSL_CA_BASE64, PGSSL_CERT_BASE64, PGSSL_KEY_BASE64 (certificados TLS em base64)
 *
 * Exporta o pool, o helper query(), a constante AGORA_SQL (timestamp local de
 * São Paulo no formato do SQLite antigo) e initDatabase(), que cria as tabelas
 * e faz o seed inicial no boot.
 */

const { Pool, Client } = require('pg');

// Limites padrão baseados nas especificações reais do usuário
const DEFAULT_LIMITS = {
    pneuDiantMin: 1.0,
    pneuDiantMax: 3.5,
    pneuTrasMin: 1.0,
    pneuTrasMax: 3.5,
    pneuMin: 1.0,
    pneuMax: 3.5,

    camberDiantMin: -5.0,
    camberDiantMax: 5.0,
    camberTrasMin: -5.0,
    camberTrasMax: 5.0,
    camberMin: -5.0,
    camberMax: 5.0,

    toeDiantMin: -5.0,
    toeDiantMax: 5.0,
    toeTrasMin: -5.0,
    toeTrasMax: 5.0,
    toeMin: -5.0,
    toeMax: 5.0,

    casterMin: 1.0,
    casterMax: 7.0,

    arbDiantMin: 1.0,
    arbDiantMax: 65.0,
    arbTrasMin: 1.0,
    arbTrasMax: 65.0,
    arbMin: 1.0,
    arbMax: 65.0,

    molaDiantMin: 59.1,
    molaDiantMax: 295.5,
    molaTrasMin: 59.1,
    molaTrasMax: 295.5,
    molaMin: 59.1,
    molaMax: 295.5,

    alturaDiantMin: 12.1,
    alturaDiantMax: 14.8,
    alturaTrasMin: 10.8,
    alturaTrasMax: 13.5,
    alturaMin: 10.8,
    alturaMax: 14.8,

    retornoDiantMin: 1.0,
    retornoDiantMax: 20.0,
    retornoTrasMin: 1.0,
    retornoTrasMax: 20.0,
    retornoMin: 1.0,
    retornoMax: 20.0,

    compDiantMin: 1.0,
    compDiantMax: 20.0,
    compTrasMin: 1.0,
    compTrasMax: 20.0,
    compMin: 1.0,
    compMax: 20.0,

    aeroDiantMin: 94.0,
    aeroDiantMax: 179.0,
    aeroTrasMin: 112.0,
    aeroTrasMax: 219.0,
    aeroMin: 94.0,
    aeroMax: 219.0,

    freioBalancoMin: 0.0,
    freioBalancoMax: 100.0,
    freioPressaoMin: 50.0,
    freioPressaoMax: 200.0,

    diffMin: 0.0,
    diffMax: 100.0
};

// Timestamp local (America/Sao_Paulo) no mesmo formato que o SQLite gravava.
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
    } catch (erro) {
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

// O sslmode da URL sobrepõe o objeto ssl montado com os certificados base64,
// fazendo o pg validar sem a CA. Removemos o parâmetro quando temos certificados.
function urlSemSslmode(url) {
    try {
        const u = new URL(url);
        u.searchParams.delete('sslmode');
        return u.toString();
    } catch (erro) {
        return url;
    }
}

// O nome do banco pode vir de PGDATABASE (ex.: horizontunning) e sobrepõe o
// caminho da DATABASE_URL, sem reescrever a URL (a senha continua só nela).
function urlComBanco(url, banco) {
    try {
        const u = new URL(url);
        u.pathname = '/' + banco;
        return u.toString();
    } catch (erro) {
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
    console.error('[PostgreSQL] Erro no pool de conexões:', erro.message);
});

function query(texto, params) {
    return pool.query(texto, params);
}

async function criarTabelas() {
    // 1. Tabela de Carros (Garagem + Ficha Técnica + Limites Mín/Máx das Peças)
    await query(`
        CREATE TABLE IF NOT EXISTS cars (
            id SERIAL PRIMARY KEY,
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

    // 2. Tabela de Setups (Compatível com legado + vínculo ao carro e análise IA)
    await query(`
        CREATE TABLE IF NOT EXISTS setups (
            id SERIAL PRIMARY KEY,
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

    // 3. Tabela de Configurações Globais
    await query(`
        CREATE TABLE IF NOT EXISTS settings (
            id INTEGER PRIMARY KEY DEFAULT 1,
            "valorJson" TEXT
        )
    `);
}

async function seedInicial() {
    const { rows } = await query('SELECT COUNT(*)::int AS total FROM cars');
    if (rows[0].total === 0) {
        const insertCar = await query(`
            INSERT INTO cars (
                nome, descricao, potencia, "unidadePotencia", torque, "unidadeTorque",
                peso, "pesoDianteira", cilindrada, transmissao, "posicaoMotor",
                "velocidadeMaxima", acel0a97, acel0a161, "gLateral", "tipoPneu",
                "estiloPilotagem", "usoUrbano", "corCarro", "limitesJson"
            ) VALUES (
                $1, $2, $3, $4, $5, $6,
                $7, $8, $9, $10, $11,
                $12, $13, $14, $15, $16,
                $17, $18, $19, $20
            ) RETURNING id
        `, [
            'Audi RS 3 Sedan 2020 (955 kW / 1069 Nm)',
            'Audi RS 3 Sedan 8V.2 Quattro AWD — Tunado para Circuito e Corridas de Rua (Ruas da Cidade)',
            955.0,
            'kW',
            1069.0,
            'Nm',
            1449.0,
            55.0,
            5.40,
            'AWD',
            'Dianteiro',
            394.0,
            1.750,
            3.567,
            1.32,
            'Semi-Slick',
            'Circuito e Rua',
            1,
            '#64748b',
            JSON.stringify(DEFAULT_LIMITS)
        ]);

        const carId = insertCar.rows[0].id;

        // Garante que settings tenha esses limites iniciais e o carro ativo
        const rowSettings = await query('SELECT "valorJson" FROM settings WHERE id = 1');
        const currentSettings = rowSettings.rows[0] && rowSettings.rows[0].valorJson
            ? JSON.parse(rowSettings.rows[0].valorJson)
            : {};
        const mergedSettings = {
            ...DEFAULT_LIMITS,
            ...currentSettings,
            activeCarId: carId
        };
        await query(
            'INSERT INTO settings (id, "valorJson") VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET "valorJson" = EXCLUDED."valorJson"',
            [JSON.stringify(mergedSettings)]
        );

        // Cria também um Setup inicial calibrado para o Audi RS 3 Sedan 2020 de 955kW em Circuito e Rua
        const setupInicial = {
            carId,
            estiloPilotagem: 'Circuito e Rua',
            usoUrbano: true,
            transmissao: 'AWD',
            posicaoMotor: 'Dianteiro',
            tipoPneu: 'Semi-Slick',
            peso: 1449.0,
            potencia: 955.0,
            unidadePotencia: 'kW',
            torque: 1069.0,
            unidadeTorque: 'Nm',
            cilindrada: 5.40,
            pesoDianteira: 55.0,
            velocidadeMaxima: 394.0,
            acel0a97: 1.750,
            acel0a161: 3.567,
            gLateral: 1.32,
            pneuDianteiro: 1.95,
            pneuTraseiro: 1.85,
            camberDianteiro: -2.1,
            camberTraseiro: -1.4,
            toeDianteiro: -0.10,
            toeTraseiro: 0.15,
            casterDianteiro: 6.4,
            arbDianteira: 26.8,
            arbTraseira: 39.5,
            molaDianteira: 168.0,
            molaTraseira: 144.5,
            alturaDianteira: 13.3,
            alturaTraseira: 12.2,
            retornoDianteiro: 10.6,
            retornoTraseiro: 8.6,
            compDianteira: 5.8,
            compTraseira: 4.7,
            aeroDianteira: 158.0,
            aeroTraseira: 178.0,
            freioBalanco: 52.0,
            freioPressao: 102.0,
            diffDiantAcel: 22.0,
            diffDiantDesac: 5.0,
            diffTrasAcel: 68.0,
            diffTrasDesac: 20.0,
            diffCentro: 70.0
        };

        const explicacaoPadrao = 'Setup otimizado pelo Agente Gemini para o Audi RS 3 Sedan 2020 (955 kW / 1069 Nm AWD, 55% peso dianteiro) em Circuito e Ruas da Cidade: molas progressivas (168.0/144.5) com altura urbana segura (13.3/12.2 cm) para absorver ondulações sem bater o chassi a 394 km/h, ARB traseira firme (39.5 vs 26.8) e diferencial Quattro 70% traseiro para eliminar o subesterço.';

        await query(`
            INSERT INTO setups ("nomeSetup", "dadosJson", "carId", "estiloPilotagem", "scoreFinal", "geradoPorIa", "explicacaoIa", "criadoEm")
            VALUES ($1, $2, $3, $4, $5, $6, $7, ${AGORA_SQL})
        `, [
            'Audi RS 3 Sedan 2020 - Setup Gemini (Circuito & Rua)',
            JSON.stringify(setupInicial),
            carId,
            'Circuito e Rua',
            96,
            1,
            explicacaoPadrao
        ]);
    } else {
        // Atualiza o nome e pintura Daytona Gray do carro inicial para Audi RS 3 Sedan 2020 se já existir no banco
        await query(`
            UPDATE cars
            SET nome = 'Audi RS 3 Sedan 2020 (955 kW / 1069 Nm)',
                descricao = 'Audi RS 3 Sedan 8V.2 Quattro AWD — Tunado para Circuito e Corridas de Rua (Ruas da Cidade)',
                "corCarro" = '#525b66'
            WHERE id = 1 AND (nome LIKE 'Supercar 5.4L AWD%' OR "corCarro" = '#2563eb')
        `);
    }
}

const BANCO_ADMIN = 'squarecloud';

// Se o banco alvo (ex.: horizontunning) ainda não existe na instância, cria
// conectando no banco padrão squarecloud com as mesmas credenciais.
async function garantirBancoAlvo() {
    if (!configPool.connectionString) return;
    let alvo;
    try {
        alvo = new URL(configPool.connectionString).pathname.replace(/^\//, '');
    } catch (erro) {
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
            console.log(`[PostgreSQL] Banco "${alvo}" criado.`);
        }
    } catch (erro) {
        console.error(`[PostgreSQL] Não foi possível garantir o banco "${alvo}":`, erro.message);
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
                    await seedInicial();
                    console.log('[PostgreSQL] Banco inicializado com sucesso.');
                    return;
                } catch (erro) {
                    console.error(`[PostgreSQL] Falha na inicialização (tentativa ${i}/${maxTentativas}): ${erro.message}`);
                    if (i === maxTentativas) throw erro;
                    await new Promise(resolve => setTimeout(resolve, 3000));
                }
            }
        })();
    }
    return initPromise;
}

module.exports = {
    pool,
    query,
    DEFAULT_LIMITS,
    AGORA_SQL,
    initDatabase
};
