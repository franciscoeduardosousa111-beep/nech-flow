import { normalizeRegionIds } from '../src/lib/regionMaps';

export const QUOTE_STATUSES = ['open', 'approved', 'rejected'] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export type QuoteInput = {
  description: string;
  responsible: string | null;
  quote_date: string;
};

export type QuoteItemInput = {
  description: string;
  catalog_item_id: string | null;
  quantity: number;
  unit_price_cents: number;
  cost_cents: number;
  /** Códigos das regiões marcadas no mapa visual (ex.: 'dente-18'). Vazia = nenhuma. */
  regions: string[];
};

const MAX_CENTS = 10_000_000_000;

function isInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && Number.isFinite(n);
}

export function validateQuoteInput(
  body: unknown,
): { ok: true; value: QuoteInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  if (description.length < 1 || description.length > 500) return { ok: false, error: 'descricao 1-500' };
  const responsible =
    b.responsible == null ? null : typeof b.responsible === 'string' ? b.responsible.trim() || null : null;
  if (responsible && responsible.length > 120) return { ok: false, error: 'responsavel <=120' };
  const quote_date = typeof b.quote_date === 'string' ? b.quote_date : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(quote_date)) return { ok: false, error: 'data YYYY-MM-DD' };
  return { ok: true, value: { description, responsible, quote_date } };
}

export function validateStatus(raw: unknown): QuoteStatus | null {
  return typeof raw === 'string' && (QUOTE_STATUSES as readonly string[]).includes(raw)
    ? (raw as QuoteStatus)
    : null;
}

export function validateQuoteItem(
  body: unknown,
): { ok: true; value: QuoteItemInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  if (description.length < 1 || description.length > 200) return { ok: false, error: 'descricao 1-200' };
  if (!isInt(b.quantity) || b.quantity < 1 || b.quantity > 999) return { ok: false, error: 'quantidade 1-999' };
  if (!isInt(b.unit_price_cents) || b.unit_price_cents < 0 || b.unit_price_cents > MAX_CENTS)
    return { ok: false, error: 'preco inteiro em centavos' };
  const cost = b.cost_cents == null ? 0 : b.cost_cents;
  if (!isInt(cost) || cost < 0 || cost > MAX_CENTS) return { ok: false, error: 'custo inteiro em centavos' };
  const catalog =
    b.catalog_item_id == null ? null : typeof b.catalog_item_id === 'string' ? b.catalog_item_id : null;
  const regions = normalizeRegionIds(b.regions);
  if ('error' in regions) return { ok: false, error: regions.error };
  return {
    ok: true,
    value: {
      description,
      catalog_item_id: catalog,
      quantity: b.quantity,
      unit_price_cents: b.unit_price_cents,
      cost_cents: cost,
      regions: regions.value,
    },
  };
}