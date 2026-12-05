import { describe, it, expect } from 'vitest';
import { decideAccess, isUserLoggedIn } from '../src/app/accessGuard';

// Mock AuthSessionProfile for testing
const mockProfile = {
  userId: 'user-1',
  email: 'test@example.com',
  fullName: 'Test User',
  globalRole: 'company_admin',
  memberships: [],
};

const mockSuperadminProfile = {
  ...mockProfile,
  globalRole: 'superadmin_nech',
};

describe('accessGuard - decideAccess (função pura)', () => {
  // Helper para criar input base
  const baseInput = {
    pathname: '/',
    sessionLoading: false,
    isLoggedIn: false,
    isDemo: false,
    isSuperadmin: false,
  };

  describe('sessionLoading', () => {
    it('retorna loading quando sessionLoading=true, independente do resto', () => {
      expect(decideAccess({ ...baseInput, sessionLoading: true })).toBe('loading');
      expect(decideAccess({ ...baseInput, sessionLoading: true, isLoggedIn: true })).toBe('loading');
      expect(decideAccess({ ...baseInput, sessionLoading: true, isDemo: true })).toBe('loading');
    });
  });

  describe('Visitante (não logado, não demo)', () => {
    it('permite /login', () => {
      expect(decideAccess({ ...baseInput, pathname: '/login' })).toBe('allow');
    });

    it('permite /demonstracao', () => {
      expect(decideAccess({ ...baseInput, pathname: '/demonstracao' })).toBe('allow');
    });

    it('redireciona para /login em rota raiz /', () => {
      expect(decideAccess({ ...baseInput, pathname: '/' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /mensagens', () => {
      expect(decideAccess({ ...baseInput, pathname: '/mensagens' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /clientes', () => {
      expect(decideAccess({ ...baseInput, pathname: '/clientes' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /agenda', () => {
      expect(decideAccess({ ...baseInput, pathname: '/agenda' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /vendas', () => {
      expect(decideAccess({ ...baseInput, pathname: '/vendas' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /financeiro', () => {
      expect(decideAccess({ ...baseInput, pathname: '/financeiro' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /estoque', () => {
      expect(decideAccess({ ...baseInput, pathname: '/estoque' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /simulador', () => {
      expect(decideAccess({ ...baseInput, pathname: '/simulador' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /negocio', () => {
      expect(decideAccess({ ...baseInput, pathname: '/negocio' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /objecoes', () => {
      expect(decideAccess({ ...baseInput, pathname: '/objecoes' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota de módulo /prompt', () => {
      expect(decideAccess({ ...baseInput, pathname: '/prompt' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota /ajustes', () => {
      expect(decideAccess({ ...baseInput, pathname: '/ajustes' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota /equipe', () => {
      expect(decideAccess({ ...baseInput, pathname: '/equipe' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota /contas', () => {
      expect(decideAccess({ ...baseInput, pathname: '/contas' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota /catalogo', () => {
      expect(decideAccess({ ...baseInput, pathname: '/catalogo' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota /tabelas', () => {
      expect(decideAccess({ ...baseInput, pathname: '/tabelas' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota /ajuda', () => {
      expect(decideAccess({ ...baseInput, pathname: '/ajuda' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota /integracoes', () => {
      expect(decideAccess({ ...baseInput, pathname: '/integracoes' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota /plataforma', () => {
      expect(decideAccess({ ...baseInput, pathname: '/plataforma' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota inexistente /qualquer-coisa', () => {
      expect(decideAccess({ ...baseInput, pathname: '/qualquer-coisa' })).toBe('redirect:/login');
    });

    it('redireciona para /login em rota coringa (simulado como /$)', () => {
      // TanStack Router usa /$ para rotas catch-all
      expect(decideAccess({ ...baseInput, pathname: '/$' })).toBe('redirect:/login');
    });
  });

  describe('Logado (isLoggedIn=true)', () => {
    const loggedInInput = { ...baseInput, isLoggedIn: true, isSuperadmin: false };

    it('permite rota raiz /', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/' })).toBe('allow');
    });

    it('permite /mensagens', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/mensagens' })).toBe('allow');
    });

    it('permite /clientes', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/clientes' })).toBe('allow');
    });

    it('permite /agenda', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/agenda' })).toBe('allow');
    });

    it('permite /vendas', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/vendas' })).toBe('allow');
    });

    it('permite /financeiro', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/financeiro' })).toBe('allow');
    });

    it('permite /estoque', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/estoque' })).toBe('allow');
    });

    it('permite /simulador', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/simulador' })).toBe('allow');
    });

    it('permite /ajustes', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/ajustes' })).toBe('allow');
    });

    it('permite /ajuda', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/ajuda' })).toBe('allow');
    });

    it('permite /integracoes', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/integracoes' })).toBe('allow');
    });

    it('redireciona /login para /', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/login' })).toBe('redirect:/');
    });

    it('redireciona /plataforma para / (não é superadmin)', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/plataforma' })).toBe('redirect:/');
    });

    it('permite rota inexistente /qualquer-coisa (passa como hoje)', () => {
      expect(decideAccess({ ...loggedInInput, pathname: '/qualquer-coisa' })).toBe('allow');
    });
  });

  describe('Superadmin (isLoggedIn=true, isSuperadmin=true)', () => {
    const superadminInput = { ...baseInput, isLoggedIn: true, isSuperadmin: true };

    it('permite /plataforma', () => {
      expect(decideAccess({ ...superadminInput, pathname: '/plataforma' })).toBe('allow');
    });

    it('permite /login (mas root guard já redireciona para /)', () => {
      // O guard no __root.tsx intercepta antes, mas a função pura permite
      // (o redirect:/login é só para visitante)
      expect(decideAccess({ ...superadminInput, pathname: '/login' })).toBe('redirect:/');
    });
  });

  describe('Demo (isDemo=true)', () => {
    const demoInput = { ...baseInput, isDemo: true };

    it('permite rota raiz /', () => {
      expect(decideAccess({ ...demoInput, pathname: '/' })).toBe('allow');
    });

    it('permite /mensagens', () => {
      expect(decideAccess({ ...demoInput, pathname: '/mensagens' })).toBe('allow');
    });

    it('permite /clientes', () => {
      expect(decideAccess({ ...demoInput, pathname: '/clientes' })).toBe('allow');
    });

    it('redireciona /plataforma para / (demo não é superadmin)', () => {
      expect(decideAccess({ ...demoInput, pathname: '/plataforma' })).toBe('redirect:/');
    });

    it('permite /login (visitante em demo pode ver /login)', () => {
      expect(decideAccess({ ...demoInput, pathname: '/login' })).toBe('allow');
    });

    it('permite rota inexistente', () => {
      expect(decideAccess({ ...demoInput, pathname: '/qualquer-coisa' })).toBe('allow');
    });
  });

  describe('Logado com token e perfil mas SEM empresa aberta (superadmin ou empresa suspensa)', () => {
    // isLoggedIn=true (tem token e perfil), mas isAuthenticatedWorkspace=false
    // Não deve ser expulso - deve ter acesso normal
    const loggedInNoWorkspace = { ...baseInput, isLoggedIn: true, isSuperadmin: false };

    it('permite /', () => {
      expect(decideAccess({ ...loggedInNoWorkspace, pathname: '/' })).toBe('allow');
    });

    it('permite /mensagens', () => {
      expect(decideAccess({ ...loggedInNoWorkspace, pathname: '/mensagens' })).toBe('allow');
    });

    it('redireciona /plataforma para / (não é superadmin)', () => {
      expect(decideAccess({ ...loggedInNoWorkspace, pathname: '/plataforma' })).toBe('redirect:/');
    });
  });
});

describe('isUserLoggedIn', () => {
  it('retorna true quando tem accessToken e sessionProfile', () => {
    expect(isUserLoggedIn('token-123', mockProfile)).toBe(true);
  });

  it('retorna false quando accessToken é null', () => {
    expect(isUserLoggedIn(null, mockProfile)).toBe(false);
  });

  it('retorna false quando sessionProfile é null', () => {
    expect(isUserLoggedIn('token-123', null)).toBe(false);
  });

  it('retorna false quando ambos são null', () => {
    expect(isUserLoggedIn(null, null)).toBe(false);
  });

  it('retorna false quando accessToken é string vazia', () => {
    expect(isUserLoggedIn('', mockProfile)).toBe(false);
  });
});