// Tipos do Catálogo e das Tabelas de preço. Dinheiro sempre em centavos inteiros.

export interface CatalogItem {
  id: string;
  name: string;
  base_price_cents: number;
  cost_cents: number;
  is_active: boolean;
  created_at: string;
}

export interface CatalogItemListResult {
  items: CatalogItem[];
}

export interface PriceTable {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface PriceTableListResult {
  items: PriceTable[];
}

/** Uma linha da tela de preços de uma tabela: o item, o preço base e o preço da tabela (ou null). */
export interface PriceTableRow {
  item_id: string;
  name: string;
  base_price_cents: number;
  /** null = a tabela não tem preço próprio para este item (vale o preço base). */
  price_cents: number | null;
}

export interface PriceTablePricesResult {
  table: PriceTable;
  rows: PriceTableRow[];
}

export interface CustomerPriceTableResult {
  price_table_id: string | null;
}
