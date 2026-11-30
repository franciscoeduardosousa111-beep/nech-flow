import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { COMPANY_MODULE_KEYS, validateEnabledModules } from '../server/companyModules.js';
import {
  MODULOS_DISPONIVEIS, comModulosDaEmpresa, modulosEfetivos, temModulo, verticals,
} from '../src/config/verticals.js';
import { moduloDaRota } from '../src/lib/moduleRoutes.js';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('lista de módulos igual no servidor, na tela e no banco', () => {
  it('servidor e tela têm as mesmas chaves', () => {
    expect([...COMPANY_MODULE_KEYS]).toEqual([...MODULOS_DISPONIVEIS]);
  });
  it('a migration 028 aceita exatamente essas chaves', () => {
    const sql = read('supabase/migrations/028_company_modules.sql');
    for (const key of COMPANY_MODULE_KEYS) expect(sql).toContain(`'${key}'`);
  });
});

describe('validateEnabledModules', () => {
  it('null volta ao padrão do setor', () => {
    expect(validateEnabledModules(null)).toEqual({ ok: true, value: null });
  });
  it('aceita lista válida, tira repetidos e usa a ordem padrão', () => {
    expect(validateEnabledModules(['ia', 'clientes', 'ia'])).toEqual({ ok: true, value: ['clientes', 'ia'] });
  });
  it('recusa lista vazia, item desconhecido e tipos errados', () => {
    expect(validateEnabledModules([]).ok).toBe(false);
    expect(validateEnabledModules(['clientes', 'comissoes']).ok).toBe(false);
    expect(validateEnabledModules('ia').ok).toBe(false);
    expect(validateEnabledModules([1]).ok).toBe(false);
    expect(validateEnabledModules(undefined).ok).toBe(false);
  });
});

describe('modulosEfetivos / comModulosDaEmpresa', () => {
  it('sem lista da empresa vale o padrão do setor', () => {
    expect(modulosEfetivos(verticals.loja, null)).toEqual(verticals.loja.modulos);
    expect(modulosEfetivos(verticals.loja, undefined)).toEqual(verticals.loja.modulos);
    expect(comModulosDaEmpresa(verticals.loja, null)).toBe(verticals.loja);
  });
  it('lista da empresa vence o setor (padaria só com IA e mensagens)', () => {
    const v = comModulosDaEmpresa(verticals.padaria, ['mensagens', 'ia']);
    expect(v.modulos).toEqual(['mensagens', 'ia']);
    expect(temModulo(v, 'agenda')).toBe(false);
    expect(temModulo(v, 'ia')).toBe(true);
  });
  it('lista da empresa pode ligar o que o setor não tem (psicologia com vendas)', () => {
    const v = comModulosDaEmpresa(verticals.psicologia, [...MODULOS_DISPONIVEIS]);
    expect(temModulo(v, 'vendas')).toBe(true);
  });
  it('lista inválida ou sem itens conhecidos cai no padrão do setor', () => {
    expect(modulosEfetivos(verticals.loja, ['xyz'])).toEqual(verticals.loja.modulos);
    expect(modulosEfetivos(verticals.loja, [])).toEqual(verticals.loja.modulos);
  });
  it('não altera a definição original do setor', () => {
    comModulosDaEmpresa(verticals.padaria, ['ia']);
    expect(verticals.padaria.modulos).toEqual([...MODULOS_DISPONIVEIS]);
  });
});

describe('moduloDaRota', () => {
  it('liga cada tela ao seu módulo', () => {
    expect(moduloDaRota('/clientes')).toBe('clientes');
    expect(moduloDaRota('/clientes/abc')).toBe('clientes');
    expect(moduloDaRota('/agenda')).toBe('agenda');
    expect(moduloDaRota('/vendas')).toBe('vendas');
    expect(moduloDaRota('/mensagens')).toBe('mensagens');
    expect(moduloDaRota('/integracoes')).toBe('mensagens');
    expect(moduloDaRota('/financeiro')).toBe('financeiro');
    expect(moduloDaRota('/estoque')).toBe('financeiro');
    for (const r of ['/simulador', '/negocio', '/objecoes', '/prompt']) expect(moduloDaRota(r)).toBe('ia');
  });
  it('deixa livres Indicadores, Ajustes, Ajuda e Plataforma', () => {
    for (const r of ['/', '/ajustes', '/equipe', '/ajuda', '/plataforma', '/login']) expect(moduloDaRota(r)).toBeNull();
  });
  it('aceita barra no fim e não confunde prefixos parecidos', () => {
    expect(moduloDaRota('/agenda/')).toBe('agenda');
    expect(moduloDaRota('/agendamento-x')).toBeNull();
  });
});

describe('ligação no código', () => {
  it('só o SuperAdmin grava módulos, e a rota passa pelo requireSuperAdmin', () => {
    const repo = read('server/tenantRepository.ts');
    expect(repo).toContain("validateEnabledModules(patch.enabled_modules)");
    expect(read('server.ts')).toMatch(/app\.patch\('\/api\/central\/companies\/:companyId', sameOriginTestGuard, requireAuth, requireSuperAdmin/);
  });
  it('a migration protege a coluna contra o administrador da empresa', () => {
    const sql = read('supabase/migrations/028_company_modules.sql');
    expect(sql).toContain('trg_guard_company_enabled_modules');
    expect(sql).toContain('is_nech_superadmin()');
  });
  it('o menu usa os módulos da empresa e o layout bloqueia a tela', () => {
    const layout = read('src/app/AppLayout.tsx');
    for (const m of ['mensagens', 'clientes', 'financeiro', 'ia']) expect(layout).toContain(`temModulo(verticalData, '${m}')`);
    expect(layout).toContain('moduloDaRota(pathname)');
    expect(read('src/hooks/useVertical.tsx')).toContain('comModulosDaEmpresa');
  });
});
