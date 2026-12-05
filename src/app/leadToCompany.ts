import { isVerticalKey, MODULOS_DISPONIVEIS, verticals, type ModuloVertical, type VerticalKey } from '../config/verticals';

export interface LeadForCompanyForm {
  vertical: VerticalKey;
  modules: ModuloVertical[];
  adminName: string;
}

export function leadToCompanyForm(lead: { name?: unknown; sector?: unknown; recommended_modules?: unknown }): LeadForCompanyForm {
  // vertical: lead.sector se isVerticalKey, senão 'servicos'
  const vertical = isVerticalKey(lead.sector) ? lead.sector : 'servicos';

  // modules: itens de recommended_modules (se for lista) que existem em MODULOS_DISPONIVEIS,
  // sem repetir, na ordem de MODULOS_DISPONIVEIS
  let modules: ModuloVertical[] = [];
  if (Array.isArray(lead.recommended_modules)) {
    const seen = new Set<ModuloVertical>();
    for (const mod of MODULOS_DISPONIVEIS) {
      if (lead.recommended_modules.includes(mod) && !seen.has(mod)) {
        modules.push(mod);
        seen.add(mod);
      }
    }
  }

  // se lista ficou vazia (ou não for lista), usa verticals[vertical].modulos
  if (modules.length === 0) {
    modules = verticals[vertical].modulos;
  }

  // adminName: lead.name se for texto, com trim e no máximo 120 caracteres, senão ''
  let adminName = '';
  if (typeof lead.name === 'string') {
    adminName = lead.name.trim().slice(0, 120);
  }

  return { vertical, modules, adminName };
}