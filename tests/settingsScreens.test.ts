import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const casca = read('src/components/settings/SettingsShell.tsx');
const empresa = read('src/components/settings/CompanySettingsPanel.tsx');
const equipe = read('src/components/team/TeamPanel.tsx');
const contas = read('src/components/settings/AccountsPanel.tsx');

describe('Etapa 6j-1 - Ajustes: casca, Empresa, Equipe e Contas no visual novo', () => {
  it('a casca usa PageHeading e Tabs do tema e navega só em handler', () => {
    expect(casca).toContain('<PageHeading');
    expect(casca).toContain('<Tabs');
    expect(casca).toContain('role="tabpanel"');
    expect(casca).toContain('ariaLabel="Seções de Ajustes"');
    expect(casca).toContain('void navigate({ to: to as never })');
    expect(casca).not.toContain('<Link');
  });

  it('a casca mantém as seis abas e a regra de quem as vê', () => {
    for (const rotulo of ['Empresa', 'Equipe', 'Contas', 'Catálogo', 'Tabelas de preço', 'Questionários']) {
      expect(casca).toContain(`label: '${rotulo}'`);
    }
    expect(casca).toContain('const canSeeAccounts = canSeeTeam;');
    expect(casca).toContain('const canSeeCatalog = canSeeTeam;');
    expect(casca).toContain('const canSeeQuestionnaires = canSeeTeam;');
    // a aba só navega para uma aba que o papel da pessoa realmente enxerga
    expect(casca).toContain('if (!tabs.some((tab) => tab.to === to)) return;');
  });

  it('as telas usam os componentes do tema', () => {
    for (const nome of ['Card', 'Button', 'Badge']) {
      expect(equipe).toContain(`/ui/custom/${nome}'`);
    }
    for (const nome of ['Card', 'Button', 'Input']) {
      expect(empresa).toContain(`/ui/custom/${nome}'`);
      expect(contas).toContain(`/ui/custom/${nome}'`);
    }
    expect(empresa).toContain('/ui/custom/Select');
    expect(equipe).toContain('/ui/custom/Select');
    expect(contas).toContain('<Card');
    expect(equipe).toContain('<Card');
  });

  it('Empresa: a lógica de salvar continua a mesma', () => {
    expect(empresa).toContain('/api/companies/${encodeURIComponent(activeCompanyId)}/settings');
    expect(empresa).toContain("method: 'PATCH'");
    expect(empresa).toContain('Nenhuma alteração para salvar.');
    expect(empresa).toContain('O horário de abertura deve ser anterior ao de fechamento.');
    expect(empresa).toContain('if (!form || !loaded || !authAccessToken || !activeCompanyId || !canEdit) return;');
    expect(empresa).toContain('Você está no modo demonstração.');
    expect(empresa).toContain('setActiveWorkspace({');
  });

  it('Empresa: quem não é administrador só consulta (campos bloqueados continuam legíveis)', () => {
    expect(empresa).toContain('Somente administradores da empresa podem alterar estes dados.');
    expect(empresa).toContain('const locked = !canEdit || saving;');
    expect(empresa).toContain('disabled:!opacity-100');
  });

  it('Equipe: papéis, ativar/desativar e avisos continuam iguais', () => {
    for (const texto of [
      'Entre com uma empresa para ver a equipe.',
      'Só administradores da empresa podem ver e gerenciar a equipe.',
      'Acesso ativo',
      'Acesso desativado',
      'Desativar',
      'Reativar',
      'Ninguém é excluído',
    ]) {
      expect(equipe).toContain(texto);
    }
    expect(equipe).toContain('updateTeamMember(authAccessToken, activeCompanyId, member.id, patch)');
    expect(equipe).toContain('void apply(m, { role: e.target.value as CompanyRole })');
    expect(equipe).toContain('void apply(m, { is_active: !m.is_active })');
  });

  it('Contas: só cadastrar e ativar/desativar, sem renomear', () => {
    for (const texto of ['Contas cadastradas', 'Nova conta', 'Cadastrar', 'Desativar', 'Reativar', 'Nenhuma conta cadastrada ainda', 'não pode ser alterado']) {
      expect(contas).toContain(texto);
    }
    expect(/renomear|Renomear|Editar nome/.test(contas)).toBe(false);
    expect(contas).toContain('createFinancialAccountRequest(authAccessToken, activeCompanyId, { name: clean })');
  });

  it('nenhuma das telas usa armazenamento do navegador, variável de ambiente, exclusão ou agendador', () => {
    for (const src of [casca, empresa, equipe, contas]) {
      expect(/localStorage|sessionStorage|VITE_|setInterval|'DELETE'|wa\.me/.test(src)).toBe(false);
    }
  });

  it('as rotas de Ajustes continuam as mesmas e usam a casca', () => {
    for (const r of ['ajustes', 'equipe', 'contas', 'catalogo', 'tabelas', 'questionarios']) {
      expect(read(`src/routes/${r}.tsx`)).toContain('<SettingsShell>');
    }
  });
});

const catalogo = read('src/components/settings/CatalogPanel.tsx');
const tabelas = read('src/components/settings/PriceTablesPanel.tsx');
const questionarios = read('src/components/settings/QuestionnaireTemplatesPanel.tsx');
const modelosDoc = read('src/components/settings/DocumentTemplatesPanel.tsx');

describe('Etapa 6j-2 - Ajustes: Catálogo, Tabelas de preço, Questionários e Modelos de documento', () => {
  it('as quatro telas usam os componentes do tema', () => {
    for (const src of [catalogo, tabelas, questionarios, modelosDoc]) {
      for (const nome of ['Card', 'Button']) expect(src).toContain(`/ui/custom/${nome}'`);
      expect(src).toContain('<Card');
      expect(src).toContain('<Button');
      expect(src).toContain('<SectionHeading');
    }
    for (const src of [catalogo, tabelas]) expect(src).toContain('/ui/custom/Badge');
  });

  it('Catálogo: validação, dinheiro em centavos e chamadas continuam iguais', () => {
    expect(catalogo).toContain('Informe o nome do item.');
    expect(catalogo).toContain('Informe um preço válido, por exemplo 80,00.');
    expect(catalogo).toContain('parseMoneyAllowZero');
    expect(catalogo).toContain('createCatalogItemRequest(authAccessToken, activeCompanyId, payload)');
    expect(catalogo).toContain('updateCatalogItemRequest(authAccessToken, activeCompanyId, item.id, { is_active: !item.is_active })');
    expect(catalogo).toContain('Só administradores da empresa podem ver e gerenciar o catálogo.');
    expect(/parseFloat|toFixed\(/.test(catalogo + tabelas)).toBe(false);
  });

  it('Tabelas de preço: preço em branco volta ao preço base e nada é excluído', () => {
    expect(tabelas).toContain('Informe o nome da tabela.');
    expect(tabelas).toContain('setPriceTablePriceRequest(authAccessToken, activeCompanyId, selectedId, itemId, cents)');
    expect(tabelas).toContain('Deixe o campo em branco e salve para voltar ao preço base daquele item.');
    expect(tabelas).toContain('Fechar preços');
    expect(tabelas).toContain('Só administradores da empresa podem ver e gerenciar as tabelas de preço.');
  });

  it('Questionários e Modelos de documento: a lógica de salvar e excluir continua a mesma', () => {
    expect(questionarios).toContain('questionnairesApi.createTemplate(');
    expect(questionarios).toContain('questionnairesApi.updateTemplate(');
    expect(questionarios).toContain("confirm('Excluir este modelo?')");
    expect(questionarios).toContain('Nome obrigatório');
    expect(modelosDoc).toContain('documentTemplatesApi.create(');
    expect(modelosDoc).toContain('documentTemplatesApi.update(');
    expect(modelosDoc).toContain("confirm('Excluir este modelo? Documentos já criados não são afetados.')");
    expect(modelosDoc).toContain('Título obrigatório');
    expect(modelosDoc).toContain('TEMPLATE_PLACEHOLDERS.join(');
  });

  it('nenhuma das quatro usa armazenamento, variável de ambiente, agendador ou WhatsApp', () => {
    for (const src of [catalogo, tabelas, questionarios, modelosDoc]) {
      expect(/localStorage|sessionStorage|VITE_|setInterval|wa\.me/.test(src)).toBe(false);
    }
  });
});

const ajuda = read('src/components/help/HelpPanel.tsx');

describe('Etapa 6k - Central de ajuda no visual novo', () => {
  it('usa os componentes do tema e mantém a busca e os guias', () => {
    for (const nome of ['Card', 'EmptyState', 'PageHeading', 'SearchInput', 'Badge']) {
      expect(ajuda).toContain(`/ui/custom/${nome}'`);
    }
    expect(ajuda).toContain('<PageHeading title="Central de ajuda"');
    expect(ajuda).toContain('placeholder="Buscar na ajuda"');
    expect(ajuda).toContain('aria-expanded={isOpen}');
    expect(ajuda).toContain('Nada encontrado para essa busca');
    expect(ajuda).toContain('Guias por área');
    expect(ajuda).toContain('Perguntas frequentes');
  });

  it('as regras de quem vê o quê continuam iguais, sem rede nem armazenamento', () => {
    expect(ajuda).toContain('audienceAllowed(t.audience, canSeeFinance, canSeeTeam)');
    expect(ajuda).toContain('audienceAllowed(f.audience, canSeeFinance, canSeeTeam)');
    expect(/fetch\(|VITE_|localStorage|sessionStorage|setInterval/.test(ajuda)).toBe(false);
  });
});
