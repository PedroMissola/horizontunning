#!/usr/bin/env node
/**
 * Gate automatizado pré-deploy para Square Cloud (Horizon Tuning).
 *
 * Verifica:
 *  1. Higiene do Git (`git ls-files` sem .env, certs/, .pem, .key, .p12, .pfx, .agents/)
 *  2. `squarecloud.config` com `MAIN=server.js` e `MEMORY=1024`
 *  3. `package-lock.json` presente e não-vazio
 *  4. `.next/BUILD_ID` presente e não-vazio
 *  5. Ausência de referências proibidas (`apiKeyOverride`, `rejectUnauthorized: false`) no código de runtime
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
let passed = 0;
let failed = 0;

function check(name, cond, detail = '') {
    if (cond) {
        passed += 1;
        console.log(`PASS  ${name}${detail ? ` (${detail})` : ''}`);
    } else {
        failed += 1;
        console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
    }
}

// 1. Higiene Git
try {
    const out = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' });
    const files = out.split('\n').map((f) => f.trim()).filter(Boolean);
    const forbiddenGit = files.filter((file) => {
        if (/(^|\/)\.env\.example$/.test(file)) return false;
        return /(^|\/)\.env($|\.)/.test(file)
            || /(^|\/)certs\//.test(file)
            || /\.(pem|key|p12|pfx)$/i.test(file)
            || /(^|\/)\.agents(\/|$)/.test(file);
    });
    check(
        'Git ls-files livre de .env, certs/, chaves e .agents/',
        forbiddenGit.length === 0,
        forbiddenGit.length === 0 ? `${files.length} arquivos verificados` : forbiddenGit.join(', ')
    );
} catch (err) {
    check('Git ls-files executável', false, err.message);
}

// 2. squarecloud.config
const sqPath = path.join(ROOT, 'squarecloud.config');
if (!fs.existsSync(sqPath)) {
    check('squarecloud.config existe', false, 'arquivo ausente');
} else {
    const lines = fs.readFileSync(sqPath, 'utf8')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
    const hasMain = lines.includes('MAIN=server.js');
    const hasMemory = lines.includes('MEMORY=1024');
    check('squarecloud.config contém MAIN=server.js', hasMain);
    check('squarecloud.config contém MEMORY=1024', hasMemory);
}

// 3. package-lock.json
const lockPath = path.join(ROOT, 'package-lock.json');
const lockOk = fs.existsSync(lockPath) && fs.statSync(lockPath).size > 0;
check(
    'package-lock.json presente e não-vazio',
    lockOk,
    lockOk ? `${fs.statSync(lockPath).size} bytes` : 'ausente ou vazio'
);

// 4. .next/BUILD_ID
const buildIdPath = path.join(ROOT, '.next', 'BUILD_ID');
const buildId = fs.existsSync(buildIdPath) ? fs.readFileSync(buildIdPath, 'utf8').trim() : '';
check(
    '.next/BUILD_ID presente (execute npm run build antes do deploy)',
    buildId.length > 0,
    buildId ? `BUILD_ID=${buildId}` : 'execute npm run build'
);

// 5. Referências proibidas no código de runtime
const RUNTIME_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx']);
const FORBIDDEN_PATTERNS = [
    { label: 'apiKeyOverride', regex: /apiKeyOverride/ },
    { label: 'rejectUnauthorized: false', regex: /rejectUnauthorized\s*:\s*false/ }
];

function collectRuntimeFiles(targetPath, acc = []) {
    if (!fs.existsSync(targetPath)) return acc;
    const stat = fs.statSync(targetPath);
    if (stat.isFile()) {
        if (RUNTIME_EXTS.has(path.extname(targetPath))) acc.push(targetPath);
        return acc;
    }
    if (!stat.isDirectory()) return acc;
    for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.next') continue;
        collectRuntimeFiles(path.join(targetPath, entry.name), acc);
    }
    return acc;
}

const filesToScan = [
    ...collectRuntimeFiles(path.join(ROOT, 'server.js')),
    ...collectRuntimeFiles(path.join(ROOT, 'next.config.mjs')),
    ...collectRuntimeFiles(path.join(ROOT, 'scripts', 'import-data2.mjs')),
    ...collectRuntimeFiles(path.join(ROOT, 'src'))
];

const violations = [];
for (const absFile of filesToScan) {
    const rel = path.relative(ROOT, absFile);
    const lines = fs.readFileSync(absFile, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        for (const pat of FORBIDDEN_PATTERNS) {
            if (pat.regex.test(line)) {
                violations.push(`${rel}:${i + 1} (${pat.label})`);
            }
        }
    }
}

check(
    'Código de runtime sem referências proibidas (apiKeyOverride / rejectUnauthorized: false)',
    violations.length === 0,
    violations.length === 0 ? `${filesToScan.length} arquivos verificados` : violations.join('; ')
);

console.log(`\nResumo check:predeploy: ${passed} OK, ${failed} falha(s).`);
process.exit(failed > 0 ? 1 : 0);
