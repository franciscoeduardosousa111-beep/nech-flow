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
