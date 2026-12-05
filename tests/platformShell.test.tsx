import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { Tabs } from '../src/components/ui/custom/Tabs';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('platformShell — casca da Plataforma (conferência de código-fonte)', () => {
  const plataforma = read('src/routes/plataforma.tsx');
  const central = read('src/components/CentralAdminPanel.tsx');

  describe('src/routes/plataforma.tsx', () => {
    it('useSession aparece UMA vez só e ANTES do primeiro return', () => {
      const useSessionMatches = [...plataforma.matchAll(/useSession\(\)/g)];
      expect(useSessionMatches).toHaveLength(1);
      const firstReturnIndex = plataforma.indexOf('return null');
      expect(firstReturnIndex).toBeGreaterThan(0);
      expect(useSessionMatches[0].index as number).toBeLessThan(firstReturnIndex);
    });

    it('contém return null', () => {
      expect(plataforma).toContain('return null');
    });

    it('contém navigate({ to: \'/\', replace: true })', () => {
      expect(plataforma).toContain("navigate({ to: '/', replace: true })");
    });

    it('contém onGoToLogin={() => setActiveTab(\'auth\')}', () => {
      expect(plataforma).toContain("onGoToLogin={() => setActiveTab('auth')}");
    });

    it('NÃO contém isDemoDiagnostico', () => {
      expect(plataforma).not.toContain('isDemoDiagnostico');
    });
  });

  describe('src/components/CentralAdminPanel.tsx', () => {
    it('importa Tabs de ./ui/custom/Tabs', () => {
      expect(central).toContain("import { Tabs } from './ui/custom/Tabs'");
    });

    it('importa Button', () => {
      expect(central).toContain("import { Button } from './ui/custom/Button'");
    });

    it('importa Badge', () => {
      expect(central).toContain("import { Badge } from './ui/custom/Badge'");
    });

    it('contém ariaLabel="Seções da Plataforma"', () => {
      expect(central).toContain('ariaLabel="Seções da Plataforma"');
    });

    it('NÃO contém mais <nav aria-label="Seções da Plataforma"', () => {
      expect(central).not.toContain('<nav aria-label="Seções da Plataforma"');
    });

    it('contém os 6 ids das abas', () => {
      const ids = ['companies', 'monitoring', 'commercial', 'health', 'support', 'demo_leads'];
      ids.forEach((id) => {
        expect(central).toContain(`id: '${id}'`);
      });
    });

    it('contém os 6 rótulos exatos das abas', () => {
      const labels = [
        'Empresas',
        'Monitoramento',
        'Planos e pagamentos',
        'Saúde do sistema',
        'Suporte',
        'Interessados da demonstração',
      ];
      labels.forEach((label) => {
        expect(central).toContain(`label: '${label}'`);
      });
    });

    it('mantém textos do cabeçalho', () => {
      expect(central).toContain('Gestão da plataforma');
      expect(central).toContain('Nova Empresa');
      expect(central).toContain('Ver demonstração da Plataforma');
      expect(central).toContain('Fechar Demonstração');
      expect(central).toContain('DADOS DE DEMONSTRAÇÃO (NÃO PERSISTIDOS)');
    });

    it('mantém handleCreateCompany', () => {
      expect(central).toContain('handleCreateCompany');
    });

    it('mantém condições de renderização das abas', () => {
      expect(central).toContain("{subTab === 'companies' && canRenderFullCentral");
      expect(central).toContain("{subTab === 'demo_leads' && canRenderFullCentral");
    });
  });

  describe('Renderização estática do componente Tabs', () => {
    it('contém os 6 rótulos', () => {
      const html = renderToStaticMarkup(
        <Tabs
          items={[
            { id: 'companies', label: 'Empresas' },
            { id: 'monitoring', label: 'Monitoramento' },
            { id: 'commercial', label: 'Planos e pagamentos' },
            { id: 'health', label: 'Saúde do sistema' },
            { id: 'support', label: 'Suporte' },
            { id: 'demo_leads', label: 'Interessados da demonstração' },
          ]}
          activeId="companies"
          onChange={() => {}}
        />
      );
      expect(html).toContain('Empresas');
      expect(html).toContain('Monitoramento');
      expect(html).toContain('Planos e pagamentos');
      expect(html).toContain('Saúde do sistema');
      expect(html).toContain('Suporte');
      expect(html).toContain('Interessados da demonstração');
    });

    it('tem role="tablist" e aria-label="Seções da Plataforma"', () => {
      const html = renderToStaticMarkup(
        <Tabs
          items={[{ id: 'companies', label: 'Empresas' }]}
          activeId="companies"
          onChange={() => {}}
          ariaLabel="Seções da Plataforma"
        />
      );
      expect(html).toContain('role="tablist"');
      expect(html).toContain('aria-label="Seções da Plataforma"');
    });

    it('exatamente uma aba com aria-selected="true"', () => {
      const html = renderToStaticMarkup(
        <Tabs
          items={[
            { id: 'companies', label: 'Empresas' },
            { id: 'monitoring', label: 'Monitoramento' },
          ]}
          activeId="companies"
          onChange={() => {}}
        />
      );
      const trueMatches = html.match(/aria-selected="true"/g);
      expect(trueMatches).toHaveLength(1);
    });
  });

  describe('Verificação de proibições (sem fetch, localStorage, sessionStorage, console.log)', () => {
    const files = ['src/routes/plataforma.tsx', 'src/components/CentralAdminPanel.tsx'];

    files.forEach((file) => {
      it(`não contém console.log em ${file}`, () => {
        const content = read(file);
        expect(content).not.toContain('console.log');
      });

      it(`não contém localStorage em ${file}`, () => {
        const content = read(file);
        expect(content).not.toContain('localStorage');
      });

      it(`não contém sessionStorage em ${file}`, () => {
        const content = read(file);
        expect(content).not.toContain('sessionStorage');
      });
    });
  });
});