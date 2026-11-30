import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { COMPANY_MODULE_KEYS } from '../server/companyModules.js';
import { MAX_MODULE_PRICE_BRL, validateModulePricePatch } from '../server/modulePrices.js';
import {
  defaultModulePrices,
  estimateCompanyMonthly,
  formatBRL,
  normalizeModulePriceRows,
  parseBRLInput,
} from '../src/lib/modulePricing.js';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('ponto de partida', () => {
  it('são os 6 módulos, só o Financeiro é extra e o preço começa em 0', () => {
    const base = defaultModulePrices();
    expect(base.map((p) => p.module_key)).toEqual([...COMPANY_MODULE_KEYS]);
    expect(base.filter((p) => p.is_extra).map((p) => p.module_key)).toEqual(['financeiro']);
    expect(base.every((p) => p.monthly_price_brl === 0)).toBe(true);
  });
  it('a migration 029 tem as mesmas chaves, o mesmo ponto de partida e RLS só do SuperAdmin', () => {
    const sql = read('supabase/migrations/029_module_prices.sql');
    for (const key of COMPANY_MODULE_KEYS) expect(sql).toContain(`'${key}'`);
    expect(sql).toContain("('financeiro', TRUE, 0)");
    expect(sql).toContain('FORCE ROW LEVEL SECURITY');
    expect(sql).toContain('public.is_nech_superadmin()');
    expect(sql).not.toMatch(/TO authenticated\s+USING \(auth\.uid\(\) IS NOT NULL\)/);
  });
});

describe('normalizeModulePriceRows', () => {
  it('sempre devolve os 6 módulos na ordem padrão e completa o que faltar', () => {
    const rows = normalizeModulePriceRows([{ module_key: 'financeiro', is_extra: true, monthly_price_brl: '49.9' }]);
    expect(rows.map((r) => r.module_key)).toEqual([...COMPANY_MODULE_KEYS]);
    expect(rows.find((r) => r.module_key === 'financeiro')).toEqual({
      module_key: 'financeiro', is_extra: true, monthly_price_brl: 49.9,
    });
    expect(rows.find((r) => r.module_key === 'ia')).toEqual({ module_key: 'ia', is_extra: false, monthly_price_brl: 0 });
  });
  it('ignora módulo desconhecido, preço negativo ou lixo', () => {
    const rows = normalizeModulePriceRows([
      { module_key: 'comissoes', is_extra: true, monthly_price_brl: 10 },
      { module_key: 'agenda', is_extra: true, monthly_price_brl: -5 },
      null,
      'x',
    ]);
    expect(rows).toHaveLength(6);
    expect(rows.find((r) => r.module_key === 'agenda')).toEqual({ module_key: 'agenda', is_extra: true, monthly_price_brl: 0 });
    expect(normalizeModulePriceRows(undefined)).toEqual(defaultModulePrices());
  });
});

describe('estimateCompanyMonthly (plano + extras ligados)', () => {
  const prices = normalizeModulePriceRows([
    { module_key: 'financeiro', is_extra: true, monthly_price_brl: 50 },
    { module_key: 'agenda', is_extra: false, monthly_price_brl: 30 },
  ]);
  it('soma o extra só quando o módulo está ligado', () => {
    expect(estimateCompanyMonthly(197, ['clientes', 'financeiro'], prices)).toEqual({
      planPrice: 197,
      extras: [{ module_key: 'financeiro', monthly_price_brl: 50 }],
      extrasTotal: 50,
      total: 247,
    });
    expect(estimateCompanyMonthly(197, ['clientes', 'agenda'], prices).total).toBe(197);
  });
  it('módulo que não é extra não soma, mesmo com preço preenchido', () => {
    expect(estimateCompanyMonthly(497, ['agenda'], prices).total).toBe(497);
  });
  it('arredonda em centavos sem erro de ponto flutuante', () => {
    const p = normalizeModulePriceRows([
      { module_key: 'financeiro', is_extra: true, monthly_price_brl: 0.1 },
      { module_key: 'ia', is_extra: true, monthly_price_brl: 0.2 },
    ]);
    expect(estimateCompanyMonthly(0, ['financeiro', 'ia'], p).total).toBe(0.3);
  });
  it('formata em reais', () => {
    expect(formatBRL(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50');
  });
});

describe('parseBRLInput (valor digitado em reais)', () => {
  it('lê vírgula, ponto decimal, milhar e R$', () => {
    expect(parseBRLInput('49,90')).toBe(49.9);
    expect(parseBRLInput('49.90')).toBe(49.9);
    expect(parseBRLInput('49.9')).toBe(49.9);
    expect(parseBRLInput('1.000,50')).toBe(1000.5);
    expect(parseBRLInput('1.000')).toBe(1000);
    expect(parseBRLInput('R$ 50')).toBe(50);
    expect(parseBRLInput('50')).toBe(50);
    expect(parseBRLInput('0')).toBe(0);
  });
  it('recusa vazio, texto, negativo e formatos confusos', () => {
    for (const bad of ['', '  ', 'abc', '-5', '1,2,3', '12.34.56', '1..000', '49,9x']) {
      expect(parseBRLInput(bad)).toBeNull();
    }
  });
});

describe('validateModulePricePatch', () => {
  it('aceita preço e/ou extra e arredonda os centavos', () => {
    expect(validateModulePricePatch('financeiro', { monthly_price_brl: 49.999 })).toEqual({
      ok: true, moduleKey: 'financeiro', fields: { monthly_price_brl: 50 },
    });
    expect(validateModulePricePatch('agenda', { is_extra: true })).toEqual({
      ok: true, moduleKey: 'agenda', fields: { is_extra: true },
    });
    expect(validateModulePricePatch('ia', { is_extra: false, monthly_price_brl: 0 }).ok).toBe(true);
  });
  it('recusa módulo desconhecido, corpo vazio, preço fora da faixa e tipos errados', () => {
    expect(validateModulePricePatch('comissoes', { is_extra: true }).ok).toBe(false);
    expect(validateModulePricePatch('agenda', {}).ok).toBe(false);
    expect(validateModulePricePatch('agenda', null).ok).toBe(false);
    expect(validateModulePricePatch('agenda', [1]).ok).toBe(false);
    expect(validateModulePricePatch('agenda', { monthly_price_brl: -1 }).ok).toBe(false);
    expect(validateModulePricePatch('agenda', { monthly_price_brl: MAX_MODULE_PRICE_BRL + 1 }).ok).toBe(false);
    expect(validateModulePricePatch('agenda', { monthly_price_brl: '49,90' }).ok).toBe(false);
    expect(validateModulePricePatch('agenda', { monthly_price_brl: NaN }).ok).toBe(false);
    expect(validateModulePricePatch('agenda', { is_extra: 'sim' }).ok).toBe(false);
    expect(validateModulePricePatch(undefined, { is_extra: true }).ok).toBe(false);
  });
});

describe('rotas e tela ligadas (conferência do código)', () => {
  const server = read('server.ts');
  const repo = read('server/tenantRepository.ts');
  const panel = read('src/components/CentralAdminPanel.tsx');

  it('as rotas de preço são só do SuperAdmin', () => {
    for (const route of [
      "app.get('/api/central/module-prices', sameOriginTestGuard, requireAuth, requireSuperAdmin",
      "app.patch('/api/central/module-prices/:moduleKey', sameOriginTestGuard, requireAuth, requireSuperAdmin",
    ]) {
      expect(server).toContain(route);
    }
  });
  it('o repositório confere SuperAdmin, valida e filtra pelo módulo', () => {
    const list = repo.slice(repo.indexOf('export async function listModulePricesAdmin'));
    const body = list.slice(0, list.indexOf('export async function createCompanyPaymentRecordAdmin'));
    expect(body.match(/assertSuperAdminActor\(actor\)/g)?.length).toBe(2);
    expect(body).toContain('validateModulePricePatch(moduleKey, patch)');
    expect(body).toContain(".eq('module_key', checked.moduleKey)");
    expect(body).toContain("from('module_prices')");
  });
  it('a tela mostra o cartão, o total da empresa e usa a leitura segura do valor', () => {
    expect(panel).toContain('Módulos cobrados à parte');
    expect(panel).toContain('Total mensal de referência');
    expect(panel).toContain('estimateCompanyMonthly(planPrice, ligados, modulePrices)');
    expect(panel).toContain('parseBRLInput(draft)');
    expect(panel).toContain('/api/central/module-prices');
  });
  it('a empresa comum não recebe os preços: nenhuma rota de empresa os expõe', () => {
    expect(server).not.toMatch(/\/api\/companies\/:companyId\/module-prices/);
    expect(read('server/moduleGuard.ts')).not.toContain('module-prices');
  });
});
