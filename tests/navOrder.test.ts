import { describe, it, expect } from 'vitest';
import { ordenarMenu } from '../src/app/navOrder';
import type { NavItem } from '../src/components/AppShell';

describe('ordenarMenu', () => {
  const baseNav: NavItem[] = [
    { label: 'Indicadores', to: '/', group: 'Início' },
    { label: 'Clientes', to: '/clientes', group: 'Relacionamento' },
    { label: 'Agenda', to: '/agenda', group: 'Relacionamento' },
    { label: 'Vendas', to: '/vendas', group: 'Relacionamento' },
    { label: 'Mensagens', to: '/mensagens', group: 'Relacionamento' },
    { label: 'Financeiro', to: '/financeiro', group: 'Gestão' },
    { label: 'Estoque', to: '/estoque', group: 'Gestão' },
    { label: 'Atendente IA', to: '/simulador', group: 'Inteligência Artificial' },
    { label: 'Canais e integrações', to: '/integracoes', group: 'Configurações' },
    { label: 'Ajustes', to: '/ajustes', group: 'Configurações' },
    { label: 'Plataforma', to: '/plataforma', group: 'Plataforma' },
    { label: 'Ajuda', to: '/ajuda', group: 'Conta' },
  ];

  it('deve ordenar os itens na ordem fixa especificada', () => {
    const resultado = ordenarMenu(baseNav);
    const ordemEsperada = [
      '/', '/clientes', '/agenda', '/vendas', '/mensagens',
      '/financeiro', '/estoque', '/simulador', '/integracoes',
      '/ajustes', '/plataforma', '/ajuda'
    ];
    expect(resultado.map(i => i.to)).toEqual(ordemEsperada);
  });

  it('não deve alterar o array original', () => {
    const original = [...baseNav];
    ordenarMenu(baseNav);
    expect(baseNav).toEqual(original);
  });

  it('item com "to" desconhecido deve ir para o fim', () => {
    const navComDesconhecido: NavItem[] = [
      { label: 'Indicadores', to: '/', group: 'Início' },
      { label: 'Desconhecido', to: '/desconhecido', group: 'Outro' },
      { label: 'Clientes', to: '/clientes', group: 'Relacionamento' },
    ];
    const resultado = ordenarMenu(navComDesconhecido);
    expect(resultado[0].to).toBe('/');
    expect(resultado[1].to).toBe('/clientes');
    expect(resultado[2].to).toBe('/desconhecido');
  });

  it('ordem relativa de itens desconhecidos deve ser mantida (estável)', () => {
    const navComDesconhecidos: NavItem[] = [
      { label: 'A', to: '/a', group: 'X' },
      { label: 'B', to: '/b', group: 'X' },
      { label: 'Indicadores', to: '/', group: 'Início' },
    ];
    const resultado = ordenarMenu(navComDesconhecidos);
    expect(resultado[0].to).toBe('/');
    expect(resultado[1].to).toBe('/a');
    expect(resultado[2].to).toBe('/b');
  });

  it('item ausente não deve gerar lacuna na ordem', () => {
    // Remove Financeiro e Estoque
    const navSemFinanceiro: NavItem[] = [
      { label: 'Indicadores', to: '/', group: 'Início' },
      { label: 'Clientes', to: '/clientes', group: 'Relacionamento' },
      { label: 'Agenda', to: '/agenda', group: 'Relacionamento' },
      { label: 'Vendas', to: '/vendas', group: 'Relacionamento' },
      { label: 'Mensagens', to: '/mensagens', group: 'Relacionamento' },
      { label: 'Atendente IA', to: '/simulador', group: 'Inteligência Artificial' },
      { label: 'Ajustes', to: '/ajustes', group: 'Configurações' },
      { label: 'Ajuda', to: '/ajuda', group: 'Conta' },
    ];
    const resultado = ordenarMenu(navSemFinanceiro);
    const ordemEsperada = [
      '/', '/clientes', '/agenda', '/vendas', '/mensagens',
      '/simulador', '/ajustes', '/ajuda'
    ];
    expect(resultado.map(i => i.to)).toEqual(ordemEsperada);
  });

  it('ramo demo: Mensagens vindo primeiro na entrada deve sair com Clientes, Agenda, Vendas, Mensagens', () => {
    // Simula a entrada do modo demo onde Mensagens vem antes de Clientes
    const navDemo: NavItem[] = [
      { label: 'Indicadores', to: '/', group: 'Início' },
      { label: 'Mensagens', to: '/mensagens', group: 'Relacionamento', locked: true },
      { label: 'Clientes', to: '/clientes', group: 'Relacionamento', locked: true },
      { label: 'Agenda', to: '/agenda', group: 'Relacionamento', locked: true },
      { label: 'Vendas', to: '/vendas', group: 'Relacionamento', locked: true },
    ];
    const resultado = ordenarMenu(navDemo);
    const ordemEsperada = [
      '/', '/clientes', '/agenda', '/vendas', '/mensagens'
    ];
    expect(resultado.map(i => i.to)).toEqual(ordemEsperada);
  });

  it('deve preservar propriedades locked e badge', () => {
    const navComProps: NavItem[] = [
      { label: 'Indicadores', to: '/', group: 'Início' },
      { label: 'Vendas', to: '/vendas', group: 'Relacionamento', badge: 5, locked: true },
      { label: 'Clientes', to: '/clientes', group: 'Relacionamento', locked: false },
    ];
    const resultado = ordenarMenu(navComProps);
    const vendas = resultado.find(i => i.to === '/vendas');
    const clientes = resultado.find(i => i.to === '/clientes');
    expect(vendas?.badge).toBe(5);
    expect(vendas?.locked).toBe(true);
    expect(clientes?.locked).toBe(false);
  });

  it('deve retornar array vazio para entrada vazia', () => {
    expect(ordenarMenu([])).toEqual([]);
  });
});