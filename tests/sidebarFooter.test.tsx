import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  separarRodape,
  rotuloDoPlano,
  interpretarMenuRecolhido,
  GRUPO_RODAPE,
  CHAVE_MENU_RECOLHIDO,
} from '../src/app/sidebarFooter';
import type { NavItem } from '../src/components/AppShell';

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
const item = (label: string, to: string, group?: string): NavItem => ({ label, to, group });

describe('Etapa 3c - separarRodape', () => {
  const nav = [
    item('Indicadores', '/', 'Início'),
    item('Vendas', '/vendas', 'Relacionamento'),
    item('Ajustes', '/ajustes', 'Configurações'),
    item('Ajuda', '/ajuda', 'Conta'),
  ];
  it('"Ajuda" vai para o rodapé como "Central de ajuda" e sai da lista principal', () => {
    const { principais, rodape } = separarRodape(nav);
    expect(principais.map((i) => i.to)).toEqual(['/', '/vendas', '/ajustes']);
    expect(rodape).toHaveLength(1);
    expect(rodape[0].label).toBe('Central de ajuda');
    expect(rodape[0].to).toBe('/ajuda');
  });
  it('não altera a lista original (a barra do celular continua com a Ajuda)', () => {
    separarRodape(nav);
    expect(nav).toHaveLength(4);
    expect(nav[3].label).toBe('Ajuda');
  });
  it('sem item do grupo "Conta" o rodapé fica vazio e nada some', () => {
    const { principais, rodape } = separarRodape(nav.slice(0, 3));
    expect(rodape).toEqual([]);
    expect(principais).toHaveLength(3);
  });
  it('preserva locked, badge e match dos itens principais', () => {
    const { principais } = separarRodape([{ ...item('Vendas', '/vendas', 'Relacionamento'), locked: true, badge: 3, match: ['/x'] }]);
    expect(principais[0]).toMatchObject({ locked: true, badge: 3, match: ['/x'] });
  });
  it('o grupo do rodapé é "Conta"', () => {
    expect(GRUPO_RODAPE).toBe('Conta');
  });
});

describe('Etapa 3c - preferência do menu recolhido', () => {
  it('só "1" abre recolhido', () => {
    expect(interpretarMenuRecolhido('1')).toBe(true);
    for (const v of ['0', '', 'true', 'sim', null, undefined]) expect(interpretarMenuRecolhido(v as never)).toBe(false);
  });
  it('a chave é própria do Nech Flow', () => {
    expect(CHAVE_MENU_RECOLHIDO).toBe('nech_menu_recolhido');
  });
});

describe('Etapa 3c - rotuloDoPlano (só dado real)', () => {
  it('plano ativo', () => {
    expect(rotuloDoPlano({ plan_tier: 'pro', subscription_status: 'active' })).toBe('Plano Pro · Ativo');
    expect(rotuloDoPlano({ plan_tier: 'starter', subscription_status: 'active' })).toBe('Plano Starter · Ativo');
    expect(rotuloDoPlano({ plan_tier: 'enterprise', subscription_status: 'active' })).toBe('Plano Enterprise · Ativo');
  });
  it('teste com data real e sem data', () => {
    expect(rotuloDoPlano({ plan_tier: 'starter', subscription_status: 'trial', trial_ends_at: '2027-01-12T15:00:00Z' })).toBe(
      'Plano Starter · Teste até 12/01/2027'
    );
    expect(rotuloDoPlano({ plan_tier: 'starter', subscription_status: 'trial' })).toBe('Plano Starter · Teste');
    expect(rotuloDoPlano({ plan_tier: 'starter', subscription_status: 'trial', trial_ends_at: 'lixo' })).toBe('Plano Starter · Teste');
  });
  it('outras situações', () => {
    expect(rotuloDoPlano({ plan_tier: 'pro', subscription_status: 'past_due' })).toBe('Plano Pro · Pendência');
    expect(rotuloDoPlano({ plan_tier: 'pro', subscription_status: 'suspended' })).toBe('Plano Pro · Suspenso');
    expect(rotuloDoPlano({ plan_tier: 'pro', subscription_status: 'cancelled' })).toBe('Plano Pro · Cancelado');
  });
  it('sem situação mostra só o plano; situação desconhecida é ignorada', () => {
    expect(rotuloDoPlano({ plan_tier: 'pro' })).toBe('Plano Pro');
    expect(rotuloDoPlano({ plan_tier: 'pro', subscription_status: 'xyz' })).toBe('Plano Pro');
  });
  it('sem plano conhecido não inventa nada (bloco some)', () => {
    expect(rotuloDoPlano(null)).toBeNull();
    expect(rotuloDoPlano(undefined)).toBeNull();
    expect(rotuloDoPlano({})).toBeNull();
    expect(rotuloDoPlano({ plan_tier: 'ouro', subscription_status: 'active' })).toBeNull();
    expect(rotuloDoPlano({ plan_tier: null, subscription_status: 'active' })).toBeNull();
  });
});

describe('Etapa 3c - conferência do código', () => {
  const layout = read('src/app/AppLayout.tsx');
  const shell = read('src/components/AppShell.tsx');

  it('o item "Ajuda" continua no buildNav (teste antigo da Ajuda)', () => {
    expect(layout).toContain("label: 'Ajuda', to: '/ajuda'");
  });
  it('o plano só é enviado ao menu com empresa real aberta', () => {
    expect(layout).toContain('planLabel={isAuthenticatedWorkspace && activeWorkspace ? rotuloDoPlano(activeWorkspace.company) : null}');
  });
  it('a barra do celular continua usando a lista completa (com Ajuda)', () => {
    const celular = shell.slice(shell.indexOf('aria-label="Menu principal (celular)"'));
    expect(celular).toContain('{nav.map((item) => (');
  });
  it('o menu lateral usa a lista sem o rodapé e tem o botão de recolher', () => {
    expect(shell).toContain('separarRodape(nav)');
    expect(shell).toContain('groupNav(principais)');
    expect(shell).toContain('Recolher menu');
    expect(shell).toContain('aria-expanded={!recolhido}');
  });
  it('nenhum nome ou preço de plano fica escrito à mão no AppShell', () => {
    expect(shell).not.toMatch(/Profissional|Starter|Enterprise|R\$/);
    expect(shell).not.toMatch(/Plano (Pro|Starter)/);
  });
  it('preferência com try/catch e sem timer; proibidos: Comissões e Nexo', () => {
    expect(shell).toContain('window.localStorage.getItem(CHAVE_MENU_RECOLHIDO)');
    expect(shell).not.toMatch(/setInterval|setTimeout/);
    for (const rel of ['src/components/AppShell.tsx', 'src/app/sidebarFooter.ts']) {
      const src = read(rel);
      expect(src, rel).not.toMatch(/Comissões/);
      expect(src, rel).not.toMatch(/Nexo/i);
    }
  });
  it('sidebarFooter.ts é puro', () => {
    expect(read('src/app/sidebarFooter.ts')).not.toMatch(/fetch\(|localStorage|sessionStorage|VITE_|setInterval|parseFloat|toFixed\(/);
  });
});
