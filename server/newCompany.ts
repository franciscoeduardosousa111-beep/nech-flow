import crypto from 'crypto';
import {
  COMPANY_VERTICALS,
  type CompanyVerticalKey,
} from './companySettings';
import {
  validateEnabledModules,
  type CompanyModuleKey,
} from './companyModules';

export interface NewCompanyInput {
  name: string;
  vertical: CompanyVerticalKey;
  plan_tier?: 'starter' | 'pro' | 'enterprise';
  slug?: string;
  enabled_modules?: CompanyModuleKey[] | null;
  admin_email: string;
  admin_name?: string;
  presetId?: string;
  trial_days?: number;
}

export interface ValidatedNewCompanyInput {
  ok: true;
  value: NewCompanyInput;
}
export interface InvalidNewCompanyInput {
  ok: false;
  code: string;
  message: string;
}
export type ValidateNewCompanyInputResult = ValidatedNewCompanyInput | InvalidNewCompanyInput;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AMBIGUOUS_CHARS = new Set(['0', 'O', 'o', '1', 'l', 'I']);
const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*?';
export const PROVISIONAL_PASSWORD_MIN_LENGTH = 14;

function normalizeEmail(raw: unknown): { ok: true; value: string } | { ok: false; code: string; message: string } {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_EMAIL', message: 'E-mail do administrador é obrigatório.' };
  }
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length === 0) {
    return { ok: false, code: 'INVALID_EMAIL', message: 'E-mail do administrador é obrigatório.' };
  }
  if (trimmed.length > 254) {
    return { ok: false, code: 'INVALID_EMAIL', message: 'E-mail do administrador muito longo (máx. 254 caracteres).' };
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return { ok: false, code: 'INVALID_EMAIL', message: 'Formato de e-mail inválido.' };
  }
  return { ok: true, value: trimmed };
}

function normalizeName(raw: unknown, field: string, min: number, max: number): { ok: true; value: string } | { ok: false; code: string; message: string } {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_FIELD', message: `O campo ${field} deve ser um texto.` };
  }
  const trimmed = raw.trim();
  if (trimmed.length < min) {
    return { ok: false, code: 'INVALID_FIELD', message: `O campo ${field} deve ter pelo menos ${min} caracteres.` };
  }
  if (trimmed.length > max) {
    return { ok: false, code: 'INVALID_FIELD', message: `O campo ${field} deve ter no máximo ${max} caracteres.` };
  }
  return { ok: true, value: trimmed };
}

export function validateNewCompanyInput(body: unknown): ValidateNewCompanyInputResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, code: 'INVALID_BODY', message: 'Envie um objeto JSON com os campos da empresa.' };
  }

  const input = body as Record<string, unknown>;

  // name
  const nameResult = normalizeName(input.name, 'name', 2, 120);
  if (nameResult.ok === false) return { ok: false, code: nameResult.code, message: nameResult.message };

  // vertical
  const verticalRaw = input.vertical;
  if (typeof verticalRaw !== 'string' || !(COMPANY_VERTICALS as readonly string[]).includes(verticalRaw)) {
    return { ok: false, code: 'INVALID_VERTICAL', message: 'Setor inválido. Escolha um dos 10 setores disponíveis.' };
  }
  const vertical = verticalRaw as CompanyVerticalKey;

  // plan_tier
  const planTierRaw = input.plan_tier;
  const planTier: 'starter' | 'pro' | 'enterprise' =
    planTierRaw === 'pro' || planTierRaw === 'enterprise' ? planTierRaw : 'starter';

  // slug (opcional)
  let slug: string | undefined;
  if ('slug' in input && input.slug !== undefined && input.slug !== null && input.slug !== '') {
    const slugResult = normalizeName(input.slug, 'slug', 2, 60);
    if (slugResult.ok === false) return { ok: false, code: slugResult.code, message: slugResult.message };
    slug = slugResult.value;
  }

  // enabled_modules
  // Ausente (undefined) = usar o padrão do setor, igual a null.
  const modulesResult = validateEnabledModules(input.enabled_modules === undefined ? null : input.enabled_modules);
  if (modulesResult.ok === false) return { ok: false, code: modulesResult.code, message: modulesResult.message };
  const enabled_modules = modulesResult.value;

  // admin_email
  const emailResult = normalizeEmail(input.admin_email);
  if (emailResult.ok === false) return { ok: false, code: emailResult.code, message: emailResult.message };

  // admin_name (opcional)
  let admin_name: string | undefined;
  if ('admin_name' in input && input.admin_name !== undefined && input.admin_name !== null && input.admin_name !== '') {
    const adminNameResult = normalizeName(input.admin_name, 'admin_name', 1, 120);
    if (adminNameResult.ok === false) return { ok: false, code: adminNameResult.code, message: adminNameResult.message };
    admin_name = adminNameResult.value;
  }

  // presetId (opcional)
  let presetId: string | undefined;
  if ('presetId' in input && input.presetId !== undefined && input.presetId !== null && input.presetId !== '') {
    if (typeof input.presetId !== 'string') {
      return { ok: false, code: 'INVALID_FIELD', message: 'O campo presetId deve ser um texto.' };
    }
    const trimmed = input.presetId.trim();
    if (trimmed.length > 80) {
      return { ok: false, code: 'INVALID_FIELD', message: 'O campo presetId deve ter no máximo 80 caracteres.' };
    }
    presetId = trimmed;
  }

  // trial_days (opcional)
  let trial_days: number | undefined;
  if ('trial_days' in input && input.trial_days !== undefined && input.trial_days !== null) {
    const raw = input.trial_days;
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 90) {
      return { ok: false, code: 'INVALID_FIELD', message: 'trial_days deve ser um número entre 0 e 90.' };
    }
    trial_days = Math.round(raw);
  }

  return {
    ok: true,
    value: {
      name: nameResult.value,
      vertical,
      plan_tier: planTier,
      slug,
      enabled_modules,
      admin_email: emailResult.value,
      admin_name,
      presetId,
      trial_days,
    },
  };
}

function pick(chars: string): string {
  return chars[crypto.randomInt(chars.length)];
}

export function generateProvisionalPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?';
  // Uma de cada classe garantida; o resto sorteado do alfabeto inteiro.
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < PROVISIONAL_PASSWORD_MIN_LENGTH) {
    chars.push(pick(PASSWORD_ALPHABET));
  }
  // Embaralha (Fisher-Yates com sorteio seguro) para a ordem não ser previsível.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export interface ProvisionDeps {
  createAuthUser: (params: { email: string; password: string; fullName: string }) => Promise<{ userId: string }>;
  deleteAuthUser: (userId: string) => Promise<void>;
  createCompany: (input: NewCompanyInput) => Promise<{ id: string; [key: string]: unknown }>;
  deleteCompany: (companyId: string) => Promise<void>;
  insertProfile: (params: { userId: string; email: string; fullName: string }) => Promise<void>;
  insertMembership: (params: { companyId: string; userId: string }) => Promise<void>;
  generatePassword: () => string;
  log: (event: { code: string; [key: string]: unknown }) => void;
}

export interface ProvisionResult {
  company: { id: string; [key: string]: unknown };
  admin: { userId: string; email: string; fullName: string };
  provisionalPassword: string;
}

export class ProvisionError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

async function safeDeleteCompany(deps: ProvisionDeps, companyId: string, originalError: Error): Promise<void> {
  try {
    await deps.deleteCompany(companyId);
  } catch (e) {
    deps.log({ code: 'DELETE_COMPANY_FAILED', companyId, originalError: originalError.message, cleanupError: String(e) });
  }
}

async function safeDeleteAuthUser(deps: ProvisionDeps, userId: string, originalError: Error): Promise<void> {
  try {
    await deps.deleteAuthUser(userId);
  } catch (e) {
    deps.log({ code: 'DELETE_AUTH_USER_FAILED', userId, originalError: originalError.message, cleanupError: String(e) });
  }
}

export async function provisionCompanyWithAdmin(
  deps: ProvisionDeps,
  input: NewCompanyInput
): Promise<ProvisionResult> {
  // 1) Gerar senha provisória
  const provisionalPassword = deps.generatePassword();
  deps.log({ code: 'PASSWORD_GENERATED' });

  // 2) Criar usuário de auth
  const adminFullName = input.admin_name || input.admin_email.split('@')[0];
  let authUserId: string;
  try {
    const authResult = await deps.createAuthUser({
      email: input.admin_email,
      password: provisionalPassword,
      fullName: adminFullName,
    });
    authUserId = authResult.userId;
  } catch (err: any) {
    const message = String(err?.message || '');
    if (err?.code === 'EMAIL_ALREADY_IN_USE' || message.includes('already') || message.includes('exists')) {
      throw new ProvisionError(409, 'ADMIN_EMAIL_IN_USE', 'Já existe um usuário com este e-mail.');
    }
    throw err;
  }
  deps.log({ code: 'AUTH_USER_CREATED', userId: authUserId });

  // 3) Criar empresa
  let company: { id: string; [key: string]: unknown };
  try {
    company = await deps.createCompany(input);
  } catch (err) {
    await safeDeleteAuthUser(deps, authUserId, err as Error);
    throw err;
  }
  deps.log({ code: 'COMPANY_CREATED', companyId: company.id });

  // 4) Inserir perfil
  try {
    await deps.insertProfile({
      userId: authUserId,
      email: input.admin_email,
      fullName: adminFullName,
    });
  } catch (err) {
    await safeDeleteCompany(deps, company.id, err as Error);
    await safeDeleteAuthUser(deps, authUserId, err as Error);
    throw err;
  }
  deps.log({ code: 'PROFILE_INSERTED', userId: authUserId });

  // 5) Inserir membership (company_admin)
  try {
    await deps.insertMembership({
      companyId: company.id,
      userId: authUserId,
    });
  } catch (err) {
    await safeDeleteCompany(deps, company.id, err as Error);
    await safeDeleteAuthUser(deps, authUserId, err as Error);
    throw err;
  }
  deps.log({ code: 'MEMBERSHIP_INSERTED', companyId: company.id, userId: authUserId, role: 'company_admin' });

  return {
    company,
    admin: { userId: authUserId, email: input.admin_email, fullName: adminFullName },
    provisionalPassword,
  };
}