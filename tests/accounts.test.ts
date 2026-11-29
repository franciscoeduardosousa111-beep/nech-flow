import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ACCOUNT_CREATE_FIELDS,
  ACCOUNT_LIMITS,
  ACCOUNT_PATCH_FIELDS,
  cleanAccountName,
  sameAccountName,
  validateAccountCreate,
  validateAccountPatch,
} from '../server/financialAccounts';
import { TAB_TO_PATH, pathToTab } from '../src/app/tabRoutes';
import { HELP_FAQS, HELP_TOPICS } from '../src/lib/helpContent';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.

function read(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}
const norm = (sql: string) => sql.replace(/\s+/g, ' ').trim();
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
  await runTest('1. Cadastro: só o nome, limpo e dentro do limite', () => {
    assert.deepEqual([...ACCOUNT_CREATE_FIELDS], ['name']);
    const ok = validateAccountCreate({ name: '  Caixa   da recepção ' });
    assert.ok(ok.ok && ok.value.name === 'Caixa da recepção', 'apara e junta espaços');
    assert.equal(validateAccountCreate({ name: '' }).ok, false);
    assert.equal(validateAccountCreate({ name: '   ' }).ok, false);
    assert.equal(validateAccountCreate({}).ok, false);
    assert.equal(validateAccountCreate({ name: 123 }).ok, false);
    assert.equal(validateAccountCreate(null).ok, false);
    assert.equal(validateAccountCreate([]).ok, false);
    assert.equal(validateAccountCreate({ name: 'a'.repeat(ACCOUNT_LIMITS.nameMax) }).ok, true);
    assert.equal(validateAccountCreate({ name: 'a'.repeat(ACCOUNT_LIMITS.nameMax + 1) }).ok, false);
    assert.equal(validateAccountCreate({ name: '<b>x</b>' }).ok, false);
    assert.equal(validateAccountCreate({ name: 'a\u0000b' }).ok, false);
    assert.equal(cleanAccountName('Pix').ok, true);
    return 'nome de 1 a 60, sem < >, sem controle, espaços limpos';
  });

  await runTest('2. Cadastro: id, company_id e campos extras são recusados', () => {
    for (const extra of ['company_id', 'companyId', 'id']) {
      const r = validateAccountCreate({ name: 'Pix', [extra]: 'x' });
      assert.ok(r.ok === false && r.code === 'UNKNOWN_FIELD', `${extra} recusado`);
    }
    const r = validateAccountCreate({ name: 'Pix', is_active: false });
    assert.ok(r.ok === false && r.code === 'UNKNOWN_FIELD');
    return 'o navegador não escolhe empresa, id nem situação ao cadastrar';
  });

  await runTest('3. Alteração: só ativar ou desativar; o nome nunca muda', () => {
    assert.deepEqual([...ACCOUNT_PATCH_FIELDS], ['is_active']);
    const off = validateAccountPatch({ is_active: false });
    assert.ok(off.ok && off.value.is_active === false);
    const on = validateAccountPatch({ is_active: true });
    assert.ok(on.ok && on.value.is_active === true);
    const rename = validateAccountPatch({ name: 'Outro nome' });
    assert.ok(rename.ok === false && rename.code === 'ACCOUNT_RENAME_FORBIDDEN', 'renomear recusado com código próprio');
    const renameAndActive = validateAccountPatch({ is_active: true, name: 'Outro' });
    assert.ok(renameAndActive.ok === false && renameAndActive.code === 'ACCOUNT_RENAME_FORBIDDEN');
    assert.equal(validateAccountPatch({}).ok, false);
    assert.equal(validateAccountPatch({ is_active: 'sim' }).ok, false);
    assert.equal(validateAccountPatch({ is_active: 1 }).ok, false);
    assert.equal(validateAccountPatch({ is_active: true, company_id: 'x' }).ok, false);
    assert.equal(validateAccountPatch('x').ok, false);
    return 'is_active booleano; renomear devolve ACCOUNT_RENAME_FORBIDDEN';
  });

  await runTest('4. Comparação de nomes: sem diferenciar maiúsculas nem espaços repetidos', () => {
    assert.equal(sameAccountName('Caixa da Recepção', 'caixa da recepção'), true);
    assert.equal(sameAccountName('  Pix  ', 'pix'), true);
    assert.equal(sameAccountName('Caixa  da recepção', 'Caixa da recepção'), true);
    assert.equal(sameAccountName('Pix', 'Pix 2'), false);
    return 'mesma regra do índice único do banco (lower(name))';
  });

  await runTest('5. Migração 017: tabela, índice único, nome fixo e sem exclusão', () => {
    const sql = read('supabase/migrations/017_f6_financial_accounts.sql');
    const n = norm(sql);
    assert.ok(n.includes('CREATE TABLE IF NOT EXISTS public.financial_accounts'));
    assert.ok(n.includes('company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE'));
    assert.ok(n.includes('CHECK (char_length(name) BETWEEN 1 AND 60)'));
    assert.ok(n.includes('CHECK (name = btrim(name))'));
    assert.ok(n.includes('CREATE UNIQUE INDEX IF NOT EXISTS ux_financial_accounts_company_name ON public.financial_accounts (company_id, lower(name))'));
    // Guarda: o nome não muda.
    const guard = /CREATE OR REPLACE FUNCTION public\.financial_accounts_guard\(\)[\s\S]*?\n\$\$;/.exec(sql)?.[0] ?? '';
    assert.ok(guard.length > 100, 'guarda existe');
    assert.ok(guard.includes('NEW.name IS DISTINCT FROM OLD.name'), 'barra mudança de nome');
    assert.ok(guard.includes('NEW.company_id IS DISTINCT FROM OLD.company_id'), 'barra troca de empresa');
    assert.ok(guard.includes("ERRCODE = 'NF007'"));
    assert.ok(n.includes('CREATE TRIGGER trg_financial_accounts_guard BEFORE UPDATE ON public.financial_accounts'));
    // Nada de exclusão.
    assert.equal(/CREATE POLICY financial_accounts_delete/.test(code(sql)), false, 'sem política de DELETE');
    assert.equal(/GRANT[^;]*\bDELETE\b[^;]*ON TABLE public\.financial_accounts/i.test(code(sql)), false, 'sem DELETE para ninguém');
    assert.equal(/DELETE\s+FROM/i.test(code(sql)), false, 'a migração não apaga linhas');
    return 'nome fixo no banco, único por empresa sem diferenciar maiúsculas, sem exclusão';
  });

  await runTest('6. Migração 017: RLS forçado, leitura admin+atendente, escrita só admin, anon sem acesso', () => {
    const sql = read('supabase/migrations/017_f6_financial_accounts.sql');
    const n = norm(sql);
    assert.ok(n.includes('ALTER TABLE public.financial_accounts ENABLE ROW LEVEL SECURITY'));
    assert.ok(n.includes('ALTER TABLE public.financial_accounts FORCE ROW LEVEL SECURITY'));
    const select = /CREATE POLICY financial_accounts_select[\s\S]*?;/.exec(sql)?.[0] ?? '';
    assert.ok(select.includes('company_admin') && select.includes('company_agent'));
    assert.equal(select.includes('company_viewer'), false, 'visualizador não vê dinheiro');
    for (const policy of ['financial_accounts_insert', 'financial_accounts_update']) {
      const body = new RegExp(`CREATE POLICY ${policy}[\\s\\S]*?;`).exec(sql)?.[0] ?? '';
      assert.ok(body.includes("ARRAY['company_admin']"), `${policy}: só administrador`);
      assert.equal(/company_agent|company_viewer/.test(body), false, `${policy}: sem atendente nem visualizador`);
    }
    assert.ok(n.includes('REVOKE ALL ON TABLE public.financial_accounts FROM anon, authenticated'));
    assert.ok(n.includes('GRANT SELECT, INSERT, UPDATE ON TABLE public.financial_accounts TO authenticated, service_role'));
    assert.equal(/GRANT[^;]*\banon\b/i.test(code(sql)), false, 'anon sem concessão');
    return 'RLS ligado e forçado; admin escreve, admin e atendente leem; anon sem nada';
  });

  await runTest('7. Migração 017: abrir caixa exige conta ativa e não toca nas tabelas de caixa', () => {
    const sql = read('supabase/migrations/017_f6_financial_accounts.sql');
    const open = /CREATE OR REPLACE FUNCTION public\.open_cash_register\([\s\S]*?\n\$\$;/.exec(sql)?.[0] ?? '';
    assert.ok(open.length > 200, 'função redefinida');
    assert.ok(norm(open).includes('p_company_id UUID, p_account TEXT, p_initial_cents BIGINT'), 'mesma assinatura da 016');
    assert.ok(open.includes('FROM public.financial_accounts a'));
    assert.ok(open.includes('a.is_active'), 'só conta ativa');
    assert.ok(open.includes('lower(a.name) = lower(v_account)'), 'sem diferenciar maiúsculas');
    assert.ok(open.includes("ERRCODE = 'NF007'") && open.includes("ERRCODE = 'NF006'") && open.includes("ERRCODE = 'NF001'"));
    assert.ok(open.includes('VALUES (p_company_id, v_canonical, p_initial_cents, auth.uid())'), 'grava o nome cadastrado');
    assert.ok(open.includes("has_company_role(p_company_id, ARRAY['company_admin'])"), 'só administrador');
    assert.ok(open.includes('SECURITY INVOKER') && open.includes('SET search_path = public, auth'));
    assert.equal(/SECURITY DEFINER/.test(sql), false, 'nenhuma função com SECURITY DEFINER');
    const n = norm(sql);
    assert.ok(n.includes('REVOKE ALL ON FUNCTION public.open_cash_register(UUID, TEXT, BIGINT) FROM PUBLIC'));
    assert.ok(n.includes('GRANT EXECUTE ON FUNCTION public.open_cash_register(UUID, TEXT, BIGINT) TO authenticated'));
    // Não mexe em caixas (caixa fechado é congelado) nem em movimentos.
    assert.equal(/ALTER TABLE public\.cash_(registers|movements)/i.test(sql), false, 'sem ALTER nas tabelas de caixa');
    assert.equal(/UPDATE\s+public\.cash_(registers|movements)/i.test(sql), false, 'sem UPDATE nas tabelas de caixa');
    assert.equal(/INSERT\s+INTO\s+public\.cash_(registers|movements)\s*\(/i.test(sql.replace(open, '')), false, 'só a função insere caixa');
    assert.equal(/\bROLLBACK\s*;/i.test(sql), false);
    return 'open_cash_register exige conta ativa; caixas e movimentos intactos';
  });

  await runTest('8. Migração 017: cadastro inicial a partir dos caixas existentes, repetível', () => {
    const sql = read('supabase/migrations/017_f6_financial_accounts.sql');
    const n = norm(sql);
    assert.ok(n.includes('INSERT INTO public.financial_accounts (company_id, name) SELECT DISTINCT ON (r.company_id, lower(btrim(r.account)))'));
    assert.ok(n.includes('FROM public.cash_registers r'));
    assert.ok(n.includes('ON CONFLICT DO NOTHING'), 'rodar de novo não duplica');
    assert.ok(/IF NOT EXISTS|CREATE OR REPLACE|DROP (TRIGGER|POLICY) IF EXISTS/.test(sql), 'idempotente');
    const ver = read('supabase/verification/017_f6_financial_accounts_verification.sql');
    assert.ok(ver.includes('financial_accounts') && ver.includes('Esperado'));
    assert.equal(/\b(INSERT|UPDATE|DELETE|DROP|ALTER)\b/i.test(ver.replace(/--.*$/gm, '')), false, 'conferência só lê');
    return 'cadastra os nomes já usados; conferência somente leitura';
  });

  await runTest('9. Servidor: escopo, nome vindo do cadastro, logs sem nome, sem exclusão', () => {
    const repo = read('server/financialAccountsRepository.ts');
    assert.equal((repo.match(/assertCompanyScope\(actor, companyId, \['company_admin', 'company_agent'\]\)/g) || []).length, 1, 'listar: admin e atendente');
    assert.equal((repo.match(/assertCompanyScope\(actor, companyId, \['company_admin'\]\)/g) || []).length, 2, 'cadastrar e ativar/desativar: só administrador');
    assert.equal(/\.eq\('company_id', scope\.companyId\)/.test(repo), true, 'filtra por empresa');
    assert.equal(/\.delete\(\)/.test(repo), false, 'sem exclusão');
    assert.equal(/email/i.test(repo), false);
    assert.equal(/details:\s*\{[^}]*(name|account\b)/.test(repo), false, 'logs sem o nome da conta');
    assert.ok(repo.includes('update({ is_active: checked.value.is_active })'), 'só is_active é atualizado');
    assert.equal(/update\(\{[^}]*name/.test(repo), false, 'nunca atualiza o nome');

    const main = read('server/tenantRepository.ts');
    assert.ok(main.includes('async function findActiveAccountName'));
    const iFind = main.indexOf('await findActiveAccountName(db, scope.companyId');
    const iRpc = main.indexOf("db.rpc('open_cash_register'");
    assert.ok(iFind > 0 && iRpc > iFind, 'confere a conta antes de chamar o banco');
    assert.ok(main.includes('p_account: registered'), 'envia o nome cadastrado');
    assert.ok(main.includes("'ACCOUNT_NOT_REGISTERED'"));
    // O trecho do caixa (F6 fatia 2) não ganha funções de conta: o f6b conta as chamadas dele.
    const cash = main.slice(main.indexOf('// F6 (fatia 2)'));
    assert.equal((cash.match(/assertCompanyScope\(actor, companyId, \['company_admin'\]\)/g) || []).length, 3);
    assert.equal((cash.match(/assertCompanyScope\(actor, companyId, \['company_admin', 'company_agent'\]\)/g) || []).length, 2);
    assert.equal(/createFinancialAccount|setFinancialAccountActive/.test(main), false);
    return 'escopo certo, nome cadastrado enviado ao banco, trecho do caixa preservado';
  });

  await runTest('10. Rotas: listar, cadastrar e ativar/desativar, com login e limite de requisições', () => {
    const server = read('server.ts');
    assert.ok(server.includes("from './server/financialAccountsRepository'"));
    const get = /app\.get\('\/api\/companies\/:companyId\/financial-accounts'[^\n]*/.exec(server)?.[0] ?? '';
    const post = /app\.post\('\/api\/companies\/:companyId\/financial-accounts'[^\n]*/.exec(server)?.[0] ?? '';
    const patch = /app\.patch\('\/api\/companies\/:companyId\/financial-accounts\/:accountId'[^\n]*/.exec(server)?.[0] ?? '';
    for (const [label, line] of [['GET', get], ['POST', post], ['PATCH', patch]] as const) {
      assert.ok(line.length > 0, `${label} existe`);
      assert.ok(line.includes('sameOriginTestGuard') && line.includes('requireAuth'), `${label} com login`);
    }
    assert.ok(post.includes('configRateLimiter') && patch.includes('configRateLimiter'), 'escrita com limite');
    assert.equal(/app\.delete\('\/api\/companies\/:companyId\/financial-accounts/.test(server), false, 'sem rota de exclusão');
    return 'GET, POST e PATCH protegidos; nenhuma rota DELETE';
  });

  await runTest('11. Menu, rota, aba e script', () => {
    assert.equal(TAB_TO_PATH.contas, '/contas');
    assert.equal(pathToTab('/contas'), 'contas');
    assert.equal(pathToTab('/contas/'), 'contas');
    assert.ok(read('src/app/SessionProvider.tsx').includes("'contas'"));
    const layout = read('src/app/AppLayout.tsx');
    assert.ok(/to: '\/ajustes',\s*\n\s*match: \['\/equipe', '\/contas', '\/catalogo', '\/tabelas'\]/.test(layout), 'menu único Ajustes cobre /contas');
    const shell = read('src/components/settings/SettingsShell.tsx');
    assert.ok(/canSeeAccounts \? \[\{ label: 'Contas', to: '\/contas' \}\]/.test(shell), 'aba Contas condicionada');
    assert.ok(/const canSeeAccounts = canSeeTeam;/.test(shell), 'mesma regra da Equipe: só administrador');
    assert.ok(read('src/routes/contas.tsx').includes("createFileRoute('/contas')"));
    assert.ok(read('package.json').includes('"test:accounts"'));
    const phase10 = read('tests/phase10.test.ts');
    assert.ok(phase10.includes("'017_f6_financial_accounts.sql'") && phase10.includes("'017_f6_financial_accounts_verification.sql'"));
    return 'rota /contas, aba só para administrador, script e phase10 com a 017';
  });

  await runTest('12. Tela de Contas: sem nome editável, sem armazenamento local, API com token', () => {
    const panel = read('src/components/settings/AccountsPanel.tsx');
    for (const text of ['Contas cadastradas', 'Nova conta', 'Cadastrar', 'Desativar', 'Reativar', 'Nenhuma conta cadastrada ainda']) {
      assert.ok(panel.includes(text), `tela: ${text}`);
    }
    assert.ok(panel.includes('não pode ser alterado'), 'avisa que o nome não muda');
    assert.equal(/localStorage|sessionStorage|VITE_/.test(panel), false);
    assert.equal(/renomear|Renomear|Editar nome/.test(panel), false, 'sem botão de renomear');
    const api = read('src/components/settings/accountsApi.ts');
    assert.ok(api.includes('Authorization: `Bearer ${token}`'));
    assert.equal(/'DELETE'/.test(api), false, 'sem exclusão');
    assert.ok(api.includes("'PATCH'") && api.includes('{ is_active: boolean }'), 'só ativa e desativa');
    return 'só cadastrar e ativar/desativar; token no cabeçalho';
  });

  await runTest('13. Abrir caixa: conta escolhida da lista de contas ativas', () => {
    const tab = read('src/components/finance/CashRegisterTab.tsx');
    assert.ok(tab.includes('fetchFinancialAccounts'), 'carrega as contas');
    assert.ok(tab.includes('data.items.filter((a) => a.is_active)'), 'só contas ativas');
    assert.ok(tab.includes('<select') && tab.includes('Escolha a conta'), 'lista no lugar do texto livre');
    assert.equal(tab.includes('placeholder="Ex.: Caixa da recepção"'), false, 'sem campo de texto livre para a conta');
    assert.ok(tab.includes('Nenhuma conta ativa cadastrada') && tab.includes("to={'/contas' as never}"), 'sem contas: leva para Ajustes > Contas');
    assert.ok(/disabled=\{saving \|\| accounts === null \|\| accounts\.length === 0\}/.test(tab), 'sem conta, sem abrir');
    for (const text of ['Fechamento de caixa', 'caixas em aberto', 'Abrir caixa', 'Saldo inicial']) {
      assert.ok(tab.includes(text), `texto mantido: ${text}`);
    }
    return 'lista de contas ativas, aviso com link quando não há conta';
  });

  await runTest('14. Ajuda cita Ajustes > Contas e não promete renomear', () => {
    const all = JSON.stringify([HELP_TOPICS, HELP_FAQS]);
    assert.ok(all.includes('Ajustes > Contas'));
    const faq = HELP_FAQS.find((f) => f.id === 'faq-conta-renomear');
    assert.ok(faq && faq.audience === 'team' && faq.answer.includes('Não.'));
    const noCash = HELP_FAQS.find((f) => f.id === 'faq-sem-conta-caixa');
    assert.ok(noCash && noCash.audience === 'finance');
    const ids = [...HELP_TOPICS.map((t) => t.id), ...HELP_FAQS.map((f) => f.id)];
    assert.equal(new Set(ids).size, ids.length, 'ids únicos');
    return 'guias e perguntas atualizados, ids únicos';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes de Contas passaram.');
}

main();
