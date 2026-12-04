import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  STOCK_DB_ERRORS,
  STOCK_ITEM_CREATE_FIELDS,
  STOCK_ITEM_PATCH_FIELDS,
  STOCK_LIMITS,
  STOCK_MOVEMENT_FIELDS,
  cleanReason,
  parseMovementQuery,
  parseStockKind,
  parseStockQuantity,
  parseStockUnit,
  validateItemCreate,
  validateItemPatch,
  validateMovementCreate,
} from '../server/stock';
import { STOCK_UNITS } from '../src/lib/stockTypes';
import { formatStockQuantity, parseStockQuantityInput } from '../src/lib/stockFormat';
import { HELP_FAQS, HELP_TOPICS } from '../src/lib/helpContent';
import { TAB_TO_PATH, pathToTab } from '../src/app/tabRoutes';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.

function read(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}
/** SQL sem os comentários de linha, para as checagens olharem só o código. */
const code = (sql: string) => sql.replace(/--.*$/gm, '');

const ITEM_ID = '3f2b8c1e-9a4d-4e7b-8c55-1d2e3f4a5b6c';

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
  await runTest('1. Produto: cadastro só com nome e unidade, nome limpo', () => {
    assert.deepEqual([...STOCK_ITEM_CREATE_FIELDS], ['name', 'unit']);
    const ok = validateItemCreate({ name: '  Farinha   de trigo ', unit: 'g' });
    assert.ok(ok.ok && ok.value.name === 'Farinha de trigo' && ok.value.unit === 'g');
    for (const bad of ['', '   ', null, undefined, 42, '<b>x</b>', 'a\u0000b', 'x'.repeat(STOCK_LIMITS.nameMax + 1)]) {
      assert.equal(validateItemCreate({ name: bad, unit: 'un' }).ok, false, `nome ${String(bad).slice(0, 12)} recusado`);
    }
    assert.equal(validateItemCreate({ name: 'x'.repeat(STOCK_LIMITS.nameMax), unit: 'un' }).ok, true);
    assert.equal(validateItemCreate({ name: 'Item' }).ok, false);
    assert.equal(validateItemCreate(null).ok, false);
    assert.equal(validateItemCreate([]).ok, false);
    return 'nome de 1 a 80, sem espaços repetidos, sem < > nem controle; unidade obrigatória';
  });

  await runTest('2. Unidades: lista fixa, sem kg nem litro (quantidade é inteira)', () => {
    assert.deepEqual([...STOCK_UNITS], ['un', 'cx', 'pct', 'par', 'g', 'ml']);
    for (const unit of STOCK_UNITS) assert.equal(parseStockUnit(unit), unit);
    for (const bad of ['kg', 'l', 'UN', '', null, undefined, 1]) {
      assert.equal(parseStockUnit(bad), null, `unidade ${String(bad)} recusada`);
      assert.equal(validateItemCreate({ name: 'Item', unit: bad }).ok, false);
    }
    return 'só un, cx, pct, par, g e ml';
  });

  await runTest('3. Produto: alteração só de nome e is_active; unidade e identificadores recusados', () => {
    assert.deepEqual([...STOCK_ITEM_PATCH_FIELDS], ['name', 'is_active']);
    const both = validateItemPatch({ name: ' Novo  nome ', is_active: false });
    assert.ok(both.ok && both.value.name === 'Novo nome' && both.value.is_active === false);
    const onlyActive = validateItemPatch({ is_active: true });
    assert.ok(onlyActive.ok && onlyActive.value.name === undefined && onlyActive.value.is_active === true);
    const unit = validateItemPatch({ unit: 'kg' });
    assert.ok(unit.ok === false && unit.code === 'STOCK_UNIT_LOCKED');
    for (const body of [{}, { name: '' }, { is_active: 'sim' }, { is_active: 1 }, { company_id: ITEM_ID, name: 'x' }, { id: ITEM_ID, name: 'x' }, { balance: 5, name: 'x' }, null]) {
      assert.equal(validateItemPatch(body).ok, false, `corpo ${JSON.stringify(body)} recusado`);
    }
    return 'unidade trava com STOCK_UNIT_LOCKED; corpo vazio e campos de sistema recusados';
  });

  await runTest('4. Movimento: quantidade inteira entre 1 e 1.000.000.000', () => {
    assert.equal(STOCK_LIMITS.quantityMin, 1);
    assert.equal(STOCK_LIMITS.quantityMax, 1_000_000_000);
    for (const good of [1, 2, 1500, STOCK_LIMITS.quantityMax]) assert.equal(parseStockQuantity(good), good);
    for (const bad of [0, -1, 1.5, 0.1, '10', null, undefined, NaN, Infinity, STOCK_LIMITS.quantityMax + 1, Number.MAX_SAFE_INTEGER + 2]) {
      assert.equal(parseStockQuantity(bad), null, `quantidade ${String(bad)} recusada`);
    }
    const ok = validateMovementCreate({ item_id: ITEM_ID, kind: 'in', quantity: 25 });
    assert.ok(ok.ok && ok.value.quantity === 25 && ok.value.kind === 'in' && ok.value.reason === null);
    assert.equal(validateMovementCreate({ item_id: ITEM_ID, kind: 'out', quantity: 2.5 }).ok, false);
    assert.equal(validateMovementCreate({ item_id: ITEM_ID, kind: 'out', quantity: '3' }).ok, false);
    return 'decimal, texto, zero, negativo e acima do limite recusados';
  });

  await runTest('5. Movimento: tipo, produto e campos permitidos', () => {
    assert.deepEqual([...STOCK_MOVEMENT_FIELDS], ['item_id', 'kind', 'quantity', 'reason']);
    assert.equal(parseStockKind('in'), 'in');
    assert.equal(parseStockKind('out'), 'out');
    for (const bad of ['entrada', 'IN', '', null, undefined]) assert.equal(parseStockKind(bad), null);
    const base = { item_id: ITEM_ID, kind: 'in', quantity: 5 };
    assert.equal(validateMovementCreate({ ...base, item_id: 'abc' }).ok, false);
    assert.equal(validateMovementCreate({ ...base, item_id: undefined }).ok, false);
    assert.equal(validateMovementCreate({ ...base, kind: 'saida' }).ok, false);
    for (const extra of ['company_id', 'companyId', 'id', 'created_by', 'balance', 'created_at']) {
      assert.equal(validateMovementCreate({ ...base, [extra]: 'x' }).ok, false, `${extra} recusado`);
    }
    assert.equal(validateMovementCreate(null).ok, false);
    assert.equal(validateMovementCreate([]).ok, false);
    return 'tipo in ou out; empresa, autor e saldo nunca vêm do corpo';
  });

  await runTest('6. Movimento: motivo opcional, limpo e limitado', () => {
    const empty = cleanReason(undefined);
    assert.ok(empty.ok && empty.value === null);
    const blank = cleanReason('   ');
    assert.ok(blank.ok && blank.value === null);
    const nul = cleanReason(null);
    assert.ok(nul.ok && nul.value === null);
    const clean = cleanReason('  compra   do fornecedor ');
    assert.ok(clean.ok && clean.value === 'compra do fornecedor');
    assert.equal(cleanReason('x'.repeat(STOCK_LIMITS.reasonMax)).ok, true);
    assert.equal(cleanReason('x'.repeat(STOCK_LIMITS.reasonMax + 1)).ok, false);
    assert.equal(cleanReason('<script>').ok, false);
    assert.equal(cleanReason(123).ok, false);
    const mov = validateMovementCreate({ item_id: ITEM_ID, kind: 'out', quantity: 3, reason: ' quebra ' });
    assert.ok(mov.ok && mov.value.reason === 'quebra');
    return 'vazio vira nulo; até 120 caracteres; sem < >';
  });

  await runTest('7. Histórico: só o filtro opcional item_id', () => {
    const none = parseMovementQuery({});
    assert.ok(none.ok && none.value.item_id === null);
    const undef = parseMovementQuery(undefined);
    assert.ok(undef.ok && undef.value.item_id === null);
    const empty = parseMovementQuery({ item_id: '' });
    assert.ok(empty.ok && empty.value.item_id === null);
    const filtered = parseMovementQuery({ item_id: ITEM_ID });
    assert.ok(filtered.ok && filtered.value.item_id === ITEM_ID);
    assert.equal(parseMovementQuery({ item_id: 'abc' }).ok, false);
    assert.equal(parseMovementQuery({ item_id: [ITEM_ID] }).ok, false);
    assert.equal(parseMovementQuery({ limit: '5' }).ok, false);
    assert.equal(parseMovementQuery({ company_id: ITEM_ID }).ok, false);
    assert.equal(STOCK_LIMITS.movementsMax, 100);
    return 'item_id válido ou ausente; outros parâmetros recusados; 100 movimentos';
  });

  await runTest('8. Erros do banco: perfil 403, dados 400 e saldo 409', () => {
    assert.equal(STOCK_DB_ERRORS.NF006.status, 403);
    assert.equal(STOCK_DB_ERRORS.NF007.status, 400);
    assert.equal(STOCK_DB_ERRORS.NF008.status, 409);
    assert.equal(STOCK_DB_ERRORS.NF008.code, 'STOCK_INSUFFICIENT');
    for (const rule of Object.values(STOCK_DB_ERRORS)) assert.ok(rule.message.trim().length > 0);
    return 'NF006, NF007 e NF008 com mensagem em português';
  });

  await runTest('9. Migração 019: tabelas, RLS forçado, sem DELETE e sem saldo guardado', () => {
    const sql = code(read('supabase/migrations/019_stock.sql'));
    assert.ok(/CREATE TABLE IF NOT EXISTS public\.stock_items/.test(sql));
    assert.ok(/CREATE TABLE IF NOT EXISTS public\.stock_movements/.test(sql));
    for (const table of ['stock_items', 'stock_movements']) {
      assert.ok(sql.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`), `${table} com RLS`);
      assert.ok(sql.includes(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY;`), `${table} com RLS forçado`);
      assert.ok(sql.includes(`REVOKE ALL ON TABLE public.${table} FROM anon, authenticated;`), `${table} sem anon`);
    }
    assert.equal(/FOR DELETE/i.test(sql), false, 'sem política de DELETE');
    assert.equal(/GRANT[^;]*DELETE/i.test(sql), false, 'sem permissão de DELETE');
    assert.ok(sql.includes('GRANT SELECT, INSERT, UPDATE ON TABLE public.stock_items TO authenticated, service_role;'));
    assert.ok(sql.includes('GRANT SELECT, INSERT ON TABLE public.stock_movements TO authenticated, service_role;'));
    assert.equal(/UPDATE ON TABLE public\.stock_movements/i.test(sql), false, 'movimento sem UPDATE');
    const tableDefs = (sql.match(/CREATE TABLE IF NOT EXISTS[\s\S]*?\n\);/g) || []).join('\n');
    assert.ok(tableDefs.length > 0);
    assert.equal(/balance|saldo/i.test(tableDefs), false, 'saldo não é coluna de tabela');
    return 'duas tabelas com RLS forçado; movimento só SELECT e INSERT; nada de saldo gravado';
  });

  await runTest('10. Migração 019: quem lê, quem escreve e regras de valor', () => {
    const sql = code(read('supabase/migrations/019_stock.sql'));
    assert.ok(/stock_items_select[\s\S]*?ARRAY\['company_admin', 'company_agent'\]/.test(sql));
    assert.ok(/stock_items_insert[\s\S]*?WITH CHECK \(public\.has_company_role\(company_id, ARRAY\['company_admin'\]\)\)/.test(sql));
    assert.ok(/stock_items_update[\s\S]*?USING \(public\.has_company_role\(company_id, ARRAY\['company_admin'\]\)\)/.test(sql));
    assert.ok(/stock_movements_insert[\s\S]*?ARRAY\['company_admin', 'company_agent'\][\s\S]*?created_by = auth\.uid\(\)/.test(sql));
    assert.equal(/company_viewer/.test(sql), false, 'visualizador não enxerga o estoque');
    assert.ok(sql.includes("CHECK (unit IN ('un', 'cx', 'pct', 'par', 'g', 'ml'))"));
    assert.ok(sql.includes("CHECK (kind IN ('in', 'out'))"));
    assert.ok(sql.includes('CHECK (quantity BETWEEN 1 AND 1000000000)'));
    assert.ok(sql.includes('CREATE UNIQUE INDEX IF NOT EXISTS ux_stock_items_company_name'));
    assert.ok(sql.includes('(company_id, lower(name))'));
    assert.ok(sql.includes('FOREIGN KEY (item_id, company_id) REFERENCES public.stock_items (id, company_id)'));
    return 'administrador cadastra; administrador e atendente lançam; unidade, tipo e quantidade com CHECK';
  });

  await runTest('11. Migração 019: travas de saldo, produto ativo e movimento imutável', () => {
    const sql = code(read('supabase/migrations/019_stock.sql'));
    assert.ok(sql.includes('pg_advisory_xact_lock(hashtextextended(NEW.item_id::text, 0))'), 'bloqueio por produto');
    assert.ok(/IF NEW\.quantity > v_balance THEN[\s\S]*?ERRCODE = 'NF008'/.test(sql), 'saída acima do saldo');
    assert.ok(sql.includes('NOT v_active'), 'produto desativado não recebe movimento');
    assert.ok(sql.includes('BEFORE INSERT ON public.stock_movements'));
    assert.ok(sql.includes('BEFORE UPDATE ON public.stock_movements'));
    assert.ok(/stock_items_guard[\s\S]*?NEW\.unit IS DISTINCT FROM OLD\.unit/.test(sql), 'unidade não muda');
    assert.equal(/SECURITY DEFINER/i.test(sql), false, 'tudo roda com a permissão de quem chama');
    for (const touched of ['financial_entries', 'cash_registers', 'cash_movements']) {
      assert.equal(sql.includes(touched), false, `não toca em ${touched}`);
    }
    return 'saída não passa do saldo, serializada por produto; movimento não se altera';
  });

  await runTest('12. Migração 019: função do saldo é de leitura e só para quem está logado', () => {
    const sql = code(read('supabase/migrations/019_stock.sql'));
    assert.ok(/FUNCTION public\.stock_balances\(p_company_id UUID\)[\s\S]*?STABLE[\s\S]*?SECURITY INVOKER/.test(sql));
    assert.ok(sql.includes("has_company_role(p_company_id, ARRAY['company_admin', 'company_agent'])"));
    assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.stock_balances(UUID) FROM PUBLIC;'));
    assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.stock_balances(UUID) TO authenticated;'));
    assert.ok(sql.includes('SUM(CASE WHEN m.kind = \'in\' THEN m.quantity ELSE -m.quantity END)'));
    return 'saldo = entradas menos saídas, calculado na hora, sem EXECUTE para anon';
  });

  await runTest('13. Verificação 019: 10 consultas, todas só de leitura', () => {
    const raw = read('supabase/verification/019_stock_verification.sql');
    const headers = raw.match(/^-- \d+\) /gm) || [];
    assert.equal(headers.length, 10, 'dez consultas numeradas');
    const statements = code(raw)
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    assert.equal(statements.length, 10);
    for (const stmt of statements) {
      assert.ok(/^SELECT\b/i.test(stmt), `só SELECT: ${stmt.slice(0, 40)}`);
      assert.equal(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|GRANT|REVOKE)\b/i.test(stmt.replace(/'[^']*'/g, '')), false);
    }
    assert.equal(/ROLLBACK\s*;/i.test(raw), false);
    return 'dez SELECT, nenhum comando que altere dados';
  });

  await runTest('14. Servidor: rotas com a proteção certa e perfis certos', () => {
    const server = read('server.ts');
    const routes: Array<[string, string, boolean]> = [
      ['get', '/api/companies/:companyId/stock-items', false],
      ['post', '/api/companies/:companyId/stock-items', true],
      ['patch', '/api/companies/:companyId/stock-items/:itemId', true],
      ['get', '/api/companies/:companyId/stock-movements', false],
      ['post', '/api/companies/:companyId/stock-movements', true],
    ];
    for (const [method, route, limited] of routes) {
      const expected = limited
        ? `app.${method}('${route}', sameOriginTestGuard, configRateLimiter, requireAuth,`
        : `app.${method}('${route}', sameOriginTestGuard, requireAuth,`;
      assert.ok(server.includes(expected), `rota ${method.toUpperCase()} ${route}`);
    }
    assert.equal(/app\.delete\('\/api\/companies\/:companyId\/stock/.test(server), false, 'sem DELETE');
    assert.equal(/app\.put\('\/api\/companies\/:companyId\/stock-movements/.test(server), false, 'sem PUT em movimento');

    const repo = read('server/stockRepository.ts');
    assert.equal((repo.match(/assertCompanyScope\(actor, companyId, \['company_admin'\]\)/g) || []).length, 2, 'cadastrar e alterar produto: só administrador');
    assert.equal((repo.match(/assertCompanyScope\(actor, companyId, \['company_admin', 'company_agent'\]\)/g) || []).length, 3, 'ler e lançar: administrador e atendente');
    assert.ok(repo.includes("created_by: actor.userId"));
    assert.ok(repo.includes("db.rpc('stock_balances'"));
    assert.equal(/\.delete\(/.test(repo), false, 'repositório sem exclusão');
    assert.equal(/details:[^}]*\bname\b/.test(repo), false, 'logs sem nome de produto');
    return 'cinco rotas, sem DELETE; administrador cadastra; administrador e atendente lançam';
  });

  await runTest('15. Tela: rota, aba, menu, sem float, sem VITE_ e sem armazenamento local', () => {
    assert.ok(fs.existsSync(path.join(process.cwd(), 'src/routes/estoque.tsx')));
    assert.ok(read('src/routes/estoque.tsx').includes("createFileRoute('/estoque')"));
    assert.equal(TAB_TO_PATH.estoque, '/estoque');
    assert.equal(pathToTab('/estoque'), 'estoque');
    assert.equal(pathToTab('/estoque/'), 'estoque');
    assert.ok(read('src/app/SessionProvider.tsx').includes("'estoque'"));
    const layout = read('src/app/AppLayout.tsx');
    assert.ok(layout.includes("label: 'Estoque'") && layout.includes("to: '/estoque'"));
    assert.ok(layout.includes("label: 'Financeiro'") && layout.includes("to: '/financeiro'"), 'Financeiro continua no menu');
    for (const rel of [
      'src/components/stock/StockPanel.tsx',
      'src/components/stock/stockApi.ts',
      'src/lib/stockFormat.ts',
      'src/lib/stockTypes.ts',
      'server/stock.ts',
      'server/stockRepository.ts',
    ]) {
      const src = read(rel);
      assert.equal(/parseFloat|toFixed\(|VITE_/.test(src), false, `${rel} sem float nem VITE_`);
      assert.equal(/localStorage|sessionStorage/.test(src), false, `${rel} sem armazenamento local`);
      assert.equal(/setInterval|cron/i.test(src), false, `${rel} sem agendador`);
    }
    assert.ok(read('src/components/stock/stockApi.ts').includes('Authorization: `Bearer ${token}`'));
    return 'rota /estoque, aba "estoque", item no menu; arquivos sem float, sem VITE_ e sem agendador';
  });

  await runTest('16. Quantidade na tela: só dígitos inteiros e formatação em pt-BR', () => {
    assert.equal(parseStockQuantityInput('25'), 25);
    assert.equal(parseStockQuantityInput(' 1500 '), 1500);
    assert.equal(parseStockQuantityInput('1000000000'), 1_000_000_000);
    for (const bad of ['', ' ', '0', '-1', '1,5', '1.5', '1.000', '1e3', 'abc', '10 un', '1000000001', '00000000000']) {
      assert.equal(parseStockQuantityInput(bad), null, `"${bad}" recusado`);
    }
    const formatted = formatStockQuantity(1250, 'g');
    assert.equal(formatted.replace(/\D/g, ''), '1250');
    assert.ok(formatted.endsWith(' g'));
    assert.equal(formatStockQuantity(7, 'un'), '7 un');
    assert.equal(formatStockQuantity(Number.NaN, 'un'), '0 un');
    return 'vírgula, ponto e texto recusados; 1250 g formata com separador de milhar';
  });

  await runTest('17. Ajuda: guia e perguntas do Estoque, sem promessa que não existe', () => {
    const topic = HELP_TOPICS.find((t) => t.id === 'estoque');
    assert.ok(topic && topic.audience === 'finance', 'guia Estoque só para quem vê o financeiro');
    const faqIds = HELP_FAQS.map((f) => f.id);
    assert.ok(faqIds.includes('faq-estoque-saldo') && faqIds.includes('faq-estoque-lancamento-errado'));
    for (const f of HELP_FAQS.filter((f) => f.id.startsWith('faq-estoque'))) assert.equal(f.audience, 'finance');
    const text = JSON.stringify([topic, HELP_FAQS.filter((f) => f.id.startsWith('faq-estoque'))]).toLowerCase();
    for (const banned of ['@', 'comiss', 'aniversari', 'preço de custo', 'estoque mínimo', 'alerta']) {
      assert.equal(text.includes(banned), false, `não deve citar "${banned}"`);
    }
    return 'guia e duas perguntas, só para administrador e atendente';
  });

  await runTest('18. Script, lista de migrações e arquivos da entrega', () => {
    assert.ok(read('package.json').includes('"test:stock": "tsx tests/stock.test.ts"'));
    const p10 = read('tests/phase10.test.ts');
    assert.ok(p10.includes("'019_stock.sql'"));
    assert.ok(p10.includes("'019_stock_verification.sql'"));
    assert.ok(read('tests/help.test.ts').includes("['comiss', 'aniversari', 'whatsapp de suporte', '@']"));
    return 'test:stock no package.json; 019 nas listas do phase10; "estoque" liberado na Ajuda';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes do Estoque passaram.');
}

main();
