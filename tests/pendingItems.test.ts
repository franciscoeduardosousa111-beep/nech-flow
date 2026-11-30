import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildPendingItems, summarizeOverdue, STALE_DAYS, type PendingCounts } from '../src/lib/pendingItems.js';
import { getPendingItems } from '../server/pendingItemsRepository.js';
import type { TenantActor } from '../src/types';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

const zero: PendingCounts = {
  overdueIncome: { count: 0, cents: 0 },
  overdueExpense: { count: 0, cents: 0 },
  appointmentsAwaiting: { count: 0, oldestDay: null },
  cashOpenOldDays: 0,
  quotesOpenStale: 0,
  documentsUnsignedStale: 0,
  questionnairesDraftStale: 0,
  stockEmpty: 0,
};

function actor(role: 'company_admin' | 'company_agent' | 'company_viewer', companyId = A): TenantActor {
  return {
    userId: '33333333-3333-4333-8333-333333333333',
    globalRole: 'standard_user',
    memberships: [{ companyId, role, isActive: true }],
  } as TenantActor;
}

describe('summarizeOverdue', () => {
  const rows = [
    { amount_cents: 1000, due_date: '2026-11-28' },
    { amount_cents: 2500, due_date: '2026-11-29' },
    { amount_cents: 9999, due_date: '2026-11-30' }, // vence hoje: não é vencida
    { amount_cents: 7777, due_date: '2026-12-05' },
  ];
  it('soma só o que venceu antes de hoje', () => {
    expect(summarizeOverdue(rows, '2026-11-30')).toEqual({ count: 2, cents: 3500 });
  });
  it('vence hoje não conta', () => {
    expect(summarizeOverdue([rows[2]], '2026-11-30')).toEqual({ count: 0, cents: 0 });
  });
  it('lista vazia dá zero', () => {
    expect(summarizeOverdue([], '2026-11-30')).toEqual({ count: 0, cents: 0 });
  });
});

describe('buildPendingItems', () => {
  it('sem nada pendente devolve lista vazia', () => {
    expect(buildPendingItems(zero)).toEqual([]);
  });
  it('só aparecem itens com pelo menos 1', () => {
    const items = buildPendingItems({ ...zero, stockEmpty: 2 });
    expect(items.map(i => i.id)).toEqual(['stock_empty']);
    expect(items[0].count).toBe(2);
  });
  it('urgentes vêm primeiro, depois atenção, depois o resto', () => {
    const items = buildPendingItems({
      overdueIncome: { count: 1, cents: 12345 },
      overdueExpense: { count: 2, cents: 5000 },
      appointmentsAwaiting: { count: 3, oldestDay: '2026-11-01' },
      cashOpenOldDays: 1,
      quotesOpenStale: 4,
      documentsUnsignedStale: 5,
      questionnairesDraftStale: 6,
      stockEmpty: 7,
    });
    expect(items.map(i => i.severity)).toEqual(['high', 'high', 'medium', 'medium', 'medium', 'low', 'low', 'low']);
    expect(items.map(i => i.id)).toEqual([
      'overdue_income', 'overdue_expense', 'appointments_awaiting', 'cash_open_old', 'stock_empty',
      'quotes_open_stale', 'documents_unsigned_stale', 'questionnaires_draft_stale',
    ]);
  });
  it('mostra valor em reais e data em português', () => {
    const items = buildPendingItems({
      ...zero,
      overdueIncome: { count: 1, cents: 12345 },
      appointmentsAwaiting: { count: 1, oldestDay: '2026-11-01' },
    });
    expect(items[0].detail).toContain('1 conta');
    expect(items[0].detail).toMatch(/123,45/);
    expect(items[1].detail).toContain('01/11/2026');
  });
  it('cada item leva para uma tela existente', () => {
    const items = buildPendingItems({
      overdueIncome: { count: 1, cents: 1 }, overdueExpense: { count: 1, cents: 1 },
      appointmentsAwaiting: { count: 1, oldestDay: null }, cashOpenOldDays: 1, quotesOpenStale: 1,
      documentsUnsignedStale: 1, questionnairesDraftStale: 1, stockEmpty: 1,
    });
    for (const i of items) expect(['/financeiro', '/agenda', '/contas', '/clientes', '/estoque']).toContain(i.to);
  });
  it('parado = mais de 7 dias', () => { expect(STALE_DAYS).toBe(7); });
});

describe('getPendingItems (acesso)', () => {
  it('visualizador é barrado', async () => {
    await expect(getPendingItems(actor('company_viewer'), 'tok', A)).rejects.toMatchObject({ statusCode: 403 });
  });
  it('outra empresa é barrada', async () => {
    await expect(getPendingItems(actor('company_admin', A), 'tok', B)).rejects.toBeTruthy();
  });
  it('sem login é barrado', async () => {
    await expect(getPendingItems(null as any, 'tok', A)).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('segurança do código', () => {
  it('toda consulta filtra por company_id e não usa VITE_', () => {
    const repo = read('server/pendingItemsRepository.ts');
    expect((repo.match(/\.eq\('company_id', cid\)/g) || []).length).toBeGreaterThanOrEqual(7); // contas (1 função, usada 2x), agenda x2, caixa, orçamentos, documentos, questionários
    expect(repo).toContain("p_company_id: cid");
    expect(repo).not.toContain('VITE_');
  });
  it('é só leitura: sem insert, update, delete nem upsert', () => {
    const repo = read('server/pendingItemsRepository.ts');
    expect(repo).not.toMatch(/\.(insert|update|delete|upsert)\(/);
  });
  it('rota exige login e guarda de origem', () => {
    const server = read('server.ts');
    const i = server.indexOf("app.get('/api/companies/:companyId/indicators/pending',");
    expect(i).toBeGreaterThan(0);
    const line = server.slice(i, server.indexOf('\n', i));
    expect(line).toContain('sameOriginTestGuard');
    expect(line).toContain('requireAuth');
  });
  it('nada automático: sem cron, setInterval nem WhatsApp', () => {
    for (const f of ['src/components/dashboard/PendingList.tsx', 'src/lib/pendingItems.ts', 'server/pendingItemsRepository.ts']) {
      const src = read(f);
      expect(src).not.toContain('setInterval');
      expect(src).not.toMatch(/cron/i);
      expect(src).not.toContain('wa.me');
    }
  });
});
