import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ASSISTANT_TABS, assistantTabFor, assistantTabPath } from '../src/app/assistantTabs';
import { ESSENTIAL_FIELDS, knowledgeProgress } from '../src/app/assistantOverview';
import { moduloDaRota } from '../src/lib/moduleRoutes';
import { tituloDaRota } from '../src/app/breadcrumbTitle';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const rotulos = { clientes: 'Clientes', agenda: 'Agenda', cliente: 'Cliente' };

describe('Etapa 6h-1 - Atendente IA: abas, Visão geral e demo', () => {
  it('as seis abas (as cinco do protótipo + Ajuda com o app), ligadas às rotas certas', () => {
    expect(ASSISTANT_TABS.map((t) => t.label)).toEqual(['Visão geral', 'Configuração', 'Simulador', 'Objeções', 'Prompt', 'Ajuda com o app']);
    expect(ASSISTANT_TABS.map((t) => t.to)).toEqual(['/atendente-ia', '/negocio', '/simulador', '/objecoes', '/prompt', '/ajuda-ia']);
  });

  it('a aba ativa segue o endereço (com ou sem barra no fim)', () => {
    expect(assistantTabFor('/negocio')).toBe('config');
    expect(assistantTabFor('/simulador/')).toBe('simulador');
    expect(assistantTabFor('/objecoes')).toBe('objecoes');
    expect(assistantTabFor('/prompt')).toBe('prompt');
    expect(assistantTabFor('/atendente-ia')).toBe('visao');
    expect(assistantTabFor('/qualquer-coisa')).toBe('visao');
    expect(assistantTabPath('config')).toBe('/negocio');
    expect(assistantTabPath('nao-existe')).toBeNull();
  });

  it('a rota nova pertence ao módulo ia e tem título no topo', () => {
    expect(moduloDaRota('/atendente-ia')).toBe('ia');
    expect(moduloDaRota('/atendente-ia/')).toBe('ia');
    for (const r of ['/simulador', '/negocio', '/objecoes', '/prompt']) expect(moduloDaRota(r)).toBe('ia');
    expect(tituloDaRota('/atendente-ia', rotulos)).toBe('Atendente IA');
  });

  it('o item de menu continua apontando para /simulador e a rota nova entra no destaque', () => {
    const layout = read('src/app/AppLayout.tsx');
    expect((layout.match(/to: '\/simulador',/g) || []).length).toBe(2);
    expect((layout.match(/match: \['\/atendente-ia', '\/negocio', '\/objecoes', '\/prompt', '\/ajuda-ia'\],/g) || []).length).toBe(2);
  });

  it('base de conhecimento: conta só campos preenchidos e nunca lança', () => {
    expect(ESSENTIAL_FIELDS.length).toBe(6);
    const vazio = knowledgeProgress({});
    expect(vazio.filled).toBe(0);
    expect(vazio.total).toBe(6);
    expect(vazio.missing.length).toBe(6);
    const parcial = knowledgeProgress({ produtosServicos: 'Pães', precos: '   ', horarios: 'x', endereco: 5 });
    expect(parcial.filled).toBe(2);
    expect(parcial.missing).toContain('Preços');
    expect(parcial.missing).toContain('Endereço');
    for (const ruim of [null, undefined, 42, 'texto', []]) expect(() => knowledgeProgress(ruim)).not.toThrow();
    expect(knowledgeProgress(null).filled).toBe(0);
  });

  it('a casca usa PageHeading e Tabs do tema e navega só em handler', () => {
    const shell = read('src/components/AssistantShell.tsx');
    expect(shell).toContain('<PageHeading');
    expect(shell).toContain('<Tabs');
    expect(shell).toContain('role="tabpanel"');
    expect(shell).toContain('ariaLabel="Seções do Atendente IA"');
    expect(shell).toContain('void navigate({ to: to as never })');
  });

  it('a rota nova segue o padrão: demo atrás de isDemoDiagnostico, sem rede', () => {
    const rota = read('src/routes/atendente-ia.tsx');
    expect(rota).toContain("createFileRoute('/atendente-ia')");
    expect(rota.indexOf('useSession()')).toBeLessThan(rota.indexOf('if (isDemoDiagnostico)'));
    expect(rota.indexOf('if (isDemoDiagnostico)')).toBeLessThan(rota.indexOf('<AssistantOverview'));
    expect(rota).toContain('<DemoAtendenteVisao />');
    for (const f of ['src/routes/atendente-ia.tsx', 'src/components/assistant/AssistantOverview.tsx', 'src/demo/DemoAtendenteVisao.tsx']) {
      expect(/fetch\(|localStorage|sessionStorage|setInterval|VITE_|Math\.random|mock/.test(read(f))).toBe(false);
    }
  });

  it('arquivos puros novos não têm fetch, armazenamento, float nem agendador', () => {
    for (const f of ['src/app/assistantTabs.ts', 'src/app/assistantOverview.ts']) {
      expect(/fetch\(|localStorage|sessionStorage|parseFloat|toFixed\(|VITE_|setInterval/.test(read(f))).toBe(false);
    }
  });

  it('a Visão geral da demo não inventa número', () => {
    const demo = read('src/demo/DemoAtendenteVisao.tsx');
    expect(demo).toContain('Exemplo fictício — nada é salvo');
    expect(demo).not.toContain('<StatCard');
    expect(read('src/components/assistant/AssistantOverview.tsx')).toContain('conversationsCount === null');
  });

  it('as quatro rotas antigas continuam existindo', () => {
    for (const r of ['simulador', 'negocio', 'objecoes', 'prompt']) {
      expect(fs.existsSync(path.join(process.cwd(), `src/routes/${r}.tsx`))).toBe(true);
      expect(read(`src/routes/${r}.tsx`)).toContain('<AssistantShell>');
    }
  });
});
