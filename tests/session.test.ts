import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseCookieHeader,
  buildRefreshCookie,
  buildClearRefreshCookie,
  REFRESH_COOKIE_NAME,
} from '../server/authService.js';

const root = process.cwd();
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

function listSrcFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSrcFiles(full));
    else if (/\.(ts|tsx|js|jsx|html|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Cookie: leitura e montagem (funções reais do servidor)
// ---------------------------------------------------------------------------
describe('parseCookieHeader', () => {
  it('lê o nech_rt entre vários cookies', () => {
    expect(parseCookieHeader('a=1; nech_rt=abc123; b=2', 'nech_rt')).toBe('abc123');
  });
  it('devolve null quando não existe, está vazio ou o header falta', () => {
    expect(parseCookieHeader('a=1; b=2', 'nech_rt')).toBeNull();
    expect(parseCookieHeader('nech_rt=', 'nech_rt')).toBeNull();
    expect(parseCookieHeader(undefined, 'nech_rt')).toBeNull();
    expect(parseCookieHeader('', 'nech_rt')).toBeNull();
  });
  it('não confunde nomes parecidos', () => {
    expect(parseCookieHeader('xnech_rt=zzz; nech_rt_old=yyy', 'nech_rt')).toBeNull();
  });
  it('aceita valor com "=" e decodifica %XX', () => {
    expect(parseCookieHeader('nech_rt=a%2Bb%3Dc', 'nech_rt')).toBe('a+b=c');
  });
  it('valor com codificação quebrada vira null (sem lançar erro)', () => {
    expect(parseCookieHeader('nech_rt=%E0%A4%A', 'nech_rt')).toBeNull();
  });
  it('ida e volta: o que buildRefreshCookie grava, parseCookieHeader lê', () => {
    const token = 'ab/cd+ef=gh;ij kl';
    const setCookie = buildRefreshCookie(token, false);
    const cookieHeader = setCookie.split(';')[0];
    expect(parseCookieHeader(cookieHeader, REFRESH_COOKIE_NAME)).toBe(token);
  });
});

describe('atributos do cookie', () => {
  it('desenvolvimento: HttpOnly, SameSite=Strict, Path=/api/auth, 7 dias, sem Secure', () => {
    const c = buildRefreshCookie('t', false);
    expect(c).toContain('nech_rt=t');
    expect(c).toContain('HttpOnly');
    expect(c).toContain('SameSite=Strict');
    expect(c).toContain('Path=/api/auth');
    expect(c).toContain('Max-Age=604800');
    expect(c).not.toContain('Secure');
  });
  it('produção: inclui Secure', () => {
    expect(buildRefreshCookie('t', true)).toContain('Secure');
    expect(buildClearRefreshCookie(true)).toContain('Secure');
  });
  it('apagar: valor vazio, Max-Age=0 e mesmo Path', () => {
    const c = buildClearRefreshCookie(false);
    expect(c.startsWith('nech_rt=;')).toBe(true);
    expect(c).toContain('Max-Age=0');
    expect(c).toContain('Path=/api/auth');
    expect(c).toContain('HttpOnly');
  });
});

// ---------------------------------------------------------------------------
// Login: o refresh token NUNCA vai no JSON (checagem do código-fonte do handler)
// Obs.: login real exige Supabase de verdade; aqui só se confere o código.
// ---------------------------------------------------------------------------
describe('POST /api/auth/login (código-fonte)', () => {
  const src = read('server.ts');
  const start = src.indexOf("app.post('/api/auth/login'");
  const end = src.indexOf("app.get('/api/auth/me'");
  const block = src.slice(start, end);

  it('encontra o handler de login', () => {
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
  });
  it('separa refreshToken do JSON e grava no cookie', () => {
    expect(block).toMatch(/const\s*\{\s*refreshToken\s*,\s*\.\.\.frontendSession\s*\}\s*=\s*session/);
    expect(block).toContain('buildRefreshCookie(refreshToken');
    expect(block).toContain('res.json(frontendSession)');
  });
  it('nunca devolve a sessão inteira no JSON', () => {
    expect(block).not.toMatch(/res\.json\(\s*session\s*\)/);
  });
  it('refresh e login usam sameOriginTestGuard e authRateLimiter', () => {
    expect(src).toMatch(/app\.post\('\/api\/auth\/refresh',\s*sameOriginTestGuard,\s*authRateLimiter/);
    expect(src).toMatch(/app\.post\('\/api\/auth\/login',\s*sameOriginTestGuard,\s*authRateLimiter/);
  });
  it('logout mantém sameOriginTestGuard e não usa requireAuth', () => {
    const m = src.match(/app\.post\('\/api\/auth\/logout'[^\n]*/);
    expect(m).not.toBeNull();
    expect(m![0]).toContain('sameOriginTestGuard');
    expect(m![0]).not.toContain('requireAuth');
  });
});

// ---------------------------------------------------------------------------
// O front não pode tocar no refresh token
// ---------------------------------------------------------------------------
describe('front (src/) não conhece o refresh token', () => {
  const files = listSrcFiles(path.join(root, 'src'));
  it('há arquivos para varrer', () => {
    expect(files.length).toBeGreaterThan(10);
  });
  for (const term of ['nech_rt', 'refresh_token', 'refreshToken']) {
    it(`nenhum arquivo em src/ contém "${term}"`, () => {
      const hits = files.filter((f) => fs.readFileSync(f, 'utf8').includes(term));
      expect(hits.map((f) => path.relative(root, f))).toEqual([]);
    });
  }
  it('nenhum arquivo em src/ guarda token em localStorage/sessionStorage', () => {
    const hits = files.filter((f) =>
      /(localStorage|sessionStorage)\.setItem\(\s*['"`][^'"`]*(token|accessToken)/i.test(fs.readFileSync(f, 'utf8'))
    );
    expect(hits.map((f) => path.relative(root, f))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Rotas de verdade: sobe o servidor real (modo produção, sem Supabase)
// ---------------------------------------------------------------------------
describe('rotas /api/auth no servidor real', () => {
  const PORT = 4600 + Math.floor(Math.random() * 300);
  const base = `http://127.0.0.1:${PORT}`;
  let child: ChildProcess;

  beforeAll(async () => {
    child = spawn('npx', ['tsx', 'server.ts'], {
      cwd: root,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(PORT),
        SUPABASE_URL: '',
        SUPABASE_ANON_KEY: '',
        SUPABASE_SERVICE_ROLE_KEY: '',
      },
      stdio: 'ignore',
    });
    const deadline = Date.now() + 40_000;
    while (Date.now() < deadline) {
      try {
        const r = await fetch(`${base}/api/auth/status`);
        if (r.ok) return;
      } catch {
        /* ainda subindo */
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error('Servidor de teste não subiu a tempo.');
  }, 60_000);

  afterAll(() => {
    child?.kill('SIGTERM');
  });

  const post = (p: string, headers: Record<string, string> = {}) =>
    fetch(`${base}${p}`, { method: 'POST', headers });

  it('refresh sem cookie dá 401, sem Set-Cookie e sem detalhes sensíveis', async () => {
    const r = await post('/api/auth/refresh');
    expect(r.status).toBe(401);
    expect(r.headers.get('set-cookie')).toBeNull();
    const body = await r.json();
    expect(body.accessToken).toBeUndefined();
  });

  it('logout SEM nenhum token limpa o cookie e devolve só { success: true }', async () => {
    const r = await post('/api/auth/logout');
    expect(r.status).toBe(200);
    const sc = r.headers.get('set-cookie') || '';
    expect(sc).toContain('nech_rt=;');
    expect(sc).toContain('Max-Age=0');
    expect(sc).toContain('HttpOnly');
    expect(await r.json()).toEqual({ success: true });
  });

  it('logout com token vencido/lixo também limpa o cookie', async () => {
    const r = await post('/api/auth/logout', { Authorization: 'Bearer token-vencido-lixo' });
    expect(r.status).toBe(200);
    expect(r.headers.get('set-cookie') || '').toContain('Max-Age=0');
  });

  it('refresh com cookie que falha: apaga o cookie e nunca responde 500', async () => {
    const r = await post('/api/auth/refresh', { Cookie: 'nech_rt=cookie-invalido' });
    expect(r.status).not.toBe(500);
    expect([401, 403, 503]).toContain(r.status);
    expect(r.headers.get('set-cookie') || '').toContain('Max-Age=0');
    const body = await r.json();
    expect(body.accessToken).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('cookie-invalido');
  });

  it('origem de outro site é barrada no refresh e no logout', async () => {
    const a = await post('/api/auth/refresh', { Origin: 'https://site-malicioso.example' });
    const b = await post('/api/auth/logout', { Origin: 'https://site-malicioso.example' });
    expect(a.status).toBe(403);
    expect(b.status).toBe(403);
  });
});
