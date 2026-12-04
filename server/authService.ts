import { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import {
  AuthMembershipSummary,
  AuthSessionProfile,
  AuthStatusInfo,
  PlatformRole,
  TenantActor,
} from '../src/types';
import { getSupabaseStatus, getSupabaseUserClient } from './supabaseClient';
import { TenantAccessError, writeSystemLogIfConfigured } from './tenantRepository';

/**
 * Server-side Supabase Auth verification & RBAC middleware.
 * - Never exposes SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY to the browser.
 * - Never fabricates fake users, passwords, or sessions when Supabase is unconfigured.
 * - All user data lookups execute via getSupabaseUserClient(accessToken) under RLS.
 */

export interface AuthenticatedRequestContext {
  accessToken: string;
  profile: AuthSessionProfile;
  actor: TenantActor;
}

declare global {
  namespace Express {
    interface Request {
      authContext?: AuthenticatedRequestContext;
    }
  }
}

export function getAuthStatusInfo(): AuthStatusInfo {
  const dbStatus = getSupabaseStatus();
  return {
    configured: dbStatus.configured,
    mode: dbStatus.mode,
    authProvider: 'supabase_auth',
    missingEnvVars: dbStatus.missingEnvVars,
    rolesSupported: ['superadmin_nech', 'company_admin', 'company_agent', 'company_viewer'],
  };
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) return null;
  const token = match[1].trim();
  if (!token || token.length > 4096) return null;
  return token;
}

export function buildActorFromProfile(profile: AuthSessionProfile): TenantActor {
  return {
    userId: profile.userId,
    globalRole: profile.globalRole,
    memberships: profile.memberships.map((m) => ({
      companyId: m.companyId,
      role: m.role,
      isActive: m.isActive && m.companyStatus === 'active',
    })),
  };
}

export async function signInWithSupabasePassword(
  email: string,
  password: string
): Promise<{
  accessToken: string;
  expiresAt: number | null;
  refreshToken: string;
  profile: AuthSessionProfile;
}> {
  const status = getSupabaseStatus();
  if (!status.configured) {
    throw new TenantAccessError(
      503,
      'SUPABASE_AUTH_NOT_CONFIGURED',
      `Autenticação real indisponível: configure no servidor (${status.missingEnvVars.join(', ')}).`
    );
  }

  const url = process.env.SUPABASE_URL!.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY!.trim();

  const authClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await authClient.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.session?.access_token || !data.session?.refresh_token || !data.user) {
    void writeSystemLogIfConfigured({
      company_id: null,
      level: 'warn',
      source: 'auth',
      reason_code: 'LOGIN_FAILED',
      message: `Tentativa de login recusada para ${email.trim().toLowerCase()}.`,
      details: {},
    });
    throw new TenantAccessError(
      401,
      'INVALID_CREDENTIALS',
      'E-mail ou senha inválidos, ou conta não confirmada no Supabase Auth.'
    );
  }

  const profile = await resolveSessionProfile(data.session.access_token);

  return {
    accessToken: data.session.access_token,
    expiresAt: data.session.expires_at ?? null,
    refreshToken: data.session.refresh_token,
    profile,
  };
}

export async function resolveSessionProfile(accessToken: string): Promise<AuthSessionProfile> {
  const status = getSupabaseStatus();
  if (!status.configured) {
    throw new TenantAccessError(
      503,
      'SUPABASE_AUTH_NOT_CONFIGURED',
      `Autenticação real indisponível: configure no servidor (${status.missingEnvVars.join(', ')}).`
    );
  }

  const userClient = getSupabaseUserClient(accessToken);
  const { data: userResult, error: userError } = await userClient.auth.getUser(accessToken);

  if (userError || !userResult?.user) {
    throw new TenantAccessError(
      401,
      'INVALID_OR_EXPIRED_TOKEN',
      'Sessão inválida ou expirada. Faça login novamente.'
    );
  }

  const user = userResult.user;

  // Query profile strictly under user RLS
  const { data: profileRow, error: profileError } = await userClient
    .from('platform_profiles')
    .select('id, email, full_name, global_role, is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    throw new TenantAccessError(
      500,
      'PROFILE_LOOKUP_ERROR',
      'Não foi possível consultar o perfil do usuário no banco.'
    );
  }

  if (profileRow && profileRow.is_active === false) {
    throw new TenantAccessError(403, 'ACCOUNT_INACTIVE', 'Conta desativada na plataforma.');
  }

  const globalRole: PlatformRole =
    profileRow?.global_role === 'superadmin_nech' ? 'superadmin_nech' : 'standard_user';

  // Query active memberships joined with companies strictly under user RLS
  const { data: memberRows, error: memberError } = await userClient
    .from('company_members')
    .select(`
      company_id,
      role,
      is_active,
      companies (
        id,
        name,
        slug,
        status
      )
    `)
    .eq('user_id', user.id)
    .eq('is_active', true);

  if (memberError) {
    throw new TenantAccessError(
      500,
      'MEMBERSHIP_LOOKUP_ERROR',
      'Não foi possível consultar os vínculos empresariais do usuário.'
    );
  }

  const memberships: AuthMembershipSummary[] = (memberRows || [])
    .filter((row: any) => row.companies)
    .map((row: any) => ({
      companyId: row.company_id,
      companyName: row.companies.name,
      companySlug: row.companies.slug,
      companyStatus: row.companies.status,
      role: row.role,
      isActive: Boolean(row.is_active),
    }));

  return {
    userId: user.id,
    email: profileRow?.email || user.email || '',
    fullName: profileRow?.full_name || user.user_metadata?.full_name || '',
    globalRole,
    memberships,
  };
}

// ---------------------------------------------------------------------------
// Cookie do refresh token (HttpOnly, só o servidor lê/grava; o front nunca toca)
// ---------------------------------------------------------------------------
export const REFRESH_COOKIE_NAME = 'nech_rt';
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/** Lê um cookie do header "Cookie" sem pacote externo. Devolve null se não existir. */
export function parseCookieHeader(header: string | undefined | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    const raw = trimmed.slice(eq + 1);
    if (!raw) return null;
    try {
      return decodeURIComponent(raw);
    } catch {
      return null;
    }
  }
  return null;
}

/** Monta o valor do Set-Cookie que guarda o refresh token. */
export function buildRefreshCookie(refreshToken: string, isProduction: boolean): string {
  return [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api/auth',
    `Max-Age=${REFRESH_COOKIE_MAX_AGE_SECONDS}`,
    isProduction ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

/** Monta o valor do Set-Cookie que apaga o cookie do refresh token. */
export function buildClearRefreshCookie(isProduction: boolean): string {
  return [
    `${REFRESH_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api/auth',
    'Max-Age=0',
    isProduction ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

export async function refreshSupabaseSession(
  refreshToken: string
): Promise<{
  accessToken: string;
  expiresAt: number | null;
  refreshToken: string;
  profile: AuthSessionProfile;
}> {
  const status = getSupabaseStatus();
  if (!status.configured) {
    throw new TenantAccessError(
      503,
      'SUPABASE_AUTH_NOT_CONFIGURED',
      `Autenticação real indisponível: configure no servidor (${status.missingEnvVars.join(', ')}).`
    );
  }

  const url = process.env.SUPABASE_URL!.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY!.trim();

  const authClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await authClient.auth.refreshSession({
    refresh_token: refreshToken,
  });

  if (error || !data.session?.access_token || !data.session?.refresh_token || !data.user) {
    void writeSystemLogIfConfigured({
      company_id: null,
      level: 'warn',
      source: 'auth',
      reason_code: 'REFRESH_FAILED',
      message: 'Falha ao renovar sessão com refresh token.',
      details: {},
    });
    throw new TenantAccessError(
      401,
      'INVALID_OR_EXPIRED_TOKEN',
      'Sessão expirada ou inválida. Faça login novamente.'
    );
  }

  const profile = await resolveSessionProfile(data.session.access_token);

  return {
    accessToken: data.session.access_token,
    expiresAt: data.session.expires_at ?? null,
    refreshToken: data.session.refresh_token,
    profile,
  };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  // O bloqueio de módulos já valida a sessão antes da rota; não valida duas vezes.
  if (req.authContext) return next();

  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(503).json({
      code: 'SUPABASE_AUTH_NOT_CONFIGURED',
      error: `Autenticação real não configurada no servidor. Variáveis ausentes: ${status.missingEnvVars.join(', ')}.`,
      missingEnvVars: status.missingEnvVars,
    });
  }

  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({
      code: 'UNAUTHENTICATED',
      error: 'Autenticação obrigatória. Envie o token de sessão no cabeçalho Authorization.',
    });
  }

  try {
    const profile = await resolveSessionProfile(token);
    req.authContext = {
      accessToken: token,
      profile,
      actor: buildActorFromProfile(profile),
    };
    return next();
  } catch (err: any) {
    if (err instanceof TenantAccessError) {
      return res.status(err.statusCode).json({
        code: err.code,
        error: err.message,
      });
    }
    return res.status(401).json({
      code: 'AUTH_VERIFICATION_FAILED',
      error: 'Falha ao validar sessão do usuário.',
    });
  }
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  const ctx = req.authContext;
  if (!ctx) {
    return res.status(401).json({
      code: 'UNAUTHENTICATED',
      error: 'Sessão de usuário não validada.',
    });
  }

  if (ctx.profile.globalRole !== 'superadmin_nech') {
    return res.status(403).json({
      code: 'SUPERADMIN_REQUIRED',
      error: 'Acesso restrito ao SuperAdmin Nech Flow.',
    });
  }

  return next();
}
