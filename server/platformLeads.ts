/**
 * Lógica pura de validação e operações de leads da plataforma.
 * Testável isoladamente, sem dependências de Express/HTTP.
 */

import { ModuloVertical } from '../src/config/verticals';

/** Chaves válidas de setor (iguais ao CHECK do SQL e verticals.ts) */
export const SETORES_VALIDOS: ReadonlyArray<string> = [
  'odontologia',
  'medicina',
  'veterinaria',
  'fisioterapia',
  'psicologia',
  'estetica',
  'restaurante',
  'padaria',
  'loja',
  'servicos',
];

/** Módulos válidos (iguais a MODULOS_DISPONIVEIS) */
export const MODULOS_VALIDOS: ReadonlyArray<ModuloVertical> = [
  'clientes',
  'agenda',
  'vendas',
  'mensagens',
  'financeiro',
  'ia',
];

/** Status válidos */
export const STATUS_VALIDOS: ReadonlyArray<string> = ['new', 'contacted', 'won', 'lost'];

/** Payload esperado no POST /api/public/demo-lead */
export interface DemoLeadInput {
  name: string;
  whatsapp: string;
  sector: string;
  team_size?: string;
  recommended_modules?: string[];
  message?: string;
  consent: boolean;
  /** Campo honeypot: se preenchido, ignoramos silenciosamente (retorna 200 sem salvar) */
  website?: string;
}

/** Resultado da validação */
export interface ValidationResult<T = DemoLeadInput> {
  ok: boolean;
  error?: string;
  sanitized?: T;
}

/**
 * Valida e sanitiza o payload do lead.
 * - Rejeita campos desconhecidos (allowlist estrita)
 * - Valida cada campo conforme regras de negócio
 * - Limita tamanho do corpo (já feito pelo express.json limit 100kb)
 */
export function validateDemoLeadInput(raw: unknown): ValidationResult {
  // 1. Deve ser objeto
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Payload inválido: esperado objeto JSON.' };
  }

  const obj = raw as Record<string, unknown>;

  // 2. Verifica campos desconhecidos (allowlist estrita)
  const allowedKeys = new Set([
    'name',
    'whatsapp',
    'sector',
    'team_size',
    'recommended_modules',
    'message',
    'consent',
    'website', // honeypot
  ]);

  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      return { ok: false, error: `Campo não permitido: ${key}` };
    }
  }

  // 3. Honeypot: se website vier preenchido, tratamos como spam silencioso
  // (retorna ok=true mas com flag para não salvar)
  const honeypot = obj.website;
  if (typeof honeypot === 'string' && honeypot.trim().length > 0) {
    return {
      ok: true,
      sanitized: { ...obj } as unknown as DemoLeadInput, // será ignorado pelo chamador
      error: 'HONEYPOT_TRIGGERED',
    };
  }

  // 4. Validação de campos obrigatórios
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name || name.length < 2 || name.length > 120) {
    return { ok: false, error: 'Nome deve ter entre 2 e 120 caracteres.' };
  }

  const whatsappRaw = typeof obj.whatsapp === 'string' ? obj.whatsapp.trim() : '';
  const whatsappDigits = whatsappRaw.replace(/\D/g, '');
  if (whatsappDigits.length < 10 || whatsappDigits.length > 13) {
    return { ok: false, error: 'WhatsApp deve conter apenas dígitos (10 a 13), com DDD.' };
  }

  const sector = typeof obj.sector === 'string' ? obj.sector.trim() : '';
  if (!SETORES_VALIDOS.includes(sector)) {
    return { ok: false, error: 'Setor inválido.' };
  }

  const teamSize = typeof obj.team_size === 'string' ? obj.team_size.trim() : undefined;
  if (teamSize !== undefined && teamSize.length > 50) {
    return { ok: false, error: 'Tamanho da equipe muito longo.' };
  }

  // recommended_modules: array de strings, cada uma deve ser módulo válido
  let recommendedModules: string[] = [];
  if (Array.isArray(obj.recommended_modules)) {
    for (const m of obj.recommended_modules) {
      if (typeof m === 'string' && MODULOS_VALIDOS.includes(m as ModuloVertical)) {
        recommendedModules.push(m);
      } else {
        return { ok: false, error: `Módulo inválido: ${String(m)}` };
      }
    }
    // Remove duplicatas mantendo ordem
    recommendedModules = [...new Set(recommendedModules)];
  }

  const message = typeof obj.message === 'string' ? obj.message.trim() : undefined;
  if (message !== undefined && message.length > 500) {
    return { ok: false, error: 'Mensagem deve ter no máximo 500 caracteres.' };
  }

  const consent = obj.consent === true; // deve ser explicitamente true (boolean)
  if (consent !== true) {
    return { ok: false, error: 'Consentimento LGPD é obrigatório.' };
  }

  // Tudo ok
  return {
    ok: true,
    sanitized: {
      name,
      whatsapp: whatsappDigits,
      sector,
      team_size: teamSize,
      recommended_modules: recommendedModules,
      message,
      consent: true,
    },
  };
}

/** Payload para atualização de status (PATCH) */
export interface UpdateLeadStatusInput {
  status: string;
}

export function validateUpdateLeadStatusInput(raw: unknown): ValidationResult<UpdateLeadStatusInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Payload inválido.' };
  }
  const obj = raw as Record<string, unknown>;
  const allowedKeys = new Set(['status']);
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      return { ok: false, error: `Campo não permitido: ${key}` };
    }
  }
  const status = typeof obj.status === 'string' ? obj.status.trim() : '';
  if (!STATUS_VALIDOS.includes(status)) {
    return { ok: false, error: 'Status inválido.' };
  }
  return { ok: true, sanitized: { status } };
}