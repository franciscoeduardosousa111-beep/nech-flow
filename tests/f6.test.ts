import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FINANCIAL_CREATE_FIELDS,
  FINANCIAL_LIMITS,
  FINANCIAL_PATCH_FIELDS,
  PAYMENT_METHODS,
  parseAmountCents,
  parseDateOnly,
  parseFinancialListQuery,
  validateFinancialCreate,
  validateFinancialPatch,
} from '../server/financialEntries';
import {
  TenantAccessError,
  createFinancialEntry,
  listFinancialEntries,
  updateFinancialEntry,
} from '../server/tenantRepository';
import {
  PAYMENT_METHOD_LABEL,
  centsToInput,
  formatBRL,
  formatMonthLabel,
  monthBounds,
  parseMoneyToCents,
  referenceDate,
  shiftMonth,
  summarizeByMethod,
  summarizeEntries,
} from '../src/lib/financeFormat';
import { FinancialEntry, TenantActor } from '../src/types';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.
// Todo caminho que chegaria ao banco é barrado antes (escopo ou validação).
// Todos os dados abaixo são inventados.

const COMPANY_A = '11111111-1111-4111-8111-111111111111';
const COMPANY_B = '22222222-2222-4222-8222-222222222222';
const CONTACT_ID = '55555555-5555-4555-8555-555555555555';
const ENTRY_ID = '77777777-7777-4777-8777-777777777777';

function actor(role: 'company_admin' | 'company_agent' | 'company_viewer', companyId = COMPANY_A): TenantActor {
  return {
    userId: '33333333-3333-4333-8333-333333333333',
    globalRole: 'standard_user',
    memberships: [{ companyId, role, isActive: true }],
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
  assert.fail(`esperava erro ${status}, mas não houve erro`);
}

function read(rel: string) {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

const VALID = { kind: 'income', description: 'Consulta de teste', amount_cents: 15000, due_date: '2026-12-10' };

function entry(over: Partial<FinancialEntry> = {}): FinancialEntry {
  return {
    id: ENTRY_ID,
    kind: 'income',
    description: 'Lançamento de teste',
    amount_cents: 1000,
    due_date: '2026-12-10',
    paid_at: null,
    status: 'planned',
    payment_method: null,
    category: null,
    contact_id: null,
    customer: null,
    notes: null,
    cash_register_id: null,
    created_at: '2026-11-29T00:00:00.000Z',
    updated_at: '2026-11-29T00:00:00.000Z',
    ...over,
  };
}

async function main() {
  await runTest('1. Data de calendário: só AAAA-MM-DD real, entre 2000 e 2100', () => {
    assert.equal(parseDateOnly('2026-12-10'), '2026-12-10');
    assert.equal(parseDateOnly('2028-02-29'), '2028-02-29');
    for (const bad of ['2026-02-30', '2027-02-29', '2026-13-01', '10/12/2026', '2026-12-10T00:00:00Z', '', 'hoje', '1999-12-31', '2101-01-01', 20261210, null]) {
      assert.equal(parseDateOnly(bad as unknown), null, `deveria recusar ${String(bad)}`);
    }
    return 'datas impossíveis, com hora ou fora do intervalo são recusadas';
  });

  await runTest('2. Valor: só centavos inteiros entre 1 e R$ 100 milhões', () => {
    assert.equal(parseAmountCents(1), 1);
    assert.equal(parseAmountCents(10_000_000_000), 10_000_000_000);
    for (const bad of [0, -1, 10.5, 0.1, 10_000_000_001, NaN, Infinity, '1000', null, undefined, 2 ** 60]) {
      assert.equal(parseAmountCents(bad as unknown), null, `deveria recusar ${String(bad)}`);
    }
    return 'zero, negativo, decimal, texto e valores gigantes recusados';
  });

  await runTest('3. Criação: campos obrigatórios, status padrão e campos proibidos', () => {
    const ok = validateFinancialCreate(VALID);
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.update.status, 'planned');
      assert.equal(ok.update.paid_at, null);
      assert.equal(ok.update.amount_cents, 15000);
    }
    for (const missing of ['kind', 'description', 'amount_cents', 'due_date']) {
      const body: any = { ...VALID };
      delete body[missing];
      assert.equal(validateFinancialCreate(body).ok, false, `sem ${missing} deveria falhar`);
    }
    assert.equal(validateFinancialCreate({ ...VALID, kind: 'transfer' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, amount_cents: '150,00' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, amount_cents: 150.5 }).ok, false);
    for (const forbidden of ['company_id', 'companyId', 'id', 'created_by', 'hack']) {
      const r = validateFinancialCreate({ ...VALID, [forbidden]: 'x' });
      assert.equal(r.ok, false, `${forbidden} deveria ser recusado`);
    }
    assert.equal(validateFinancialCreate('texto').ok, false);
    assert.equal(validateFinancialCreate([]).ok, false);
    assert.equal(validateFinancialCreate(null).ok, false);
    return 'obrigatórios, status padrão planned, campos fora da lista recusados';
  });

  await runTest('4. Texto: limites, caracteres de controle e HTML', () => {
    assert.equal(validateFinancialCreate({ ...VALID, description: 'a'.repeat(121) }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, description: 'a'.repeat(120) }).ok, true);
    assert.equal(validateFinancialCreate({ ...VALID, description: '   ' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, description: '<b>x</b>' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, description: 'linha\u0000nula' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, category: 'c'.repeat(61) }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, notes: 'n'.repeat(501) }).ok, false);
    const longOk = validateFinancialCreate({ ...VALID, notes: 'n'.repeat(500) });
    assert.equal(longOk.ok, true);
    const spaced = validateFinancialCreate({ ...VALID, description: '  Muitos    espaços  ' });
    assert.equal(spaced.ok && spaced.update.description, 'Muitos espaços');
    const empty = validateFinancialCreate({ ...VALID, category: '', notes: null });
    assert.ok(empty.ok && empty.update.category === null && empty.update.notes === null);
    return 'descrição 120, categoria 60, observação 500; HTML e controle recusados';
  });

  await runTest('5. Meio de pagamento: só a lista permitida', () => {
    for (const m of PAYMENT_METHODS) {
      assert.equal(validateFinancialCreate({ ...VALID, payment_method: m }).ok, true, m);
      assert.ok(PAYMENT_METHOD_LABEL[m], `rótulo em português para ${m}`);
    }
    assert.equal(validateFinancialCreate({ ...VALID, payment_method: 'bitcoin' }).ok, false);
    const none = validateFinancialCreate({ ...VALID, payment_method: '' });
    assert.ok(none.ok && none.update.payment_method === null);
    return `${PAYMENT_METHODS.length} meios aceitos, todos com rótulo`;
  });

  await runTest('6. Pagamento: "pago" exige data; outros status não têm data', () => {
    const paid = validateFinancialCreate({ ...VALID, status: 'paid', paid_at: '2026-12-10' });
    assert.ok(paid.ok && paid.update.paid_at === '2026-12-10');
    assert.equal(validateFinancialCreate({ ...VALID, status: 'paid' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, status: 'planned', paid_at: '2026-12-10' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, paid_at: '2026-12-10' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, status: 'cancelled', paid_at: '2026-12-10' }).ok, false);
    assert.equal(validateFinancialCreate({ ...VALID, status: 'quitado' }).ok, false);
    const reopen = validateFinancialPatch({ status: 'planned' });
    assert.ok(reopen.ok && reopen.update.paid_at === null, 'voltar para previsto limpa a data');
    const cancel = validateFinancialPatch({ status: 'cancelled' });
    assert.ok(cancel.ok && cancel.update.paid_at === null);
    assert.equal(validateFinancialPatch({ status: 'paid' }).ok, false);
    return 'paid exige paid_at; planned e cancelled zeram a data';
  });

  await runTest('7. PATCH: ao menos um campo; tipo e cliente não mudam', () => {
    assert.equal(validateFinancialPatch({}).ok, false);
    assert.equal(validateFinancialPatch({ kind: 'expense' }).ok, false);
    assert.equal(validateFinancialPatch({ contact_id: CONTACT_ID }).ok, false);
    assert.equal(validateFinancialPatch({ company_id: COMPANY_B }).ok, false);
    const r = validateFinancialPatch({ amount_cents: 2000, description: 'Corrigido' });
    assert.ok(r.ok && r.update.amount_cents === 2000 && !('kind' in r.update));
    assert.equal(validateFinancialPatch({ amount_cents: 0 }).ok, false);
    assert.ok(!(FINANCIAL_PATCH_FIELDS as readonly string[]).includes('kind'));
    assert.ok(!(FINANCIAL_PATCH_FIELDS as readonly string[]).includes('contact_id'));
    assert.ok((FINANCIAL_CREATE_FIELDS as readonly string[]).includes('contact_id'));
    return 'PATCH sem kind e sem contact_id';
  });

  await runTest('8. Cliente na criação: UUID válido ou vazio', () => {
    const ok = validateFinancialCreate({ ...VALID, contact_id: CONTACT_ID });
    assert.ok(ok.ok && ok.update.contact_id === CONTACT_ID);
    const none = validateFinancialCreate({ ...VALID, contact_id: null });
    assert.ok(none.ok && none.update.contact_id === null);
    assert.equal(validateFinancialCreate({ ...VALID, contact_id: 'abc' }).ok, false);
    return 'contact_id validado como UUID';
  });

  await runTest('9. Listagem: período obrigatório, até 366 dias, filtros válidos', () => {
    const ok = parseFinancialListQuery({ from: '2026-11-01', to: '2026-11-30' });
    assert.ok(ok.ok && ok.query.kind === 'all' && ok.query.status === 'all');
    assert.equal(parseFinancialListQuery({}).ok, false);
    assert.equal(parseFinancialListQuery(undefined).ok, false);
    assert.equal(parseFinancialListQuery({ from: '2026-11-30', to: '2026-11-01' }).ok, false);
    // 366 dias contando os dois extremos passa; 367 não.
    assert.equal(parseFinancialListQuery({ from: '2026-01-01', to: '2027-01-01' }).ok, true);
    assert.equal(parseFinancialListQuery({ from: '2026-01-01', to: '2027-01-02' }).ok, false);
    assert.equal(parseFinancialListQuery({ from: '2026-11-01', to: '2026-11-30', kind: 'x' }).ok, false);
    assert.equal(parseFinancialListQuery({ from: '2026-11-01', to: '2026-11-30', status: 'x' }).ok, false);
    const f = parseFinancialListQuery({ from: '2026-11-01', to: '2026-11-30', kind: 'expense', status: 'paid' });
    assert.ok(f.ok && f.query.kind === 'expense' && f.query.status === 'paid');
    // texto estranho nas datas não pode chegar ao filtro do banco
    assert.equal(parseFinancialListQuery({ from: "2026-11-01,status.eq.paid", to: '2026-11-30' }).ok, false);
    assert.equal(FINANCIAL_LIMITS.maxRangeDays, 366);
    return 'datas estritas (sem injeção no filtro), 366 dias, filtros conferidos';
  });

  await runTest('10. Dinheiro digitado vira centavos sem ponto flutuante', () => {
    const cases: Array<[string, number | null]> = [
      ['10', 1000],
      ['10,5', 1050],
      ['10,50', 1050],
      ['1.234,56', 123456],
      ['1234,56', 123456],
      ['R$ 150,00', 15000],
      ['10.50', 1050],
      ['1.234', 123400],
      ['0,01', 1],
      ['0,1', 10],
      ['19,99', 1999],
      ['0', null],
      ['0,00', null],
      ['-5', null],
      ['10,555', null],
      ['1,2,3', null],
      ['abc', null],
      ['', null],
      ['1e3', null],
      ['100000000,01', null],
    ];
    for (const [input, expected] of cases) {
      assert.equal(parseMoneyToCents(input), expected, `"${input}"`);
    }
    return `${cases.length} entradas conferidas`;
  });

  await runTest('11. Formatação em reais e ida e volta com centavos', () => {
    assert.equal(formatBRL(123456).replace(/\s/g, ' '), 'R$ 1.234,56');
    assert.equal(formatBRL(5).replace(/\s/g, ' '), 'R$ 0,05');
    assert.equal(centsToInput(1050), '10,50');
    assert.equal(centsToInput(5), '0,05');
    for (const c of [1, 99, 100, 1999, 123456, 10_000_000_000]) {
      assert.equal(parseMoneyToCents(centsToInput(c)), c, `ida e volta de ${c}`);
    }
    return 'R$ 1.234,56, R$ 0,05 e ida e volta exata';
  });

  await runTest('12. Totais: somas exatas em centavos e cancelados fora', () => {
    const items = [
      entry({ id: 'a', kind: 'income', status: 'paid', paid_at: '2026-12-01', amount_cents: 10 }),
      entry({ id: 'b', kind: 'income', status: 'paid', paid_at: '2026-12-02', amount_cents: 20 }),
      entry({ id: 'c', kind: 'expense', status: 'paid', paid_at: '2026-12-02', amount_cents: 5 }),
      entry({ id: 'd', kind: 'income', status: 'planned', amount_cents: 700 }),
      entry({ id: 'e', kind: 'expense', status: 'planned', amount_cents: 300 }),
      entry({ id: 'f', kind: 'income', status: 'cancelled', amount_cents: 99999 }),
      entry({ id: 'g', kind: 'expense', status: 'cancelled', amount_cents: 88888 }),
    ];
    const t = summarizeEntries(items);
    assert.equal(t.incomePaid, 30, '10 + 20 centavos = 30 exato (sem 0,30000000000000004)');
    assert.equal(t.expensePaid, 5);
    assert.equal(t.balancePaid, 25);
    assert.equal(t.incomePlanned, 700);
    assert.equal(t.expensePlanned, 300);
    const empty = summarizeEntries([]);
    assert.deepEqual(empty, { incomePaid: 0, expensePaid: 0, balancePaid: 0, incomePlanned: 0, expensePlanned: 0 });
    return 'cancelados ignorados, saldo = receitas pagas − despesas pagas';
  });

  await runTest('13. Transações por meio de pagamento: só pagos, linhas batem com o total', () => {
    const items = [
      entry({ id: 'a', kind: 'income', status: 'paid', paid_at: '2026-12-01', amount_cents: 10000, payment_method: 'pix' }),
      entry({ id: 'b', kind: 'expense', status: 'paid', paid_at: '2026-12-01', amount_cents: 2500, payment_method: 'pix' }),
      entry({ id: 'c', kind: 'income', status: 'paid', paid_at: '2026-12-02', amount_cents: 4000, payment_method: 'cash' }),
      entry({ id: 'd', kind: 'expense', status: 'paid', paid_at: '2026-12-03', amount_cents: 700, payment_method: null }),
      entry({ id: 'e', kind: 'income', status: 'planned', amount_cents: 9999, payment_method: 'pix' }),
      entry({ id: 'f', kind: 'income', status: 'cancelled', amount_cents: 9999, payment_method: 'cash' }),
    ];
    const { rows, total } = summarizeByMethod(items);
    assert.deepEqual(rows.map((r) => r.method), ['pix', 'cash', null], 'ordem fixa, sem meio por último');
    assert.deepEqual(rows[0], { method: 'pix', income: 10000, expense: 2500, balance: 7500 });
    assert.equal(total.income, 14000);
    assert.equal(total.expense, 3200);
    assert.equal(total.balance, 10800);
    assert.equal(total.income - total.expense, total.balance, 'receitas − despesas = saldo');
    assert.equal(rows.reduce((s, r) => s + r.balance, 0), total.balance, 'soma das linhas = saldo');
    assert.equal(summarizeByMethod([]).rows.length, 0);
    const paidOnly = summarizeEntries(items);
    assert.equal(paidOnly.balancePaid, total.balance, 'conferência bate com o saldo do painel');
    return 'saldo das linhas = saldo total = saldo do painel';
  });

  await runTest('14. Datas de referência e navegação por mês', () => {
    assert.equal(referenceDate(entry({ status: 'paid', paid_at: '2026-12-15', due_date: '2026-12-01' })), '2026-12-15');
    assert.equal(referenceDate(entry({ status: 'planned', due_date: '2026-12-01' })), '2026-12-01');
    assert.equal(referenceDate(entry({ status: 'cancelled', due_date: '2026-12-01' })), '2026-12-01');
    assert.deepEqual(monthBounds('2026-11-29'), { from: '2026-11-01', to: '2026-11-30' });
    assert.deepEqual(monthBounds('2028-02-10'), { from: '2028-02-01', to: '2028-02-29' });
    assert.deepEqual(monthBounds('2027-02-10'), { from: '2027-02-01', to: '2027-02-28' });
    assert.equal(shiftMonth('2026-12-01', 1), '2027-01-01');
    assert.equal(shiftMonth('2027-01-01', -1), '2026-12-01');
    assert.equal(formatMonthLabel('2026-11-15'), 'novembro de 2026');
    return 'pago no dia do pagamento, mês bissexto e virada de ano';
  });

  await runTest('15. Escopo: visualizador não enxerga dinheiro (403)', async () => {
    await expectTenantError(() => listFinancialEntries(actor('company_viewer'), 't', COMPANY_A, { from: '2026-11-01', to: '2026-11-30' }), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => createFinancialEntry(actor('company_viewer'), 't', COMPANY_A, VALID), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => updateFinancialEntry(actor('company_viewer'), 't', COMPANY_A, ENTRY_ID, { status: 'cancelled' }), 403, 'INSUFFICIENT_ROLE');
    return 'viewer barrado em listar, criar e atualizar';
  });

  await runTest('16. Escopo: atendente lê, mas não escreve', async () => {
    await expectTenantError(() => createFinancialEntry(actor('company_agent'), 't', COMPANY_A, VALID), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => updateFinancialEntry(actor('company_agent'), 't', COMPANY_A, ENTRY_ID, { status: 'cancelled' }), 403, 'INSUFFICIENT_ROLE');
    // Passou do escopo: o erro vem da validação, antes de qualquer acesso ao banco.
    await expectTenantError(() => listFinancialEntries(actor('company_agent'), 't', COMPANY_A, {}), 400, 'INVALID_RANGE');
    return 'agent: escrita 403; leitura passa do escopo (400 de validação, sem banco)';
  });

  await runTest('17. Escopo: administrador escreve; entrada inválida para antes do banco', async () => {
    await expectTenantError(() => createFinancialEntry(actor('company_admin'), 't', COMPANY_A, { ...VALID, amount_cents: 0 }), 400, 'INVALID_AMOUNT');
    await expectTenantError(() => createFinancialEntry(actor('company_admin'), 't', COMPANY_A, { ...VALID, company_id: COMPANY_B }), 400, 'UNKNOWN_FIELD');
    await expectTenantError(() => updateFinancialEntry(actor('company_admin'), 't', COMPANY_A, ENTRY_ID, {}), 400, 'EMPTY_PATCH');
    await expectTenantError(() => updateFinancialEntry(actor('company_admin'), 't', COMPANY_A, 'nao-e-uuid', { status: 'cancelled' }), 400, 'INVALID_UUID');
    await expectTenantError(() => updateFinancialEntry(actor('company_admin'), 't', COMPANY_A, ENTRY_ID, { status: 'paid' }), 400, 'PAID_AT_REQUIRED');
    return 'valor zero, company_id no corpo, PATCH vazio, id inválido e pago sem data recusados';
  });

  await runTest('18. Isolamento: outra empresa e sem login', async () => {
    await expectTenantError(() => listFinancialEntries(actor('company_admin', COMPANY_B), 't', COMPANY_A, { from: '2026-11-01', to: '2026-11-30' }), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => createFinancialEntry(actor('company_admin', COMPANY_B), 't', COMPANY_A, VALID), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => listFinancialEntries(null as any, 't', COMPANY_A, {}), 401, 'UNAUTHENTICATED');
    await expectTenantError(() => listFinancialEntries(actor('company_admin'), 't', 'nao-e-uuid', {}), 400, 'INVALID_UUID');
    const inactive: TenantActor = { ...actor('company_admin'), memberships: [{ companyId: COMPANY_A, role: 'company_admin', isActive: false }] };
    await expectTenantError(() => listFinancialEntries(inactive, 't', COMPANY_A, {}), 403, 'TENANT_ACCESS_DENIED');
    return 'membro de outra empresa, sem login, uuid ruim e membro inativo barrados';
  });

  await runTest('19. Migração 015: tabela, restrições e RLS (leitura sem viewer)', () => {
    const sql = read('supabase/migrations/015_f6_financial_entries.sql');
    const norm = sql.replace(/\s+/g, ' ');
    assert.ok(norm.includes('CREATE TABLE IF NOT EXISTS public.financial_entries'));
    assert.ok(norm.includes('amount_cents BIGINT NOT NULL'), 'valor em centavos inteiros');
    assert.equal(/amount\w*\s+(NUMERIC|DECIMAL|FLOAT|REAL|DOUBLE)/i.test(sql), false, 'nunca decimal para dinheiro');
    assert.ok(norm.includes('amount_cents > 0'));
    assert.ok(norm.includes("kind IN ('income', 'expense')"));
    assert.ok(norm.includes("status IN ('planned', 'paid', 'cancelled')"));
    assert.ok(norm.includes("status = 'paid' AND paid_at IS NOT NULL"));
    assert.ok(norm.includes('FOREIGN KEY (contact_id, company_id) REFERENCES public.contacts(id, company_id)'));
    assert.ok(norm.includes('ENABLE ROW LEVEL SECURITY') && norm.includes('FORCE ROW LEVEL SECURITY'));
    const select = /CREATE POLICY financial_entries_select[\s\S]*?;/.exec(sql)?.[0] ?? '';
    assert.ok(select.includes("'company_admin'") && select.includes("'company_agent'"));
    assert.equal(select.includes('company_viewer') || select.includes('is_company_member'), false, 'viewer não lê');
    for (const cmd of ['insert', 'update', 'delete']) {
      const p = new RegExp(`CREATE POLICY financial_entries_${cmd}[\\s\\S]*?;`).exec(sql)?.[0] ?? '';
      assert.ok(p.includes("ARRAY['company_admin']") && !p.includes('company_agent'), `${cmd}: só administrador`);
    }
    assert.ok(norm.includes('REVOKE ALL ON TABLE public.financial_entries FROM anon, authenticated'));
    assert.ok(!/GRANT[^;]*TO[^;]*\banon\b/i.test(sql.replace(/FROM anon, authenticated/g, '')), 'anon sem acesso');
    assert.equal(/\bROLLBACK\s*;/i.test(sql), false);
    return 'centavos em BIGINT, restrições, RLS forçado, leitura admin+agent, escrita só admin';
  });

  await runTest('20. Migração 015: LGPD limpa o texto financeiro e mantém a função da 013', () => {
    const sql013 = read('supabase/migrations/013_f3_appointments.sql');
    const sql = read('supabase/migrations/015_f6_financial_entries.sql');
    const fn = (s: string) => /CREATE OR REPLACE FUNCTION public\.anonymize_contact_lgpd[\s\S]*?\$\$;/.exec(s)?.[0] ?? '';
    const f013 = fn(sql013).replace(/\s+/g, ' ');
    const f015 = fn(sql).replace(/\s+/g, ' ');
    assert.ok(f013.length > 200 && f015.length > f013.length);
    // Tudo que a 013 fazia continua; a 015 só acrescenta o UPDATE do financeiro.
    const extra = /UPDATE public\.financial_entries[\s\S]*?;/.exec(fn(sql))?.[0].replace(/\s+/g, ' ') ?? '';
    assert.ok(extra.includes("description = '[Descrição removida conforme LGPD]'") && extra.includes('notes = NULL'));
    assert.equal(f015.replace(extra, '').replace(/\s+/g, ' ').replace(/ ?-- [^-]*?(?=UPDATE|INSERT)/g, '').length > 0, true);
    for (const piece of ['UPDATE public.contacts', 'UPDATE public.leads', 'UPDATE public.appointments', 'INSERT INTO public.lgpd_erasure_logs', 'has_company_role(p_company_id, ARRAY[\'company_admin\'])']) {
      assert.ok(f015.includes(piece), `função deve manter: ${piece}`);
    }
    assert.ok(!extra.includes('amount_cents'), 'valores e datas ficam');
    return 'valores e datas ficam; descrição e observações são apagadas; resto da função igual à 013';
  });

  await runTest('21. Verificação 015 existe, é só leitura e a lista do phase10 foi atualizada', () => {
    const v = read('supabase/verification/015_f6_financial_entries_verification.sql');
    assert.equal(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE)\b/i.test(v.replace(/--[^\n]*/g, '')), false, 'conferência só lê');
    assert.ok(v.includes('pg_policies') && v.includes('relforcerowsecurity') && v.includes('role_table_grants'));
    assert.equal(fs.existsSync(path.join(process.cwd(), 'supabase/migrations/015_conferencia.sql')), false, 'conferência não fica em migrations/');
    const p10 = read('tests/phase10.test.ts');
    assert.ok(p10.includes("'015_f6_financial_entries.sql'") && p10.includes("'015_f6_financial_entries_verification.sql'"));
    return 'verificação só com SELECT; phase10 lista a migração e a verificação';
  });

  await runTest('22. Rotas do servidor: login, mesma origem e limite de escrita', () => {
    const server = read('server.ts');
    const grab = (re: RegExp) => re.exec(server)?.[0] ?? '';
    const get = grab(/app\.get\('\/api\/companies\/:companyId\/financial-entries'[^\n]*/);
    const post = grab(/app\.post\('\/api\/companies\/:companyId\/financial-entries'[^\n]*/);
    const patch = grab(/app\.patch\('\/api\/companies\/:companyId\/financial-entries\/:entryId'[^\n]*/);
    for (const [label, line] of [['GET', get], ['POST', post], ['PATCH', patch]] as const) {
      assert.ok(line.includes('requireAuth') && line.includes('sameOriginTestGuard'), `${label} com requireAuth e sameOriginTestGuard`);
    }
    assert.ok(post.includes('configRateLimiter') && patch.includes('configRateLimiter'));
    assert.equal(/app\.delete\('\/api\/companies\/:companyId\/financial-entries/.test(server), false, 'sem rota de exclusão');
    return 'GET, POST e PATCH protegidos; sem DELETE (lançamento errado vira cancelado)';
  });

  await runTest('23. Repositório: sem log de valores, sem company_id do corpo, sem dinheiro decimal', () => {
    const repo = read('server/tenantRepository.ts');
    const finStart = repo.indexOf('// F6: financeiro');
    const finEnd = repo.indexOf('// F6 (fatia 2)');
    const fin = repo.slice(finStart, finEnd > finStart ? finEnd : undefined);
    assert.ok(fin.includes("assertCompanyScope(actor, companyId, ['company_admin', 'company_agent'])"));
    assert.equal((fin.match(/assertCompanyScope\(actor, companyId, \['company_admin'\]\)/g) || []).length, 2, 'criar e atualizar: só administrador');
    assert.equal(/\.eq\('company_id', scope\.companyId\)/.test(fin), true);
    assert.equal(/details:\s*\{[^}]*(description|amount|notes)/.test(fin), false, 'logs sem descrição, valor ou observação');
    assert.equal(/\.delete\(\)/.test(fin), false, 'sem exclusão');
    for (const rel of ['server/financialEntries.ts', 'src/lib/financeFormat.ts', 'src/components/finance/FinancePanel.tsx', 'src/components/finance/EntryForm.tsx']) {
      const src = read(rel);
      assert.equal(/parseFloat|toFixed\(|Number\.parseFloat/.test(src), false, `${rel} não usa ponto flutuante para dinheiro`);
      assert.equal(/VITE_/.test(src), false);
      assert.equal(/setInterval|cron/i.test(src), false);
    }
    return 'escopo certo, filtro por company_id, logs sem dados, sem float, sem relógio';
  });

  await runTest('24. Tela: rota, menu só para quem lê, estados e textos', () => {
    assert.ok(fs.existsSync(path.join(process.cwd(), 'src/routes/financeiro.tsx')));
    assert.ok(read('src/routeTree.gen.ts').includes("'/financeiro'"));
    assert.ok(read('src/app/tabRoutes.ts').includes("financeiro: '/financeiro'"));
    assert.ok(read('src/app/SessionProvider.tsx').includes("'financeiro'"));

    // --- Menu de EMPRESA REAL: Financeiro e Estoque só com workspace autenticado e papel de leitura ---
    const layout = read('src/app/AppLayout.tsx');
    // Extrai a definição de canReadFinance (usada por buildNav) e prova que ela exige login + papéis certos.
    const cfStart = layout.indexOf('const canReadFinance');
    assert.ok(cfStart > -1, 'AppLayout define canReadFinance');
    const cfEnd = layout.indexOf(');', cfStart);
    assert.ok(cfEnd > cfStart, 'bloco de canReadFinance encontrado');
    const canReadFinanceBlock = layout.slice(cfStart, cfEnd);
    assert.ok(canReadFinanceBlock.includes('isAuthenticatedWorkspace'), 'canReadFinance exige isAuthenticatedWorkspace (empresa real, não demo)');
    assert.ok(canReadFinanceBlock.includes("'company_admin'"), 'canReadFinance inclui company_admin');
    assert.ok(canReadFinanceBlock.includes("'company_agent'"), 'canReadFinance inclui company_agent');
    assert.ok(canReadFinanceBlock.includes("'superadmin_nech'"), 'canReadFinance inclui superadmin_nech');
    assert.equal(canReadFinanceBlock.includes('company_viewer'), false, 'company_viewer NÃO entra em canReadFinance');
    // Visualizador não aparece em nenhum item do menu.
    assert.equal(layout.includes("'company_viewer'"), false, 'visualizador não vê o item de menu');
    // Os itens de menu de Financeiro e Estoque (empresa real) são condicionados a canReadFinance.
    assert.ok(
      /temModulo\(verticalData, 'financeiro'\) && \(canReadFinance \|\| showFinanceiroDemo\)/.test(layout),
      'item Financeiro do menu exige canReadFinance (empresa real) ou o modo demo'
    );
    assert.ok(
      /temModulo\(verticalData, 'financeiro'\) && \(canReadFinance \|\| showEstoqueDemo\)/.test(layout),
      'item Estoque do menu exige canReadFinance (empresa real) ou o modo demo'
    );

    // --- Telas e estados ---
    const panel = read('src/components/finance/FinancePanel.tsx');
    assert.ok(panel.includes('modo demonstração') && panel.includes('não tem acesso ao financeiro'));
    assert.ok(panel.includes('Fluxo de caixa') && panel.includes('Transações'));
    const transactions = read('src/components/finance/TransactionsTab.tsx');
    const cashFlow = read('src/components/finance/CashFlowTable.tsx');
    assert.ok(cashFlow.includes('Nenhum lançamento neste mês'), 'estado vazio, nunca número inventado');

    // --- Regra "nada de dado de exemplo / mock": proibição absoluta de mock e Math.random (conteúdo cru) ---
    assert.equal(/mock|Math\.random/i.test(panel), false, 'FinancePanel não usa mock nem Math.random');
    assert.equal(/mock|Math\.random/i.test(transactions), false, 'TransactionsTab não usa mock nem Math.random');
    // "Dados de exemplo" (capitalizado) só é proibido no caminho de empresa real (TransactionsTab e CashFlowTable).
    assert.equal(/Dados de exemplo/i.test(transactions), false, 'TransactionsTab (empresa real) sem "Dados de exemplo"');
    assert.equal(/Dados de exemplo/i.test(cashFlow), false, 'CashFlowTable (empresa real) sem "Dados de exemplo"');
    // Em FinancePanel, os rótulos "de exemplo" só podem existir DENTRO do ramo condicionado a isDemoDiagnostico.
    assert.ok(panel.includes('if (isDemoDiagnostico)'), 'FinancePanel tem ramo isDemoDiagnostico');
    // O ramo demo começa no comentário que o antecede e termina antes do comentário do fluxo real ("// O \"hoje\"").
    const demoStart = panel.indexOf('// Modo demo pós-diagnóstico');
    assert.ok(demoStart > -1, 'FinancePanel tem o comentário de início do ramo demo');
    const demoEnd = panel.indexOf('// O "hoje"', demoStart);
    assert.ok(demoEnd > demoStart, 'fim do ramo demo de FinancePanel encontrado');
    let exIdx = panel.indexOf('de exemplo');
    let exCount = 0;
    while (exIdx > -1) {
      assert.ok(
        exIdx > demoStart && exIdx < demoEnd,
        `rótulo "de exemplo" (offset ${exIdx}) só pode aparecer dentro do ramo isDemoDiagnostico de FinancePanel`
      );
      exCount += 1;
      exIdx = panel.indexOf('de exemplo', exIdx + 1);
    }
    assert.ok(exCount > 0, 'modo demo usa rótulos "de exemplo" dentro do ramo isDemoDiagnostico');

    assert.ok(read('package.json').includes('"test:f6"'));
    return 'rota /financeiro, menu empresa real exige isAuthenticatedWorkspace + admin/agent/superadmin (sem viewer), estado vazio, mock/Math.random proibidos, exemplo só no ramo demo, script test:f6';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes da F6 passaram.');
}

main();
