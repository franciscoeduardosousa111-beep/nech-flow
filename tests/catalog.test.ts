import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CATALOG_LIMITS,
  ITEM_CREATE_FIELDS,
  ITEM_PATCH_FIELDS,
  TABLE_CREATE_FIELDS,
  TABLE_PATCH_FIELDS,
  checkCents,
  cleanCatalogName,
  sameCatalogName,
  validateCustomerTable,
  validateItemCreate,
  validateItemPatch,
  validatePricePut,
  validateTableCreate,
  validateTablePatch,
} from '../server/catalog';
import { effectivePriceCents, marginCents, marginPercent, priceDiff } from '../src/lib/catalogFormat';
import { TAB_TO_PATH, pathToTab } from '../src/app/tabRoutes';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.

function read(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}
const norm = (sql: string) => sql.replace(/\s+/g, ' ').trim();
/** SQL sem os comentários de linha, para as checagens olharem só o código. */
const code = (sql: string) => sql.replace(/--.*$/gm, '');

const UUID_A = '3f2b1c9e-8d4a-4b6f-9a1e-0c7d5e2f1a3b';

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

function must<T>(r: { ok: true; value: T } | { ok: false; code: string; message: string }): T {
  if (r.ok === false) throw new Error(`esperava sucesso, veio ${r.code}: ${r.message}`);
  return r.value;
}
function failCode(r: { ok: true; value: unknown } | { ok: false; code: string; message: string }): string {
  if (r.ok) throw new Error('esperava falha, veio sucesso');
  if ('code' in r) return r.code;
return 'UNKNOWN';
}

async function main() {
  await runTest('1. Cadastro de item: nome limpo, centavos inteiros, custo opcional', () => {
    assert.deepEqual([...ITEM_CREATE_FIELDS], ['name', 'base_price_cents', 'cost_cents']);
    const full = must(validateItemCreate({ name: '  Corte   masculino ', base_price_cents: 8000, cost_cents: 2500 }));
    assert.deepEqual(full, { name: 'Corte masculino', base_price_cents: 8000, cost_cents: 2500 });
    const noCost = must(validateItemCreate({ name: 'Bolo de pote', base_price_cents: 0 }));
    assert.equal(noCost.cost_cents, 0, 'custo em branco vale 0');
    assert.equal(noCost.base_price_cents, 0, 'preço zero é permitido');
    assert.equal(failCode(validateItemCreate({ name: 'Sem preço' })), 'INVALID_FIELD');
    assert.equal(failCode(validateItemCreate({ name: '', base_price_cents: 100 })), 'INVALID_FIELD');
    assert.equal(failCode(validateItemCreate('texto')), 'INVALID_BODY');
    assert.equal(failCode(validateItemCreate([1, 2])), 'INVALID_BODY');
    return 'nome apara e junta espaços; custo opcional; corpo inválido recusado';
  });

  await runTest('2. Dinheiro: só número inteiro, de 0 até o limite', () => {
    assert.equal(CATALOG_LIMITS.maxCents, 10_000_000_000);
    for (const bad of ['80', 80.5, -1, NaN, Infinity, null, undefined, {}, true, CATALOG_LIMITS.maxCents + 1]) {
      assert.equal(
        failCode(validateItemCreate({ name: 'X', base_price_cents: bad })),
        'INVALID_FIELD',
        `preço ${String(bad)} deveria ser recusado`
      );
    }
    assert.equal(failCode(validateItemCreate({ name: 'X', base_price_cents: 100, cost_cents: '25' })), 'INVALID_FIELD');
    assert.equal(failCode(validateItemCreate({ name: 'X', base_price_cents: 100, cost_cents: 0.5 })), 'INVALID_FIELD');
    assert.ok(checkCents(0, 'o preço').ok, 'zero vale');
    assert.ok(checkCents(CATALOG_LIMITS.maxCents, 'o preço').ok, 'o limite exato vale');
    return 'texto, decimal, negativo e acima do limite recusados';
  });

  await runTest('3. Nome: limite, caracteres proibidos e nome igual sem diferenciar caixa', () => {
    assert.equal(failCode(validateItemCreate({ name: 'a'.repeat(81), base_price_cents: 1 })), 'INVALID_FIELD');
    assert.ok(validateItemCreate({ name: 'a'.repeat(80), base_price_cents: 1 }).ok, '80 caracteres vale');
    assert.equal(failCode(validateItemCreate({ name: 'a<b', base_price_cents: 1 })), 'INVALID_FIELD');
    assert.equal(failCode(validateItemCreate({ name: 'a\u0007b', base_price_cents: 1 })), 'INVALID_FIELD');
    assert.equal(failCode(validateTableCreate({ name: 'b'.repeat(61) })), 'INVALID_FIELD');
    assert.ok(validateTableCreate({ name: 'b'.repeat(60) }).ok, '60 caracteres vale na tabela');
    assert.equal(cleanCatalogName(123, 80, 'do item').ok, false);
    assert.ok(sameCatalogName('  Atacado ', 'atacado'));
    assert.ok(sameCatalogName('Corte  Masculino', 'corte masculino'));
    assert.equal(sameCatalogName('Atacado', 'Varejo'), false);
    return 'item até 80, tabela até 60; < > e controle recusados';
  });

  await runTest('4. Alteração de item: parte dos campos, pelo menos um', () => {
    assert.deepEqual([...ITEM_PATCH_FIELDS], ['name', 'base_price_cents', 'cost_cents', 'is_active']);
    assert.equal(failCode(validateItemPatch({})), 'EMPTY_PATCH');
    assert.deepEqual(must(validateItemPatch({ is_active: false })), { is_active: false });
    assert.deepEqual(
      must(validateItemPatch({ name: ' Novo  nome ', base_price_cents: 9000 })),
      { name: 'Novo nome', base_price_cents: 9000 }
    );
    assert.equal(failCode(validateItemPatch({ is_active: 'sim' })), 'INVALID_FIELD');
    assert.equal(failCode(validateItemPatch({ base_price_cents: 1.5 })), 'INVALID_FIELD');
    assert.equal(failCode(validateItemPatch(null)), 'INVALID_BODY');
    return 'campos opcionais validados; corpo vazio recusado';
  });

  await runTest('5. Campos de identificação e campos soltos são recusados', () => {
    assert.equal(failCode(validateItemCreate({ name: 'X', base_price_cents: 1, company_id: UUID_A })), 'UNKNOWN_FIELD');
    assert.equal(failCode(validateItemPatch({ id: UUID_A, is_active: true })), 'UNKNOWN_FIELD');
    assert.equal(failCode(validateItemCreate({ name: 'X', base_price_cents: 1, foo: 1 })), 'UNKNOWN_FIELD');
    assert.equal(failCode(validateTableCreate({ name: 'X', companyId: UUID_A })), 'UNKNOWN_FIELD');
    assert.equal(failCode(validateTablePatch({ is_active: true, created_at: 'x' })), 'UNKNOWN_FIELD');
    assert.equal(failCode(validatePricePut({ price_cents: 1, company_id: UUID_A })), 'UNKNOWN_FIELD');
    assert.equal(failCode(validateCustomerTable({ price_table_id: null, company_id: UUID_A })), 'UNKNOWN_FIELD');
    return 'company_id e id nunca vêm do corpo';
  });

  await runTest('6. Tabela de preço: só o nome; ativar e desativar', () => {
    assert.deepEqual([...TABLE_CREATE_FIELDS], ['name']);
    assert.deepEqual([...TABLE_PATCH_FIELDS], ['name', 'is_active']);
    assert.deepEqual(must(validateTableCreate({ name: '  Atacado  ' })), { name: 'Atacado' });
    assert.equal(failCode(validateTableCreate({})), 'INVALID_FIELD');
    assert.equal(failCode(validateTablePatch({})), 'EMPTY_PATCH');
    assert.deepEqual(must(validateTablePatch({ is_active: true })), { is_active: true });
    assert.equal(failCode(validateTablePatch({ is_active: 1 })), 'INVALID_FIELD');
    return 'cadastro com nome; alteração de nome e ativação';
  });

  await runTest('7. Preço de um item numa tabela: número, ou null para remover', () => {
    assert.deepEqual(must(validatePricePut({ price_cents: 7000 })), { price_cents: 7000 });
    assert.deepEqual(must(validatePricePut({ price_cents: 0 })), { price_cents: 0 });
    assert.deepEqual(must(validatePricePut({ price_cents: null })), { price_cents: null });
    assert.equal(failCode(validatePricePut({})), 'INVALID_FIELD', 'sem o campo não vale');
    assert.equal(failCode(validatePricePut({ price_cents: '70' })), 'INVALID_FIELD');
    assert.equal(failCode(validatePricePut({ price_cents: -5 })), 'INVALID_FIELD');
    assert.equal(failCode(validatePricePut({ price_cents: 70.5 })), 'INVALID_FIELD');
    return 'zero vale como preço; null remove; texto e decimal recusados';
  });

  await runTest('8. Tabela do cliente: id válido ou null', () => {
    assert.deepEqual(must(validateCustomerTable({ price_table_id: UUID_A })), { price_table_id: UUID_A });
    assert.deepEqual(must(validateCustomerTable({ price_table_id: ` ${UUID_A} ` })), { price_table_id: UUID_A });
    assert.deepEqual(must(validateCustomerTable({ price_table_id: null })), { price_table_id: null });
    assert.equal(failCode(validateCustomerTable({})), 'INVALID_FIELD');
    assert.equal(failCode(validateCustomerTable({ price_table_id: 'abc' })), 'INVALID_FIELD');
    assert.equal(failCode(validateCustomerTable({ price_table_id: 5 })), 'INVALID_FIELD');
    return 'só id de tabela ou null';
  });

  await runTest('9. Preço que vale: o da tabela, senão o preço base (Padrão)', () => {
    assert.equal(effectivePriceCents(10000, null), 10000, 'sem preço na tabela vale o base');
    assert.equal(effectivePriceCents(10000, undefined), 10000, 'cliente sem tabela vale o base');
    assert.equal(effectivePriceCents(10000, 8000), 8000, 'a tabela vale quando tem preço');
    assert.equal(effectivePriceCents(10000, 0), 0, 'preço zero na tabela é um preço de verdade');
    assert.equal(marginCents(8000, 2500), 5500);
    assert.equal(marginPercent(8000, 2500), 68.8);
    assert.equal(marginPercent(1000, 1500), -50);
    assert.equal(marginPercent(0, 0), null, 'preço zero não tem margem em %');
    assert.deepEqual(priceDiff(10000, null), { tone: 'same', cents: 0 });
    assert.deepEqual(priceDiff(10000, 10000), { tone: 'same', cents: 0 });
    assert.deepEqual(priceDiff(10000, 8000), { tone: 'lower', cents: 2000 });
    assert.deepEqual(priceDiff(10000, 12000), { tone: 'higher', cents: 2000 });
    return 'tabela com preço ganha; sem preço vale o base; margem e diferença em centavos';
  });

  await runTest('10. Migração 020: tabelas, chaves da mesma empresa e dinheiro em centavos', () => {
    const sql = code(read('supabase/migrations/020_catalog_price_tables.sql'));
    const n = norm(sql).toLowerCase();
    for (const t of ['catalog_items', 'price_tables', 'catalog_item_prices']) {
      assert.ok(n.includes(`create table if not exists public.${t}`), `cria ${t}`);
      assert.ok(n.includes(`alter table public.${t} enable row level security`), `RLS em ${t}`);
      assert.ok(n.includes(`alter table public.${t} force row level security`), `RLS forçado em ${t}`);
    }
    assert.ok(n.includes('base_price_cents bigint') && n.includes('cost_cents bigint') && n.includes('price_cents bigint'));
    assert.equal(/\b(numeric|float|decimal|real|double precision)\b/.test(n), false, 'sem decimal para dinheiro');
    assert.ok(n.includes('between 0 and 10000000000'), 'limite de valor no banco');
    assert.ok(n.includes('foreign key (price_table_id, company_id) references public.price_tables (id, company_id)'));
    assert.ok(n.includes('foreign key (catalog_item_id, company_id) references public.catalog_items (id, company_id)'));
    assert.ok(n.includes('add column if not exists price_table_id uuid'), 'coluna nova em contacts');
    assert.ok(n.includes('foreign key (price_table_id, company_id) references public.price_tables (id, company_id)'));
    assert.ok(n.includes('unique (id, company_id)'), 'chave composta nas tabelas pai');
    assert.ok(n.includes('create unique index if not exists ux_catalog_items_company_name'));
    assert.ok(n.includes('create unique index if not exists ux_price_tables_company_name'));
    assert.equal(/drop table|truncate|delete from|drop column/.test(n), false, 'nada destrutivo');
    return 'três tabelas com RLS forçado; centavos BIGINT; chave composta; nada destrutivo';
  });

  await runTest('11. Migração 020: quem lê, quem escreve e sem exclusão', () => {
    const n = norm(code(read('supabase/migrations/020_catalog_price_tables.sql'))).toLowerCase();
    assert.equal(n.includes('company_viewer'), false, 'visualizador não enxerga dinheiro');
    for (const t of ['catalog_items', 'price_tables', 'catalog_item_prices']) {
      assert.ok(
        n.includes(`create policy ${t}_select on public.${t} for select to authenticated using (public.has_company_role(company_id, array['company_admin', 'company_agent']))`),
        `${t}: leitura para administrador e atendente`
      );
      assert.ok(
        n.includes(`create policy ${t}_insert on public.${t} for insert to authenticated with check (public.has_company_role(company_id, array['company_admin']))`),
        `${t}: cadastro só do administrador`
      );
    }
    assert.equal(n.includes('catalog_items_delete'), false, 'item não se exclui');
    assert.equal(n.includes('price_tables_delete'), false, 'tabela não se exclui');
    assert.ok(n.includes('create policy catalog_item_prices_delete'), 'o preço de uma tabela pode ser removido');
    assert.ok(n.includes('grant select, insert, update on table public.catalog_items to authenticated, service_role'));
    assert.ok(n.includes('grant select, insert, update on table public.price_tables to authenticated, service_role'));
    assert.ok(
      n.includes('grant select, insert, update, delete on table public.catalog_item_prices to authenticated, service_role')
    );
    assert.ok(n.includes('revoke all on table public.catalog_items from anon, authenticated'), 'anon sem acesso');
    assert.ok(n.includes('trg_catalog_items_guard') && n.includes('trg_price_tables_guard') && n.includes('trg_catalog_item_prices_guard'));
    return 'leitura admin+atendente, escrita só admin, sem DELETE em item e tabela, anon sem nada';
  });

  await runTest('12. Conferência 020: só leitura', () => {
    const rel = 'supabase/verification/020_catalog_price_tables_verification.sql';
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), 'arquivo de conferência existe');
    const n = norm(code(read(rel))).toLowerCase();
    assert.equal(/\b(insert|update|delete|drop|alter|truncate|create)\b/.test(n), false, 'nada que altere dados');
    assert.ok(n.includes('select'), 'só consultas');
    return 'só consultas, nada altera dados';
  });

  await runTest('13. Rotas do servidor: protegidas, com limite na escrita e sem exclusão', () => {
    const server = read('server.ts');
    const reads = [
      "app.get('/api/companies/:companyId/catalog-items', sameOriginTestGuard, requireAuth",
      "app.get('/api/companies/:companyId/price-tables', sameOriginTestGuard, requireAuth",
      "app.get('/api/companies/:companyId/price-tables/:tableId/prices', sameOriginTestGuard, requireAuth",
      "app.get('/api/companies/:companyId/customers/:customerId/price-table', sameOriginTestGuard, requireAuth",
    ];
    for (const r of reads) assert.ok(server.includes(r), `leitura protegida: ${r}`);
    const writes = [
      "app.post('/api/companies/:companyId/catalog-items', sameOriginTestGuard, configRateLimiter, requireAuth",
      "app.patch('/api/companies/:companyId/catalog-items/:itemId', sameOriginTestGuard, configRateLimiter, requireAuth",
      "app.post('/api/companies/:companyId/price-tables', sameOriginTestGuard, configRateLimiter, requireAuth",
      "app.patch('/api/companies/:companyId/price-tables/:tableId', sameOriginTestGuard, configRateLimiter, requireAuth",
      "app.put('/api/companies/:companyId/price-tables/:tableId/prices/:itemId', sameOriginTestGuard, configRateLimiter, requireAuth",
      "app.put('/api/companies/:companyId/customers/:customerId/price-table', sameOriginTestGuard, configRateLimiter, requireAuth",
    ];
    for (const w of writes) assert.ok(server.includes(w), `escrita protegida e com limite: ${w}`);
    assert.equal(
      /app\.delete\('\/api\/companies\/:companyId\/(catalog-items|price-tables)/.test(server),
      false,
      'sem rota de exclusão'
    );
    return '4 leituras e 6 escritas protegidas; nenhuma rota DELETE';
  });

  await runTest('14. Repositório: perfis certos, empresa pelo escopo e logs sem nomes', () => {
    const repo = read('server/catalogRepository.ts');
    const adminOnly = ['createCatalogItem', 'updateCatalogItem', 'createPriceTable', 'updatePriceTable', 'setPriceTablePrice'];
    for (const fn of adminOnly) {
      const start = repo.indexOf(`export async function ${fn}(`);
      assert.ok(start >= 0, `${fn} existe`);
      const body = repo.slice(start, start + 600);
      assert.ok(body.includes("assertCompanyScope(actor, companyId, ['company_admin'])"), `${fn}: só administrador`);
    }
    const readers = ['listCatalogItems', 'listPriceTables', 'listPriceTablePrices', 'getCustomerPriceTable', 'setCustomerPriceTable'];
    for (const fn of readers) {
      const start = repo.indexOf(`export async function ${fn}(`);
      assert.ok(start >= 0, `${fn} existe`);
      const body = repo.slice(start, start + 600);
      assert.ok(body.includes("['company_admin', 'company_agent']"), `${fn}: administrador e atendente`);
    }
    assert.equal(repo.includes("'company_viewer'"), false, 'visualizador nunca entra');
    assert.equal(/details:\s*\{[^}]*\bname\b/.test(repo), false, 'log sem nome de item ou de tabela');
    assert.equal((repo.match(/\.delete\(\)/g) || []).length, 1, 'só o preço de uma tabela pode ser removido');
    assert.ok(repo.includes('CUSTOMER_ANONYMIZED'), 'cadastro anonimizado não muda de tabela');
    return 'perfis conferidos; log só com ids; uma única remoção (preço da tabela)';
  });

  await runTest('15. Menu, abas, rotas, ficha e script', () => {
    assert.equal(TAB_TO_PATH.catalogo, '/catalogo');
    assert.equal(TAB_TO_PATH.tabelas, '/tabelas');
    assert.equal(pathToTab('/catalogo'), 'catalogo');
    assert.equal(pathToTab('/tabelas/'), 'tabelas');
    const session = read('src/app/SessionProvider.tsx');
    assert.ok(session.includes("'catalogo'") && session.includes("'tabelas'"));
    const layout = read('src/app/AppLayout.tsx');
    assert.ok(layout.includes("match: ['/equipe', '/contas', '/catalogo', '/tabelas']"), 'Ajustes cobre as duas rotas novas');
    const shell = read('src/components/settings/SettingsShell.tsx');
    assert.ok(/const canSeeCatalog = canSeeTeam;/.test(shell), 'mesma regra da Equipe: só administrador');
    assert.ok(shell.includes("canSeeCatalog ? [{ label: 'Catálogo', to: '/catalogo' }]"));
    assert.ok(shell.includes("canSeeCatalog ? [{ label: 'Tabelas de preço', to: '/tabelas' }]"));
    assert.ok(read('src/routes/catalogo.tsx').includes("createFileRoute('/catalogo')"));
    assert.ok(read('src/routes/tabelas.tsx').includes("createFileRoute('/tabelas')"));
    const tree = read('src/routeTree.gen.ts');
    assert.ok(tree.includes("'/catalogo'") && tree.includes("'/tabelas'"), 'rotas no arquivo gerado');
    assert.ok(read('package.json').includes('"test:catalog"'));
    return 'duas abas só para administrador; rotas, menu e script no lugar';
  });

  await runTest('16. Ficha do cliente: tabela de preço só para quem vê dinheiro', () => {
    const detail = read('src/components/customers/CustomerDetailPanel.tsx');
    assert.ok(detail.includes("import { CustomerPriceTable } from './CustomerPriceTable';"));
    const start = detail.indexOf('const canSeePriceTable =');
    assert.ok(start >= 0, 'regra existe');
    const rule = detail.slice(start, detail.indexOf(';', start));
    assert.ok(rule.includes("'company_admin'") && rule.includes("'company_agent'") && rule.includes("'superadmin_nech'"));
    assert.equal(rule.includes('company_viewer'), false, 'visualizador não vê');
    assert.ok(detail.includes('{canSeePriceTable && <CustomerPriceTable customerId={customer.id} disabled={readOnly} />}'));
    const comp = read('src/components/customers/CustomerPriceTable.tsx');
    assert.ok(comp.includes('Padrão (preço base)'), 'a opção vazia se chama Padrão (preço base)');
    return 'administrador e atendente; cadastro só leitura bloqueia o campo';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes de Catálogo e Tabelas de preço passaram.');
}

main();
