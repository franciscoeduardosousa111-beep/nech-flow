/**
 * Testes para a Etapa 6a-1 — Cabeçalho e Abas dos Indicadores
 * Vitest — roda com npm run test:dashboard-shell
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('Etapa 6a-1 - CompanyDashboardPanel.tsx - Cabeçalho e Abas', () => {
  const content = read('src/components/CompanyDashboardPanel.tsx');

  // 1. Imports e uso dos componentes do tema
  describe('Imports e componentes do tema', () => {
    it('importa PageHeading de ./ui/custom/PageHeading', () => {
      expect(content).toContain("import { PageHeading } from './ui/custom/PageHeading'");
    });

    it('importa Tabs de ./ui/custom/Tabs', () => {
      expect(content).toContain("import { Tabs } from './ui/custom/Tabs'");
    });

    it('importa Badge de ./ui/custom/Badge', () => {
      expect(content).toContain("import { Badge } from './ui/custom/Badge'");
    });

    it('importa Button de ./ui/custom/Button', () => {
      expect(content).toContain("import { Button } from './ui/custom/Button'");
    });

    it('importa EmptyState de ./ui/custom/EmptyState', () => {
      expect(content).toContain("import { EmptyState } from './ui/custom/EmptyState'");
    });

    it('contém <PageHeading', () => {
      expect(content).toContain('<PageHeading');
    });

    it('contém <Tabs', () => {
      expect(content).toContain('<Tabs');
    });

    it('Tabs tem ariaLabel="Seções dos Indicadores"', () => {
      expect(content).toContain('ariaLabel="Seções dos Indicadores"');
    });

    it('contém os três ids de aba: indicadores, relatorios, tarefas', () => {
      expect(content).toContain("id: 'indicadores'");
      expect(content).toContain("id: 'relatorios'");
      expect(content).toContain("id: 'tarefas'");
    });

    it('contém os rótulos: Indicadores, Relatórios, Tarefas', () => {
      expect(content).toContain("label: 'Indicadores'");
      expect(content).toContain("label: 'Relatórios'");
      expect(content).toContain("label: 'Tarefas'");
    });
  });

  // 2. Textos removidos (não devem aparecer)
  describe('Textos removidos do selo antigo', () => {
    it('NÃO contém "Sessão Local (Sandbox)"', () => {
      expect(content).not.toContain('Sessão Local (Sandbox)');
    });

    it('NÃO contém "Dados Reais (PostgreSQL)"', () => {
      expect(content).not.toContain('Dados Reais (PostgreSQL)');
    });

    it('contém "Exemplo fictício"', () => {
      expect(content).toContain('Exemplo fictício');
    });

    it('contém "Dados reais"', () => {
      expect(content).toContain('Dados reais');
    });

    it('contém "Dados de exemplo"', () => {
      expect(content).toContain('Dados de exemplo');
    });
  });

  // 3. Handlers e lógica mantidos
  describe('Handlers e lógica mantidos', () => {
    it('contém onClick={loadIndicators}', () => {
      expect(content).toContain('onClick={loadIndicators}');
    });

    it('contém disabled={isLoading || isDemoMode}', () => {
      expect(content).toContain('disabled={isLoading || isDemoMode}');
    });

    it('contém onNavigateTab(\'inbox\')', () => {
      expect(content).toContain("onNavigateTab('inbox')");
    });

    it('contém texto "Atualizar Indicadores"', () => {
      expect(content).toContain('Atualizar Indicadores');
    });

    it('contém texto "Abrir Inbox"', () => {
      expect(content).toContain('Abrir Inbox');
    });

    it('contém texto "Demo: indicadores fixos"', () => {
      expect(content).toContain('Demo: indicadores fixos');
    });

    it('contém texto "Demo: indisponível"', () => {
      expect(content).toContain('Demo: indisponível');
    });

    it('contém <BusinessIndicators', () => {
      expect(content).toContain('<BusinessIndicators');
    });

    it('contém <PendingList', () => {
      expect(content).toContain('<PendingList');
    });

    it('contém !isReadOnlyRole', () => {
      expect(content).toContain('!isReadOnlyRole');
    });

    it('contém "Exemplo fictício — nada é salvo"', () => {
      expect(content).toContain('Exemplo fictício — nada é salvo');
    });
  });

  // 4. PendingList aparece uma vez e dentro da condição de permissão
  describe('PendingList - permissão mantida', () => {
    it('PendingList aparece UMA vez no arquivo', () => {
      const matches = content.match(/<PendingList/g);
      expect(matches).toHaveLength(1);
    });

    it('PendingList está dentro de trecho que contém !isReadOnlyRole', () => {
      // Verifica que a única ocorrência de PendingList está no bloco de tarefas
      // que tem a condição isAuthenticatedCompany && !isReadOnlyRole && authAccessToken && activeCompanyId
      const pendingListIndex = content.indexOf('<PendingList');
      expect(pendingListIndex).toBeGreaterThan(0);

      // O trecho antes do PendingList deve conter a condição de permissão
      const beforePendingList = content.slice(Math.max(0, pendingListIndex - 500), pendingListIndex);
      expect(beforePendingList).toContain('!isReadOnlyRole');
      expect(beforePendingList).toContain('isAuthenticatedCompany');
      expect(beforePendingList).toContain('authAccessToken');
      expect(beforePendingList).toContain('activeCompanyId');
    });
  });

  // 5. useState do dashTab aparece ANTES do primeiro return
  describe('Regra dos hooks - dashTab no topo', () => {
    it('useState do dashTab aparece antes do primeiro "return ("', () => {
      const dashTabIndex = content.indexOf('const [dashTab, setDashTab] = useState');
      // O arquivo tem componentes auxiliares antes; vale o primeiro return DEPOIS do início do painel.
      const panelStart = content.indexOf('export function CompanyDashboardPanel');
      expect(panelStart).toBeGreaterThan(0);
      const firstReturnIndex = content.indexOf('return (', panelStart);
      expect(dashTabIndex).toBeGreaterThan(0);
      expect(firstReturnIndex).toBeGreaterThan(0);
      expect(dashTabIndex).toBeLessThan(firstReturnIndex);
    });

    it('nenhum hook use[A-Z]\\w*\\( aparece dentro de onClick/onChange', () => {
      // Procura por onClick={...use...} ou onChange={...use...}
      const onClickHookMatches = content.match(/onClick=\{[\s\S]*?use[A-Z]\w*\(/g);
      const onChangeHookMatches = content.match(/onChange=\{[\s\S]*?use[A-Z]\w*\(/g);
      expect(onClickHookMatches).toBeNull();
      expect(onChangeHookMatches).toBeNull();
    });
  });

  // 6. Proibições
  describe('Proibições', () => {
    it('NÃO contém console.log', () => {
      expect(content).not.toContain('console.log');
    });

    it('NÃO contém localStorage.setItem(\'nech_dash', () => {
      expect(content).not.toContain("localStorage.setItem('nech_dash");
    });

    it('NÃO contém sessionStorage', () => {
      expect(content).not.toContain('sessionStorage');
    });
  });
});