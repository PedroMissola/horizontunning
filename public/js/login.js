/**
 * Tela de autenticação do Horizon Tuning.
 *
 * Consome os endpoints do Better Auth em /api/auth/* e envia o token do
 * Cloudflare Turnstile no header x-captcha-response. A chave de site vem de
 * GET /api/public-config (variável TURNSTILE_SITE_KEY).
 */
(function () {
    'use strict';

    const API = '/api/auth';
    const DESTINO = '/bancada';
    const REGEX_USERNAME = /^[a-zA-Z0-9_-]{3,30}$/;

    const $ = id => document.getElementById(id);
    const alerta = $('alerta');
    const abas = Array.from(document.querySelectorAll('.auth-tab'));
    const paineis = Array.from(document.querySelectorAll('.auth-panel'));

    let siteKey = '';
    let widgetId = null;
    let tokenCaptcha = '';
    let timerUsername = null;

    function mostrarAlerta(mensagem, tipo) {
        alerta.textContent = mensagem || '';
        alerta.className = 'auth-alert' + (tipo ? ' is-' + tipo : '');
        alerta.hidden = !mensagem;
    }

    function abrirPainel(nome) {
        paineis.forEach(p => p.classList.toggle('is-active', p.dataset.panel === nome));
        abas.forEach(a => a.classList.toggle('is-active', a.dataset.panel === nome));
        mostrarAlerta('');
    }

    function resetarCaptcha() {
        tokenCaptcha = '';
        if (widgetId !== null && window.turnstile) {
            try { window.turnstile.reset(widgetId); } catch (_) { /* widget ainda não pronto */ }
        }
    }

    async function chamar(caminho, corpo, comCaptcha) {
        const cabecalhos = { 'Content-Type': 'application/json' };
        if (comCaptcha) {
            if (!tokenCaptcha) throw new Error('Resolva a verificação anti-bot antes de continuar.');
            cabecalhos['x-captcha-response'] = tokenCaptcha;
        }
        const resposta = await fetch(API + caminho, {
            method: 'POST',
            credentials: 'include',
            headers: cabecalhos,
            body: JSON.stringify(corpo || {})
        });
        let dados = null;
        try { dados = await resposta.json(); } catch (_) { dados = null; }
        if (comCaptcha) resetarCaptcha();
        if (!resposta.ok) {
            const erro = new Error((dados && (dados.message || dados.error)) || 'Não foi possível concluir a operação.');
            erro.status = resposta.status;
            erro.code = dados && dados.code;
            throw erro;
        }
        return dados;
    }

    function ocupado(form, estado) {
        Array.from(form.querySelectorAll('button')).forEach(b => { b.disabled = estado; });
    }

    /* ---------- Cloudflare Turnstile ---------- */
    function iniciarTurnstile() {
        if (!siteKey) {
            const nota = $('captcha-note');
            nota.hidden = false;
            nota.textContent = 'Verificação anti-bot indisponível: TURNSTILE_SITE_KEY não configurada.';
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.onload = () => {
            widgetId = window.turnstile.render($('captcha-slot'), {
                sitekey: siteKey,
                theme: 'dark',
                callback: token => { tokenCaptcha = token; },
                'expired-callback': () => { tokenCaptcha = ''; },
                'error-callback': () => { tokenCaptcha = ''; }
            });
        };
        document.head.appendChild(script);
    }

    /* ---------- Entrar ---------- */
    $('painel-entrar').addEventListener('submit', async evento => {
        evento.preventDefault();
        const form = evento.currentTarget;
        const identificador = $('entrar-identificador').value.trim();
        const senha = $('entrar-senha').value;
        if (!identificador || !senha) {
            mostrarAlerta('Preencha o e-mail (ou username) e a senha.', 'erro');
            return;
        }
        const ehEmail = identificador.includes('@');
        ocupado(form, true);
        mostrarAlerta('');
        try {
            await chamar(
                ehEmail ? '/sign-in/email' : '/sign-in/username',
                ehEmail ? { email: identificador, password: senha } : { username: identificador, password: senha },
                true
            );
            window.location.href = DESTINO;
        } catch (erro) {
            if (erro.code === 'EMAIL_NOT_VERIFIED' || erro.status === 403) {
                $('verif-email').value = ehEmail ? identificador : '';
                $('verif-codigo').value = '';
                abrirPainel('verificar');
                mostrarAlerta('Confirme seu e-mail para entrar. Enviamos um código de 6 dígitos.', 'info');
            } else {
                mostrarAlerta(erro.message, 'erro');
            }
        } finally {
            ocupado(form, false);
        }
    });

    /* ---------- Cadastro ---------- */
    async function checarUsername() {
        const valor = $('cad-username').value.trim();
        const dica = $('cad-username-hint');
        if (!REGEX_USERNAME.test(valor)) {
            dica.textContent = 'Use de 3 a 30 caracteres: letras, números, _ ou -.';
            dica.className = 'field-hint is-erro';
            return false;
        }
        try {
            const dados = await chamar('/is-username-available', { username: valor }, false);
            const disponivel = !!(dados && (dados.available === true || (dados.data && dados.data.available === true)));
            dica.textContent = disponivel ? 'Username disponível.' : 'Este username já está em uso.';
            dica.className = 'field-hint ' + (disponivel ? 'is-ok' : 'is-erro');
            return disponivel;
        } catch (erro) {
            dica.textContent = erro.message;
            dica.className = 'field-hint is-erro';
            return false;
        }
    }

    $('cad-username').addEventListener('input', () => {
        clearTimeout(timerUsername);
        timerUsername = setTimeout(checarUsername, 500);
    });

    $('painel-cadastro').addEventListener('submit', async evento => {
        evento.preventDefault();
        const form = evento.currentTarget;
        const nome = $('cad-nome').value.trim();
        const username = $('cad-username').value.trim();
        const email = $('cad-email').value.trim();
        const senha = $('cad-senha').value;
        if (!nome || !email || !senha) {
            mostrarAlerta('Preencha todos os campos.', 'erro');
            return;
        }
        if (!REGEX_USERNAME.test(username)) {
            mostrarAlerta('Username inválido: use de 3 a 30 caracteres (letras, números, _ ou -).', 'erro');
            return;
        }
        if (senha.length < 8) {
            mostrarAlerta('A senha precisa ter no mínimo 8 caracteres.', 'erro');
            return;
        }
        ocupado(form, true);
        mostrarAlerta('');
        try {
            const disponivel = await checarUsername();
            if (!disponivel) throw new Error('Escolha um username disponível.');
            await chamar('/sign-up/email', {
                email,
                password: senha,
                name: nome,
                username,
                displayUsername: username
            }, true);
            $('verif-email').value = email;
            $('verif-codigo').value = '';
            abrirPainel('verificar');
            mostrarAlerta('Conta criada. Enviamos um código de 6 dígitos para o seu e-mail.', 'ok');
        } catch (erro) {
            mostrarAlerta(erro.message, 'erro');
        } finally {
            ocupado(form, false);
        }
    });

    /* ---------- Verificação de e-mail ---------- */
    $('painel-verificar').addEventListener('submit', async evento => {
        evento.preventDefault();
        const form = evento.currentTarget;
        const email = $('verif-email').value.trim();
        const otp = $('verif-codigo').value.trim();
        if (!email || !/^\d{6}$/.test(otp)) {
            mostrarAlerta('Informe o e-mail e o código de 6 dígitos.', 'erro');
            return;
        }
        ocupado(form, true);
        mostrarAlerta('');
        try {
            await chamar('/email-otp/verify-email', { email, otp }, false);
            const sessao = await fetch('/api/me', { credentials: 'include' });
            if (sessao.ok) {
                window.location.href = DESTINO;
                return;
            }
            $('entrar-identificador').value = email;
            abrirPainel('entrar');
            mostrarAlerta('E-mail verificado. Entre com sua senha.', 'ok');
        } catch (erro) {
            mostrarAlerta(erro.message, 'erro');
        } finally {
            ocupado(form, false);
        }
    });

    $('reenviar-codigo').addEventListener('click', async () => {
        const email = $('verif-email').value.trim();
        if (!email) {
            mostrarAlerta('Informe o e-mail para reenviar o código.', 'erro');
            return;
        }
        try {
            await chamar('/email-otp/send-verification-otp', { email, type: 'email-verification' }, true);
            mostrarAlerta('Novo código enviado. Confira sua caixa de entrada.', 'ok');
        } catch (erro) {
            mostrarAlerta(erro.message, 'erro');
        }
    });

    /* ---------- Redefinição de senha ---------- */
    $('abrir-reset').addEventListener('click', () => abrirPainel('reset'));
    $('voltar-entrar').addEventListener('click', () => abrirPainel('entrar'));

    $('reset-pedir').addEventListener('click', async () => {
        const email = $('reset-email').value.trim();
        if (!email) {
            mostrarAlerta('Informe seu e-mail.', 'erro');
            return;
        }
        try {
            await chamar('/email-otp/request-password-reset', { email }, true);
            $('reset-campos').hidden = false;
            mostrarAlerta('Se o e-mail estiver cadastrado, o código chegará em instantes.', 'ok');
        } catch (erro) {
            mostrarAlerta(erro.message, 'erro');
        }
    });

    $('painel-reset').addEventListener('submit', async evento => {
        evento.preventDefault();
        const form = evento.currentTarget;
        const email = $('reset-email').value.trim();
        const otp = $('reset-codigo').value.trim();
        const senha = $('reset-senha').value;
        if (!email || !/^\d{6}$/.test(otp)) {
            mostrarAlerta('Informe o código de 6 dígitos.', 'erro');
            return;
        }
        if (senha.length < 8) {
            mostrarAlerta('A nova senha precisa ter no mínimo 8 caracteres.', 'erro');
            return;
        }
        ocupado(form, true);
        mostrarAlerta('');
        try {
            await chamar('/email-otp/reset-password', { email, otp, password: senha }, false);
            $('reset-campos').hidden = true;
            $('entrar-identificador').value = email;
            abrirPainel('entrar');
            mostrarAlerta('Senha redefinida. Entre com a nova senha.', 'ok');
        } catch (erro) {
            mostrarAlerta(erro.message, 'erro');
        } finally {
            ocupado(form, false);
        }
    });

    /* ---------- Inicialização ---------- */
    abas.forEach(aba => aba.addEventListener('click', () => abrirPainel(aba.dataset.panel)));

    fetch('/api/public-config')
        .then(r => (r.ok ? r.json() : null))
        .then(dados => {
            siteKey = (dados && dados.turnstileSiteKey) || '';
            iniciarTurnstile();
        })
        .catch(() => iniciarTurnstile());

    fetch('/api/me', { credentials: 'include' })
        .then(r => { if (r.ok) window.location.href = DESTINO; })
        .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    if (params.get('modo') === 'cadastro') abrirPainel('cadastro');
})();
