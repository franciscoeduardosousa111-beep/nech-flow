import { describe, it, expect } from 'vitest';
import {
  validateQuoteInput,
  validateQuoteItem,
  validateStatus,
  QUOTE_STATUSES,
} from '../server/quotes.js';

describe('validateQuoteInput', () => {
  const base = { description: 'Troca de óleo', responsible: 'Ana', quote_date: '2026-11-29' };
  it('aceita o caso válido', () => {
    const r = validateQuoteInput(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.description).toBe('Troca de óleo');
  });
  it('recusa descrição vazia', () => {
    expect(validateQuoteInput({ ...base, description: '   ' }).ok).toBe(false);
  });
  it('recusa descrição > 500', () => {
    expect(validateQuoteInput({ ...base, description: 'x'.repeat(501) }).ok).toBe(false);
  });
  it('recusa data em formato errado', () => {
    expect(validateQuoteInput({ ...base, quote_date: '29/11/2026' }).ok).toBe(false);
  });
  it('responsável nulo é aceito', () => {
    const r = validateQuoteInput({ ...base, responsible: null });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.responsible).toBeNull();
  });
});

describe('validateStatus', () => {
  it('aceita os três status', () => {
    for (const s of QUOTE_STATUSES) expect(validateStatus(s)).toBe(s);
  });
  it('recusa status fora da lista', () => {
    expect(validateStatus('pago')).toBeNull();
  });
});

describe('validateQuoteItem', () => {
  const base = {
    description: 'Peça',
    quantity: 1,
    unit_price_cents: 1000,
    cost_cents: 400,
    catalog_item_id: null,
  };
  it('aceita item válido', () => {
    const r = validateQuoteItem(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.unit_price_cents).toBe(1000);
  });
  it('recusa preço em texto', () => {
    expect(validateQuoteItem({ ...base, unit_price_cents: '10,00' }).ok).toBe(false);
  });
  it('recusa preço decimal', () => {
    expect(validateQuoteItem({ ...base, unit_price_cents: 10.5 }).ok).toBe(false);
  });
  it('recusa preço negativo', () => {
    expect(validateQuoteItem({ ...base, unit_price_cents: -1 }).ok).toBe(false);
  });
  it('recusa quantidade zero', () => {
    expect(validateQuoteItem({ ...base, quantity: 0 }).ok).toBe(false);
  });
  it('recusa quantidade acima de 999', () => {
    expect(validateQuoteItem({ ...base, quantity: 1000 }).ok).toBe(false);
  });
  it('custo ausente vira zero', () => {
    const r = validateQuoteItem({ ...base, cost_cents: undefined });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.cost_cents).toBe(0);
  });
  it('aceita catalog_item_id nulo', () => {
    const r = validateQuoteItem({ ...base, catalog_item_id: null });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.catalog_item_id).toBeNull();
  });
  it('recusa descrição vazia', () => {
    expect(validateQuoteItem({ ...base, description: '' }).ok).toBe(false);
  });
  it('recusa corpo nulo', () => {
    expect(validateQuoteItem(null).ok).toBe(false);
  });
});