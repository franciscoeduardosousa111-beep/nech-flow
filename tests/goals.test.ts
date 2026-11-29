import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  GOAL_DB_ERRORS,
  GOAL_LIMITS,
  GOAL_SET_FIELDS,
  parseGoalCents,
  parseGoalMonth,
  parseGoalQuery,
  validateGoalSet,
} from '../server/salesGoals';
import { describeGoalStatus } from '../src/lib/salesGoalFormat';
import { HELP_FAQS, HELP_TOPICS } from '../src/lib/helpContent';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.

function read(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}
/** SQL sem os comentários de linha, para as checagens olharem só o código. */
const code = (sql: string) => sql.replace(/--.*$/gm, '');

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

async function main() {
  await runTest('1. Meta: só mês e valor em centavos inteiros', () => {
    assert.deepEqual([...GOAL_SET_FIELDS], ['month', 'target_cents']);
    const ok = validateGoalSet({ month: '2026-11-01', target_cents: 2_000_000 });
    assert.ok(ok.ok && ok.value.month === '2026-11-01' && ok.value.target_cents === 2_000_000);
    for (const bad of [0, -1, 10.5, '2000', null, undefined, NaN, Infinity, GOAL_LIMITS.targetMaxCents + 1]) {
      assert.equal(validateGoalSet({ month: '2026-11-01', target_cents: bad }).ok, false, `valor ${String(bad)} recusado`);
    }
    assert.equal(validateGoalSet({ month: '2026-11-01', target_cents: GOAL_LIMITS.targetMaxCents }).ok, true);
    assert.equal(validateGoalSet({ month: '2026-11-01', target_cents: 1 }).ok, true);
    assert.equal(validateGoalSet({ month: '2026-11-01' }).ok, false);
    assert.equal(validateGoalSet({ target_cents: 100 }).ok, false);
    assert.equal(validateGoalSet(null).ok, false);
    assert.equal(validateGoalSet([]).ok, false);
    return 'decimal, texto, zero, negativo e acima do limite recusados; 1 e o máximo valem';
  });

  await runTest('2. Meta: mês sempre no dia 1 e data de calendário válida', () => {
    assert.equal(parseGoalMonth('2026-11-01'), '2026-11-01');
    for (const bad of ['2026-11-02', '2026-11-30', '2026-13-01', '2026-02-30', '2026-11', '', null, 20261101, '1999-12-01', '2101-01-01']) {
      assert.equal(parseGoalMonth(bad), null, `mês ${String(bad)} recusado`);
    }
    assert.equal(parseGoalCents(150), 150);
    assert.equal(parseGoalCents(1.5), null);
    return 'só AAAA-MM-01 entre 2000 e 2100';
  });

  await runTest('3. Meta: empresa, id e campos extras são recusados; consulta só aceita o mês', () => {
    for (const extra of ['company_id', 'companyId', 'id']) {
      const r = validateGoalSet({ month: '2026-11-01', target_cents: 100, [extra]: 'x' });
      assert.ok(r.ok === false && r.code === 'UNKNOWN_FIELD', `${extra} recusado`);
    }
    for (const extra of ['paid_cents', 'planned_cents', 'created_by', 'is_active']) {
      assert.equal(validateGoalSet({ month: '2026-11-01', target_cents: 100, [extra]: 1 }).ok, false, `${extra} recusado`);
    }
    assert.ok(parseGoalQuery({ month: '2026-11-01' }).ok);
    assert.equal(parseGoalQuery({}).ok, false);
    assert.equal(parseGoalQuery({ month: '2026-11-15' }).ok, false);
    assert.equal(parseGoalQuery({ month: '2026-11-01', company_id: 'x' }).ok, false);
    assert.equal(parseGoalQuery(undefined).ok, false);
    return 'o navegador não escolhe empresa, id nem o valor realizado';
  });

  await runTest('4. Cálculo da barra: falta, batida e passou, em centavos', () => {
    assert.equal(describeGoalStatus(null, 500), null);
    assert.equal(describeGoalStatus(0, 500), null);
    const zero = describeGoalStatus(200_000, 0)!;
    assert.deepEqual(
      [zero.percent, zero.barPercent, zero.remainingCents, zero.overCents, zero.reached],
      [0, 0, 200_000, 0, false]
    );
    const half = describeGoalStatus(200_000, 100_000)!;
    assert.deepEqual([half.percent, half.remainingCents, half.reached], [50, 100_000, false]);
    const almost = describeGoalStatus(200_000, 199_999)!;
    assert.deepEqual([almost.percent, almost.remainingCents, almost.reached], [99, 1, false]);
    const exact = describeGoalStatus(200_000, 200_000)!;
    assert.deepEqual([exact.percent, exact.remainingCents, exact.overCents, exact.reached], [100, 0, 0, true]);
    const over = describeGoalStatus(200_000, 250_000)!;
    assert.deepEqual([over.percent, over.barPercent, over.remainingCents, over.overCents, over.reached], [125, 100, 0, 50_000, true]);
    const negative = describeGoalStatus(200_000, -50)!;
    assert.equal(negative.percent, 0);
    const big = describeGoalStatus(GOAL_LIMITS.targetMaxCents, GOAL_LIMITS.targetMaxCents / 2)!;
    assert.equal(big.percent, 50);
    return '0%, 50%, 99% (falta 1 centavo), 100% e 125% (barra presa em 100)';
  });

  await runTest('5. Migração 018: tabela, mês no dia 1, valor em centavos e uma meta por mês', () => {
    const sql = code(read('supabase/migrations/018_f6_sales_goals.sql'));
    assert.ok(/CREATE TABLE IF NOT EXISTS public\.sales_goals/.test(sql));
    assert.ok(/target_cents BIGINT NOT NULL/.test(sql));
    assert.ok(/month DATE NOT NULL/.test(sql));
    assert.ok(/UNIQUE \(company_id, month\)/.test(sql));
    assert.ok(/EXTRACT\(DAY FROM month\) = 1/.test(sql));
    assert.ok(/target_cents BETWEEN 1 AND 10000000000/.test(sql));
    assert.ok(/REFERENCES public\.companies\(id\) ON DELETE CASCADE/.test(sql));
    assert.equal(/\bROLLBACK\s*;/i.test(sql), false);
    return 'centavos BIGINT, mês no dia 1, único por empresa e mês, limites no banco';
  });

  await runTest('6. Migração 018: RLS forçado, leitura admin+atendente, escrita só admin, sem exclusão', () => {
    const sql = code(read('supabase/migrations/018_f6_sales_goals.sql'));
    assert.ok(/ENABLE ROW LEVEL SECURITY/.test(sql) && /FORCE ROW LEVEL SECURITY/.test(sql));
    const select = /CREATE POLICY sales_goals_select[\s\S]*?;/.exec(sql)?.[0] ?? '';
    assert.ok(select.includes('company_admin') && select.includes('company_agent') && !select.includes('company_viewer'));
    for (const name of ['sales_goals_insert', 'sales_goals_update']) {
      const policy = new RegExp(`CREATE POLICY ${name}[\\s\\S]*?;`).exec(sql)?.[0] ?? '';
      assert.ok(policy.includes("ARRAY['company_admin']") && !policy.includes('company_agent'), `${name} só admin`);
    }
    assert.equal(/FOR DELETE/i.test(sql), false, 'sem política de DELETE');
    assert.ok(/REVOKE ALL ON TABLE public\.sales_goals FROM anon, authenticated/.test(sql));
    assert.ok(/GRANT SELECT, INSERT, UPDATE ON TABLE public\.sales_goals TO authenticated, service_role/.test(sql));
    assert.equal(/GRANT[^;]*DELETE[^;]*sales_goals/i.test(sql), false, 'sem GRANT de DELETE');
    return 'RLS ligado e forçado; admin escreve, admin e atendente leem; anon sem nada; sem DELETE';
  });

  await runTest('7. Migração 018: o realizado conta só receita paga do mês e não toca nas outras tabelas', () => {
    const sql = code(read('supabase/migrations/018_f6_sales_goals.sql'));
    const progress = /CREATE OR REPLACE FUNCTION public\.sales_goal_progress[\s\S]*?\$\$;/.exec(sql)?.[0] ?? '';
    assert.ok(progress.length > 0, 'função de progresso existe');
    assert.ok(progress.includes("e.kind = 'income'") && progress.includes("e.status = 'paid'"), 'receita paga');
    assert.ok(progress.includes('e.paid_at >= p_month') && progress.includes('e.paid_at < v_end'), 'pelo dia do pagamento');
    assert.ok(progress.includes("e.status = 'planned'") && progress.includes('e.due_date >= p_month'), 'previsto à parte, pelo vencimento');
    assert.equal(/cancelled/.test(progress), false, 'cancelado nunca entra');
    assert.ok(progress.includes("ARRAY['company_admin', 'company_agent']"), 'admin e atendente consultam');
    assert.equal(/INSERT INTO|UPDATE |DELETE FROM/i.test(progress), false, 'só leitura');
    for (const table of ['financial_entries', 'cash_registers', 'cash_movements']) {
      assert.equal(new RegExp(`(ALTER TABLE|INSERT INTO|UPDATE|DELETE FROM|TRUNCATE)\\s+public\\.${table}`, 'i').test(sql), false, `${table} intacta`);
    }
    return 'income + paid pelo paid_at; previsto à parte; cancelado fora; outras tabelas intactas';
  });

  await runTest('8. Migração 018: funções SECURITY INVOKER, definir só admin, nome e mês fixos', () => {
    const sql = code(read('supabase/migrations/018_f6_sales_goals.sql'));
    assert.equal(/SECURITY DEFINER/i.test(sql), false, 'nenhuma função definer');
    const setFn = /CREATE OR REPLACE FUNCTION public\.set_sales_goal[\s\S]*?\$\$;/.exec(sql)?.[0] ?? '';
    assert.ok(setFn.includes("ARRAY['company_admin']") && !setFn.includes('company_agent'), 'definir só admin');
    assert.ok(setFn.includes('ON CONFLICT (company_id, month)'), 'upsert por empresa e mês');
    assert.ok(/NF006/.test(setFn) && /NF007/.test(setFn));
    const guard = /CREATE OR REPLACE FUNCTION public\.sales_goals_guard[\s\S]*?\$\$;/.exec(sql)?.[0] ?? '';
    for (const col of ['company_id', 'month', 'created_by', 'created_at']) {
      assert.ok(guard.includes(`NEW.${col} IS DISTINCT FROM OLD.${col}`), `${col} não muda`);
    }
    assert.ok(/REVOKE ALL ON FUNCTION public\.set_sales_goal\(UUID, DATE, BIGINT\) FROM PUBLIC/.test(sql));
    assert.ok(/REVOKE ALL ON FUNCTION public\.sales_goal_progress\(UUID, DATE\) FROM PUBLIC/.test(sql));
    return 'sem definer; só admin define; empresa, mês e criador travados por trigger';
  });

  await runTest('9. Verificação 018 é só leitura', () => {
    const sql = code(read('supabase/verification/018_f6_sales_goals_verification.sql'));
    assert.equal(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|GRANT|REVOKE)\b/i.test(sql), false, 'só SELECT');
    assert.ok(/SELECT/i.test(sql));
    return 'apenas consultas SELECT';
  });

  await runTest('10. Erros do banco em português e com o status certo', () => {
    assert.equal(GOAL_DB_ERRORS.NF006.status, 403);
    assert.equal(GOAL_DB_ERRORS.NF007.status, 400);
    for (const rule of Object.values(GOAL_DB_ERRORS)) assert.ok(/[a-zà-ú]/i.test(rule.message) && rule.message.endsWith('.'));
    return 'NF006 = 403 (perfil) e NF007 = 400 (dados)';
  });

  await runTest('11. Repositório: escopo certo, rpc no banco, logs sem valores, sem exclusão', () => {
    const src = read('server/salesGoalsRepository.ts');
    const getFn = /export async function getSalesGoalProgress[\s\S]*?\n}\n/.exec(src)?.[0] ?? '';
    const setFn = /export async function setSalesGoal[\s\S]*?\n}\n/.exec(src)?.[0] ?? '';
    assert.ok(getFn.includes("['company_admin', 'company_agent']"), 'ler: admin e atendente');
    assert.ok(setFn.includes("['company_admin']") && !setFn.includes('company_agent'), 'definir: só admin');
    assert.ok(src.includes("rpc('sales_goal_progress'") && src.includes("rpc('set_sales_goal'"));
    assert.ok(src.includes('p_company_id: scope.companyId'), 'empresa vem do login');
    assert.equal(/body\.company_id|body\?\.company_id/.test(src), false, 'nunca a empresa do corpo');
    assert.equal(/\.delete\(/.test(src), false, 'sem exclusão');
    const details = /details:\s*\{[^}]*\}/.exec(src)?.[0] ?? '';
    assert.equal(/target_cents|paid_cents|amount/.test(details), false, 'log sem valores');
    return 'escopo admin+atendente (ler) e admin (definir); empresa do login; log sem valores';
  });

  await runTest('12. Rotas: GET e PUT protegidos, limite de requisições na escrita, nada mais', () => {
    const server = read('server.ts');
    const get = /app\.get\('\/api\/companies\/:companyId\/sales-goal'[^\n]*/.exec(server)?.[0] ?? '';
    const put = /app\.put\('\/api\/companies\/:companyId\/sales-goal'[^\n]*/.exec(server)?.[0] ?? '';
    assert.ok(get.includes('sameOriginTestGuard') && get.includes('requireAuth'));
    assert.ok(put.includes('sameOriginTestGuard') && put.includes('configRateLimiter') && put.includes('requireAuth'));
    assert.equal(/app\.(post|patch|delete)\('\/api\/companies\/:companyId\/sales-goal/.test(server), false, 'só GET e PUT');
    return 'GET e PUT com login; PUT com limite; sem POST, PATCH nem DELETE';
  });

  await runTest('13. Tela: cartão no Financeiro, só admin altera, API com token e sem o realizado', () => {
    const panel = read('src/components/finance/FinancePanel.tsx');
    assert.ok(panel.includes('<SalesGoalCard') && panel.includes('canWrite={canWrite}') && panel.includes('reloadKey={reloadKey}'));
    const card = read('src/components/finance/SalesGoalCard.tsx');
    assert.ok(card.includes('canWrite && !editing'), 'botão só para quem pode escrever');
    assert.ok(card.includes('role="progressbar"'));
    const api = read('src/components/finance/salesGoalApi.ts');
    assert.ok(api.includes('Authorization: `Bearer ${token}`'));
    assert.ok(api.includes("'PUT'") && !api.includes('paid_cents') && !api.includes('company_id'), 'o navegador só envia mês e valor da meta');
    for (const rel of ['src/components/finance/SalesGoalCard.tsx', 'src/components/finance/salesGoalApi.ts', 'src/lib/salesGoalFormat.ts', 'server/salesGoals.ts']) {
      const src = read(rel);
      assert.equal(/parseFloat|toFixed\(/.test(src), false, `${rel} sem ponto flutuante`);
      assert.equal(/VITE_|localStorage|sessionStorage/.test(src), false, `${rel} sem VITE_ nem armazenamento local`);
      assert.equal(/setInterval|cron/i.test(src), false, `${rel} sem relógio`);
    }
    return 'cartão no painel; botão só para admin; token no cabeçalho; sem float, sem VITE_, sem relógio';
  });

  await runTest('14. Ajuda explica a meta e o que conta; script e phase10 com a 018', () => {
    const finance = HELP_TOPICS.find((t) => t.id === 'financeiro');
    assert.ok(finance && finance.steps.some((s) => s.includes('Meta de vendas')));
    const faq = HELP_FAQS.find((f) => f.id === 'faq-meta-vendas');
    assert.ok(faq && faq.audience === 'finance' && faq.answer.includes('pagas'));
    const ids = [...HELP_TOPICS, ...HELP_FAQS].map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length, 'ids únicos');
    assert.ok(read('package.json').includes('"test:goals"'));
    const phase10 = read('tests/phase10.test.ts');
    assert.ok(phase10.includes('018_f6_sales_goals.sql') && phase10.includes('018_f6_sales_goals_verification.sql'));
    return 'guia e pergunta na Ajuda (só para quem vê o Financeiro); script e phase10 atualizados';
  });

  console.log('');
  if (failures > 0) {
    console.error(`${failures} teste(s) de Meta de vendas falharam.`);
    process.exit(1);
  }
  console.log('Todos os testes de Meta de vendas passaram.');
}

main();
