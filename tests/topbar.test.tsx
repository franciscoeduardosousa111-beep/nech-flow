import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { tituloDaRota } from '../src/app/breadcrumbTitle';
import { Breadcrumb } from '../src/components/topbar/Breadcrumb';
import { UserMenu } from '../src/components/topbar/UserMenu';
import { NotificationsButton } from '../src/components/topbar/NotificationsButton';

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
const rotulos = { clientes: 'Pacientes', agenda: 'Agenda', cliente: 'Paciente' };

describe('Etapa 3b - título do caminho (breadcrumb)', () => {
  it('rotas fixas', () => {
    expect(tituloDaRota('/', rotulos)).toBe('Indicadores');
    expect(tituloDaRota('/vendas', rotulos)).toBe('Vendas');
    expect(tituloDaRota('/mensagens', rotulos)).toBe('Mensagens');
    expect(tituloDaRota('/financeiro', rotulos)).toBe('Financeiro');
    expect(tituloDaRota('/estoque', rotulos)).toBe('Estoque');
    expect(tituloDaRota('/integracoes', rotulos)).toBe('Canais e integrações');
    expect(tituloDaRota('/ajuda', rotulos)).toBe('Ajuda');
    expect(tituloDaRota('/plataforma', rotulos)).toBe('Plataforma');
  });
  it('as 4 rotas do Atendente IA têm o mesmo título', () => {
    for (const rota of ['/simulador', '/negocio', '/objecoes', '/prompt']) {
      expect(tituloDaRota(rota, rotulos)).toBe('Atendente IA');
    }
  });
  it('rotas de Ajustes agrupam sob "Ajustes"', () => {
    for (const rota of ['/ajustes', '/equipe', '/contas', '/catalogo', '/tabelas']) {
      expect(tituloDaRota(rota, rotulos)).toBe('Ajustes');
    }
  });
  it('usa o vocabulário do setor para clientes, ficha e agenda', () => {
    expect(tituloDaRota('/clientes', rotulos)).toBe('Pacientes');
    expect(tituloDaRota('/clientes/abc-123', rotulos)).toBe('Ficha de Paciente');
    expect(tituloDaRota('/agenda', { ...rotulos, agenda: 'Consultas' })).toBe('Consultas');
  });
  it('barra final é ignorada e rota desconhecida devolve null', () => {
    expect(tituloDaRota('/vendas/', rotulos)).toBe('Vendas');
    expect(tituloDaRota('/nao-existe', rotulos)).toBeNull();
  });
});

describe('Etapa 3b - componentes do topo (renderização estática)', () => {
  it('Breadcrumb mostra "Visão geral" e o título; sem título, só "Visão geral"', () => {
    const com = renderToStaticMarkup(<Breadcrumb title="Vendas" />);
    expect(com).toContain('Visão geral');
    expect(com).toContain('Vendas');
    const sem = renderToStaticMarkup(<Breadcrumb title={null} />);
    expect(sem).toContain('Visão geral');
    expect(sem).not.toContain('<strong');
  });
  it('UserMenu fechado: só o botão do avatar, com iniciais, e sem "Sair" visível', () => {
    const html = renderToStaticMarkup(
      <UserMenu name="Maria da Silva" email="m@x.com" roleLabel="Admin da Empresa" onLogout={() => undefined} />
    );
    expect(html).toContain('aria-label="Menu do usuário"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('MS');
    expect(html).not.toContain('Sair');
    expect(html).not.toContain('Minha conta');
  });
  it('NotificationsButton fechado: só o sino, sem painel', () => {
    const html = renderToStaticMarkup(<NotificationsButton />);
    expect(html).toContain('aria-label="Notificações"');
    expect(html).not.toContain('role="dialog"');
  });
});

describe('Etapa 3b - conferência do código', () => {
  const layout = read('src/app/AppLayout.tsx');
  const start = layout.indexOf('function buildTopbar(');
  const topbar = layout.slice(start, layout.indexOf('function ModuloForaDoSetorDemo'));

  it('o botão Sair continua com a mesma lógica (logout por parâmetro, depois /login)', () => {
    expect(topbar).toContain('await handleLogout();');
    expect(topbar).toContain("navigate({ to: '/login', replace: true });");
    expect(topbar).not.toMatch(/useSession\(/);
  });
  it('o sino e o menu do usuário só aparecem para quem tem sessão', () => {
    const logado = topbar.indexOf('{sessionProfile ? (');
    expect(logado).toBeGreaterThan(-1);
    expect(topbar.indexOf('<NotificationsButton />')).toBeGreaterThan(logado);
    expect(topbar.indexOf('<UserMenu')).toBeGreaterThan(logado);
  });
  it('"Minha conta" só com empresa aberta (isAuthenticatedWorkspace)', () => {
    expect(topbar).toContain("onAccount={isAuthenticatedWorkspace ? () => navigate({ to: '/ajustes' }) : undefined}");
  });
  it('selo "Dados de exemplo" só no ramo da demonstração', () => {
    const selo = topbar.indexOf('Dados de exemplo');
    const demo = topbar.indexOf('Demonstração: ');
    const empresa = topbar.indexOf('Setor: ');
    expect(selo).toBeGreaterThan(-1);
    expect(topbar.split('Dados de exemplo').length - 1).toBe(1);
    expect(selo).toBeLessThan(demo);
    expect(empresa).toBeGreaterThan(-1);
    expect(topbar.slice(0, empresa)).toContain('isDemoDiagnostico ? (');
  });
  it('a demonstração mantém "Refazer diagnóstico" e "Sair da demonstração"', () => {
    expect(topbar).toContain('Refazer diagnóstico');
    expect(topbar).toContain('Sair da demonstração');
  });
  it('proibidos: troca de perfil, Comissões, Nexo Business', () => {
    for (const rel of [
      'src/app/AppLayout.tsx',
      'src/components/AppShell.tsx',
      'src/components/topbar/UserMenu.tsx',
      'src/components/topbar/NotificationsButton.tsx',
      'src/components/topbar/Breadcrumb.tsx',
    ]) {
      const src = read(rel);
      expect(src, rel).not.toMatch(/Perfil \(demonstração\)/);
      expect(src, rel).not.toMatch(/Comissões/);
      expect(src, rel).not.toMatch(/Nexo/i);
    }
    // Menu do usuário: sem seletor e sem texto de "Perfil" (nada de trocar de papel)
    expect(read('src/components/topbar/UserMenu.tsx')).not.toMatch(/<select|<option|Perfil/);
  });
  it('componentes do topo não leem a sessão nem usam rede/armazenamento', () => {
    for (const rel of [
      'src/components/topbar/UserMenu.tsx',
      'src/components/topbar/NotificationsButton.tsx',
      'src/components/topbar/Breadcrumb.tsx',
      'src/app/breadcrumbTitle.ts',
    ]) {
      const src = read(rel);
      expect(src, rel).not.toMatch(/useSession|fetch\(|localStorage|sessionStorage|VITE_|setInterval/);
    }
  });
  it('AppShell recebe o caminho por parâmetro e só o mostra de md para cima', () => {
    const shell = read('src/components/AppShell.tsx');
    expect(shell).toContain('breadcrumb?: React.ReactNode;');
    expect(shell).toContain('hidden min-w-0 md:block');
  });
});
