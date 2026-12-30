#!/usr/bin/env node
/**
 * Teste ponta a ponta da autenticação do Horizon Tunning.
 *
 * Uso:
 *   TEST_BASE_URL=https://horizontunning.squareweb.app \
 *   TURNSTILE_TOKEN=XXXX.DUMMY.TOKEN.XXXX \
 *   OTP_CODE=123456 \
 *   node scripts/test-auth.mjs
 *
 * Sem OTP_CODE o script valida o cadastro e o envio do código, e marca como
 * puladas as etapas que dependem do código recebido por e-mail.
 */

const BASE = (process.env.TEST_BASE_URL || 'https://horizontunning.squareweb.app').replace(/\/+$/, '');
const CAPTCHA = process.env.TURNSTILE_TOKEN || 'XXXX.DUMMY.TOKEN.XXXX';
const OTP = process.env.OTP_CODE || '';

const sufixo = Date.now().toString(36);
const email = `teste_${sufixo}@example.com`;
const username = `teste_${sufixo}`;
const senha = 'SenhaForte#2026';
const novaSenha = 'SenhaNova#2026';

let cookie = '';
let falhas = 0;
let pulados = 0;

function registrar(nome, passou, detalhe) {
    if (passou) {
        console.log(`  OK   ${nome}`);
    } else {
        falhas += 1;
        console.log(`  FALHA ${nome}${detalhe ? ` -> ${detalhe}` : ''}`);
    }
}

function pular(nome, motivo) {
    pulados += 1;
    console.log(`  PULADO ${nome} (${motivo})`);
}

async function req(metodo, caminho, corpo, opcoes = {}) {
    const headers = { ...(opcoes.headers || {}) };
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;

    const resposta = await fetch(`${BASE}${caminho}`, {
        method: metodo,
        headers,
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        redirect: 'manual'
    });

    const setCookie = typeof resposta.headers.getSetCookie === 'function'
        ? resposta.headers.getSetCookie()
        : [];
    if (setCookie.length > 0) {
        cookie = setCookie.map(valor => valor.split(';')[0]).join('; ');
    }

    let dados = null;
    try {
        dados = await resposta.json();
    } catch {
        dados = null;
    }
    return { status: resposta.status, dados };
}

const comCaptcha = { headers: { 'x-captcha-response': CAPTCHA } };

async function main() {
    console.log(`Base: ${BASE}`);
    console.log(`Conta de teste: ${email} / ${username}\n`);

    // 1. Turnstile ausente deve bloquear o cadastro
    const semCaptcha = await req('POST', '/api/auth/sign-up/email', {
        email, password: senha, name: 'Teste', username
    });
    registrar('cadastro sem x-captcha-response é rejeitado', semCaptcha.status >= 400, `status ${semCaptcha.status}`);

    // 2. Formato de username inválido
    const usernameInvalido = await req('POST', '/api/auth/sign-up/email', {
        email: `invalido_${sufixo}@example.com`, password: senha, name: 'Teste', username: 'a b!'
    }, comCaptcha);
    registrar('username com caracteres inválidos é rejeitado', usernameInvalido.status >= 400, `status ${usernameInvalido.status}`);

    // 3. Disponibilidade de username
    const disponivel = await req('POST', '/api/auth/is-username-available', { username });
    registrar('username livre é reportado como disponível', disponivel.status === 200 && disponivel.dados?.available === true, JSON.stringify(disponivel.dados));

    // 4. Cadastro válido
    const cadastro = await req('POST', '/api/auth/sign-up/email', {
        email, password: senha, name: 'Teste', username, displayUsername: username
    }, comCaptcha);
    registrar('cadastro com e-mail, username e senha funciona', cadastro.status === 200, `status ${cadastro.status} ${JSON.stringify(cadastro.dados)}`);

    // 5. Unicidade (case-insensitive)
    const duplicado = await req('POST', '/api/auth/sign-up/email', {
        email: `outro_${sufixo}@example.com`, password: senha, name: 'Teste', username: username.toUpperCase()
    }, comCaptcha);
    registrar('username duplicado (case-insensitive) é rejeitado', duplicado.status >= 400, `status ${duplicado.status}`);

    const jaUsado = await req('POST', '/api/auth/is-username-available', { username: username.toUpperCase() });
    registrar('username em uso é reportado como indisponível', jaUsado.status === 200 && jaUsado.dados?.available === false, JSON.stringify(jaUsado.dados));

    // 6. Login bloqueado antes da verificação
    const loginAntes = await req('POST', '/api/auth/sign-in/email', { email, password: senha }, comCaptcha);
    registrar('login é bloqueado antes da verificação de e-mail', loginAntes.status >= 400, `status ${loginAntes.status}`);

    // 7. Código inválido
    const codigoErrado = await req('POST', '/api/auth/email-otp/verify-email', { email, otp: '000000' });
    registrar('código de verificação inválido é rejeitado', codigoErrado.status >= 400, `status ${codigoErrado.status}`);

    if (!OTP) {
        pular('verificação com código válido', 'defina OTP_CODE com o código recebido por e-mail');
        pular('login por e-mail e por username', 'depende da verificação');
        pular('GET /api/me e logout', 'depende do login');
        pular('esqueci a senha e redefinição', 'depende da verificação');
        return;
    }

    // 8. Código válido
    const verificacao = await req('POST', '/api/auth/email-otp/verify-email', { email, otp: OTP });
    registrar('verificação com código válido funciona', verificacao.status === 200, `status ${verificacao.status} ${JSON.stringify(verificacao.dados)}`);

    // 9. Login por e-mail
    const loginEmail = await req('POST', '/api/auth/sign-in/email', { email, password: senha }, comCaptcha);
    registrar('login por e-mail funciona', loginEmail.status === 200, `status ${loginEmail.status}`);

    // 10. Sessão atual
    const me = await req('GET', '/api/me');
    registrar('GET /api/me devolve o usuário autenticado', me.status === 200 && me.dados?.user?.username === username, `status ${me.status} ${JSON.stringify(me.dados)}`);

    // 11. Logout
    const saiu = await req('POST', '/api/auth/sign-out', {});
    registrar('logout funciona', saiu.status === 200, `status ${saiu.status}`);

    const meDepois = await req('GET', '/api/me');
    registrar('GET /api/me responde 401 após o logout', meDepois.status === 401, `status ${meDepois.status}`);

    // 12. Login por username
    const loginUsername = await req('POST', '/api/auth/sign-in/username', { username, password: senha }, comCaptcha);
    registrar('login por username funciona', loginUsername.status === 200, `status ${loginUsername.status}`);

    // 13. Esqueci a senha
    const pedidoReset = await req('POST', '/api/auth/email-otp/request-password-reset', { email }, comCaptcha);
    registrar('pedido de redefinição de senha é aceito', pedidoReset.status === 200, `status ${pedidoReset.status}`);

    console.log('\n  Para concluir a redefinição, rode de novo com o código do e-mail em RESET_OTP_CODE.');
    if (process.env.RESET_OTP_CODE) {
        const reset = await req('POST', '/api/auth/email-otp/reset-password', {
            email, otp: process.env.RESET_OTP_CODE, password: novaSenha
        });
        registrar('redefinição de senha com código válido funciona', reset.status === 200, `status ${reset.status} ${JSON.stringify(reset.dados)}`);

        const loginNova = await req('POST', '/api/auth/sign-in/email', { email, password: novaSenha }, comCaptcha);
        registrar('login com a nova senha funciona', loginNova.status === 200, `status ${loginNova.status}`);
    } else {
        pular('redefinição de senha com código válido', 'defina RESET_OTP_CODE');
    }
}

main()
    .catch(erro => {
        falhas += 1;
        console.error('\nErro inesperado:', erro && erro.message ? erro.message : erro);
    })
    .finally(() => {
        console.log(`\nResumo: ${falhas} falha(s), ${pulados} etapa(s) pulada(s).`);
        process.exit(falhas > 0 ? 1 : 0);
    });
