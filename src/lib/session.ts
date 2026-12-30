import { createRequire } from 'node:module';
import path from 'node:path';
import { headers } from 'next/headers';

export interface ServerSessionUser {
  id: string;
  email: string;
  name: string;
  username?: string | null;
  displayUsername?: string | null;
  emailVerified?: boolean;
  image?: string | null;
  role: 'user' | 'admin';
}

export interface ServerSessionResult {
  user: ServerSessionUser;
  session: {
    id: string;
    expiresAt: string | Date;
  };
}

interface AuthLibModule {
  obterSessao: (req: { headers: Record<string, string> }) => Promise<{
    user?: {
      id: string;
      email: string;
      name: string;
      username?: string | null;
      displayUsername?: string | null;
      emailVerified?: boolean;
      image?: string | null;
      role?: string;
    };
    session?: {
      id: string;
      expiresAt: string | Date;
    };
  } | null>;
}

let cachedAuthLib: AuthLibModule | null = null;

function getAuthLib(): AuthLibModule {
  if (!cachedAuthLib) {
    const req = createRequire(path.join(process.cwd(), 'package.json'));
    const modulePath = ['.', 'src', 'lib', 'auth.js'].join('/');
    cachedAuthLib = req(modulePath) as AuthLibModule;
  }
  return cachedAuthLib;
}

export async function getServerSession(): Promise<ServerSessionResult | null> {
  const incoming = await headers();
  const cookie = incoming.get('cookie');
  if (!cookie) return null;

  try {
    const reqHeaders: Record<string, string> = {};
    incoming.forEach((value, key) => {
      reqHeaders[key] = value;
    });
    const authLib = getAuthLib();
    const sessao = await authLib.obterSessao({ headers: reqHeaders });
    if (!sessao || !sessao.user || !sessao.session) return null;

    return {
      user: {
        id: sessao.user.id,
        email: sessao.user.email,
        name: sessao.user.name,
        username: sessao.user.username ?? null,
        displayUsername: sessao.user.displayUsername ?? null,
        emailVerified: Boolean(sessao.user.emailVerified),
        image: sessao.user.image ?? null,
        role: sessao.user.role === 'admin' ? 'admin' : 'user',
      },
      session: {
        id: sessao.session.id,
        expiresAt: sessao.session.expiresAt,
      },
    };
  } catch {
    return null;
  }
}
