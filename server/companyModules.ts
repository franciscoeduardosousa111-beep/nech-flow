// Validação pura dos módulos ligados por empresa. Sem banco e sem imports do servidor.
// A lista precisa ser igual a MODULOS_DISPONIVEIS (src/config/verticals.ts) e ao CHECK da migração 028.

export const COMPANY_MODULE_KEYS = ['clientes', 'agenda', 'vendas', 'mensagens', 'financeiro', 'ia'] as const;
export type CompanyModuleKey = (typeof COMPANY_MODULE_KEYS)[number];

export type EnabledModulesValidation =
  | { ok: true; value: CompanyModuleKey[] | null }
  | { ok: false; code: string; message: string };

/**
 * null  -> volta ao padrão do setor.
 * array -> só esses módulos (sem repetir, na ordem padrão, ao menos um).
 */
export function validateEnabledModules(input: unknown): EnabledModulesValidation {
  if (input === null) return { ok: true, value: null };
  if (!Array.isArray(input)) {
    return { ok: false, code: 'INVALID_MODULES', message: 'Informe a lista de módulos ou null para usar o padrão do setor.' };
  }
  const chosen = new Set<string>();
  for (const item of input) {
    if (typeof item !== 'string' || !(COMPANY_MODULE_KEYS as readonly string[]).includes(item)) {
      return { ok: false, code: 'INVALID_MODULES', message: 'A lista de módulos tem um item desconhecido.' };
    }
    chosen.add(item);
  }
  if (chosen.size === 0) {
    return { ok: false, code: 'INVALID_MODULES', message: 'Deixe ao menos um módulo ligado.' };
  }
  return { ok: true, value: COMPANY_MODULE_KEYS.filter((key) => chosen.has(key)) };
}
