// Formatação e leitura de quantidades do Estoque. Só números INTEIROS.
// Sem casas decimais: o que se mede em kg ou litro é controlado em g ou ml.

import type { StockKind, StockUnit } from './stockTypes';

export const STOCK_QUANTITY_MAX = 1_000_000_000;

export const STOCK_UNIT_LABELS: Record<StockUnit, string> = {
  un: 'un (unidade)',
  cx: 'cx (caixa)',
  pct: 'pct (pacote)',
  par: 'par',
  g: 'g (grama)',
  ml: 'ml (mililitro)',
};

export const STOCK_KIND_LABELS: Record<StockKind, string> = {
  in: 'Entrada',
  out: 'Saída',
};

/** Lê a quantidade digitada: só dígitos, de 1 até o máximo. Devolve null se for inválida. */
export function parseStockQuantityInput(text: string): number | null {
  const clean = text.trim();
  if (!/^\d{1,10}$/.test(clean)) return null;
  const n = Number(clean);
  if (!Number.isSafeInteger(n) || n < 1 || n > STOCK_QUANTITY_MAX) return null;
  return n;
}

/** Ex.: 1250 g -> "1.250 g". */
export function formatStockQuantity(quantity: number, unit: StockUnit): string {
  const safe = Number.isSafeInteger(quantity) ? quantity : 0;
  return `${safe.toLocaleString('pt-BR')} ${unit}`;
}
