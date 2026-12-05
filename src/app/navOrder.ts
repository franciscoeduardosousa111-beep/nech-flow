import type { NavItem } from '../components/AppShell';

/**
 * Ordem fixa dos itens do menu (pelo caminho `to`).
 * Itens não listados vão para o fim, mantendo a ordem relativa original.
 */
const ORDEM_FIXA: Record<string, number> = {
  '/': 1,                    // Indicadores
  '/clientes': 2,            // Clientes
  '/agenda': 3,              // Agenda
  '/vendas': 4,              // Vendas
  '/mensagens': 5,           // Mensagens
  '/financeiro': 6,          // Financeiro
  '/estoque': 7,             // Estoque
  '/simulador': 8,           // Atendente IA
  '/integracoes': 9,         // Canais e integrações
  '/ajustes': 10,            // Ajustes
  '/plataforma': 11,         // Plataforma
  '/ajuda': 12,              // Ajuda
};

/**
 * Retorna uma CÓPIA do array ordenada pela posição fixa de cada `to`.
 * Ordenação estável: itens com `to` desconhecido vão para o fim,
 * mantendo a ordem relativa entre si.
 * Função pura: sem hooks, sem fetch, sem localStorage.
 */
export function ordenarMenu(nav: NavItem[]): NavItem[] {
  const copia = [...nav];
  copia.sort((a, b) => {
    const posA = ORDEM_FIXA[a.to] ?? Number.MAX_SAFE_INTEGER;
    const posB = ORDEM_FIXA[b.to] ?? Number.MAX_SAFE_INTEGER;
    if (posA !== posB) return posA - posB;
    // Ordem estável: mantém a ordem original para empates (inclui to desconhecidos)
    return nav.indexOf(a) - nav.indexOf(b);
  });
  return copia;
}