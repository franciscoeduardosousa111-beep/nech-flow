// Tipos e constantes do Estoque, usados pelo servidor e pelo navegador.
// Fica em arquivo próprio para não mexer em src/types.ts.
// Quantidades são sempre números INTEIROS (g e ml no lugar de kg e litro).

export const STOCK_UNITS = ['un', 'cx', 'pct', 'par', 'g', 'ml'] as const;
export type StockUnit = (typeof STOCK_UNITS)[number];

export const STOCK_KINDS = ['in', 'out'] as const;
export type StockKind = (typeof STOCK_KINDS)[number];

export interface StockItem {
  id: string;
  name: string;
  unit: StockUnit;
  is_active: boolean;
  /** Entradas menos saídas, calculado no banco. */
  balance: number;
  created_at: string;
}

export interface StockItemListResult {
  items: StockItem[];
}

export interface StockMovement {
  id: string;
  item_id: string;
  kind: StockKind;
  quantity: number;
  reason: string | null;
  created_at: string;
}

export interface StockMovementListResult {
  items: StockMovement[];
}
