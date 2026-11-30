// Preço dos módulos cobrados à parte. Código puro (sem banco), usado no servidor e na tela.
// Não cobra nada sozinho: só calcula o total mensal de referência (plano + extras ligados).
import { MODULOS_DISPONIVEIS, type ModuloVertical } from '../config/verticals';

export interface ModulePrice {
  module_key: ModuloVertical;
  /** true = o módulo é cobrado à parte, como acréscimo ao plano. */
  is_extra: boolean;
  monthly_price_brl: number;
}

export interface CompanyMonthlyEstimate {
  planPrice: number;
  extras: Array<{ module_key: ModuloVertical; monthly_price_brl: number }>;
  extrasTotal: number;
  total: number;
}

const toCents = (value: number): number => Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;

/** Ponto de partida igual ao da migration 029: só o Financeiro é extra e o preço fica 0 até ser definido. */
export function defaultModulePrices(): ModulePrice[] {
  return MODULOS_DISPONIVEIS.map((module_key) => ({
    module_key,
    is_extra: module_key === 'financeiro',
    monthly_price_brl: 0,
  }));
}

/** Aceita as linhas do banco e devolve sempre os 6 módulos, na ordem padrão, com tipos certos. */
export function normalizeModulePriceRows(rows: unknown): ModulePrice[] {
  const byKey = new Map<string, Record<string, unknown>>();
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (row && typeof row === 'object' && typeof (row as Record<string, unknown>).module_key === 'string') {
        byKey.set((row as Record<string, unknown>).module_key as string, row as Record<string, unknown>);
      }
    }
  }
  return defaultModulePrices().map((fallback) => {
    const row = byKey.get(fallback.module_key);
    if (!row) return fallback;
    const price = Number(row.monthly_price_brl);
    return {
      module_key: fallback.module_key,
      is_extra: Boolean(row.is_extra),
      monthly_price_brl: Number.isFinite(price) && price >= 0 ? toCents(price) : 0,
    };
  });
}

/**
 * Total mensal de referência da empresa: preço do plano + preço de cada módulo extra que está LIGADO.
 * `enabled` são os módulos efetivos da empresa (lista dela ou padrão do setor).
 */
export function estimateCompanyMonthly(
  planPrice: number,
  enabled: readonly string[],
  prices: readonly ModulePrice[]
): CompanyMonthlyEstimate {
  const extras = prices
    .filter((p) => p.is_extra && enabled.includes(p.module_key))
    .map((p) => ({ module_key: p.module_key, monthly_price_brl: toCents(p.monthly_price_brl) }));
  const extrasTotal = toCents(extras.reduce((sum, e) => sum + e.monthly_price_brl, 0));
  const base = toCents(planPrice);
  return { planPrice: base, extras, extrasTotal, total: toCents(base + extrasTotal) };
}

export function formatBRL(value: number): string {
  return `R$ ${toCents(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Lê o valor digitado em reais. Aceita "49,90", "49.90", "1.000,50", "1.000" (mil), "R$ 50" e "50".
 * Devolve null se não for um número válido (negativo, vazio, texto).
 */
export function parseBRLInput(text: string): number | null {
  let raw = String(text ?? '').replace(/R\$/gi, '').replace(/\s/g, '');
  if (!raw || !/^[0-9.,]+$/.test(raw)) return null;
  if (raw.includes(',')) {
    // vírgula = decimal; pontos são separador de milhar
    if (raw.indexOf(',') !== raw.lastIndexOf(',')) return null;
    raw = raw.replace(/\./g, '').replace(',', '.');
  } else if (raw.includes('.')) {
    // só ponto: "49.90" é decimal; "1.000" ou "1.000.000" é milhar
    const decimalLike = /^[0-9]+\.[0-9]{1,2}$/.test(raw);
    if (!decimalLike) {
      if (!/^[0-9]{1,3}(\.[0-9]{3})+$/.test(raw)) return null;
      raw = raw.replace(/\./g, '');
    }
  }
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? toCents(value) : null;
}
