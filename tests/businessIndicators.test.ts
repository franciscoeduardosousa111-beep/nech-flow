import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ageBandCounts,
  ageOn,
  attendancePercent,
  averageTicketCents,
  categoryKey,
  dailySeries,
  expensesByCategory,
  lastMonths,
  overduePercent,
  percentChange,
  summarizeDueInMonth,
  summarizeMonths,
  summarizeOpenIncome,
  type PaidRow,
} from '../src/lib/businessIndicators';
import { getBusinessIndicators } from '../server/businessIndicatorsRepository';
import { TenantAccessError } from '../server/tenantRepository';
import { TenantActor } from '../src/types';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.
// Todo caminho que chegaria ao banco é barrado antes (escopo ou validação).
// Todos os dados abaixo são inventados.

const COMPANY_A = '11111111-1111-4111-8111-111111111111';
const COMPANY_B = '22222222-2222-4222-8222-222222222222';

function actor(role: 'company_admin' | 'company_agent' | 'company_viewer', companyId = COMPANY_A): TenantActor {
  return {
    userId: '33333333-3333-4333-8333-333333333333',
    globalRole: 'standard_user',
    memberships: [{ companyId, role, isActive: true }],
  };
}

function paid(partial: Partial<PaidRow>): PaidRow {
  return { kind: 'income', amount_cents: 1000, paid_at: '2026-11-10', category: null, ...partial };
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
  await runTest('1. Seis meses terminando no escolhido, com virada de ano', () => {
    assert.deepEqual(lastMonths('2026-11-15'), [
      '2026-06-01',
      '2026-07-01',
      '2026-08-01',
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
    ]);
    assert.deepEqual(lastMonths('2027-02-01', 3), ['2026-12-01', '2027-01-01', '2027-02-01']);
    return 'ordem do mais antigo ao mais novo e virada de ano';
  });

  await runTest('2. Receitas, despesas e recebimentos por mês (centavos, só pagos)', () => {
    const months = lastMonths('2026-11-01', 3);
    const points = summarizeMonths(
      [
        paid({ amount_cents: 1050, paid_at: '2026-11-02' }),
        paid({ amount_cents: 2000, paid_at: '2026-11-30' }),
        paid({ kind: 'expense', amount_cents: 700, paid_at: '2026-10-31' }),
        paid({ amount_cents: 999, paid_at: '2026-08-31' }), // fora da janela
      ],
      months
    );
    assert.equal(points.length, 3);
    assert.deepEqual(points[2], { month: '2026-11-01', incomeCents: 3050, expenseCents: 0, incomeCount: 2 });
    assert.deepEqual(points[1], { month: '2026-10-01', incomeCents: 0, expenseCents: 700, incomeCount: 0 });
    assert.deepEqual(points[0], { month: '2026-09-01', incomeCents: 0, expenseCents: 0, incomeCount: 0 });
    return 'mês vazio dá zero e o que está fora da janela não entra';
  });

  await runTest('3. Ticket médio e variação: sem base não inventa número', () => {
    assert.equal(averageTicketCents({ incomeCents: 3050, incomeCount: 2 }), 1525);
    assert.equal(averageTicketCents({ incomeCents: 1000, incomeCount: 3 }), 333);
    assert.equal(averageTicketCents({ incomeCents: 0, incomeCount: 0 }), null);
    assert.equal(percentChange(1500, 1000), 50);
    assert.equal(percentChange(500, 1000), -50);
    assert.equal(percentChange(500, 0), null);
    return 'arredonda sem decimal e devolve null sem base de comparação';
  });

  await runTest('4. Movimentação diária cobre todos os dias do mês', () => {
    const days = dailySeries(
      [
        paid({ amount_cents: 500, paid_at: '2026-11-01' }),
        paid({ kind: 'expense', amount_cents: 200, paid_at: '2026-11-30' }),
        paid({ amount_cents: 900, paid_at: '2026-10-31' }),
      ],
      '2026-11-01'
    );
    assert.equal(days.length, 30);
    assert.equal(days[0].incomeCents, 500);
    assert.equal(days[29].expenseCents, 200);
    assert.equal(dailySeries([], '2028-02-01').length, 29, 'ano bissexto');
    assert.equal(days.reduce((s, d) => s + d.incomeCents, 0), 500, 'outro mês não entra');
    return '30 dias em novembro, 29 em fev/2028, outro mês fora';
  });

  await runTest('5. Categorias: junta variações, "Outras" e "Sem categoria"', () => {
    assert.equal(categoryKey('  Alimentação '), categoryKey('alimentacao'));
    assert.equal(categoryKey(null), '');
    const rows: PaidRow[] = [
      paid({ kind: 'expense', amount_cents: 300, category: 'Alimentação' }),
      paid({ kind: 'expense', amount_cents: 200, category: 'alimentacao' }),
      paid({ kind: 'expense', amount_cents: 400, category: 'Aluguel' }),
      paid({ kind: 'expense', amount_cents: 50, category: 'A' }),
      paid({ kind: 'expense', amount_cents: 40, category: 'B' }),
      paid({ kind: 'expense', amount_cents: 30, category: 'C' }),
      paid({ kind: 'expense', amount_cents: 20, category: 'D' }),
      paid({ kind: 'expense', amount_cents: 10, category: 'E' }),
      paid({ kind: 'expense', amount_cents: 600, category: null }),
      paid({ kind: 'expense', amount_cents: 99, category: 'Fora', paid_at: '2026-10-10' }),
      paid({ kind: 'income', amount_cents: 9999, category: 'Receita' }),
    ];
    const slices = expensesByCategory(rows, '2026-11-01', 5);
    assert.deepEqual(
      slices.map((s) => [s.label, s.cents, s.kind]),
      [
        ['Alimentação', 500, 'named'],
        ['Aluguel', 400, 'named'],
        ['A', 50, 'named'],
        ['B', 40, 'named'],
        ['C', 30, 'named'],
        ['Outras', 30, 'others'],
        ['Sem categoria', 600, 'none'],
      ]
    );
    assert.deepEqual(expensesByCategory([], '2026-11-01'), []);
    return 'acento e caixa juntam; receita e outro mês ficam de fora';
  });

  await runTest('6. Em aberto e vencido: vence hoje não é vencido', () => {
    const open = summarizeOpenIncome(
      [
        { amount_cents: 1050, due_date: '2026-11-28' },
        { amount_cents: 2000, due_date: '2026-11-29' },
        { amount_cents: 500, due_date: '2026-12-10' },
      ],
      '2026-11-29'
    );
    assert.deepEqual(open, { openCents: 3550, openCount: 3, overdueCents: 1050, overdueCount: 1 });
    assert.deepEqual(summarizeOpenIncome([], '2026-11-29'), { openCents: 0, openCount: 0, overdueCents: 0, overdueCount: 0 });
    return 'limite no dia de hoje e lista vazia dá zero';
  });

  await runTest('7. Inadimplência do mês: cancelada fora, pago nunca está em atraso', () => {
    const r = summarizeDueInMonth(
      [
        { status: 'paid', amount_cents: 6000, due_date: '2026-11-05' },
        { status: 'planned', amount_cents: 2000, due_date: '2026-11-10' }, // vencida
        { status: 'planned', amount_cents: 2000, due_date: '2026-11-30' }, // ainda no prazo
        { status: 'cancelled', amount_cents: 9000, due_date: '2026-11-03' },
        { status: 'planned', amount_cents: 7000, due_date: '2026-10-03' }, // outro mês
      ],
      '2026-11-01',
      '2026-11-29'
    );
    assert.deepEqual(r, { totalCents: 10000, overdueCents: 2000 });
    assert.equal(overduePercent(10000, 2000), 20);
    assert.equal(overduePercent(0, 0), null);
    return '20% de 100,00 e sem receita no mês devolve null';
  });

  await runTest('8. Comparecimento: realizados ÷ encerrados; sem encerrado não inventa %', () => {
    assert.equal(attendancePercent({ completed: 86, noShow: 8, cancelled: 6, awaiting: 3 }), 86);
    assert.equal(attendancePercent({ completed: 1, noShow: 1, cancelled: 1, awaiting: 0 }), 33);
    assert.equal(attendancePercent({ completed: 0, noShow: 0, cancelled: 0, awaiting: 5 }), null);
    return 'aguardando baixa não entra na conta';
  });

  await runTest('9. Idade: aniversário, data impossível e "Não informado"', () => {
    assert.equal(ageOn('2000-11-29', '2026-11-29'), 26, 'faz anos hoje');
    assert.equal(ageOn('2000-11-30', '2026-11-29'), 25, 'faz anos amanhã');
    assert.equal(ageOn('2027-01-01', '2026-11-29'), null, 'nascimento no futuro');
    assert.equal(ageOn('lixo', '2026-11-29'), null);
    const bands = ageBandCounts(
      ['2015-01-01', '2005-06-01', '2000-11-29', '1990-01-01', '1980-01-01', '1950-01-01', null, '2099-01-01'],
      '2026-11-29'
    );
    assert.deepEqual(
      bands.map((b) => [b.label, b.count]),
      [
        ['Até 17', 1],
        ['18–24', 1],
        ['25–34', 1],
        ['35–44', 1],
        ['45–54', 1],
        ['55+', 1],
        ['Não informado', 2],
      ]
    );
    assert.equal(bands.reduce((s, b) => s + b.count, 0), 8, 'ninguém some');
    return 'faixas fechadas e soma igual ao total de clientes';
  });

  await runTest('10. Acesso: visualizador barrado; outra empresa, sem login, uuid ruim e mês inválido', async () => {
    await expectTenantError(() => getBusinessIndicators(actor('company_viewer'), 't', COMPANY_A), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => getBusinessIndicators(actor('company_admin', COMPANY_B), 't', COMPANY_A), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => getBusinessIndicators(null as any, 't', COMPANY_A), 401, 'UNAUTHENTICATED');
    await expectTenantError(() => getBusinessIndicators(actor('company_admin'), 't', 'nao-e-uuid'), 400, 'INVALID_UUID');
    const inactive: TenantActor = { ...actor('company_admin'), memberships: [{ companyId: COMPANY_A, role: 'company_admin', isActive: false }] };
    await expectTenantError(() => getBusinessIndicators(inactive, 't', COMPANY_A), 403, 'TENANT_ACCESS_DENIED');
    return 'barrados antes de qualquer acesso ao banco';
  });

  await runTest('11. Código: só leitura, rota registrada antes da genérica, sem exemplo na tela real', () => {
    const repo = read('server/businessIndicatorsRepository.ts');
    assert.equal(/\.(insert|update|upsert|delete)\(/.test(repo), false, 'repositório só lê');
    assert.ok(repo.includes("['company_admin', 'company_agent']"));
    const server = read('server.ts');
    const business = server.indexOf("'/api/companies/:companyId/indicators/business'");
    const generic = server.indexOf("'/api/companies/:companyId/indicators'");
    assert.ok(business > 0 && generic > 0 && business < generic);
    const screen = read('src/components/dashboard/BusinessIndicators.tsx');
    assert.equal(/Dados de exemplo|mock|Math\.random/i.test(screen), false);
    assert.ok(screen.includes('role="alert"'), 'erro aparece e some o gráfico');
    const panel = read('src/components/CompanyDashboardPanel.tsx');
    assert.ok(panel.includes('<BusinessIndicators') && panel.includes('!isReadOnlyRole'));
    assert.ok(read('package.json').includes('"test:indicators"'));
    return 'leitura, ordem das rotas, sem exemplo, visualizador sem o bloco e script test:indicators';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes dos Indicadores do negócio passaram.');
}

main();
