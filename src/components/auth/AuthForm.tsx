'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, ShieldCheck } from 'lucide-react';
import { safeRedirectPath } from '@/lib/utils';

type Panel = 'entrar' | 'cadastro' | 'verificar' | 'reset';
type AlertState = { type: 'erro' | 'ok' | 'info'; message: string } | null;

const API = '/api/auth';
const REGEX_USERNAME = /^[a-zA-Z0-9_-]{3,30}$/;

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        },
      ) => string;
      reset: (widgetId: string) => void;
    };
  }
}

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = safeRedirectPath(searchParams.get('redirect'), '/workbench');

  const [panel, setPanel] = useState<Panel>(() =>
    searchParams.get('modo') === 'cadastro' ? 'cadastro' : 'entrar',
  );
  const [alert, setAlert] = useState<AlertState>(null);
  const [busy, setBusy] = useState(false);

  // Entrar
  const [identificador, setIdentificador] = useState('');
  const [senhaLogin, setSenhaLogin] = useState('');
  const [showSenhaLogin, setShowSenhaLogin] = useState(false);

  // Cadastro
  const [nome, setNome] = useState('');
  const [username, setUsername] = useState('');
  const [usernameHint, setUsernameHint] = useState<{
    tone: 'neutral' | 'ok' | 'erro';
    text: string;
  }>({
    tone: 'neutral',
    text: 'Use de 3 a 30 caracteres: letras, números, _ ou -.',
  });
  const [emailCad, setEmailCad] = useState('');
  const [senhaCad, setSenhaCad] = useState('');
  const [showSenhaCad, setShowSenhaCad] = useState(false);

  // Verificação OTP
  const [emailVerif, setEmailVerif] = useState('');
  const [codigoVerif, setCodigoVerif] = useState('');

  // Reset de senha
  const [emailReset, setEmailReset] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [codigoReset, setCodigoReset] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [showNovaSenha, setShowNovaSenha] = useState(false);

  // Turnstile
  const [siteKey, setSiteKey] = useState('');
  const [captchaNote, setCaptchaNote] = useState('');
  const captchaSlotRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const tokenCaptchaRef = useRef<string>('');
  const usernameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetCaptcha = useCallback(() => {
    tokenCaptchaRef.current = '';
    if (widgetIdRef.current !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // widget ainda não inicializado
      }
    }
  }, []);

  const switchPanel = useCallback((nextPanel: Panel) => {
    setPanel(nextPanel);
    setAlert(null);
  }, []);

  const callAuth = useCallback(
    async (path: string, body: Record<string, unknown>, withCaptcha: boolean) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (withCaptcha) {
        if (!tokenCaptchaRef.current) {
          throw new Error('Resolva a verificação anti-bot antes de continuar.');
        }
        headers['x-captcha-response'] = tokenCaptchaRef.current;
      }

      const res = await fetch(`${API}${path}`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify(body || {}),
      });

      interface AuthApiResponse {
        message?: string;
        error?: string;
        code?: string;
        available?: boolean;
        data?: { available?: boolean };
      }
      const rawText = await res.text();
      let data: AuthApiResponse | null = null;
      if (rawText) {
        try {
          data = JSON.parse(rawText) as AuthApiResponse;
        } catch {
          data = null;
        }
      }

      if (withCaptcha) resetCaptcha();

      if (!res.ok) {
        const message = data?.message || data?.error || 'Não foi possível concluir a operação.';
        const err = new Error(message) as Error & { status?: number; code?: string };
        err.status = res.status;
        err.code = data?.code;
        throw err;
      }
      return data;
    },
    [resetCaptcha],
  );

  // Carrega sessão ativa (redireciona se já logado) e TURNSTILE_SITE_KEY
  useEffect(() => {
    let active = true;

    fetch('/api/me', { credentials: 'include', cache: 'no-store' })
      .then((r) => {
        if (active && r.ok) {
          router.replace(redirectTarget);
        }
      })
      .catch(() => {});

    fetch('/api/public-config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((dados: { turnstileSiteKey?: string } | null) => {
        if (!active) return;
        const key = dados?.turnstileSiteKey || '';
        setSiteKey(key);
        if (!key) {
          setCaptchaNote(
            'Verificação anti-bot indisponível: TURNSTILE_SITE_KEY não configurada no ambiente.',
          );
        }
      })
      .catch(() => {
        if (active) {
          setCaptchaNote('Não foi possível carregar a configuração de verificação anti-bot.');
        }
      });

    return () => {
      active = false;
    };
  }, [redirectTarget, router]);

  // Render explícito do widget Cloudflare Turnstile
  useEffect(() => {
    if (!siteKey || !captchaSlotRef.current) return;

    const renderWidget = () => {
      if (!captchaSlotRef.current || !window.turnstile || widgetIdRef.current !== null) return;
      widgetIdRef.current = window.turnstile.render(captchaSlotRef.current, {
        sitekey: siteKey,
        theme: 'dark',
        callback: (token: string) => {
          tokenCaptchaRef.current = token;
        },
        'expired-callback': () => {
          tokenCaptchaRef.current = '';
        },
        'error-callback': () => {
          tokenCaptchaRef.current = '';
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-turnstile-loader="true"]',
    );
    if (existingScript) {
      existingScript.addEventListener('load', renderWidget, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.dataset.turnstileLoader = 'true';
    script.onload = renderWidget;
    document.head.appendChild(script);
  }, [siteKey]);

  const checkUsernameAvailability = useCallback(
    async (value: string): Promise<boolean> => {
      const clean = value.trim();
      if (!REGEX_USERNAME.test(clean)) {
        setUsernameHint({
          tone: 'erro',
          text: 'Use de 3 a 30 caracteres: letras, números, _ ou -.',
        });
        return false;
      }
      try {
        const data = await callAuth('/is-username-available', { username: clean }, false);
        const available = Boolean(data?.available === true || data?.data?.available === true);
        setUsernameHint({
          tone: available ? 'ok' : 'erro',
          text: available ? 'Username disponível.' : 'Este username já está em uso.',
        });
        return available;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Falha ao consultar username.';
        setUsernameHint({ tone: 'erro', text: message });
        return false;
      }
    },
    [callAuth],
  );

  const handleUsernameChange = (value: string) => {
    setUsername(value);
    if (usernameTimerRef.current) clearTimeout(usernameTimerRef.current);
    if (!value.trim()) {
      setUsernameHint({
        tone: 'neutral',
        text: 'Use de 3 a 30 caracteres: letras, números, _ ou -.',
      });
      return;
    }
    usernameTimerRef.current = setTimeout(() => {
      void checkUsernameAvailability(value);
    }, 500);
  };

  useEffect(() => {
    return () => {
      if (usernameTimerRef.current) clearTimeout(usernameTimerRef.current);
    };
  }, []);

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const idClean = identificador.trim();
    if (!idClean || !senhaLogin) {
      setAlert({ type: 'erro', message: 'Preencha o e-mail (ou username) e a senha.' });
      return;
    }
    const isEmail = idClean.includes('@');
    setBusy(true);
    setAlert(null);
    try {
      await callAuth(
        isEmail ? '/sign-in/email' : '/sign-in/username',
        isEmail ? { email: idClean, password: senhaLogin } : { username: idClean, password: senhaLogin },
        true,
      );
      router.replace(redirectTarget);
      router.refresh();
    } catch (err) {
      const error = err as Error & { status?: number; code?: string };
      if (error.code === 'EMAIL_NOT_VERIFIED' || error.status === 403) {
        setEmailVerif(isEmail ? idClean : '');
        setCodigoVerif('');
        setPanel('verificar');
        setAlert({
          type: 'info',
          message: 'Confirme seu e-mail para entrar. Enviamos um código de 6 dígitos.',
        });
      } else {
        setAlert({ type: 'erro', message: error.message });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignUpSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nameClean = nome.trim();
    const userClean = username.trim();
    const emailClean = emailCad.trim();
    if (!nameClean || !emailClean || !senhaCad) {
      setAlert({ type: 'erro', message: 'Preencha todos os campos obrigatórios.' });
      return;
    }
    if (!REGEX_USERNAME.test(userClean)) {
      setAlert({
        type: 'erro',
        message: 'Username inválido: use de 3 a 30 caracteres (letras, números, _ ou -).',
      });
      return;
    }
    if (senhaCad.length < 8) {
      setAlert({ type: 'erro', message: 'A senha precisa ter no mínimo 8 caracteres.' });
      return;
    }
    setBusy(true);
    setAlert(null);
    try {
      const available = await checkUsernameAvailability(userClean);
      if (!available) throw new Error('Escolha um username disponível.');
      await callAuth(
        '/sign-up/email',
        {
          email: emailClean,
          password: senhaCad,
          name: nameClean,
          username: userClean,
          displayUsername: userClean,
        },
        true,
      );
      setEmailVerif(emailClean);
      setCodigoVerif('');
      setPanel('verificar');
      setAlert({
        type: 'ok',
        message: 'Conta criada. Enviamos um código de 6 dígitos para o seu e-mail.',
      });
    } catch (err) {
      setAlert({
        type: 'erro',
        message: err instanceof Error ? err.message : 'Não foi possível criar a conta.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleVerifySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const emailClean = emailVerif.trim();
    const otpClean = codigoVerif.trim();
    if (!emailClean || !/^\d{6}$/.test(otpClean)) {
      setAlert({ type: 'erro', message: 'Informe o e-mail e o código de 6 dígitos.' });
      return;
    }
    setBusy(true);
    setAlert(null);
    try {
      await callAuth('/email-otp/verify-email', { email: emailClean, otp: otpClean }, false);
      const sessao = await fetch('/api/me', { credentials: 'include' });
      if (sessao.ok) {
        router.replace(redirectTarget);
        router.refresh();
        return;
      }
      setIdentificador(emailClean);
      setPanel('entrar');
      setAlert({ type: 'ok', message: 'E-mail verificado. Entre com sua senha.' });
    } catch (err) {
      setAlert({
        type: 'erro',
        message: err instanceof Error ? err.message : 'Código inválido ou expirado.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    const emailClean = emailVerif.trim();
    if (!emailClean) {
      setAlert({ type: 'erro', message: 'Informe o e-mail para reenviar o código.' });
      return;
    }
    setBusy(true);
    setAlert(null);
    try {
      await callAuth(
        '/email-otp/send-verification-otp',
        { email: emailClean, type: 'email-verification' },
        true,
      );
      setAlert({ type: 'ok', message: 'Novo código enviado. Confira sua caixa de entrada.' });
    } catch (err) {
      setAlert({
        type: 'erro',
        message: err instanceof Error ? err.message : 'Falha ao reenviar código.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async () => {
    const emailClean = emailReset.trim();
    if (!emailClean) {
      setAlert({ type: 'erro', message: 'Informe seu e-mail.' });
      return;
    }
    setBusy(true);
    setAlert(null);
    try {
      await callAuth('/email-otp/request-password-reset', { email: emailClean }, true);
      setResetRequested(true);
      setAlert({
        type: 'ok',
        message: 'Se o e-mail estiver cadastrado, o código chegará em instantes.',
      });
    } catch (err) {
      setAlert({
        type: 'erro',
        message: err instanceof Error ? err.message : 'Falha ao solicitar código.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const emailClean = emailReset.trim();
    const otpClean = codigoReset.trim();
    if (!emailClean || !/^\d{6}$/.test(otpClean)) {
      setAlert({ type: 'erro', message: 'Informe o código de 6 dígitos.' });
      return;
    }
    if (novaSenha.length < 8) {
      setAlert({ type: 'erro', message: 'A nova senha precisa ter no mínimo 8 caracteres.' });
      return;
    }
    setBusy(true);
    setAlert(null);
    try {
      await callAuth(
        '/email-otp/reset-password',
        { email: emailClean, otp: otpClean, password: novaSenha },
        false,
      );
      setResetRequested(false);
      setCodigoReset('');
      setNovaSenha('');
      setIdentificador(emailClean);
      setPanel('entrar');
      setAlert({ type: 'ok', message: 'Senha redefinida. Entre com a nova senha.' });
    } catch (err) {
      setAlert({
        type: 'erro',
        message: err instanceof Error ? err.message : 'Falha ao redefinir a senha.',
      });
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'min-h-11 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground';

  return (
    <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm">
      <div
        role="tablist"
        aria-label="Acesso à conta"
        className="mb-5 grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={panel === 'entrar'}
          onClick={() => switchPanel('entrar')}
          className={`min-h-10 rounded-md px-3 text-sm font-medium transition-colors ${
            panel === 'entrar'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Entrar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={panel === 'cadastro'}
          onClick={() => switchPanel('cadastro')}
          className={`min-h-10 rounded-md px-3 text-sm font-medium transition-colors ${
            panel === 'cadastro'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Criar conta
        </button>
      </div>

      {alert ? (
        <div
          role={alert.type === 'erro' ? 'alert' : 'status'}
          className={`mb-4 flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            alert.type === 'erro'
              ? 'border-destructive/50 bg-destructive/10 text-destructive'
              : alert.type === 'ok'
                ? 'border-success/50 bg-success/10 text-success'
                : 'border-border bg-muted text-foreground'
          }`}
        >
          {alert.type === 'erro' ? (
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : alert.type === 'ok' ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          )}
          <span>{alert.message}</span>
        </div>
      ) : null}

      {panel === 'entrar' ? (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-identificador" className="block text-sm font-medium text-foreground">
              E-mail ou username
            </label>
            <input
              id="login-identificador"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              required
              value={identificador}
              onChange={(e) => setIdentificador(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-senha" className="block text-sm font-medium text-foreground">
              Senha
            </label>
            <div className="relative">
              <input
                id="login-senha"
                name="password"
                type={showSenhaLogin ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                value={senhaLogin}
                onChange={(e) => setSenhaLogin(e.target.value)}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowSenhaLogin((v) => !v)}
                aria-label={showSenhaLogin ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={showSenhaLogin}
                className="absolute top-1/2 right-1 inline-flex min-h-9 min-w-9 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
              >
                {showSenhaLogin ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Entrando…' : 'Entrar'}
          </button>

          <button
            type="button"
            onClick={() => switchPanel('reset')}
            className="block w-full py-1 text-center text-sm font-medium text-primary-accessible hover:underline"
          >
            Esqueci minha senha
          </button>
        </form>
      ) : null}

      {panel === 'cadastro' ? (
        <form onSubmit={handleSignUpSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="cad-nome" className="block text-sm font-medium text-foreground">
              Nome completo
            </label>
            <input
              id="cad-nome"
              name="name"
              type="text"
              autoComplete="name"
              enterKeyHint="next"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cad-username" className="block text-sm font-medium text-foreground">
              Username público
            </label>
            <p
              id="cad-username-hint"
              className={`text-xs ${
                usernameHint.tone === 'ok'
                  ? 'text-success'
                  : usernameHint.tone === 'erro'
                    ? 'text-destructive'
                    : 'text-muted-foreground'
              }`}
            >
              {usernameHint.text}
            </p>
            <input
              id="cad-username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="cad-username-hint"
              enterKeyHint="next"
              required
              value={username}
              onChange={(e) => handleUsernameChange(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cad-email" className="block text-sm font-medium text-foreground">
              E-mail
            </label>
            <input
              id="cad-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              enterKeyHint="next"
              required
              value={emailCad}
              onChange={(e) => setEmailCad(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cad-senha" className="block text-sm font-medium text-foreground">
              Senha
            </label>
            <p id="cad-senha-hint" className="text-xs text-muted-foreground">
              Mínimo de 8 caracteres.
            </p>
            <div className="relative">
              <input
                id="cad-senha"
                name="new-password"
                type={showSenhaCad ? 'text' : 'password'}
                autoComplete="new-password"
                aria-describedby="cad-senha-hint"
                minLength={8}
                enterKeyHint="done"
                required
                value={senhaCad}
                onChange={(e) => setSenhaCad(e.target.value)}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowSenhaCad((v) => !v)}
                aria-label={showSenhaCad ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={showSenhaCad}
                className="absolute top-1/2 right-1 inline-flex min-h-9 min-w-9 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
              >
                {showSenhaCad ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Criando conta…' : 'Criar conta'}
          </button>
        </form>
      ) : null}

      {panel === 'verificar' ? (
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Digite o código de 6 dígitos enviado para o seu e-mail.
          </p>
          <div className="space-y-1.5">
            <label htmlFor="verif-email" className="block text-sm font-medium text-foreground">
              E-mail
            </label>
            <input
              id="verif-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
              value={emailVerif}
              onChange={(e) => setEmailVerif(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="verif-codigo" className="block text-sm font-medium text-foreground">
              Código de verificação (6 dígitos)
            </label>
            <input
              id="verif-codigo"
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={codigoVerif}
              onChange={(e) => setCodigoVerif(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={`${inputClass} font-mono tracking-[0.35em]`}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Verificando…' : 'Verificar e-mail'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleResendOtp}
            className="block w-full py-1 text-center text-sm font-medium text-primary-accessible hover:underline disabled:opacity-60"
          >
            Reenviar código
          </button>
        </form>
      ) : null}

      {panel === 'reset' ? (
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Informe seu e-mail para receber o código de redefinição de senha.
          </p>
          <div className="space-y-1.5">
            <label htmlFor="reset-email" className="block text-sm font-medium text-foreground">
              E-mail
            </label>
            <input
              id="reset-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
              value={emailReset}
              onChange={(e) => setEmailReset(e.target.value)}
              className={inputClass}
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleRequestReset}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
          >
            Enviar código de recuperação
          </button>

          {resetRequested ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="reset-codigo" className="block text-sm font-medium text-foreground">
                  Código recebido (6 dígitos)
                </label>
                <input
                  id="reset-codigo"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={codigoReset}
                  onChange={(e) => setCodigoReset(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`${inputClass} font-mono tracking-[0.35em]`}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reset-senha" className="block text-sm font-medium text-foreground">
                  Nova senha
                </label>
                <div className="relative">
                  <input
                    id="reset-senha"
                    name="new-password"
                    type={showNovaSenha ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    className={`${inputClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNovaSenha((v) => !v)}
                    aria-label={showNovaSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    aria-pressed={showNovaSenha}
                    className="absolute top-1/2 right-1 inline-flex min-h-9 min-w-9 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                  >
                    {showNovaSenha ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
              >
                Redefinir senha
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => switchPanel('entrar')}
            className="block w-full py-1 text-center text-sm font-medium text-primary-accessible hover:underline"
          >
            Voltar para o login
          </button>
        </form>
      ) : null}

      <div className="mt-5 border-t border-border pt-4">
        <div ref={captchaSlotRef} className="flex min-h-[65px] items-center justify-center" />
        {captchaNote ? (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{captchaNote}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
