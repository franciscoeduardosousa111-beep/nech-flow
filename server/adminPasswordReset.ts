import { generateProvisionalPassword, ProvisionError } from './newCompany';

export interface ResetInputResult {
  ok: true;
  value: { userId?: string };
  | {
      ok: false;
      code: string;
      message: string;
    };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateResetInput(body: unknown): ResetInputResult {
  if (body === undefined || body === null) {
    return { ok: true, value: {} };
  }
  if (typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, code: 'INVALID_BODY', message: 'Envie um objeto JSON.' };
  }

  const input = body as Record<string, unknown>;
  const userIdRaw = input.userId;

  if (userIdRaw !== undefined && userIdRaw !== null) {
    if (typeof userIdRaw !== 'string') {
      return { ok: false, code: 'INVALID_USER_ID', message: 'userId deve ser um texto no formato UUID.' };
    }
    const trimmed = userIdRaw.trim();
    if (!UUID_REGEX.test(trimmed)) {
      return { ok: false, code: 'INVALID_USER_ID', message: 'userId deve ser um UUID válido.' };
    }
    return { ok: true, value: { userId: trimmed } };
  }

  return { ok: true, value: {} };
}

export interface AdminSummary {
  userId: string;
  email: string;
  fullName: string;
}

export interface ResetDeps {
  listCompanyAdmins: (companyId: string) => Promise<AdminSummary[]>;
  setUserPassword: (userId: string, password: string) => Promise<void>;
  generatePassword: () => string;
  log: (event: { code: string; [key: string]: unknown }) => void;
}

export interface ResetResult {
  admin: AdminSummary;
  provisionalPassword: string;
}

export class ResetError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function resetCompanyAdminPassword(
  deps: ResetDeps,
  params: { companyId: string; userId?: string }
): Promise<ResetResult> {
  const { companyId, userId } = params;

  const admins = await deps.listCompanyAdmins(companyId);

  if (admins.length === 0) {
    throw new ResetError(404, 'NO_COMPANY_ADMIN', 'Esta empresa não tem administrador ativo.');
  }

  let targetAdmin: AdminSummary;

  if (userId) {
    const found = admins.find((a) => a.userId === userId);
    if (!found) {
      throw new ResetError(404, 'ADMIN_NOT_FOUND', 'Administrador não encontrado nesta empresa.');
    }
    targetAdmin = found;
  } else if (admins.length === 1) {
    targetAdmin = admins[0];
  } else {
    throw new ResetError(409, 'ADMIN_SELECTION_REQUIRED', 'Esta empresa tem mais de um administrador. Informe qual deles.');
  }

  const provisionalPassword = deps.generatePassword();

  try {
    await deps.setUserPassword(targetAdmin.userId, provisionalPassword);
  } catch (err: any) {
    deps.log({ code: 'ADMIN_PASSWORD_RESET_FAILED', companyId, userId: targetAdmin.userId });
    const message = String(err?.message || '');
    if (message.includes(provisionalPassword)) {
      throw new ResetError(500, 'ADMIN_PASSWORD_RESET_FAILED', 'Não foi possível redefinir a senha.');
    }
    throw new ResetError(500, 'ADMIN_PASSWORD_RESET_FAILED', 'Não foi possível redefinir a senha.');
  }

  deps.log({ code: 'ADMIN_PASSWORD_RESET', companyId, userId: targetAdmin.userId });

  return {
    admin: {
      userId: targetAdmin.userId,
      email: targetAdmin.email,
      fullName: targetAdmin.fullName,
    },
    provisionalPassword,
  };
}