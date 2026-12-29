'use strict';

/**
 * Cliente de e-mail transacional (Resend) do Horizon Tunning.
 *
 * Usado pelo plugin emailOTP do Better Auth para enviar:
 *  - código de verificação de e-mail ("email-verification")
 *  - código de redefinição de senha ("forget-password")
 *
 * Variáveis de ambiente:
 *  - RESEND_API_KEY      chave da API do Resend (obrigatória para enviar)
 *  - RESEND_FROM_EMAIL   remetente verificado, ex: "Horizon Tunning <auth@seudominio.com>"
 *  - APP_URL             URL pública do site (usada nos links do e-mail)
 *
 * Nenhuma falha de envio derruba o processo: os erros são registrados em log
 * estruturado e a função devolve { enviado: false, motivo }.
 */

const { Resend } = require('resend');

const REMETENTE_PADRAO = 'Horizon Tunning <onboarding@resend.dev>';
const VALIDADE_MINUTOS = 10;

let clienteResend = null;

function obterCliente() {
    const chave = process.env.RESEND_API_KEY;
    if (!chave) return null;
    if (!clienteResend) clienteResend = new Resend(chave);
    return clienteResend;
}

function remetente() {
    return process.env.RESEND_FROM_EMAIL || REMETENTE_PADRAO;
}

function urlApp() {
    const base = process.env.APP_URL || process.env.BETTER_AUTH_URL || 'https://horizontunning.squareweb.app';
    return base.replace(/\/+$/, '');
}

function escaparHtml(valor) {
    return String(valor).replace(/[&<>"']/g, caractere => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[caractere]));
}

function mascararEmail(email) {
    const texto = String(email || '');
    const arroba = texto.indexOf('@');
    if (arroba <= 0) return '***';
    return `${texto.slice(0, 1)}***${texto.slice(arroba)}`;
}

function montarConteudo({ codigo, tipo }) {
    const verificacao = tipo === 'email-verification';
    const titulo = verificacao ? 'Confirme seu e-mail' : 'Redefinir sua senha';
    const acao = verificacao
        ? 'Use o código abaixo para confirmar seu e-mail no Horizon Tunning.'
        : 'Use o código abaixo para redefinir a senha da sua conta no Horizon Tunning.';
    const aviso = verificacao
        ? 'Se você não criou uma conta, ignore este e-mail.'
        : 'Se você não pediu a redefinição, ignore este e-mail: sua senha continua a mesma.';

    const assunto = verificacao
        ? 'Seu código de verificação — Horizon Tunning'
        : 'Seu código para redefinir a senha — Horizon Tunning';

    const texto = [
        `${titulo}`,
        '',
        acao,
        '',
        `Código: ${codigo}`,
        `Validade: ${VALIDADE_MINUTOS} minutos.`,
        '',
        aviso,
        '',
        urlApp()
    ].join('\n');

    const codigoSeguro = escaparHtml(codigo);
    const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:24px;background:#0b0f14;font-family:Arial,Helvetica,sans-serif;color:#e6edf3;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#111823;border-radius:12px;padding:28px;">
      <tr><td>
        <h1 style="margin:0 0 12px;font-size:20px;color:#ffffff;">${escaparHtml(titulo)}</h1>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#c9d4e0;">${escaparHtml(acao)}</p>
        <p style="margin:0 0 20px;text-align:center;font-size:32px;letter-spacing:8px;font-weight:bold;color:#4da3ff;">${codigoSeguro}</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#c9d4e0;">O código expira em ${VALIDADE_MINUTOS} minutos.</p>
        <p style="margin:0;font-size:13px;line-height:1.5;color:#8b9bb0;">${escaparHtml(aviso)}</p>
        <p style="margin:20px 0 0;font-size:13px;"><a href="${escaparHtml(urlApp())}" style="color:#4da3ff;">${escaparHtml(urlApp())}</a></p>
      </td></tr>
    </table>
  </body>
</html>`;

    return { assunto, texto, html };
}

/**
 * Envia o código OTP por e-mail.
 * @param {{ para: string, codigo: string, tipo: 'email-verification' | 'forget-password' }} dados
 * @returns {Promise<{ enviado: boolean, id?: string | null, motivo?: string }>}
 */
async function enviarCodigoEmail({ para, codigo, tipo }) {
    const cliente = obterCliente();
    if (!cliente) {
        console.error('[email] RESEND_API_KEY ausente: código não enviado.', {
            tipo,
            para: mascararEmail(para)
        });
        return { enviado: false, motivo: 'RESEND_API_KEY_AUSENTE' };
    }

    const { assunto, texto, html } = montarConteudo({ codigo, tipo });

    try {
        const resposta = await cliente.emails.send({
            from: remetente(),
            to: para,
            subject: assunto,
            text: texto,
            html
        });

        if (resposta && resposta.error) {
            console.error('[email] Resend recusou o envio.', {
                tipo,
                para: mascararEmail(para),
                erro: resposta.error.message
            });
            return { enviado: false, motivo: resposta.error.message };
        }

        return { enviado: true, id: resposta && resposta.data ? resposta.data.id : null };
    } catch (erro) {
        console.error('[email] Falha ao enviar e-mail.', {
            tipo,
            para: mascararEmail(para),
            erro: erro && erro.message ? erro.message : String(erro)
        });
        return { enviado: false, motivo: erro && erro.message ? erro.message : 'ERRO_DESCONHECIDO' };
    }
}

module.exports = { enviarCodigoEmail };
