import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { HELP_FAQS, HELP_TOPICS, audienceAllowed, matchesHelpQuery } from '../src/lib/helpContent';
import { TAB_TO_PATH, pathToTab } from '../src/app/tabRoutes';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.

function read(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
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

async function main() {
  await runTest('1. Conteúdo: ids únicos e nada vazio', () => {
    const ids = [...HELP_TOPICS.map((t) => t.id), ...HELP_FAQS.map((f) => f.id)];
    assert.equal(new Set(ids).size, ids.length, 'ids repetidos');
    for (const t of HELP_TOPICS) {
      assert.ok(t.title.trim() && t.summary.trim(), `tópico ${t.id} sem título ou resumo`);
      assert.ok(t.steps.length > 0 && t.steps.every((s) => s.trim()), `tópico ${t.id} sem passos`);
    }
    for (const f of HELP_FAQS) assert.ok(f.question.trim() && f.answer.trim(), `pergunta ${f.id} vazia`);
    return `${HELP_TOPICS.length} guias e ${HELP_FAQS.length} perguntas`;
  });

  await runTest('2. Audiência: Financeiro só para quem pode ler; Equipe só para administrador', () => {
    assert.equal(audienceAllowed('all', false, false), true);
    assert.equal(audienceAllowed('finance', false, false), false);
    assert.equal(audienceAllowed('finance', true, false), true);
    assert.equal(audienceAllowed('team', true, false), false);
    assert.equal(audienceAllowed('team', true, true), true);
    const visible = HELP_TOPICS.filter((t) => audienceAllowed(t.audience, false, false));
    assert.ok(visible.length > 0 && visible.every((t) => t.audience === 'all'));
    const financeTopics = HELP_TOPICS.filter((t) => t.audience === 'finance').map((t) => t.id);
    assert.ok(financeTopics.includes('financeiro') && financeTopics.includes('fechamento-de-caixa'));
    return 'sem acesso ao financeiro, só os guias gerais aparecem';
  });

  await runTest('3. Busca ignora acento e maiúscula', () => {
    assert.equal(matchesHelpQuery('Fechamento de caixa', 'CAIXA'), true);
    assert.equal(matchesHelpQuery('Transações', 'transacoes'), true);
    assert.equal(matchesHelpQuery('Agenda', 'estoque'), false);
    assert.equal(matchesHelpQuery('Agenda', '   '), true);
    return 'busca vazia mostra tudo; acento não atrapalha';
  });

  await runTest('4. Ajuda não promete o que não existe', () => {
    const all = JSON.stringify([HELP_TOPICS, HELP_FAQS]).toLowerCase();
    for (const banned of ['comiss', 'aniversari', 'estoque', 'meta de vendas', 'whatsapp de suporte', '@']) {
      assert.equal(all.includes(banned), false, `não deve citar "${banned}"`);
    }
    return 'sem comissões, aniversariantes, estoque nem canal de contato inventado';
  });

  await runTest('5. Rota, aba e menu', () => {
    assert.ok(fs.existsSync(path.join(process.cwd(), 'src/routes/ajuda.tsx')));
    assert.ok(read('src/routes/ajuda.tsx').includes("createFileRoute('/ajuda')"));
    assert.equal(TAB_TO_PATH.ajuda, '/ajuda');
    assert.equal(pathToTab('/ajuda'), 'ajuda');
    assert.equal(pathToTab('/ajuda/'), 'ajuda');
    assert.ok(read('src/app/SessionProvider.tsx').includes("'ajuda'"));
    const layout = read('src/app/AppLayout.tsx');
    assert.ok(layout.includes("label: 'Ajuda', to: '/ajuda'"));
    return 'rota /ajuda, aba "ajuda" e item no menu Conta';
  });

  await runTest('6. Tela e conteúdo sem rede, sem chave e sem float', () => {
    for (const rel of ['src/components/help/HelpPanel.tsx', 'src/lib/helpContent.ts', 'src/routes/ajuda.tsx']) {
      const src = read(rel);
      assert.equal(/fetch\(|XMLHttpRequest|WebSocket/.test(src), false, `${rel} sem rede`);
      assert.equal(/VITE_/.test(src), false, `${rel} sem VITE_`);
      assert.equal(/localStorage|sessionStorage/.test(src), false, `${rel} sem armazenamento local`);
    }
    assert.ok(read('package.json').includes('"test:help"'));
    return 'páginas só de leitura; script test:help no package.json';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes da Ajuda passaram.');
}

main();
