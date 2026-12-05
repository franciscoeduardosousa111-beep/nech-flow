import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ler = (nome: string) => fs.readFileSync(path.join(process.cwd(), 'src/components/customers', nome), 'utf8');
const agenda = ler('CustomerAppointments.tsx');
const debitos = ler('CustomerDebits.tsx');

describe('Etapa 6b-3c - abas Agendamentos e Débitos no visual novo', () => {
  it('usam os componentes do tema', () => {
    for (const tela of [agenda, debitos]) {
      expect(tela).toContain('<Card');
      expect(tela).toContain('<EmptyState');
    }
    expect(debitos).toContain("<Badge tone={overdue ? 'danger' : 'warning'}>");
  });

  it('agendamentos: mesmas listas e vocabulário do setor', () => {
    expect(agenda).toContain('items={state.upcoming}');
    expect(agenda).toContain('items={state.past}');
    expect(agenda).toContain('title={`${txt.nenhum} neste período`}');
    expect(agenda).toContain('Ver na agenda');
  });

  it('débitos: continua só leitura, com os totais reais', () => {
    expect(debitos).toContain('formatBRL(totals.openCents)');
    expect(debitos).toContain('formatBRL(totals.overdueCents)');
    expect(debitos).toContain('Ver no financeiro');
    expect(debitos).not.toContain('<Button');
  });
});

describe('Etapa 6b-3d - tabela de preço do cliente no visual novo', () => {
  const tabela = ler('CustomerPriceTable.tsx');

  it('usa os componentes do tema', () => {
    for (const nome of ['<Card', '<Select', '<Button']) expect(tabela).toContain(nome);
  });

  it('mantém a opção padrão, o bloqueio e o botão só com mudança', () => {
    expect(tabela).toContain("{ value: '', label: 'Padrão (preço base)' }");
    expect(tabela).toContain('disabled={disabled || saving}');
    expect(tabela).toContain('disabled={disabled || !dirty}');
    expect(tabela).toContain('isLoading={saving}');
  });
});

describe('Etapa 6b-3e - orçamentos da ficha no visual novo', () => {
  const orcamentos = ler('CustomerQuotes.tsx');

  it('usa os componentes do tema', () => {
    for (const nome of ['<Card', '<Button', '<Input', '<Select', '<Badge', '<EmptyState']) {
      expect(orcamentos).toContain(nome);
    }
  });

  it('mantém as ações e o bloqueio de quem não pode escrever', () => {
    for (const acao of ["mudarStatus(q, 'approved')", "mudarStatus(q, 'rejected')", "mudarStatus(q, 'open')", 'onClick={criar}', 'onClick={add}', 'remove(i.id)']) {
      expect(orcamentos).toContain(acao);
    }
    expect(orcamentos).toContain("readOnly={readOnly || q.status !== 'open'}");
    expect(orcamentos).toContain('isLoading={busy}');
  });
});

describe('Etapa 6b-3f - questionários da ficha no visual novo', () => {
  const quest = ler('CustomerQuestionnaires.tsx');

  it('usa os componentes do tema', () => {
    for (const nome of ['<Card', '<Button', '<Input', '<Select', '<Badge', '<EmptyState']) {
      expect(quest).toContain(nome);
    }
  });

  it('mantém salvar, finalizar com confirmação e o bloqueio', () => {
    expect(quest).toContain('const isFinal = q.status === \'finalized\' || readOnly;');
    expect(quest).toContain("confirm('Finalizar? Não poderá editar depois.')");
    expect(quest).toContain('onClick={salvar}');
    expect(quest).toContain('onClick={finalizar}');
    expect(quest).toContain('disabled={isFinal}');
    expect(quest).toContain('{!readOnly && (');
  });
});

describe('Etapa 6b-3g - documentos da ficha no visual novo', () => {
  const docs = ler('CustomerDocuments.tsx');

  it('usa os componentes do tema', () => {
    for (const nome of ['<Card', '<Button', '<Input', '<Select', '<Badge', '<EmptyState']) {
      expect(docs).toContain(nome);
    }
  });

  it('mantém o bloqueio do assinado, a confirmação e a impressão', () => {
    expect(docs).toContain("const locked = readOnly || doc?.status === 'signed';");
    expect(docs).toContain('Depois de assinado, o documento não poderá ser alterado. Continuar?');
    expect(docs).toContain('printDocument(');
    expect(docs).toContain('{!locked && (');
    expect(docs).toContain('{!readOnly && (');
    expect(docs.split('disabled={locked}').length - 1).toBe(4);
  });
});

describe('Etapa 6b-3h - imagens da ficha no visual novo', () => {
  const fotos = ler('CustomerPhotos.tsx');

  it('usa os componentes do tema, com a janela desenhada no body', () => {
    for (const nome of ['<Card', '<Button', '<Input', '<Select', '<Modal', '<EmptyState']) {
      expect(fotos).toContain(nome);
    }
    expect(fotos).toContain('createPortal(');
    expect(fotos).toContain('document.body');
  });

  it('mantém envio, confirmação de exclusão e bloqueio de quem não escreve', () => {
    expect(fotos).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(fotos).toContain('onChange={e => void send(e.target.files)}');
    expect(fotos).toContain("window.confirm('Excluir esta foto? Não dá para desfazer.')");
    expect(fotos.split('{!readOnly && (').length - 1).toBe(2);
  });
});
