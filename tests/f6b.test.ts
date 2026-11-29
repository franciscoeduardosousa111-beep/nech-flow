import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CASH_DB_ERRORS,
  CASH_LIMITS,
  parseCashListQuery,
  parseCents,
  validateCashClose,
  validateCashMovement,
  validateCashOpen,
} from '../server/cashRegisters';
import { FINANCIAL_CREATE_FIELDS, FINANCIAL_PATCH_FIELDS, validateFinancialCreate, validateFinancialPatch } from '../server/financialEntries';
import {
  TenantAccessError,
  addCashMovement,
  closeCashRegister,
  getCashRegister,
  listCashRegisters,
  openCashRegister,
} from '../server/tenantRepository';
import { describeCashDifference, formatBRL, parseMoneyAllowZero, parseMoneyToCents } from '../src/lib/financeFormat';
import { TenantActor } from '../src/types';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.
// Todo caminho que chegaria ao banco é barrado antes (escopo ou validação).
// Todos os dados abaixo são inventados.

const COMPANY_A = '11111111-1111-4111-8111-111111111111';
const COMPANY_B = '22222222-2222-4222-8222-222222222222';
const REGISTER_ID = '88888888-8888-4888-8888-888888888888';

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

const PAID_CASH = {
  kind: 'income',
  description: 'Consulta de teste',
  amount_cents: 15000,
  due_date: '2026-12-10',
  status: 'paid',
  paid_at: '2026-12-10',
  payment_method: 'cash',
};

async function main() {
  await runTest('1. Abertura: conta de 1 a 60, saldo inicial em centavos (zero vale)', () => {
    const ok = validateCashOpen({ account: '  Caixa   da recepção ', initial_cents: 0 });
    assert.ok(ok.ok && ok.value.account === 'Caixa da recepção' && ok.value.initial_cents === 0);
    const withMoney = validateCashOpen({ account: 'Caixa', initial_cents: 10000 });
    assert.ok(withMoney.ok && withMoney.value.initial_cents === 10000);
    assert.equal(validateCashOpen({ account: 'a'.repeat(60), initial_cents: 0 }).ok, true);
    for (const bad of [
      { account: 'a'.repeat(61), initial_cents: 0 },
      { account: '   ', initial_cents: 0 },
      { initial_cents: 0 },
      { account: '<b>Caixa</b>', initial_cents: 0 },
      { account: 'Caixa\u0007', initial_cents: 0 },
      { account: 'Caixa', initial_cents: -1 },
      { account: 'Caixa', initial_cents: 10.5 },
      { account: 'Caixa', initial_cents: '100' },
      { account: 'Caixa' },
      { account: 'Caixa', initial_cents: CASH_LIMITS.amountMaxCents + 1 },
    ]) {
      assert.equal(validateCashOpen(bad).ok, false, JSON.stringify(bad));
    }
    assert.equal(validateCashOpen(null).ok, false);
    assert.equal(validateCashOpen([]).ok, false);
    return 'conta e saldo inicial validados; decimal, texto, negativo e HTML recusados';
  });

  await runTest('2. Campos proibidos: company_id, id e valor do sistema nunca vêm do navegador', () => {
    const a = validateCashOpen({ account: 'Caixa', initial_cents: 0, company_id: COMPANY_B });
    assert.ok(a.ok === false && a.code === 'UNKNOWN_FIELD');
    const b = validateCashOpen({ account: 'Caixa', initial_cents: 0, status: 'closed' });
    assert.ok(b.ok === false && b.code === 'UNKNOWN_FIELD');
    const c = validateCashClose({ counted_cents: 1000, system_cents: 5000 });
    assert.ok(c.ok === false && c.code === 'UNKNOWN_FIELD', 'valor do sistema não pode ser enviado');
    const d = validateCashClose({ counted_cents: 1000, difference_cents: 0 });
    assert.ok(d.ok === false && d.code === 'UNKNOWN_FIELD');
    const e = validateCashMovement({ kind: 'withdrawal', amount_cents: 100, reason: 'x', id: REGISTER_ID });
    assert.ok(e.ok === false && e.code === 'UNKNOWN_FIELD');
    return 'company_id, id, status e valor do sistema recusados';
  });

  await runTest('3. Aporte e retirada: tipo, centavos maiores que zero e motivo de 1 a 150', () => {
    const ok = validateCashMovement({ kind: 'contribution', amount_cents: 5000, reason: ' troco  do dia ' });
    assert.ok(ok.ok && ok.value.kind === 'contribution' && ok.value.reason === 'troco do dia');
    assert.equal(validateCashMovement({ kind: 'withdrawal', amount_cents: 1, reason: 'a'.repeat(150) }).ok, true);
    for (const bad of [
      { kind: 'transfer', amount_cents: 100, reason: 'x' },
      { amount_cents: 100, reason: 'x' },
      { kind: 'withdrawal', amount_cents: 0, reason: 'x' },
      { kind: 'withdrawal', amount_cents: -5, reason: 'x' },
      { kind: 'withdrawal', amount_cents: 10.5, reason: 'x' },
      { kind: 'withdrawal', amount_cents: '100', reason: 'x' },
      { kind: 'withdrawal', amount_cents: 100, reason: '' },
      { kind: 'withdrawal', amount_cents: 100, reason: '   ' },
      { kind: 'withdrawal', amount_cents: 100, reason: 'a'.repeat(151) },
      { kind: 'withdrawal', amount_cents: 100, reason: '<script>' },
      { kind: 'withdrawal', amount_cents: 100 },
    ]) {
      assert.equal(validateCashMovement(bad).ok, false, JSON.stringify(bad));
    }
    return 'zero, negativo, decimal, motivo vazio ou comprido e HTML recusados';
  });

  await runTest('4. Fechamento: só o valor contado, em centavos, zero permitido', () => {
    const ok = validateCashClose({ counted_cents: 25000 });
    assert.ok(ok.ok && ok.value.counted_cents === 25000);
    const zero = validateCashClose({ counted_cents: 0 });
    assert.ok(zero.ok && zero.value.counted_cents === 0);
    for (const bad of [{}, { counted_cents: -1 }, { counted_cents: 1.5 }, { counted_cents: '100' }, { counted_cents: null }]) {
      assert.equal(validateCashClose(bad).ok, false, JSON.stringify(bad));
    }
    assert.equal(parseCents(2 ** 60, 0), null);
    assert.equal(parseCents(Number.NaN, 0), null);
    return 'contado validado; o valor do sistema só existe no banco';
  });

  await runTest('5. Listagem: situação open, closed ou all', () => {
    const none = parseCashListQuery(undefined);
    assert.ok(none.ok && none.query.status === 'all');
    const open = parseCashListQuery({ status: 'open' });
    assert.ok(open.ok && open.query.status === 'open');
    const closed = parseCashListQuery({ status: ['closed'] });
    assert.ok(closed.ok && closed.query.status === 'closed');
    assert.equal(parseCashListQuery({ status: 'x' }).ok, false);
    assert.equal(parseCashListQuery({ status: "open' OR 1=1" }).ok, false);
    return 'filtro estrito';
  });

  await runTest('6. Lançamento: cash_register_id só com pago + dinheiro', () => {
    assert.ok((FINANCIAL_CREATE_FIELDS as readonly string[]).includes('cash_register_id'));
    assert.ok((FINANCIAL_PATCH_FIELDS as readonly string[]).includes('cash_register_id'));

    const ok = validateFinancialCreate({ ...PAID_CASH, cash_register_id: REGISTER_ID });
    assert.ok(ok.ok && ok.update.cash_register_id === REGISTER_ID);
    const none = validateFinancialCreate({ ...PAID_CASH, cash_register_id: null });
    assert.ok(none.ok && none.update.cash_register_id === null);

    // Sem estar pago, sem ser dinheiro ou sem informar um dos dois: recusado na criação.
    const planned = validateFinancialCreate({ ...PAID_CASH, status: 'planned', paid_at: null, cash_register_id: REGISTER_ID });
    assert.ok(planned.ok === false && planned.code === 'CASH_REQUIRES_PAID_CASH');
    const pix = validateFinancialCreate({ ...PAID_CASH, payment_method: 'pix', cash_register_id: REGISTER_ID });
    assert.ok(pix.ok === false && pix.code === 'CASH_REQUIRES_PAID_CASH');
    const noMethod = validateFinancialCreate({
      kind: 'income', description: 'x', amount_cents: 100, due_date: '2026-12-10', status: 'paid', paid_at: '2026-12-10',
      cash_register_id: REGISTER_ID,
    });
    assert.ok(noMethod.ok === false && noMethod.code === 'CASH_REQUIRES_PAID_CASH');

    // PATCH: o que não foi enviado é conferido pelo repositório; o que foi enviado errado já cai aqui.
    assert.equal(validateFinancialPatch({ cash_register_id: REGISTER_ID }).ok, true);
    assert.equal(validateFinancialPatch({ cash_register_id: null }).ok, true);
    assert.equal(validateFinancialPatch({ status: 'cancelled', cash_register_id: REGISTER_ID }).ok, false);
    assert.equal(validateFinancialPatch({ payment_method: 'pix', cash_register_id: REGISTER_ID }).ok, false);
    assert.equal(validateFinancialPatch({ cash_register_id: 'abc' }).ok, false);
    return 'ligação só com pago em dinheiro; id de caixa validado como UUID';
  });

  await runTest('7. Dinheiro digitado: zero só onde faz sentido, sem ponto flutuante', () => {
    const cases: Array<[string, number | null]> = [
      ['0', 0],
      ['0,00', 0],
      ['R$ 0,00', 0],
      ['0.0', 0],
      ['100', 10000],
      ['250,50', 25050],
      ['1.234,56', 123456],
      ['-1', null],
      ['0,001', null],
      ['abc', null],
      ['', null],
      ['1e3', null],
    ];
    for (const [input, expected] of cases) {
      assert.equal(parseMoneyAllowZero(input), expected, `"${input}"`);
    }
    assert.equal(parseMoneyToCents('0'), null, 'o parser de lançamento continua recusando zero');
    return `${cases.length} entradas conferidas`;
  });

  await runTest('8. Quebra de caixa: conferido, falta e sobra', () => {
    assert.deepEqual(describeCashDifference(0), { tone: 'ok', label: 'Conferido' });
    const short = describeCashDifference(-1550);
    assert.equal(short.tone, 'short');
    assert.equal(short.label, `Falta · ${formatBRL(1550)}`);
    const over = describeCashDifference(2000);
    assert.equal(over.tone, 'over');
    assert.equal(over.label, `Sobra · ${formatBRL(2000)}`);
    return '0 = Conferido; negativo = Falta; positivo = Sobra';
  });

  await runTest('9. Erros de regra do banco têm mensagem em português e status certo', () => {
    for (const code of ['NF001', 'NF002', 'NF003', 'NF004', 'NF005', 'NF006', 'NF007']) {
      const rule = CASH_DB_ERRORS[code];
      assert.ok(rule && rule.message.length > 10 && rule.status >= 400, code);
    }
    assert.equal(CASH_DB_ERRORS.NF001.status, 409);
    assert.equal(CASH_DB_ERRORS.NF003.status, 409);
    assert.equal(CASH_DB_ERRORS.NF004.status, 409);
    assert.equal(CASH_DB_ERRORS.NF005.status, 404);
    const mig = read('supabase/migrations/016_f6_cash_registers.sql');
    for (const code of Object.keys(CASH_DB_ERRORS)) {
      assert.ok(mig.includes(`ERRCODE = '${code}'`), `a migração levanta ${code}`);
    }
    return 'NF001 a NF007 mapeados e usados na migração';
  });

  await runTest('10. Escopo: visualizador não enxerga dinheiro (403)', async () => {
    const viewer = actor('company_viewer');
    await expectTenantError(() => listCashRegisters(viewer, 't', COMPANY_A, {}), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => getCashRegister(viewer, 't', COMPANY_A, REGISTER_ID), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => openCashRegister(viewer, 't', COMPANY_A, { account: 'Caixa', initial_cents: 0 }), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => addCashMovement(viewer, 't', COMPANY_A, REGISTER_ID, { kind: 'contribution', amount_cents: 100, reason: 'x' }), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => closeCashRegister(viewer, 't', COMPANY_A, REGISTER_ID, { counted_cents: 0 }), 403, 'INSUFFICIENT_ROLE');
    return 'viewer barrado em listar, consultar, abrir, movimentar e fechar';
  });

  await runTest('11. Escopo: atendente consulta, mas não opera o caixa', async () => {
    const agent = actor('company_agent');
    await expectTenantError(() => openCashRegister(agent, 't', COMPANY_A, { account: 'Caixa', initial_cents: 0 }), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => addCashMovement(agent, 't', COMPANY_A, REGISTER_ID, { kind: 'withdrawal', amount_cents: 100, reason: 'x' }), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => closeCashRegister(agent, 't', COMPANY_A, REGISTER_ID, { counted_cents: 0 }), 403, 'INSUFFICIENT_ROLE');
    // Passou do escopo: o erro vem da validação, antes de qualquer acesso ao banco.
    await expectTenantError(() => listCashRegisters(agent, 't', COMPANY_A, { status: 'x' }), 400, 'INVALID_STATUS');
    await expectTenantError(() => getCashRegister(agent, 't', COMPANY_A, 'nao-e-uuid'), 400, 'INVALID_UUID');
    return 'agent: escrita 403; leitura passa do escopo (400 de validação, sem banco)';
  });

  await runTest('12. Escopo: administrador opera; entrada inválida para antes do banco', async () => {
    const admin = actor('company_admin');
    await expectTenantError(() => openCashRegister(admin, 't', COMPANY_A, { account: '', initial_cents: 0 }), 400, 'INVALID_FIELD');
    await expectTenantError(() => openCashRegister(admin, 't', COMPANY_A, { account: 'Caixa', initial_cents: 10.5 }), 400, 'INVALID_AMOUNT');
    await expectTenantError(() => openCashRegister(admin, 't', COMPANY_A, { account: 'Caixa', initial_cents: 0, company_id: COMPANY_B }), 400, 'UNKNOWN_FIELD');
    await expectTenantError(() => addCashMovement(admin, 't', COMPANY_A, 'nao-e-uuid', { kind: 'contribution', amount_cents: 100, reason: 'x' }), 400, 'INVALID_UUID');
    await expectTenantError(() => addCashMovement(admin, 't', COMPANY_A, REGISTER_ID, { kind: 'withdrawal', amount_cents: 0, reason: 'x' }), 400, 'INVALID_AMOUNT');
    await expectTenantError(() => addCashMovement(admin, 't', COMPANY_A, REGISTER_ID, { kind: 'withdrawal', amount_cents: 100, reason: '' }), 400, 'INVALID_FIELD');
    await expectTenantError(() => closeCashRegister(admin, 't', COMPANY_A, REGISTER_ID, { counted_cents: -1 }), 400, 'INVALID_AMOUNT');
    await expectTenantError(() => closeCashRegister(admin, 't', COMPANY_A, REGISTER_ID, { counted_cents: 100, system_cents: 100 }), 400, 'UNKNOWN_FIELD');
    await expectTenantError(() => closeCashRegister(admin, 't', COMPANY_A, 'nao-e-uuid', { counted_cents: 100 }), 400, 'INVALID_UUID');
    return 'conta vazia, valor decimal, company_id, valor do sistema, id ruim e valor zero recusados';
  });

  await runTest('13. Isolamento: outra empresa, sem login, uuid ruim e membro inativo', async () => {
    await expectTenantError(() => listCashRegisters(actor('company_admin', COMPANY_B), 't', COMPANY_A, {}), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => getCashRegister(actor('company_admin', COMPANY_B), 't', COMPANY_A, REGISTER_ID), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => openCashRegister(actor('company_admin', COMPANY_B), 't', COMPANY_A, { account: 'Caixa', initial_cents: 0 }), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => closeCashRegister(actor('company_admin', COMPANY_B), 't', COMPANY_A, REGISTER_ID, { counted_cents: 0 }), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => listCashRegisters(null as any, 't', COMPANY_A, {}), 401, 'UNAUTHENTICATED');
    await expectTenantError(() => openCashRegister(null as any, 't', COMPANY_A, { account: 'Caixa', initial_cents: 0 }), 401, 'UNAUTHENTICATED');
    await expectTenantError(() => listCashRegisters(actor('company_admin'), 't', 'nao-e-uuid', {}), 400, 'INVALID_UUID');
    const inactive: TenantActor = { ...actor('company_admin'), memberships: [{ companyId: COMPANY_A, role: 'company_admin', isActive: false }] };
    await expectTenantError(() => listCashRegisters(inactive, 't', COMPANY_A, {}), 403, 'TENANT_ACCESS_DENIED');
    return 'membro de outra empresa, sem login, uuid ruim e membro inativo barrados';
  });

  await runTest('14. Migração 016: tabelas em centavos, checks de aberto/fechado e índice único parcial', () => {
    const sql = read('supabase/migrations/016_f6_cash_registers.sql');
    const norm = sql.replace(/\s+/g, ' ');
    assert.ok(norm.includes('CREATE TABLE IF NOT EXISTS public.cash_registers'));
    assert.ok(norm.includes('CREATE TABLE IF NOT EXISTS public.cash_movements'));
    for (const col of ['initial_cents BIGINT', 'counted_cents BIGINT', 'system_cents BIGINT', 'difference_cents BIGINT', 'amount_cents BIGINT NOT NULL']) {
      assert.ok(norm.includes(col), col);
    }
    assert.equal(/\w+_cents\s+(NUMERIC|DECIMAL|FLOAT|REAL|DOUBLE|INTEGER|INT)\b/i.test(sql), false, 'nunca decimal nem inteiro curto para dinheiro');
    assert.ok(norm.includes("status IN ('open', 'closed')"));
    assert.ok(norm.includes('initial_cents >= 0'));
    assert.ok(norm.includes('difference_cents = counted_cents - system_cents'), 'diferença = contado − sistema');
    assert.ok(norm.includes("(status = 'open' AND closed_at IS NULL AND counted_cents IS NULL AND system_cents IS NULL AND difference_cents IS NULL)"));
    assert.ok(norm.includes("status = 'closed' AND closed_at IS NOT NULL AND counted_cents IS NOT NULL AND system_cents IS NOT NULL AND difference_cents IS NOT NULL"));
    assert.ok(norm.includes('CREATE UNIQUE INDEX IF NOT EXISTS ux_cash_registers_open_account'));
    assert.ok(norm.includes('(company_id, lower(account)) WHERE status = \'open\''), 'um caixa aberto por conta');
    assert.ok(norm.includes('UNIQUE (id, company_id)'));
    assert.ok(norm.includes('FOREIGN KEY (cash_register_id, company_id) REFERENCES public.cash_registers(id, company_id)'));
    assert.ok(norm.includes("kind IN ('contribution', 'withdrawal')"));
    assert.ok(norm.includes('amount_cents > 0'));
    assert.ok(norm.includes('char_length(reason) BETWEEN 1 AND 150'));
    assert.ok(norm.includes('char_length(account) BETWEEN 1 AND 60'));
    assert.equal(/\bROLLBACK\s*;/i.test(sql), false);
    return 'centavos BIGINT, checks aberto/fechado, diferença contado − sistema, índice único parcial';
  });

  await runTest('15. Migração 016: RLS, permissões e movimentos somente de acréscimo', () => {
    const sql = read('supabase/migrations/016_f6_cash_registers.sql');
    const norm = sql.replace(/\s+/g, ' ');
    assert.ok(norm.includes('ALTER TABLE public.cash_registers ENABLE ROW LEVEL SECURITY'));
    assert.ok(norm.includes('ALTER TABLE public.cash_registers FORCE ROW LEVEL SECURITY'));
    assert.ok(norm.includes('ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY'));
    assert.ok(norm.includes('ALTER TABLE public.cash_movements FORCE ROW LEVEL SECURITY'));
    for (const policy of ['cash_registers_select', 'cash_movements_select']) {
      const p = new RegExp(`CREATE POLICY ${policy}[\\s\\S]*?;`).exec(sql)?.[0] ?? '';
      assert.ok(p.includes("'company_admin'") && p.includes("'company_agent'"), `${policy}: admin e atendente`);
      assert.equal(p.includes('company_viewer') || p.includes('is_company_member'), false, `${policy}: viewer não lê`);
    }
    for (const policy of ['cash_registers_insert', 'cash_registers_update', 'cash_movements_insert']) {
      const p = new RegExp(`CREATE POLICY ${policy}[\\s\\S]*?;`).exec(sql)?.[0] ?? '';
      assert.ok(p.includes("ARRAY['company_admin']") && !p.includes('company_agent'), `${policy}: só administrador`);
    }
    // Movimentos: sem UPDATE e sem DELETE (política ou permissão).
    assert.equal(/CREATE POLICY cash_movements_(update|delete)/.test(sql), false, 'movimento sem política de update/delete');
    assert.ok(norm.includes('GRANT SELECT, INSERT ON TABLE public.cash_movements TO authenticated, service_role'));
    assert.ok(norm.includes('GRANT SELECT, INSERT, UPDATE ON TABLE public.cash_registers TO authenticated, service_role'));
    assert.equal(/GRANT[^;]*\b(UPDATE|DELETE)\b[^;]*ON TABLE public\.cash_movements/i.test(sql), false);
    assert.equal(/GRANT[^;]*\bDELETE\b[^;]*ON TABLE public\.cash_registers/i.test(sql), false, 'caixa não se apaga');
    assert.ok(norm.includes('REVOKE ALL ON TABLE public.cash_registers FROM anon, authenticated'));
    assert.ok(norm.includes('REVOKE ALL ON TABLE public.cash_movements FROM anon, authenticated'));
    assert.ok(!/GRANT[^;]*TO[^;]*\banon\b/i.test(sql.replace(/FROM anon, authenticated/g, '')), 'anon sem acesso');
    return 'RLS forçado, leitura admin+agent, escrita só admin, movimento só com SELECT e INSERT, anon sem acesso';
  });

  await runTest('16. Migração 016: ligação ao lançamento e trigger de congelamento', () => {
    const sql = read('supabase/migrations/016_f6_cash_registers.sql');
    const norm = sql.replace(/\s+/g, ' ');
    assert.ok(norm.includes('ALTER TABLE public.financial_entries ADD COLUMN IF NOT EXISTS cash_register_id UUID'));
    assert.ok(norm.includes('financial_entries_cash_register_fk'));
    assert.ok(norm.includes("CHECK (cash_register_id IS NULL OR (status = 'paid' AND payment_method = 'cash'))"));
    assert.ok(norm.includes('CREATE INDEX IF NOT EXISTS idx_financial_entries_cash_register'));
    const guard = /CREATE OR REPLACE FUNCTION public\.financial_entries_cash_guard[\s\S]*?\$\$;/.exec(sql)?.[0] ?? '';
    assert.ok(guard.length > 200, 'trigger de lançamento existe');
    assert.ok(guard.includes('FOR SHARE'), 'trava o caixa para ler a situação');
    assert.ok(guard.includes("v_status = 'closed'") && guard.includes("v_status <> 'open'"));
    assert.ok(guard.includes("ERRCODE = 'NF004'") && guard.includes("ERRCODE = 'NF002'"));
    assert.ok(guard.includes("TG_OP = 'DELETE'"), 'lançamento de caixa fechado não se apaga');
    assert.ok(guard.includes("'description'") && guard.includes("'notes'"), 'só texto (LGPD) pode mudar em caixa fechado');
    assert.equal(/'amount_cents'|'payment_method'|'status'|'cash_register_id'/.test(
      /to_jsonb\(NEW\) - [^)]*\)/.exec(guard)?.[0] ?? ''), false, 'valor, meio, situação e ligação não ficam de fora do congelamento');
    assert.ok(norm.includes('CREATE TRIGGER trg_financial_entries_cash_guard BEFORE INSERT OR UPDATE OR DELETE ON public.financial_entries'));
    return 'coluna opcional, check pago+dinheiro, FK composta sem cascata, congelamento por trigger';
  });

  await runTest('17. Migração 016: funções com trava, saldo somando lançamentos em dinheiro ligados', () => {
    const sql = read('supabase/migrations/016_f6_cash_registers.sql');
    for (const fn of ['open_cash_register', 'add_cash_movement', 'close_cash_register', 'cash_register_balance']) {
      const body = new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fn}\\([\\s\\S]*?\\n\\$\\$;`).exec(sql)?.[0] ?? '';
      assert.ok(body.length > 100, `${fn} existe`);
      assert.ok(body.includes('SECURITY INVOKER'), `${fn} roda com as permissões de quem chama`);
      assert.ok(body.includes('SET search_path = public, auth'), `${fn} com search_path fixo`);
      assert.equal(/SECURITY DEFINER/.test(body), false, `${fn} não é SECURITY DEFINER`);
    }
    for (const fn of ['open_cash_register', 'add_cash_movement', 'close_cash_register']) {
      const body = new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fn}\\([\\s\\S]*?\\n\\$\\$;`).exec(sql)?.[0] ?? '';
      assert.ok(body.includes("has_company_role(p_company_id, ARRAY['company_admin'])"), `${fn}: só administrador`);
    }
    const close = /CREATE OR REPLACE FUNCTION public\.close_cash_register[\s\S]*?\n\$\$;/.exec(sql)?.[0] ?? '';
    assert.ok(close.includes('FOR UPDATE'), 'fechamento trava a linha do caixa');
    assert.ok(close.includes('v_system := public.cash_register_balance(p_register_id)'), 'valor do sistema calculado no banco');
    assert.ok(close.includes('difference_cents = p_counted_cents - v_system'));
    const moves = /CREATE OR REPLACE FUNCTION public\.cash_movements_guard[\s\S]*?\n\$\$;/.exec(sql)?.[0] ?? '';
    assert.ok(moves.includes('FOR UPDATE'), 'movimento trava a linha do caixa');
    assert.ok(moves.includes('NEW.amount_cents > v_balance') && moves.includes("ERRCODE = 'NF003'"), 'retirada acima do saldo recusada');
    const bal = /CREATE OR REPLACE FUNCTION public\.cash_register_balance[\s\S]*?\n\$\$;/.exec(sql)?.[0].replace(/\s+/g, ' ') ?? '';
    assert.ok(bal.includes("kind = 'contribution' THEN amount_cents ELSE -amount_cents"), 'aportes somam, retiradas subtraem');
    assert.ok(bal.includes("kind = 'income' THEN amount_cents ELSE -amount_cents"), 'receitas somam, despesas subtraem');
    assert.ok(bal.includes("status = 'paid' AND payment_method = 'cash'"), 'só lançamentos pagos em dinheiro');
    assert.ok(bal.includes('cash_register_id = p_register_id'), 'só os ligados ao caixa');
    const regGuard = /CREATE OR REPLACE FUNCTION public\.cash_registers_guard[\s\S]*?\n\$\$;/.exec(sql)?.[0] ?? '';
    assert.ok(regGuard.includes('NEW.system_cents IS DISTINCT FROM v_balance'), 'o banco recusa valor do sistema que não confere');
    assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.close_cash_register(UUID, UUID, BIGINT) FROM PUBLIC'));
    assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.close_cash_register(UUID, UUID, BIGINT) TO authenticated'));
    return 'funções SECURITY INVOKER, só admin, linha travada, saldo inclui lançamentos em dinheiro ligados';
  });

  await runTest('18. Verificação 016 é só leitura e a lista do phase10 foi atualizada', () => {
    const v = read('supabase/verification/016_f6_cash_registers_verification.sql');
    assert.equal(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE)\b/i.test(v.replace(/--[^\n]*/g, '')), false, 'conferência só lê');
    for (const piece of ['pg_policies', 'relforcerowsecurity', 'role_table_grants', 'pg_trigger', 'pg_proc', 'ux_cash_registers_open_account', 'cash_register_id']) {
      assert.ok(v.includes(piece), piece);
    }
    assert.equal(fs.existsSync(path.join(process.cwd(), 'supabase/migrations/016_conferencia.sql')), false);
    assert.equal(
      fs.readdirSync(path.join(process.cwd(), 'supabase/migrations')).some((f) => f.includes('verification')),
      false,
      'verificação não fica em migrations/'
    );
    const p10 = read('tests/phase10.test.ts');
    assert.ok(p10.includes("'016_f6_cash_registers.sql'") && p10.includes("'016_f6_cash_registers_verification.sql'"));
    return 'verificação só com SELECT; phase10 lista a migração e a verificação';
  });

  await runTest('19. Rotas do servidor: login, mesma origem, limite de escrita e sem DELETE', () => {
    const server = read('server.ts');
    const grab = (re: RegExp) => re.exec(server)?.[0] ?? '';
    const routes: Array<[string, string, boolean]> = [
      ['GET lista', grab(/app\.get\('\/api\/companies\/:companyId\/cash-registers'[^\n]*/), false],
      ['GET detalhe', grab(/app\.get\('\/api\/companies\/:companyId\/cash-registers\/:registerId'[^\n]*/), false],
      ['POST abrir', grab(/app\.post\('\/api\/companies\/:companyId\/cash-registers'[^\n]*/), true],
      ['POST movimento', grab(/app\.post\('\/api\/companies\/:companyId\/cash-registers\/:registerId\/movements'[^\n]*/), true],
      ['POST fechar', grab(/app\.post\('\/api\/companies\/:companyId\/cash-registers\/:registerId\/close'[^\n]*/), true],
    ];
    for (const [label, line, writes] of routes) {
      assert.ok(line.length > 0, `${label} existe`);
      assert.ok(line.includes('requireAuth') && line.includes('sameOriginTestGuard'), `${label} com requireAuth e sameOriginTestGuard`);
      if (writes) assert.ok(line.includes('configRateLimiter'), `${label} com limitador`);
    }
    assert.equal(/app\.(delete|put|patch)\('\/api\/companies\/:companyId\/cash-registers/.test(server), false, 'caixa sem DELETE, PUT nem PATCH');
    return '5 rotas protegidas; sem DELETE, PUT nem PATCH';
  });

  await runTest('20. Repositório: escopo, rpc no banco, logs sem valores, sem company_id do corpo', () => {
    const repo = read('server/tenantRepository.ts');
    const cash = repo.slice(repo.indexOf('// F6 (fatia 2)'));
    assert.ok(cash.length > 500);
    assert.equal((cash.match(/assertCompanyScope\(actor, companyId, \['company_admin', 'company_agent'\]\)/g) || []).length, 2, 'listar e consultar: admin e atendente');
    assert.equal((cash.match(/assertCompanyScope\(actor, companyId, \['company_admin'\]\)/g) || []).length, 3, 'abrir, movimentar e fechar: só administrador');
    for (const rpc of ['open_cash_register', 'add_cash_movement', 'close_cash_register', 'cash_register_balance']) {
      assert.ok(cash.includes(`rpc('${rpc}'`), `usa a função ${rpc}`);
    }
    assert.equal(/\.eq\('company_id', (scope\.)?companyId\)/.test(cash), true, 'filtra por company_id');
    assert.equal(/system_cents|difference_cents/.test(cash.slice(cash.indexOf('export async function closeCashRegister'))), false, 'fechamento não envia valor do sistema');
    assert.equal(/details:\s*\{[^}]*(account|reason|amount|initial|counted|balance|name)/.test(cash), false, 'logs sem conta, motivo, valor ou nome');
    assert.equal(/\.delete\(\)/.test(cash), false, 'sem exclusão');
    assert.equal(/email/i.test(cash), false, 'e-mail não é exposto');
    assert.ok(cash.includes("select('id, full_name')"), 'só o nome, de quem aparece no caixa');
    // A guarda do lançamento trata o caixa fechado e zera a ligação ao cancelar ou trocar o meio.
    const upd = repo.slice(repo.indexOf('export async function updateFinancialEntry'), repo.indexOf('// F6 (fatia 2)'));
    assert.ok(upd.includes('CASH_DB_ERRORS.NF004'), 'caixa fechado devolve 409 claro');
    assert.ok(upd.includes('fields.cash_register_id = null'), 'cancelar ou trocar o meio tira do caixa aberto');
    assert.ok(read('server/tenantRepository.ts').includes('cash_register_id, created_at, updated_at'), 'cash_register_id nas colunas do lançamento');
    return 'escopo certo, funções do banco, logs sem dados, congelamento tratado no PATCH';
  });

  await runTest('21. Tela: aba, estados vazios, quebra de caixa e ligação no lançamento', () => {
    const panel = read('src/components/finance/FinancePanel.tsx');
    const iFlow = panel.indexOf("['flow', 'Fluxo de caixa']");
    const iCash = panel.indexOf("['cash', 'Fechamento de caixa']");
    const iTx = panel.indexOf("['transactions', 'Transações']");
    assert.ok(iFlow > 0 && iCash > iFlow && iTx > iCash, 'ordem: Fluxo de caixa | Fechamento de caixa | Transações');

    const tab = read('src/components/finance/CashRegisterTab.tsx');
    for (const text of ['Fechamento de caixa', 'caixas em aberto', 'Abrir caixa', 'Em aberto', 'Fechado', 'Nenhum caixa em aberto', 'Nenhum caixa fechado', 'Aberto por', 'Saldo inicial', 'Saldo atual', 'Ver caixa']) {
      assert.ok(tab.includes(text), `aba: ${text}`);
    }
    const drawer = read('src/components/finance/CashRegisterDrawer.tsx');
    for (const text of ['Aporte', 'Retirada', 'Realizar fechamento', 'Quebra de caixa', 'Valor do sistema', 'Valor contado', 'Confirmar fechamento', 'Fechado em', 'describeCashDifference']) {
      assert.ok(drawer.includes(text), `painel: ${text}`);
    }
    const form = read('src/components/finance/EntryForm.tsx');
    assert.ok(form.includes('Não entrou em nenhum caixa') && form.includes('Caixa'), 'campo Caixa no lançamento');
    assert.ok(form.includes("form.status === 'paid' && form.method === 'cash'"), 'campo só com pago + dinheiro');
    assert.ok(form.includes('openRegisters.length === 1'), 'um caixa aberto já vem escolhido');
    const table = read('src/components/finance/CashFlowTable.tsx');
    assert.ok(table.includes('Este lançamento faz parte de um caixa fechado. Para corrigir, registre um novo lançamento.'));
    assert.ok(panel.includes('openRegisters.length === 1') && panel.includes('openRegisters.length > 1'), 'botão ✓ liga sozinho com um caixa e pede escolha com vários');
    assert.ok(tab.includes('Dados de exemplo') === false && /mock|Math\.random/i.test(tab + drawer) === false, 'nada inventado');
    return 'aba na ordem certa, estados vazios, quebra de caixa, campo Caixa e nota de lançamento congelado';
  });

  await runTest('22. Front: sem ponto flutuante, sem relógio, sem VITE_ e API com o token', () => {
    for (const rel of [
      'server/cashRegisters.ts',
      'src/lib/financeFormat.ts',
      'src/components/finance/cashApi.ts',
      'src/components/finance/CashRegisterTab.tsx',
      'src/components/finance/CashRegisterDrawer.tsx',
      'src/components/finance/EntryForm.tsx',
      'src/components/finance/FinancePanel.tsx',
      'src/components/finance/CashFlowTable.tsx',
    ]) {
      const src = read(rel);
      assert.equal(/parseFloat|toFixed\(|Number\.parseFloat/.test(src), false, `${rel} não usa ponto flutuante para dinheiro`);
      assert.equal(/VITE_/.test(src), false, `${rel} sem VITE_`);
      assert.equal(/setInterval|cron/i.test(src), false, `${rel} sem relógio`);
    }
    const api = read('src/components/finance/cashApi.ts');
    assert.ok(api.includes('Authorization: `Bearer ${token}`'));
    assert.equal(/system_cents|difference_cents/.test(api), false, 'a API do navegador não envia valor do sistema');
    assert.ok(read('package.json').includes('"test:f6b"'));
    return 'sem float, sem relógio, sem VITE_; o navegador nunca envia o valor do sistema';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes da F6 (fatia 2, fechamento de caixa) passaram.');
}

main();
