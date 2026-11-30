// Validação pura da alteração de preço/extra de um módulo. Sem banco e sem imports do servidor.
import { COMPANY_MODULE_KEYS, type CompanyModuleKey } from './companyModules';

export const MAX_MODULE_PRICE_BRL = 99999.99;

export type ModulePricePatchValidation =
  | { ok: true; moduleKey: CompanyModuleKey; fields: { is_extra?: boolean; monthly_price_brl?: number } }
  | { ok: false; code: string; message: string };

/**
 * Aceita { is_extra?: boolean, monthly_price_brl?: number } e ao menos um dos dois.
 * Preço: número de 0 a 99999,99, arredondado em centavos (texto "49,90" não vale).
 */
export function validateModulePricePatch(moduleKey: unknown, body: unknown): ModulePricePatchValidation {
  if (typeof moduleKey !== 'string' || !(COMPANY_MODULE_KEYS as readonly string[]).includes(moduleKey)) {
    return { ok: false, code: 'INVALID_MODULE', message: 'Módulo desconhecido.' };
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, code: 'INVALID_MODULE_PRICE', message: 'Informe o preço e/ou se o módulo é cobrado à parte.' };
  }
  const input = body as Record<string, unknown>;
  const fields: { is_extra?: boolean; monthly_price_brl?: number } = {};

  if ('is_extra' in input) {
    if (typeof input.is_extra !== 'boolean') {
      return { ok: false, code: 'INVALID_MODULE_PRICE', message: 'O campo "cobrado à parte" deve ser verdadeiro ou falso.' };
    }
    fields.is_extra = input.is_extra;
  }

  if ('monthly_price_brl' in input) {
    const price = input.monthly_price_brl;
    if (typeof price !== 'number' || !Number.isFinite(price) || price < 0 || price > MAX_MODULE_PRICE_BRL) {
      return {
        ok: false,
        code: 'INVALID_MODULE_PRICE',
        message: 'O preço mensal deve ser um número entre 0 e 99999,99.',
      };
    }
    fields.monthly_price_brl = Math.round(price * 100) / 100;
  }

  if (Object.keys(fields).length === 0) {
    return { ok: false, code: 'INVALID_MODULE_PRICE', message: 'Informe o preço e/ou se o módulo é cobrado à parte.' };
  }
  return { ok: true, moduleKey: moduleKey as CompanyModuleKey, fields };
}
