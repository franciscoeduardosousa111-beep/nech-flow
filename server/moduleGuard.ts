// Bloqueio no servidor das rotas de módulos desligados. Parte pura: sem banco e sem imports do servidor.
// A regra de cada rota segue o que o menu já faz (src/lib/moduleRoutes.ts).
import { COMPANY_MODULE_KEYS, type CompanyModuleKey } from './companyModules';

/** Basta UM destes módulos estar ligado para a rota funcionar. */
export type ModuleRequirement = readonly CompanyModuleKey[];

const PAGES_DE_CLIENTES: ModuleRequirement = ['clientes', 'agenda', 'financeiro'];

/**
 * Qual módulo libera esta rota? `path` é o trecho depois de /api/companies/:companyId
 * (ex.: "/customers/123/debits"). Devolve null quando a rota é livre
 * (Indicadores, Ajustes, Equipe, Contas, Catálogo, Tabelas, Questionários, Ajuda, robô, webhooks...).
 */
export function moduleRequirementForRoute(method: string, path: string): ModuleRequirement | null {
  const segments = path.split('?')[0].split('/').filter(Boolean);
  const resource = segments[0];
  if (!resource) return null;
  const isRead = method.toUpperCase() === 'GET';

  switch (resource) {
    case 'customers': {
      // Agenda e Financeiro escolhem/consultam clientes; por isso só a leitura da lista e da ficha é compartilhada.
      if (segments.length <= 2) return isRead ? PAGES_DE_CLIENTES : ['clientes'];
      if (segments[2] === 'debits') return ['clientes', 'financeiro'];
      // Orçamentos, fotos, documentos, questionários e tabela de preço da ficha.
      return ['clientes'];
    }
    case 'quotes':
    case 'photos':
    case 'documents':
    case 'questionnaires':
      return ['clientes'];
    case 'appointments':
      // A ficha do cliente mostra os agendamentos dele (só leitura).
      return isRead ? ['agenda', 'clientes'] : ['agenda'];
    case 'appointment-requests':
      return ['agenda'];
    case 'leads':
      return ['vendas'];
    case 'inbox':
    case 'widget-channel':
      return ['mensagens'];
    case 'financial-entries':
    case 'cash-registers':
    case 'sales-goal':
    case 'stock-items':
    case 'stock-movements':
      return ['financeiro'];
    default:
      return null;
  }
}

/**
 * enabled = lista da empresa (companies.enabled_modules).
 * null/indefinido = "padrão do setor": o servidor não bloqueia nada (só a tela esconde), como já era.
 */
export function isAllowedByModules(
  enabled: readonly string[] | null | undefined,
  required: ModuleRequirement | null
): boolean {
  if (!required) return true;
  if (!Array.isArray(enabled)) return true;
  return required.some((modulo) => enabled.includes(modulo));
}

export function describeBlockedModules(required: ModuleRequirement): string {
  return required.join(' ou ');
}

/** Garante que só chaves conhecidas voltem do banco. */
export function normalizeEnabledModules(value: unknown): CompanyModuleKey[] | null {
  if (!Array.isArray(value)) return null;
  return COMPANY_MODULE_KEYS.filter((key) => value.includes(key));
}

// ---------------------------------------------------------------------------
// Cache curto por empresa (evita uma consulta ao banco a cada chamada da API).
// ---------------------------------------------------------------------------

export const MODULES_CACHE_TTL_MS = 10_000;

type CacheEntry = { value: CompanyModuleKey[] | null; expiresAt: number };
const cache = new Map<string, CacheEntry>();

export function readModulesCache(companyId: string, now: number = Date.now()): { hit: boolean; value: CompanyModuleKey[] | null } {
  const entry = cache.get(companyId);
  if (!entry || entry.expiresAt <= now) {
    if (entry) cache.delete(companyId);
    return { hit: false, value: null };
  }
  return { hit: true, value: entry.value };
}

export function writeModulesCache(companyId: string, value: CompanyModuleKey[] | null, now: number = Date.now()): void {
  cache.set(companyId, { value, expiresAt: now + MODULES_CACHE_TTL_MS });
}

/** Chamar logo depois que o SuperAdmin muda os módulos, para valer na hora. */
export function clearModulesCache(companyId?: string): void {
  if (companyId) cache.delete(companyId);
  else cache.clear();
}
