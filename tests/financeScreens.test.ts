import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const painel = read('src/components/finance/FinancePanel.tsx');
const meta = read('src/components/finance/SalesGoalCard.tsx');
const fluxo = read('src/components/finance/CashFlowTable.tsx');
const transacoes = read('src/components/finance/TransactionsTab.tsx');
const caixaAba = read('src/components/finance/CashRegisterTab.tsx');
const gaveta = read('src/components/finance/CashRegisterDrawer.tsx');
const form = read('src/components/finance/EntryForm.tsx');

describe('Etapa 6f-2/3/4 - Financeiro: meta, tabelas, fechamento de caixa e formulário no visual novo', () => {
  it('meta de vendas usa Card, Button e Input do tema e mantém as regras', () => {
    expect(meta).toContain("from '../ui/custom/Card'");
    expect(meta).toContain("from '../ui/custom/Button'");
    expect(meta).toContain("from '../ui/custom/Input'");
    expect(meta).toContain('<Card');
    expect(meta).toContain('canWrite && !editing && data');
    expect(meta).toContain("'Definir meta'");
    expect(meta).toContain('id="sales-goal-input"');
    expect(meta).toContain('role="progressbar"');
    expect(meta).toContain('parseMoneyToCents(input)');
    expect(meta).toContain('Conta só receitas já pagas no mês.');
  });

  it('tabelas usam EmptyState e mantêm os textos e a regra do caixa fechado', () => {
    expect(fluxo).toContain('<EmptyState');
    expect(fluxo).toContain('Nenhum lançamento neste mês');
    expect(fluxo).toContain('Nenhum lançamento com esses filtros');
    expect(fluxo).toContain('Este lançamento faz parte de um caixa fechado. Para corrigir, registre um novo lançamento.');
    expect(fluxo).toContain('onClick={() => onPay(e)}');
    expect(fluxo).toContain('onClick={() => onEdit(e)}');
    expect(fluxo).toContain('onClick={() => onCancelEntry(e)}');
    expect(transacoes).toContain('<EmptyState');
    expect(transacoes).toContain('Nenhum pagamento neste mês');
    expect(transacoes).toContain('<Card');
    expect(transacoes).toContain('summarizeByMethod(items)');
  });

  it('aba de caixa: Tabs do tema, Button, EmptyState e a escolha da conta continua uma lista', () => {
    expect(caixaAba).toContain('<Tabs');
    expect(caixaAba).toContain("{ id: 'open', label: 'Em aberto' }");
    expect(caixaAba).toContain("{ id: 'closed', label: 'Fechado' }");
    expect(caixaAba).toContain('<EmptyState');
    expect(caixaAba).toContain('<Button');
    expect(caixaAba).toContain('<select');
    expect(caixaAba).toContain('Escolha a conta');
    expect(caixaAba).toContain('openCashRegisterRequest(token, companyId, {');
    expect(caixaAba).toContain('<CashRegisterDrawer');
    expect(caixaAba).toContain('Nenhuma conta ativa cadastrada');
  });

  it('painel lateral do caixa: Button e Input do tema; aporte, retirada e fechamento seguem as mesmas regras', () => {
    expect(gaveta).toContain("from '../ui/custom/Button'");
    expect(gaveta).toContain("from '../ui/custom/Input'");
    expect(gaveta).toContain('label="Valor (R$)"');
    expect(gaveta).toContain('label="Valor contado (R$)"');
    expect(gaveta).toContain('A retirada não pode passar do saldo atual');
    expect(gaveta).toContain('void submitMovement(mode)');
    expect(gaveta).toContain('void submitClose()');
    expect(gaveta).toContain('disabled={saving || countedCents === null}');
    expect(gaveta).toContain('Depois de fechado, o caixa e os lançamentos dele não podem mais ser alterados.');
    expect(gaveta).toContain('role="dialog"');
  });

  it('formulário de lançamento: Input, Select e Button do tema, com as mesmas regras de caixa e validação', () => {
    expect(form).toContain("from '../ui/custom/Input'");
    expect(form).toContain("from '../ui/custom/Select'");
    expect(form).toContain("from '../ui/custom/Button'");
    expect(form).toContain("const showCash = form.status === 'paid' && form.method === 'cash';");
    expect(form).toContain('Não entrou em nenhum caixa');
    expect(form).toContain("e.target.value !== '__choose'");
    expect(form).toContain('Descreva o lançamento.');
    expect(form).toContain('Valor inválido. Digite um valor maior que zero, por exemplo 150,00.');
    expect(form).toContain('Escolha o caixa em que o dinheiro entrou ou marque "Não entrou em nenhum caixa".');
    expect(form).toContain('<CustomerPicker token={token}');
    expect(form).toContain('React.useId()');
    expect(form).toContain('type="submit"');
  });

  it('painel: formulário dentro de Card e lista da demonstração em Cards, tudo sem rede nem relógio', () => {
    expect(painel).toContain("from '../ui/custom/Card'");
    expect(painel).toContain('<Card className="!p-6">');
    const demo = painel.slice(painel.indexOf('// Modo demo pós-diagnóstico'), painel.indexOf('// O "hoje"'));
    expect(demo).toContain('Receitas de exemplo');
    expect(demo).toContain('Despesas de exemplo');
    expect(demo).toContain('Estoque de exemplo');
    expect(demo).toContain('<Card');
    expect(demo).not.toContain('fetch(');
    expect(demo).not.toContain('localStorage');
    expect(demo).not.toContain('setInterval');
  });

  it('nenhum arquivo do Financeiro ganhou ponto flutuante, variável de ambiente ou armazenamento local', () => {
    for (const src of [meta, fluxo, transacoes, caixaAba, gaveta, form]) {
      expect(src).not.toMatch(/parseFloat|toFixed\(/);
      expect(src).not.toMatch(/VITE_|localStorage|sessionStorage|setInterval/);
    }
  });
});
