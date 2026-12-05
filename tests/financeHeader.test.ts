import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const painel = read('src/components/finance/FinancePanel.tsx');
const rota = read('src/routes/financeiro.tsx');
const ramoDemo = painel.slice(painel.indexOf('// Modo demo pós-diagnóstico'), painel.indexOf('// O "hoje"'));
const ramoReal = painel.slice(painel.indexOf('const formOpen ='));

describe('Etapa 6f-1 - Financeiro: cabeçalho, abas e filtros no visual novo', () => {
  it('usa PageHeading, Button, SearchInput, Select e Tabs do tema', () => {
    expect(painel).toContain("from '../ui/custom/PageHeading'");
    expect(painel).toContain("from '../ui/custom/Button'");
    expect(painel).toContain("from '../ui/custom/SearchInput'");
    expect(painel).toContain("from '../ui/custom/Select'");
    expect(painel).toContain("from '../ui/custom/Tabs'");
    expect(painel).toContain('<PageHeading');
    expect(painel).toContain('title="Financeiro"');
    expect(painel).toContain('Receitas e despesas da empresa em um só lugar');
  });

  it('as três abas continuam na mesma ordem e a rota continua simples', () => {
    const i1 = painel.indexOf("['flow', 'Fluxo de caixa']");
    const i2 = painel.indexOf("['cash', 'Fechamento de caixa']");
    const i3 = painel.indexOf("['transactions', 'Transações']");
    expect(i1).toBeGreaterThan(-1);
    expect(i2).toBeGreaterThan(i1);
    expect(i3).toBeGreaterThan(i2);
    expect(ramoReal).toContain('<Tabs');
    expect(ramoReal).toContain('onChange={(id) => setTab(id as Tab)}');
    expect(ramoReal).toContain('role="tabpanel"');
    expect(rota).toContain('<FinancePanel />');
  });

  it('empresa real: botões de lançar só para quem pode escrever e abrem o formulário certo', () => {
    expect(ramoReal).toContain('canWrite && (');
    expect(ramoReal).toContain("setFormKind('income')");
    expect(ramoReal).toContain("setFormKind('expense')");
    expect(ramoReal).toContain('Novo recebimento');
    expect(ramoReal).toContain('Nova despesa');
    expect(ramoReal).toContain('Seu perfil pode consultar o financeiro, mas só administradores registram e alteram lançamentos.');
  });

  it('empresa real: mês anterior/próximo, "Este mês" e os filtros continuam ligados aos mesmos estados', () => {
    expect(ramoReal).toContain('aria-label="Mês anterior"');
    expect(ramoReal).toContain('aria-label="Próximo mês"');
    expect(ramoReal).toContain('setMonthRef(monthBounds(today).from)');
    expect(ramoReal).toContain('onChange={setSearch}');
    expect(ramoReal).toContain('value={kindFilter}');
    expect(ramoReal).toContain('value={statusFilter}');
    expect(painel).toContain("label: `${KIND_LABEL.income}s`");
    expect(painel).toContain('Todas as situações');
    expect(painel).toContain('Buscar por descrição, categoria ou cliente');
  });

  it('empresa real: totais, meta, tabelas e formulário não foram tocados', () => {
    expect(ramoReal).toContain('totals.incomePaid');
    expect(ramoReal).toContain('totals.incomePlanned - totals.expensePlanned');
    expect(ramoReal).toContain('<SalesGoalCard');
    expect(ramoReal).toContain('<CashRegisterTab');
    expect(ramoReal).toContain('<CashFlowTable');
    expect(ramoReal).toContain('<TransactionsTab');
    expect(ramoReal).toContain('<EntryForm');
    expect(painel).toContain('openRegisters.length === 1');
    expect(ramoReal).toContain('Lançamentos pagos aparecem no dia do pagamento');
  });

  it('demonstração: botões, abas, busca e filtros ficam desligados, com o aviso de exemplo', () => {
    expect(ramoDemo).toContain('Exemplo fictício — nada é salvo');
    expect((ramoDemo.match(/Disponível na conta real/g) ?? []).length).toBeGreaterThanOrEqual(4);
    expect(ramoDemo).toContain('<Button variant="primary" disabled');
    expect((ramoDemo.match(/disabled/g) ?? []).length).toBeGreaterThanOrEqual(6);
    expect(ramoDemo).not.toContain('<Tabs');
    expect(ramoDemo).not.toContain('onClick');
    expect(ramoDemo).not.toContain('fetch(');
    expect(ramoDemo).not.toContain('localStorage');
  });

  it('estados sem acesso continuam com as mesmas mensagens', () => {
    expect(painel).toContain('Você está no modo demonstração. Entre com uma conta e abra uma empresa para registrar e ver o financeiro real.');
    expect(painel).toContain('Seu perfil não tem acesso ao financeiro. Peça a um administrador da empresa se precisar consultar.');
  });
});
