// Funções puras do Catálogo e das Tabelas de preço. Sem rede: pode ser testada sozinha.
// Dinheiro sempre em centavos inteiros. Nunca use número decimal para somar dinheiro.

/**
 * Preço que vale para um item: o da tabela, se ela tiver um; senão o preço base.
 * "Padrão" não é uma tabela: é o preço base. Cliente sem tabela paga o preço base.
 * (É esta função que os Orçamentos vão usar para preencher o valor do item.)
 */
export function effectivePriceCents(baseCents: number, tablePriceCents: number | null | undefined): number {
  return typeof tablePriceCents === 'number' ? tablePriceCents : baseCents;
}

/** Margem em centavos (preço menos custo). Pode ser negativa. */
export function marginCents(priceCents: number, costCents: number): number {
  return priceCents - costCents;
}

/** Margem em porcentagem do preço, com 1 casa decimal. null quando o preço é zero. */
export function marginPercent(priceCents: number, costCents: number): number | null {
  if (priceCents <= 0) return null;
  return Math.round(((priceCents - costCents) / priceCents) * 1000) / 10;
}

export type PriceDiff = { tone: 'same' | 'lower' | 'higher'; cents: number };

/** Diferença do preço da tabela para o preço base: igual, mais barato ou mais caro. */
export function priceDiff(baseCents: number, tablePriceCents: number | null): PriceDiff {
  if (tablePriceCents === null || tablePriceCents === baseCents) return { tone: 'same', cents: 0 };
  return tablePriceCents < baseCents
    ? { tone: 'lower', cents: baseCents - tablePriceCents }
    : { tone: 'higher', cents: tablePriceCents - baseCents };
}
