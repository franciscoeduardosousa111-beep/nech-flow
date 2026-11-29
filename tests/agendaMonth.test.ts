import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MONTH_GRID_DAYS,
  firstOfMonth,
  inSameMonth,
  monthGridDays,
  monthGridStart,
  monthTitle,
  shiftMonthFirst,
} from '../src/lib/agendaMonth';

// Estes testes NÃO usam rede, servidor ligado nem Supabase. Datas de calendário inventadas.

let failures = 0;
function runTest(name: string, fn: () => string) {
  try {
    console.log(`✅ [PASS] ${name} — ${fn()}`);
  } catch (err: any) {
    failures += 1;
    console.error(`❌ [FAIL] ${name} — ${err?.message || err}`);
  }
}

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

runTest('1. Início da grade: sempre uma segunda-feira, no mês ou antes dele', () => {
  assert.equal(firstOfMonth('2026-11-29'), '2026-11-01');
  assert.equal(monthGridStart('2026-11-29'), '2026-10-26'); // 1º/11/2026 é domingo
  assert.equal(monthGridStart('2026-06-15'), '2026-06-01'); // 1º/06/2026 é segunda
  assert.equal(monthGridStart('2027-01-20'), '2026-12-28'); // atravessa o ano
  return 'domingo, segunda e virada de ano';
});

runTest('2. A grade tem 42 dias seguidos e cabe no limite de 62 dias do servidor', () => {
  const days = monthGridDays('2026-11-10');
  assert.equal(MONTH_GRID_DAYS, 42);
  assert.equal(days.length, 42);
  assert.equal(days[0], '2026-10-26');
  assert.equal(days[41], '2026-12-06');
  assert.ok(days.includes('2026-11-01') && days.includes('2026-11-30'), 'o mês inteiro está na grade');
  assert.equal(new Set(days).size, 42);
  assert.ok(MONTH_GRID_DAYS <= 62);
  const feb = monthGridDays('2026-02-14'); // fevereiro de 28 dias
  assert.ok(feb.includes('2026-02-28') && feb.length === 42);
  return '42 dias, mês completo dentro dela, fevereiro incluso';
});

runTest('3. Anterior e Próximo andam um mês, sempre para o dia 1º', () => {
  assert.equal(shiftMonthFirst('2026-12-15', 1), '2027-01-01');
  assert.equal(shiftMonthFirst('2027-01-20', -1), '2026-12-01');
  assert.equal(shiftMonthFirst('2026-01-31', -1), '2025-12-01');
  assert.equal(shiftMonthFirst('2026-01-31', 1), '2026-02-01');
  assert.equal(shiftMonthFirst('2026-03-31', -1), '2026-02-01'); // sem pular fevereiro
  return 'virada de ano nos dois sentidos e dia 31 sem pular mês';
});

runTest('4. Título e mês de referência', () => {
  assert.equal(monthTitle('2026-11-29'), 'novembro de 2026');
  assert.equal(monthTitle('2027-03-01'), 'março de 2027');
  assert.equal(inSameMonth('2026-11-01', '2026-11-30'), true);
  assert.equal(inSameMonth('2026-10-31', '2026-11-01'), false);
  assert.equal(inSameMonth('2025-11-10', '2026-11-10'), false, 'mesmo mês de outro ano não vale');
  return 'nome do mês em português e comparação com ano';
});

runTest('5. Tela: botão Mês, consulta de 42 dias, clique no dia abre a visão Dia, sem exemplo', () => {
  const panel = read('src/components/agenda/AgendaPanel.tsx');
  assert.ok(panel.includes("['month', 'Mês']"));
  assert.ok(panel.includes('MONTH_GRID_DAYS') && panel.includes('shiftMonthFirst'));
  assert.ok(panel.includes("setView('day')"), 'clicar no dia abre a visão Dia');
  const grid = read('src/components/agenda/AgendaMonthGrid.tsx');
  assert.equal(/Dados de exemplo|mock|Math\.random/i.test(panel + grid), false);
  assert.equal(/\.(delete|remove)\(/.test(grid), false, 'a grade só mostra, não altera nada');
  assert.ok(read('package.json').includes('"test:agenda-mes"'));
  return 'botão, janela de 42 dias, clique abre o dia, só leitura e script test:agenda-mes';
});

if (failures > 0) {
  console.error(`\n${failures} teste(s) falharam.`);
  process.exit(1);
}
console.log('\nTodos os testes da visão Mês passaram.');
