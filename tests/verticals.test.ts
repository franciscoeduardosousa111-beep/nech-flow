import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { COMPANY_VERTICALS } from '../server/companySettings';
import {
  DEFAULT_VERTICAL,
  isVerticalKey,
  temModulo,
  verticalList,
  verticals,
  type AbaFicha,
  type VerticalKey,
} from '../src/config/verticals';
import { textosVertical } from '../src/lib/verticalText';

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

const CHAVES: VerticalKey[] = [
  'odontologia',
  'medicina',
  'veterinaria',
  'fisioterapia',
  'psicologia',
  'estetica',
  'restaurante',
  'padaria',
  'loja',
  'servicos',
];

// Os 3 rótulos que já existiam antes desta etapa: não podem mudar de valor.
const ROTULOS_ANTIGOS: Record<VerticalKey, [string, string, string]> = {
  odontologia: ['Pacientes', 'Consultas', 'Faturamento'],
  medicina: ['Pacientes', 'Consultas', 'Faturamento'],
  veterinaria: ['Pets e tutores', 'Consultas', 'Faturamento'],
  fisioterapia: ['Pacientes', 'Sessões', 'Faturamento'],
  psicologia: ['Pacientes', 'Sessões', 'Faturamento'],
  estetica: ['Clientes', 'Agendamentos', 'Receitas'],
  restaurante: ['Clientes', 'Reservas', 'Receitas'],
  padaria: ['Clientes', 'Encomendas', 'Receitas'],
  loja: ['Clientes', 'Pedidos', 'Receitas'],
  servicos: ['Clientes', 'Ordens de serviço', 'Receitas'],
};

const TODOS = ['clientes', 'agenda', 'vendas', 'mensagens', 'financeiro', 'ia'];

async function main() {
  await runTest('1. As 10 chaves batem com o servidor e com o CHECK da migração 011', () => {
    assert.equal(verticalList.length, 10);
    assert.deepEqual([...Object.keys(verticals)].sort(), [...CHAVES].sort());
    assert.deepEqual([...COMPANY_VERTICALS].sort(), [...CHAVES].sort());
    const sql = read('supabase/migrations/011_f1_company_vertical_settings.sql');
    for (const v of CHAVES) assert.ok(sql.includes(`'${v}'`), `vertical ${v} ausente na migração 011`);
    for (const v of CHAVES) {
      assert.equal(verticals[v].id, v);
      assert.equal(isVerticalKey(v), true);
    }
    assert.equal(isVerticalKey('imobiliaria'), false);
    assert.equal(isVerticalKey(undefined), false);
    assert.equal(DEFAULT_VERTICAL, 'odontologia');
    return '10 chaves iguais em config, servidor e banco';
  });

  await runTest('2. Os 3 rótulos antigos continuam com os mesmos valores', () => {
    for (const v of CHAVES) {
      const r = verticals[v].rotulos;
      assert.deepEqual([r.clientes, r.agenda, r.financeiro], ROTULOS_ANTIGOS[v], v);
    }
    return 'clientes, agenda e financeiro intactos nas 10 verticais';
  });

  await runTest('3. Rótulos novos: singular, profissional e venda preenchidos', () => {
    for (const v of CHAVES) {
      const r = verticals[v].rotulos;
      for (const campo of ['cliente', 'agendamento', 'profissional', 'profissionais', 'venda'] as const) {
        assert.equal(typeof r[campo], 'string', `${v}.${campo}`);
        assert.ok(r[campo].trim().length > 0, `${v}.${campo} vazio`);
        assert.equal(r[campo], r[campo].trim(), `${v}.${campo} com espaço nas pontas`);
      }
      assert.ok(['m', 'f'].includes(verticals[v].generoAgendamento), `${v} sem gênero`);
    }
    assert.equal(verticals.odontologia.rotulos.cliente, 'Paciente');
    assert.equal(verticals.veterinaria.rotulos.cliente, 'Tutor');
    assert.equal(verticals.padaria.rotulos.venda, 'Encomenda');
    assert.equal(verticals.restaurante.rotulos.venda, 'Pedido');
    assert.equal(verticals.servicos.rotulos.profissional, 'Técnico');
    return 'singulares, profissionais e venda definidos para as 10';
  });

  await runTest('4. Módulos: Psicologia sem Vendas, Loja sem Agenda, as outras 8 completas', () => {
    for (const v of CHAVES) {
      const m = verticals[v].modulos;
      assert.ok(m.includes('clientes'), `${v} precisa de clientes`);
      assert.equal(new Set(m).size, m.length, `${v} com módulo repetido`);
      if (v === 'psicologia') {
        assert.deepEqual([...m].sort(), TODOS.filter((x) => x !== 'vendas').sort());
        assert.equal(temModulo(verticals[v], 'vendas'), false);
        assert.equal(temModulo(verticals[v], 'agenda'), true);
      } else if (v === 'loja') {
        assert.deepEqual([...m].sort(), TODOS.filter((x) => x !== 'agenda').sort());
        assert.equal(temModulo(verticals[v], 'agenda'), false);
        assert.equal(temModulo(verticals[v], 'vendas'), true);
      } else {
        assert.deepEqual([...m].sort(), [...TODOS].sort(), v);
      }
    }
    return 'Psicologia sem Vendas; Loja sem Agenda; demais com os 6 módulos';
  });

  await runTest('5. Abas da ficha e seus nomes', () => {
    const COMPLETAS: AbaFicha[] = ['sobre', 'orcamentos', 'servicos', 'questionario', 'imagens', 'documentos', 'debitos'];
    for (const v of CHAVES) {
      const d = verticals[v];
      assert.equal(d.abasFicha[0], 'sobre', `${v}: Sobre vem primeiro`);
      assert.ok(d.abasFicha.includes('debitos'), `${v}: Débitos sempre presente`);
      assert.equal(new Set(d.abasFicha).size, d.abasFicha.length);
      for (const aba of d.abasFicha) assert.ok(COMPLETAS.includes(aba), `${v}: aba ${aba} desconhecida`);
      for (const aba of COMPLETAS) assert.ok(d.nomesAbas[aba].length > 0, `${v}: nome da aba ${aba}`);
    }
    assert.deepEqual(verticals.restaurante.abasFicha, ['sobre', 'orcamentos', 'debitos']);
    assert.deepEqual(verticals.padaria.abasFicha, ['sobre', 'orcamentos', 'debitos']);
    assert.deepEqual(verticals.loja.abasFicha, ['sobre', 'orcamentos', 'documentos', 'debitos']);
    for (const v of ['restaurante', 'padaria', 'loja'] as const) assert.equal(verticals[v].nomesAbas.orcamentos, 'Pedidos');
    assert.equal(verticals.odontologia.abasFicha.length, 7);
    assert.equal(verticals.odontologia.nomesAbas.servicos, 'Tratamentos');
    assert.equal(verticals.odontologia.nomesAbas.questionario, 'Anamnese');
    assert.equal(verticals.servicos.nomesAbas.questionario, 'Checklist');
    assert.equal(verticals.estetica.nomesAbas.questionario, 'Ficha de avaliação');
    return 'abas completas, de pedidos e de loja; nomes por vertical';
  });

  await runTest('6. Mapa de regiões e hora marcada', () => {
    const esperado: Record<VerticalKey, string> = {
      odontologia: 'dental',
      medicina: 'corpo',
      veterinaria: 'animal',
      fisioterapia: 'corpo',
      psicologia: 'corpo',
      estetica: 'corpo',
      restaurante: 'nenhum',
      padaria: 'nenhum',
      loja: 'nenhum',
      servicos: 'veiculo',
    };
    for (const v of CHAVES) assert.equal(verticals[v].mapaRegioes, esperado[v], v);
    for (const v of CHAVES) assert.equal(verticals[v].comHorario, v !== 'padaria', `${v}.comHorario`);
    return '5 tipos de mapa; só a Padaria sem hora marcada';
  });

  await runTest('7. Frases com o gênero certo', () => {
    const o = textosVertical(verticals.odontologia);
    assert.equal(o.novo, 'Nova consulta');
    assert.equal(o.nenhum, 'Nenhuma consulta');
    assert.equal(o.proximo, 'Próxima consulta');
    assert.equal(o.futuro, 'futura');
    assert.equal(o.artigo, 'a');
    assert.equal(o.deArtigo, 'da');
    assert.equal(o.singular, 'consulta');
    assert.equal(o.plural, 'consultas');
    assert.equal(o.cliente, 'Paciente');
    assert.equal(o.clienteMin, 'paciente');
    assert.equal(o.profissional, 'Dentista');

    const l = textosVertical(verticals.loja);
    assert.equal(l.novo, 'Novo pedido');
    assert.equal(l.nenhum, 'Nenhum pedido');
    assert.equal(l.proximo, 'Próximo pedido');
    assert.equal(l.futuro, 'futuro');
    assert.equal(l.artigo, 'o');
    assert.equal(l.deArtigo, 'do');

    assert.equal(textosVertical(verticals.servicos).novo, 'Nova ordem de serviço');
    assert.equal(textosVertical(verticals.servicos).plural, 'ordens de serviço');
    assert.equal(textosVertical(verticals.padaria).novo, 'Nova encomenda');
    assert.equal(textosVertical(verticals.estetica).novo, 'Novo agendamento');
    assert.equal(textosVertical(verticals.fisioterapia).nenhum, 'Nenhuma sessão');
    assert.equal(textosVertical(verticals.restaurante).novo, 'Nova reserva');
    assert.equal(textosVertical(verticals.veterinaria).clienteMin, 'tutor');

    // Nenhuma vertical gera "Novo consulta" nem "Nova pedido".
    for (const v of CHAVES) {
      const t = textosVertical(verticals[v]);
      const fem = verticals[v].generoAgendamento === 'f';
      assert.ok(t.novo.startsWith(fem ? 'Nova ' : 'Novo '), `${v}: ${t.novo}`);
      assert.ok(t.nenhum.startsWith(fem ? 'Nenhuma ' : 'Nenhum '), `${v}: ${t.nenhum}`);
      assert.equal(t.deArtigo, fem ? 'da' : 'do');
    }
    return 'Nova consulta, Novo pedido, Nova ordem de serviço, Nenhuma sessão…';
  });

  await runTest('8. Menu: Agenda e Vendas seguem os módulos; o resto do menu não mudou', () => {
    const menu = read('src/app/AppLayout.tsx');
    // Agora o código está formatado com label e to em linhas separadas
    assert.ok(menu.includes("label: verticalData.rotulos.agenda,") && menu.includes("to: '/agenda'"), 'item Agenda com rótulo da vertical');
    assert.ok(menu.includes("temModulo(verticalData, 'agenda')"));
    assert.ok(menu.includes("temModulo(verticalData, 'vendas')"));
    assert.ok(menu.includes("ROTULOS_DOS_MODULOS") && menu.includes("temModulo"), 'importa ROTULOS_DOS_MODULOS e temModulo');
    assert.ok(menu.includes("label: verticalData.rotulos.clientes,") && menu.includes("to: '/clientes'"));
    assert.ok(menu.includes("label: 'Financeiro',") && menu.includes("to: '/financeiro'"));
    assert.ok(menu.includes("label: 'Estoque',") && menu.includes("to: '/estoque'"));
    assert.ok(menu.includes("match: ['/equipe', '/contas', '/catalogo', '/tabelas']"));
    return 'Agenda e Vendas condicionais; Clientes, Financeiro, Estoque e Ajustes iguais';
  });

  await runTest('9. As telas usam os textos da vertical (sem "agendamento" fixo)', () => {
    const agenda = read('src/components/agenda/AgendaPanel.tsx');
    assert.ok(agenda.includes('textosVertical(vertical)'));
    assert.ok(agenda.includes('{txt.novo}'));
    assert.ok(agenda.includes('{txt.nenhum} neste período.'));
    for (const velho of ['> Novo agendamento', '>Novo agendamento<', 'Nenhum agendamento neste período', 'Editar agendamento']) {
      assert.equal(agenda.includes(velho), false, `AgendaPanel ainda tem "${velho}"`);
    }
    const form = read('src/components/agenda/AppointmentForm.tsx');
    assert.ok(form.includes('textosVertical(vertical)'));
    assert.equal(form.includes('Escolha o cliente do agendamento'), false);
    assert.equal(form.includes('Cadastre o cliente primeiro'), false);
    const ficha = read('src/components/customers/CustomerDetailPanel.tsx');
    assert.ok(ficha.includes('{txt.proximo}'));
    // A aba agendamentos usa vertical.nomesAbas['agendamentos'] (definido por vertical)
    assert.ok(ficha.includes("vertical.nomesAbas['agendamentos']") || ficha.includes('vertical.nomesAbas[aba]'));
    assert.equal(ficha.includes('Próximo agendamento'), false);
    const lista = read('src/components/customers/CustomerAppointments.tsx');
    assert.ok(lista.includes('textosVertical(vertical)'));
    assert.equal(lista.includes('Nenhum agendamento'), false);
    return 'Agenda, formulário, ficha e lista da ficha lendo a vertical';
  });

  await runTest('10. Arquivos novos sem rede, sem armazenamento e sem as palavras proibidas de dinheiro', () => {
    for (const rel of ['src/config/verticals.ts', 'src/lib/verticalText.ts']) {
      const src = read(rel);
      for (const proibido of ['fetch(', 'localStorage', 'sessionStorage', 'parseFloat', 'toFixed(', 'VITE_', 'setInterval']) {
        assert.equal(src.includes(proibido), false, `${rel} não deve usar ${proibido}`);
      }
      assert.equal(/cron/i.test(src), false, `${rel} não deve citar cron`);
    }
    return 'funções puras, sem rede nem relógio';
  });

  await runTest('11. Script e arquivos da entrega', () => {
    assert.ok(read('package.json').includes('"test:verticals": "tsx tests/verticals.test.ts"'));
    return 'test:verticals no package.json';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes das verticais passaram.');
}

main();
