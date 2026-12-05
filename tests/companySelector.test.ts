import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildCompanySelectorOptions, shouldShowCompanySelector } from '../src/lib/companySelector.js';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('shouldShowCompanySelector', () => {
  it('SuperAdmin (sem empresas como membro) com empresa real aberta: mostra o seletor de empresas', () => {
    expect(
      shouldShowCompanySelector({ isAuthenticatedWorkspace: true, hasSession: true, membershipsCount: 0, hasActiveWorkspace: true })
    ).toBe(true);
  });
  it('membro comum: mostra como antes', () => {
    expect(
      shouldShowCompanySelector({ isAuthenticatedWorkspace: true, hasSession: true, membershipsCount: 2, hasActiveWorkspace: true })
    ).toBe(true);
  });
  it('sem empresa real aberta ou sem login: segue o modo demonstração', () => {
    expect(
      shouldShowCompanySelector({ isAuthenticatedWorkspace: false, hasSession: true, membershipsCount: 0, hasActiveWorkspace: false })
    ).toBe(false);
    expect(
      shouldShowCompanySelector({ isAuthenticatedWorkspace: false, hasSession: false, membershipsCount: 0, hasActiveWorkspace: false })
    ).toBe(false);
    expect(
      shouldShowCompanySelector({ isAuthenticatedWorkspace: true, hasSession: false, membershipsCount: 1, hasActiveWorkspace: true })
    ).toBe(false);
  });
});

describe('buildCompanySelectorOptions', () => {
  const memberships = [
    { companyId: 'a', companyName: 'Clínica A', role: 'company_admin' },
    { companyId: 'b', companyName: 'Loja B', role: 'company_agent' },
  ];
  it('membro: lista as próprias empresas, sem duplicar a ativa', () => {
    const options = buildCompanySelectorOptions(memberships, { id: 'a', name: 'Clínica A' });
    expect(options.map((o) => o.companyId)).toEqual(['a', 'b']);
    expect(options[0].role).toBe('company_admin');
  });
  it('SuperAdmin: a empresa aberta entra na lista, sem papel próprio', () => {
    expect(buildCompanySelectorOptions([], { id: 'x', name: 'Padaria X' })).toEqual([
      { companyId: 'x', companyName: 'Padaria X', role: null },
    ]);
  });
  it('sem empresa aberta, só as de membro', () => {
    expect(buildCompanySelectorOptions(memberships, null).map((o) => o.companyId)).toEqual(['a', 'b']);
    expect(buildCompanySelectorOptions([], null)).toEqual([]);
  });
});

describe('AppLayout usa a lista nova (conferência do código)', () => {
  const layout = read('src/app/AppLayout.tsx');
  it('não depende mais só de memberships.length para mostrar as empresas reais', () => {
    expect(layout).not.toContain('sessionProfile.memberships.length > 0 ?');
    expect(layout).toContain('shouldShowCompanySelector(');
    expect(layout).toContain('buildCompanySelectorOptions(');
  });
  it('só o SuperAdmin vê "Trocar de empresa na Plataforma" e ela leva à Plataforma', () => {
    expect(layout).toContain("{isSuperadmin && <option value=\"__plataforma__\">");
    expect(layout).toContain("e.target.value === '__plataforma__'");
    expect(layout).toContain("setActiveTab('central')");
  });
  it('o seletor de demonstração continua e o "Voltar ao Sandbox Local" foi removido (Etapa 1)', () => {
    expect(layout).toContain('aria-label="Negócio de demonstração"');
    expect(layout).not.toContain('Voltar ao Sandbox Local');
  });
});
