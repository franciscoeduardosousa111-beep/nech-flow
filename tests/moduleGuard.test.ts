import { describe, it, expect, beforeEach } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  MODULES_CACHE_TTL_MS,
  clearModulesCache,
  isAllowedByModules,
  moduleRequirementForRoute,
  normalizeEnabledModules,
  readModulesCache,
  writeModulesCache,
} from '../server/moduleGuard.js';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('moduleRequirementForRoute', () => {
  it('clientes: ficha e tudo que fica nela', () => {
    expect(moduleRequirementForRoute('POST', '/customers')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('PATCH', '/customers/abc')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('GET', '/customers/abc/quotes')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('POST', '/customers/abc/photos')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('GET', '/customers/abc/documents')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('GET', '/customers/abc/questionnaires')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('PUT', '/customers/abc/price-table')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('PATCH', '/quotes/q1')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('DELETE', '/photos/p1')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('PATCH', '/documents/d1')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('PATCH', '/questionnaires/q1')).toEqual(['clientes']);
  });

  it('ler a lista e a ficha do cliente é compartilhado com Agenda e Financeiro; gravar não', () => {
    expect(moduleRequirementForRoute('GET', '/customers')).toEqual(['clientes', 'agenda', 'financeiro']);
    expect(moduleRequirementForRoute('GET', '/customers/abc')).toEqual(['clientes', 'agenda', 'financeiro']);
    expect(moduleRequirementForRoute('POST', '/customers')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('PATCH', '/customers/abc')).toEqual(['clientes']);
    expect(moduleRequirementForRoute('GET', '/customers/abc/debits')).toEqual(['clientes', 'financeiro']);
  });

  it('agenda: a ficha só lê agendamentos; gravar é da Agenda', () => {
    expect(moduleRequirementForRoute('GET', '/appointments')).toEqual(['agenda', 'clientes']);
    expect(moduleRequirementForRoute('GET', '/appointments/a1')).toEqual(['agenda', 'clientes']);
    expect(moduleRequirementForRoute('POST', '/appointments')).toEqual(['agenda']);
    expect(moduleRequirementForRoute('PATCH', '/appointments/a1')).toEqual(['agenda']);
    expect(moduleRequirementForRoute('GET', '/appointment-requests')).toEqual(['agenda']);
  });

  it('vendas, mensagens e financeiro', () => {
    expect(moduleRequirementForRoute('GET', '/leads')).toEqual(['vendas']);
    expect(moduleRequirementForRoute('PATCH', '/leads/l1/temperature')).toEqual(['vendas']);
    expect(moduleRequirementForRoute('DELETE', '/leads/l1')).toEqual(['vendas']);
    expect(moduleRequirementForRoute('GET', '/inbox')).toEqual(['mensagens']);
    expect(moduleRequirementForRoute('POST', '/inbox/conversations/c1/takeover')).toEqual(['mensagens']);
    expect(moduleRequirementForRoute('GET', '/widget-channel')).toEqual(['mensagens']);
    expect(moduleRequirementForRoute('PUT', '/widget-channel')).toEqual(['mensagens']);
    for (const r of ['/financial-entries', '/financial-entries/e1', '/cash-registers', '/cash-registers/r1/close', '/sales-goal', '/stock-items', '/stock-items/i1', '/stock-movements']) {
      expect(moduleRequirementForRoute('GET', r)).toEqual(['financeiro']);
    }
  });

  it('rotas livres (Indicadores, Ajustes, Equipe, Contas, Catálogo, Tabelas, Questionários, robô, webhooks)', () => {
    for (const r of [
      '/workspace', '/settings', '/team', '/team/m1', '/members', '/indicators', '/indicators/business',
      '/indicators/pending', '/support-requests', '/agent-config', '/webhook-config', '/webhook-dispatch',
      '/lgpd/policy', '/lgpd/anonymize-contact/c1', '/financial-accounts', '/financial-accounts/a1',
      '/catalog-items', '/price-tables', '/price-tables/t1/prices', '/questionnaire-templates',
      '/document-templates', '/document-templates/t1',
    ]) {
      expect(moduleRequirementForRoute('GET', r)).toBeNull();
    }
    expect(moduleRequirementForRoute('GET', '/')).toBeNull();
    expect(moduleRequirementForRoute('GET', '')).toBeNull();
  });

  it('não confunde nomes parecidos e ignora ?query e barra final', () => {
    expect(moduleRequirementForRoute('GET', '/customers-x')).toBeNull();
    expect(moduleRequirementForRoute('GET', '/leads/?status=novo')).toEqual(['vendas']);
    expect(moduleRequirementForRoute('get', '/appointments')).toEqual(['agenda', 'clientes']);
  });
});

describe('isAllowedByModules', () => {
  it('sem lista da empresa (padrão do setor) o servidor não bloqueia', () => {
    expect(isAllowedByModules(null, ['vendas'])).toBe(true);
    expect(isAllowedByModules(undefined, ['vendas'])).toBe(true);
  });
  it('rota livre sempre passa', () => {
    expect(isAllowedByModules(['ia'], null)).toBe(true);
  });
  it('com lista, basta um módulo da rota estar ligado', () => {
    expect(isAllowedByModules(['clientes', 'ia'], ['vendas'])).toBe(false);
    expect(isAllowedByModules(['clientes', 'ia'], ['clientes'])).toBe(true);
    expect(isAllowedByModules(['agenda'], ['clientes', 'agenda', 'financeiro'])).toBe(true);
    expect(isAllowedByModules(['vendas'], ['clientes', 'agenda', 'financeiro'])).toBe(false);
  });
});

describe('normalizeEnabledModules', () => {
  it('só devolve chaves conhecidas, na ordem padrão; não-lista vira null', () => {
    expect(normalizeEnabledModules(['ia', 'x', 'clientes'])).toEqual(['clientes', 'ia']);
    expect(normalizeEnabledModules(null)).toBeNull();
    expect(normalizeEnabledModules('ia')).toBeNull();
  });
});

describe('cache curto por empresa', () => {
  beforeEach(() => clearModulesCache());
  it('guarda, expira e limpa', () => {
    expect(readModulesCache('c1', 1000).hit).toBe(false);
    writeModulesCache('c1', ['clientes'], 1000);
    expect(readModulesCache('c1', 1000 + MODULES_CACHE_TTL_MS - 1)).toEqual({ hit: true, value: ['clientes'] });
    expect(readModulesCache('c1', 1000 + MODULES_CACHE_TTL_MS).hit).toBe(false);
  });
  it('guarda também o "padrão do setor" (null) como resposta válida', () => {
    writeModulesCache('c2', null, 5);
    expect(readModulesCache('c2', 6)).toEqual({ hit: true, value: null });
  });
  it('clearModulesCache(empresa) limpa só aquela empresa', () => {
    writeModulesCache('a', ['ia']);
    writeModulesCache('b', ['ia']);
    clearModulesCache('a');
    expect(readModulesCache('a').hit).toBe(false);
    expect(readModulesCache('b').hit).toBe(true);
  });
});

describe('encaixe no Express: app.use com :companyId entrega req.path e req.params certos', () => {
  it('o guard enxerga o caminho depois da empresa e o id da empresa', async () => {
    const seen: Array<{ method: string; path: string; companyId: string }> = [];
    const app = express();
    app.use('/api/companies/:companyId', (req, _res, next) => {
      seen.push({ method: req.method, path: req.path, companyId: req.params.companyId });
      next();
    });
    app.get('/api/companies/:companyId/customers/:customerId/debits', (_req, res) => res.json({ ok: true }));
    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      await fetch(`http://127.0.0.1:${port}/api/companies/11111111-1111-1111-1111-111111111111/customers/c9/debits?x=1`);
      expect(seen).toEqual([
        { method: 'GET', path: '/customers/c9/debits', companyId: '11111111-1111-1111-1111-111111111111' },
      ]);
      expect(moduleRequirementForRoute(seen[0].method, seen[0].path)).toEqual(['clientes', 'financeiro']);
    } finally {
      server.close();
    }
  });
});

describe('server.ts está ligado ao guard (conferência do código)', () => {
  const server = read('server.ts');

  it('o guard roda antes da primeira rota de empresa', () => {
    const guardAt = server.indexOf("app.use('/api/companies/:companyId', sameOriginTestGuard, requireCompanyModule)");
    const firstRoute = server.indexOf("app.get('/api/companies/:companyId/workspace'");
    expect(guardAt).toBeGreaterThan(0);
    expect(guardAt).toBeLessThan(firstRoute);
  });

  it('recusa com 403 MODULE_DISABLED e, sem conseguir conferir, não libera (503)', () => {
    expect(server).toContain("code: 'MODULE_DISABLED'");
    expect(server).toContain('status(403)');
    expect(server).toContain("code: 'MODULES_LOOKUP_FAILED'");
    expect(server).toContain('status(503)');
  });

  it('a consulta é feita pela sessão da pessoa e filtra pela empresa', () => {
    const repo = read('server/tenantRepository.ts');
    const fn = repo.slice(repo.indexOf('export async function getCompanyEnabledModules'));
    const body = fn.slice(0, fn.indexOf('export async function getCompanyWorkspace'));
    expect(body).toContain('getSupabaseUserClient(accessToken)');
    expect(body).toContain(".eq('id', validCompanyId)");
    expect(body).toContain("select('enabled_modules')");
  });

  it('o SuperAdmin trocar os módulos limpa o cache na hora', () => {
    const patch = server.slice(server.indexOf("app.patch('/api/central/companies/:companyId'"));
    expect(patch.slice(0, 900)).toContain('clearModulesCache(req.params.companyId)');
  });

  it('requireAuth não valida a sessão duas vezes', () => {
    const auth = read('server/authService.ts');
    expect(auth).toContain('if (req.authContext) return next();');
  });

  it('toda rota de empresa nova precisa ser classificada: rotas livres conhecidas', () => {
    // Se aparecer uma rota nova que não está aqui nem no mapa, este teste avisa para decidir de qual módulo ela é.
    const livres = new Set([
      'workspace', 'agent-config', 'members', 'team', 'indicators', 'support-requests', 'webhook-config',
      'webhook-dispatch', 'lgpd', 'settings', 'financial-accounts', 'catalog-items', 'price-tables',
      'questionnaire-templates', 'document-templates',
      // Ajuda do app e tour guiado valem para qualquer empresa; 'generate-business-preset' é da configuração do robô (como 'agent-config').
      'generate-business-preset', 'onboarding', 'app-assistant',
    ]);
    const found = new Set<string>();
    const re = /app\.(?:get|post|put|patch|delete)\('\/api\/companies\/:companyId\/([^/':]+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(server))) found.add(m[1]);
    const semDecisao = [...found].filter(
      (resource) => !livres.has(resource) && moduleRequirementForRoute('GET', `/${resource}`) === null
    );
    expect(semDecisao).toEqual([]);
    expect(found.size).toBeGreaterThan(15);
  });
});
