/**
 * Guarda de acesso puro — sem React, sem rede, sem side-effects.
 * Decide o que fazer dado o estado da sessão e a rota atual.
 *
 * Estados:
 * - 'loading'            → sessionLoading === true (não decide nada, mostra tela neutra)
 * - 'allow'              → pode acessar a rota
 * - 'redirect:/login'    → visitante tentando rota protegida
 * - 'redirect:/'         → logado em /login (não-superadmin), ou não-superadmin em /plataforma
 * - 'redirect:/plataforma' → superadmin logado em /login
 */

export type AccessDecision = 'loading' | 'allow' | 'redirect:/login' | 'redirect:/' | 'redirect:/plataforma';

export interface AccessGuardInput {
  /** Caminho da rota atual (ex.: '/', '/mensagens', '/plataforma', '/login', '/demonstracao') */
  pathname: string;
  /** true enquanto a sessão está sendo restaurada (refresh do cookie) */
  sessionLoading: boolean;
  /** true se tem accessToken E sessionProfile (logado real) */
  isLoggedIn: boolean;
  /** true se está no modo demonstração pós-diagnóstico */
  isDemo: boolean;
  /** true se globalRole === 'superadmin_nech' */
  isSuperadmin: boolean;
  /** true em dev local com VITE_ALLOW_SANDBOX=true (permite visitante em qualquer rota exceto /plataforma) */
  allowDevSandbox?: boolean;
}

/**
 * Rotas que visitantes podem acessar sem login.
 * Inclui /demonstracao e /login.
 * O coringa ($) e rotas inexistentes NÃO estão aqui → caem no redirect:/login.
 */
const VISITOR_ALLOWED_PATHS = new Set(['/login', '/demonstracao']);

/**
 * Decide o acesso baseado no estado atual.
 * Função pura, testável, sem dependências externas.
 */
export function decideAccess(input: AccessGuardInput): AccessDecision {
  const { pathname, sessionLoading, isLoggedIn, isDemo, isSuperadmin, allowDevSandbox = false } = input;

  // 1. Enquanto carrega a sessão, NÃO decide nada (evita expulsar no F5)
  if (sessionLoading) {
    return 'loading';
  }

  // 2. Visitante (não logado, não demo)
  if (!isLoggedIn && !isDemo) {
    // Visitante só acessa /login e /demonstracao
    if (VISITOR_ALLOWED_PATHS.has(pathname)) {
      return 'allow';
    }
    // Sandbox local (DEV + VITE_ALLOW_SANDBOX=true): visitante passa em qualquer rota EXCETO /plataforma
    if (allowDevSandbox && pathname !== '/plataforma') {
      return 'allow';
    }
    // Qualquer outra rota (incluindo $ e inexistentes) → /login
    return 'redirect:/login';
  }

  // 3. Logado OU em demonstração: passa em todas as rotas como hoje
  // Exceto regras específicas abaixo

  // 3a. Logado acessando /login
  if (isLoggedIn && pathname === '/login') {
    // Superadmin vai para /plataforma, demais vão para "/"
    if (isSuperadmin) {
      return 'redirect:/plataforma';
    }
    return 'redirect:/';
  }

  // 3b. /plataforma só para superadmin
  if (pathname === '/plataforma') {
    if (isSuperadmin) {
      return 'allow';
    }
    // Logado mas não superadmin → "/"
    return 'redirect:/';
  }

  // 3c. Demais rotas: allow para logado e demo
  return 'allow';
}

/**
 * Verifica se o usuário está logado (tem token E perfil).
 * NOTA: NÃO usa isAuthenticatedWorkspace (superadmin e empresa suspensa têm token e perfil mas não têm empresa aberta).
 */
export function isUserLoggedIn(authAccessToken: string | null, sessionProfile: AuthSessionProfile | null): boolean {
  return Boolean(authAccessToken && sessionProfile);
}

// Tipos necessários para a função acima (evita import circular)
export interface AuthSessionProfile {
  userId: string;
  email: string;
  fullName: string;
  globalRole: string;
  memberships: Array<{
    companyId: string;
    companyName: string;
    companySlug: string;
    companyStatus: string;
    role: string;
    isActive: boolean;
  }>;
}