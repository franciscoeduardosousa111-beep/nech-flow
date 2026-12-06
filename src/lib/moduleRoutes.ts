// Liga cada tela ao módulo que a controla. Seguro para o navegador.
import type { ModuloVertical } from '../config/verticals';

const ROTAS_POR_MODULO: Array<[string, ModuloVertical]> = [
  ['/clientes', 'clientes'],
  ['/agenda', 'agenda'],
  ['/vendas', 'vendas'],
  ['/mensagens', 'mensagens'],
  ['/integracoes', 'mensagens'],
  ['/financeiro', 'financeiro'],
  ['/estoque', 'financeiro'],
  ['/atendente-ia', 'ia'],
  ['/simulador', 'ia'],
  ['/negocio', 'ia'],
  ['/objecoes', 'ia'],
  ['/prompt', 'ia'],
  ['/ajuda-ia', 'ia'],
];

/** Qual módulo controla esta rota? null = rota livre (Indicadores, Ajustes, Ajuda...). */
export function moduloDaRota(pathname: string): ModuloVertical | null {
  const limpo = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  for (const [rota, modulo] of ROTAS_POR_MODULO) {
    if (limpo === rota || limpo.startsWith(`${rota}/`)) return modulo;
  }
  return null;
}
