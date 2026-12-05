import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import {
  validarCamposDoLogin,
  mensagemDeErroDoLogin,
  contaSemEmpresaAtiva,
  MENSAGEM_SEM_EMPRESA_ATIVA,
  MENSAGEM_LOGIN_INDISPONIVEL,
} from '../src/app/loginMessages';
import { LoginForm } from '../src/components/login/LoginForm';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('loginMessages - validarCamposDoLogin', () => {
  it('retorna vazio quando ambos os campos são válidos', () => {
    expect(validarCamposDoLogin('voce@empresa.com.br', 'senha123')).toEqual({});
  });

  it('e-mail vazio retorna erro', () => {
    expect(validarCamposDoLogin('', 'senha123')).toEqual({ email: 'Informe seu e-mail.' });
  });

  it('e-mail só espaços retorna erro', () => {
    expect(validarCamposDoLogin('   ', 'senha123')).toEqual({ email: 'Informe seu e-mail.' });
  });

  it('e-mail sem @ retorna erro', () => {
    expect(validarCamposDoLogin('invalido', 'senha123')).toEqual({
      email: 'Digite um e-mail válido, como voce@empresa.com.br.',
    });
  });

  it('e-mail sem ponto depois do @ retorna erro', () => {
    expect(validarCamposDoLogin('voce@empresa', 'senha123')).toEqual({
      email: 'Digite um e-mail válido, como voce@empresa.com.br.',
    });
  });

  it('e-mail com mais de 200 caracteres retorna erro', () => {
    const longEmail = 'a'.repeat(195) + '@empresa.com.br'; // > 200
    expect(validarCamposDoLogin(longEmail, 'senha123')).toEqual({
      email: 'Digite um e-mail válido, como voce@empresa.com.br.',
    });
  });

  it('senha vazia retorna erro', () => {
    expect(validarCamposDoLogin('voce@empresa.com.br', '')).toEqual({ senha: 'Informe sua senha.' });
  });

  it('senha com menos de 6 caracteres retorna erro', () => {
    expect(validarCamposDoLogin('voce@empresa.com.br', '12345')).toEqual({
      senha: 'A senha precisa ter pelo menos 6 caracteres.',
    });
  });

  it('senha com mais de 256 caracteres retorna erro', () => {
    const longPass = 'a'.repeat(257);
    expect(validarCamposDoLogin('voce@empresa.com.br', longPass)).toEqual({
      senha: 'A senha é longa demais.',
    });
  });

  it('faz trim do e-mail antes de validar', () => {
    expect(validarCamposDoLogin('  voce@empresa.com.br  ', 'senha123')).toEqual({});
  });
});

describe('loginMessages - mensagemDeErroDoLogin', () => {
  it('rede true retorna mensagem de conexão', () => {
    expect(mensagemDeErroDoLogin({ rede: true })).toBe(
      'Não foi possível conectar. Verifique sua internet e tente de novo.'
    );
  });

  it('INVALID_CREDENTIALS (code) retorna mensagem de credenciais', () => {
    expect(mensagemDeErroDoLogin({ code: 'INVALID_CREDENTIALS' })).toBe(
      'E-mail ou senha incorretos. Confira e tente de novo.'
    );
  });

  it('status 401 retorna mensagem de credenciais', () => {
    expect(mensagemDeErroDoLogin({ status: 401 })).toBe(
      'E-mail ou senha incorretos. Confira e tente de novo.'
    );
  });

  it('ACCOUNT_INACTIVE (code) retorna mensagem de conta desativada', () => {
    expect(mensagemDeErroDoLogin({ code: 'ACCOUNT_INACTIVE' })).toBe(
      'Esta conta está desativada. Fale com o administrador.'
    );
  });

  it('status 403 retorna mensagem de conta desativada', () => {
    expect(mensagemDeErroDoLogin({ status: 403 })).toBe(
      'Esta conta está desativada. Fale com o administrador.'
    );
  });

  it('SUPABASE_AUTH_NOT_CONFIGURED (code) retorna MENSAGEM_LOGIN_INDISPONIVEL', () => {
    expect(mensagemDeErroDoLogin({ code: 'SUPABASE_AUTH_NOT_CONFIGURED' })).toBe(
      MENSAGEM_LOGIN_INDISPONIVEL
    );
  });

  it('status 503 retorna MENSAGEM_LOGIN_INDISPONIVEL', () => {
    expect(mensagemDeErroDoLogin({ status: 503 })).toBe(MENSAGEM_LOGIN_INDISPONIVEL);
  });

  it('status 429 retorna mensagem de muitas tentativas', () => {
    expect(mensagemDeErroDoLogin({ status: 429 })).toBe(
      'Muitas tentativas. Aguarde um minuto e tente de novo.'
    );
  });

  it('INVALID_EMAIL (code 400) retorna mensagem de conferir e-mail e senha', () => {
    expect(mensagemDeErroDoLogin({ code: 'INVALID_EMAIL' })).toBe(
      'Confira o e-mail e a senha digitados.'
    );
  });

  it('INVALID_PASSWORD (code 400) retorna mensagem de conferir e-mail e senha', () => {
    expect(mensagemDeErroDoLogin({ code: 'INVALID_PASSWORD' })).toBe(
      'Confira o e-mail e a senha digitados.'
    );
  });

  it('qualquer outro erro retorna mensagem genérica', () => {
    expect(mensagemDeErroDoLogin({ status: 500 })).toBe(
      'Não foi possível entrar agora. Tente novamente em instantes.'
    );
    expect(mensagemDeErroDoLogin({ code: 'UNKNOWN' })).toBe(
      'Não foi possível entrar agora. Tente novamente em instantes.'
    );
    expect(mensagemDeErroDoLogin({})).toBe(
      'Não foi possível entrar agora. Tente novamente em instantes.'
    );
  });

  it('nunca contém "Supabase", "variáveis", "SUPABASE_" nem texto do servidor', () => {
    const resultados = [
      mensagemDeErroDoLogin({ rede: true }),
      mensagemDeErroDoLogin({ code: 'INVALID_CREDENTIALS' }),
      mensagemDeErroDoLogin({ status: 401 }),
      mensagemDeErroDoLogin({ code: 'ACCOUNT_INACTIVE' }),
      mensagemDeErroDoLogin({ status: 403 }),
      mensagemDeErroDoLogin({ code: 'SUPABASE_AUTH_NOT_CONFIGURED' }),
      mensagemDeErroDoLogin({ status: 503 }),
      mensagemDeErroDoLogin({ status: 429 }),
      mensagemDeErroDoLogin({ code: 'INVALID_EMAIL' }),
      mensagemDeErroDoLogin({ code: 'INVALID_PASSWORD' }),
      mensagemDeErroDoLogin({ status: 500 }),
      mensagemDeErroDoLogin({}),
    ];
    for (const msg of resultados) {
      expect(msg).not.toContain('Supabase');
      expect(msg).not.toContain('variáveis');
      expect(msg).not.toContain('SUPABASE_');
    }
  });
});

describe('loginMessages - contaSemEmpresaAtiva', () => {
  it('superadmin sem empresas retorna false', () => {
    expect(
      contaSemEmpresaAtiva({ globalRole: 'superadmin_nech', memberships: [] })
    ).toBe(false);
  });

  it('superadmin com empresas inativas retorna false', () => {
    expect(
      contaSemEmpresaAtiva({
        globalRole: 'superadmin_nech',
        memberships: [{ isActive: false }, { isActive: false }],
      })
    ).toBe(false);
  });

  it('usuário sem empresa ativa retorna true', () => {
    expect(
      contaSemEmpresaAtiva({ globalRole: 'company_admin', memberships: [] })
    ).toBe(true);
  });

  it('usuário com empresas só inativas retorna true', () => {
    expect(
      contaSemEmpresaAtiva({
        globalRole: 'company_agent',
        memberships: [{ isActive: false }, { isActive: false }],
      })
    ).toBe(true);
  });

  it('usuário com uma empresa ativa retorna false', () => {
    expect(
      contaSemEmpresaAtiva({
        globalRole: 'company_viewer',
        memberships: [{ isActive: true }, { isActive: false }],
      })
    ).toBe(false);
  });
});

describe('LoginForm - renderização estática (renderToStaticMarkup)', () => {
  it('com configured={true} contém textos esperados e não contém proibidos', () => {
    const html = renderToStaticMarkup(React.createElement(LoginForm, {
      configured: true,
      onLoginSuccess: () => {},
      onGoToDemo: () => {},
    }));

    expect(html).toContain('Bom ter você por aqui.');
    expect(html).toContain('Esqueci minha senha');
    expect(html).toContain('Fazer demonstração gratuita');
    expect(html).toContain('Entrar');
    expect(html).toContain('Nech Flow');

    // Proibidos
    expect(html).not.toContain('Nexo');
    expect(html).not.toContain('Supabase');
    expect(html).not.toContain('RLS');
    expect(html).not.toContain('company_id');
    expect(html).not.toContain('Sandbox');
    expect(html).not.toContain('Dados de exemplo');
  });

  it('com configured={false} contém aviso e campos disabled', () => {
    const html = renderToStaticMarkup(React.createElement(LoginForm, {
      configured: false,
      onLoginSuccess: () => {},
      onGoToDemo: () => {},
    }));

    expect(html).toContain(MENSAGEM_LOGIN_INDISPONIVEL);
    expect(html).toContain('disabled');
    expect(html).toContain('Bom ter você por aqui.');
    expect(html).toContain('Entrar');
    expect(html).toContain('Fazer demonstração gratuita');
  });

  it('com configured={null} não mostra aviso e não tem campos disabled por configured', () => {
    const html = renderToStaticMarkup(React.createElement(LoginForm, {
      configured: null,
      onLoginSuccess: () => {},
      onGoToDemo: () => {},
    }));

    expect(html).not.toContain(MENSAGEM_LOGIN_INDISPONIVEL);
    expect(html).toContain('Bom ter você por aqui.');
    expect(html).toContain('Entrar');
  });
});

describe('Conferência de código - login.tsx', () => {
  const content = read('src/routes/login.tsx');

  it('tem useSession ANTES do primeiro return', () => {
    const useSessionIdx = content.indexOf('useSession(');
    const firstReturnIdx = content.indexOf('return');
    expect(useSessionIdx).toBeGreaterThan(-1);
    expect(firstReturnIdx).toBeGreaterThan(-1);
    expect(useSessionIdx).toBeLessThan(firstReturnIdx);
  });

  it('só desestrutura o que usa do useSession', () => {
    expect(content).toContain('sessionProfile');
    expect(content).toContain('authAccessToken');
    expect(content).toContain('authStatus');
    expect(content).toContain('handleLoginSuccess');
    // Não deve ter variáveis não usadas do useSession
    expect(content).not.toContain('activeTab');
    expect(content).not.toContain('setActiveTab');
    expect(content).not.toContain('sandboxBusinessConfig');
    expect(content).not.toContain('isDemoDiagnostico');
  });
});

describe('Conferência de código - __root.tsx', () => {
  const content = read('src/routes/__root.tsx');

  it('trata /login fora da casca (igual a /demonstracao)', () => {
    expect(content).toContain('isLoginRoute');
    expect(content).toContain("pathname === '/login'");
    expect(content).toContain('isDemoRoute || isLoginRoute');
  });

  it('ainda contém as 6 strings que o teste demoSectors exige', () => {
    expect(content).toContain('useRouterState');
    expect(content).toContain('pathname.startsWith');
    expect(content).toContain('/demonstracao');
    expect(content).toContain('<Outlet');
    expect(content).toContain('TabRouteSync');
    expect(content).toContain('AppLayout');
  });
});

describe('Conferência de código - LoginForm.tsx e loginMessages.ts', () => {
  const loginFormContent = read('src/components/login/LoginForm.tsx');
  const loginMessagesContent = read('src/app/loginMessages.ts');

  it('LoginForm.tsx não contém useSession', () => {
    expect(loginFormContent).not.toContain('useSession');
  });

  it('LoginForm.tsx não contém localStorage', () => {
    expect(loginFormContent).not.toContain('localStorage');
  });

  it('LoginForm.tsx não contém sessionStorage', () => {
    expect(loginFormContent).not.toContain('sessionStorage');
  });

  it('LoginForm.tsx não contém VITE_', () => {
    expect(loginFormContent).not.toContain('VITE_');
  });

  it('LoginForm.tsx não contém data.error', () => {
    expect(loginFormContent).not.toContain('data.error');
  });

  it('LoginForm.tsx não contém console.log', () => {
    expect(loginFormContent).not.toContain('console.log');
  });

  it('loginMessages.ts não contém useSession', () => {
    expect(loginMessagesContent).not.toContain('useSession');
  });

  it('loginMessages.ts não contém localStorage', () => {
    expect(loginMessagesContent).not.toContain('localStorage');
  });

  it('loginMessages.ts não contém sessionStorage', () => {
    expect(loginMessagesContent).not.toContain('sessionStorage');
  });

  it('loginMessages.ts não contém VITE_', () => {
    expect(loginMessagesContent).not.toContain('VITE_');
  });

  it('loginMessages.ts não contém data.error', () => {
    expect(loginMessagesContent).not.toContain('data.error');
  });

  it('loginMessages.ts não contém console.log', () => {
    expect(loginMessagesContent).not.toContain('console.log');
  });
});

describe('AuthLoginPanel.tsx não existe mais', () => {
  it('arquivo foi removido', () => {
    const exists = fs.existsSync(path.join(process.cwd(), 'src/components/AuthLoginPanel.tsx'));
    expect(exists).toBe(false);
  });
});

describe('loginMessages.ts é puro (sem React/fetch/etc)', () => {
  const content = read('src/app/loginMessages.ts');

  it('não importa React', () => {
    expect(content).not.toContain('react');
    expect(content).not.toContain('React');
  });

  it('não usa fetch', () => {
    expect(content).not.toContain('fetch(');
  });

  it('não usa localStorage', () => {
    expect(content).not.toContain('localStorage');
  });

  it('não usa sessionStorage', () => {
    expect(content).not.toContain('sessionStorage');
  });

  it('não usa VITE_', () => {
    expect(content).not.toContain('VITE_');
  });

  it('não usa setInterval', () => {
    expect(content).not.toContain('setInterval');
  });

  it('não usa parseFloat', () => {
    expect(content).not.toContain('parseFloat');
  });

  it('não usa toFixed', () => {
    expect(content).not.toContain('toFixed');
  });
});