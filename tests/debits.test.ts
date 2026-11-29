import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TenantAccessError, listCustomerDebits } from '../server/tenantRepository';
import { isDebtOverdue, summarizeDebits } from '../src/lib/financeFormat';
import { verticals } from '../src/config/verticals';
import { FinancialEntry, TenantActor } from '../src/types';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.
// Todo caminho que chegaria ao banco é barrado antes (escopo ou validação).
// Todos os dados abaixo são inventados.

const COMPANY_A = '11111111-1111-4111-8111-111111111111';
const COMPANY_B = '22222222-2222-4222-8222-222222222222';
const CONTACT_ID = '55555555-5555-4555-8555-555555555555';

function actor(role: 'company_admin' | 'company_agent' | 'company_viewer', companyId = COMPANY_A): TenantActor {
  return {
    userId: '33333333-3333-4333-8333-333333333333',
    globalRole: 'standard_user',
    memberships: [{ companyId, role, isActive: true }],
  };
}

function entry(partial: Partial<FinancialEntry>): FinancialEntry {
  return {
    id: '77777777-7777-4777-8777-777777777777',
    kind: 'income',
    description: 'Teste',
    amount_cents: 1000,
    due_date: '2026-11-29',
    paid_at: null,
    status: 'planned',
    payment_method: null,
    category: null,
    contact_id: CONTACT_ID,
    customer: null,
    notes: null,
    cash_register_id: null,
    created_at: '2026-11-01T00:00:00Z',
    updated_at: '2026-11-01T00:00:00Z',
    ...partial,
  };
}

let failures = 0;
async function runTest(name: string, fn: () => Promise<string> | string) {
  try {
    const details = await fn();
    console.log(`✅ [PASS] ${name} — ${details}`);
  } catch (err: any) {
    failures += 1;
    console.error(`❌ [FAIL] ${name} — ${err?.message || err}`);
  }
}

async function expectTenantError(fn: () => unknown, status: number, code?: string) {
  try {
    await fn();
  } catch (err: any) {
    assert.ok(err instanceof TenantAccessError, `esperava TenantAccessError, veio ${err?.message}`);
    assert.equal(err.statusCode, status, `esperava ${status}, veio ${err.statusCode} (${err.code})`);
    if (code) assert.equal(err.code, code);
    return;
  }
  assert.fail('esperava um erro, mas a chamada passou');
}

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

async function main() {
  await runTest('1. Vencido: só antes de hoje; vence hoje não é vencido', () => {
    assert.equal(isDebtOverdue(entry({ due_date: '2026-11-28' }), '2026-11-29'), true);
    assert.equal(isDebtOverdue(entry({ due_date: '2026-11-29' }), '2026-11-29'), false);
    assert.equal(isDebtOverdue(entry({ due_date: '2026-12-01' }), '2026-11-29'), false);
    assert.equal(isDebtOverdue(entry({ due_date: '2026-01-01', status: 'paid' }), '2026-11-29'), false);
    return 'limite no dia de hoje e pago nunca vence';
  });

  await runTest('2. Totais: só receita prevista, em centavos, sem decimal', () => {
    const t = summarizeDebits(
      [
        entry({ amount_cents: 1050, due_date: '2026-11-01' }),
        entry({ amount_cents: 2000, due_date: '2026-12-10' }),
        entry({ amount_cents: 5000, status: 'paid', paid_at: '2026-11-02' }),
        entry({ amount_cents: 7000, status: 'cancelled' }),
        entry({ amount_cents: 9000, kind: 'expense' }),
      ],
      '2026-11-29'
    );
    assert.deepEqual(t, { openCents: 3050, overdueCents: 1050, openCount: 2, overdueCount: 1 });
    assert.deepEqual(summarizeDebits([], '2026-11-29'), { openCents: 0, overdueCents: 0, openCount: 0, overdueCount: 0 });
    return 'pago, cancelado e despesa ficam de fora; lista vazia dá zero';
  });

  await runTest('3. Escopo: visualizador não vê dinheiro (403)', async () => {
    await expectTenantError(() => listCustomerDebits(actor('company_viewer'), 't', COMPANY_A, CONTACT_ID), 403, 'INSUFFICIENT_ROLE');
    return 'viewer barrado';
  });

  await runTest('4. Isolamento: outra empresa, sem login, uuid ruim e membro inativo', async () => {
    await expectTenantError(() => listCustomerDebits(actor('company_admin', COMPANY_B), 't', COMPANY_A, CONTACT_ID), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => listCustomerDebits(null as any, 't', COMPANY_A, CONTACT_ID), 401, 'UNAUTHENTICATED');
    await expectTenantError(() => listCustomerDebits(actor('company_admin'), 't', 'nao-e-uuid', CONTACT_ID), 400, 'INVALID_UUID');
    await expectTenantError(() => listCustomerDebits(actor('company_agent'), 't', COMPANY_A, 'nao-e-uuid'), 400, 'INVALID_UUID');
    const inactive: TenantActor = { ...actor('company_admin'), memberships: [{ companyId: COMPANY_A, role: 'company_admin', isActive: false }] };
    await expectTenantError(() => listCustomerDebits(inactive, 't', COMPANY_A, CONTACT_ID), 403, 'TENANT_ACCESS_DENIED');
    return 'barrados antes de qualquer acesso ao banco';
  });

  await runTest('5. Consulta: só leitura, filtra por empresa, cliente, receita e previsto', () => {
    const repo = read('server/tenantRepository.ts');
    const start = repo.indexOf('export async function listCustomerDebits');
    assert.ok(start > 0, 'função existe');
    const body = repo.slice(start, repo.indexOf('async function assertOpenCashRegister', start));
    for (const part of ["eq('company_id', scope.companyId)", "eq('contact_id', validCustomerId)", "eq('kind', 'income')", "eq('status', 'planned')"]) {
      assert.ok(body.includes(part), `falta ${part}`);
    }
    assert.equal(/\.(insert|update|delete|upsert)\(/.test(body), false, 'sem escrita');
    const server = read('server.ts');
    assert.ok(server.includes("/api/companies/:companyId/customers/:customerId/debits"));
    return 'filtros de escopo presentes e nenhuma escrita';
  });

  await runTest('6. Tela: aba só para quem lê o Financeiro e só nas verticais com Débitos', () => {
    const panel = read('src/components/customers/CustomerDetailPanel.tsx');
    assert.ok(panel.includes('canSeeDebits') && panel.includes("'company_admin'") && panel.includes("'company_agent'"));
    assert.ok(panel.includes("abasFicha.includes('debitos')") && panel.includes("temModulo(vertical, 'financeiro')"));
    const tab = read('src/components/customers/CustomerDebits.tsx');
    assert.ok(tab.includes('Nenhum débito em aberto'), 'estado vazio, nunca número inventado');
    assert.equal(/Dados de exemplo|mock|Math\.random/i.test(tab), false);
    for (const v of Object.values(verticals)) assert.ok(v.abasFicha.includes('debitos'), `${v.id}: Débitos presente`);
    assert.ok(read('package.json').includes('"test:debits"'));
    return 'regra de acesso, estado vazio, sem exemplo e script test:debits';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes de Débitos passaram.');
}

main();
