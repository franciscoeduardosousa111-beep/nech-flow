// Título da página atual para o "caminho" do topo (Visão geral › Título).
// Função pura: sem React, sem rede, sem armazenamento.

export interface RotulosDoTopo {
  clientes: string;
  agenda: string;
  cliente: string;
}

const TITULOS_FIXOS: Record<string, string> = {
  '/': 'Indicadores',
  '/vendas': 'Vendas',
  '/mensagens': 'Mensagens',
  '/financeiro': 'Financeiro',
  '/estoque': 'Estoque',
  '/atendente-ia': 'Atendente IA',
  '/simulador': 'Atendente IA',
  '/negocio': 'Atendente IA',
  '/objecoes': 'Atendente IA',
  '/prompt': 'Atendente IA',
  '/ajuda-ia': 'Atendente IA',
  '/integracoes': 'Canais e integrações',
  '/ajustes': 'Ajustes',
  '/equipe': 'Ajustes',
  '/contas': 'Ajustes',
  '/catalogo': 'Ajustes',
  '/tabelas': 'Ajustes',
  '/questionarios': 'Questionários',
  '/ajuda': 'Ajuda',
  '/plataforma': 'Plataforma',
};

/** Devolve o título da rota ou null quando a rota não é conhecida. */
export function tituloDaRota(pathname: string, rotulos: RotulosDoTopo): string | null {
  const limpo = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (limpo === '/clientes') return rotulos.clientes;
  if (limpo.startsWith('/clientes/')) return `Ficha de ${rotulos.cliente}`;
  if (limpo === '/agenda') return rotulos.agenda;
  return TITULOS_FIXOS[limpo] ?? null;
}
