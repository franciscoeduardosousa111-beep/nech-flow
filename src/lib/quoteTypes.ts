export type QuoteStatus = 'open' | 'approved' | 'rejected';

export type QuoteItem = {
  id: string;
  quote_id: string;
  description: string;
  catalog_item_id: string | null;
  quantity: number;
  unit_price_cents: number;
  cost_cents: number;
  /** Códigos das regiões marcadas no mapa visual. */
  regions: string[];
  created_at: string;
};

export type Quote = {
  id: string;
  company_id: string;
  customer_id: string;
  description: string;
  responsible: string | null;
  quote_date: string;
  status: QuoteStatus;
  total_cents: number;
  created_at: string;
  updated_at: string;
};