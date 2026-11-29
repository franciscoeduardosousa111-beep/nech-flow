// Regras puras da equipe (F10): papel, ativação e travas de segurança.
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Nunca registre nome ou e-mail de membros em logs; use só ids.

export const TEAM_ROLES = ['company_admin', 'company_agent', 'company_viewer'] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

// No PATCH só papel e ativação mudam. Não existe exclusão nem troca de empresa.
export const TEAM_PATCH_FIELDS = ['role', 'is_active'] as const;

export interface TeamPatch {
  role?: TeamRole;
  is_active?: boolean;
}

export class TeamRuleError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function isTeamRole(value: unknown): value is TeamRole {
  return typeof value === 'string' && (TEAM_ROLES as readonly string[]).includes(value);
}

// Aceita só os campos permitidos, com tipos exatos. Qualquer outro campo é erro.
export function validateTeamPatch(body: unknown): TeamPatch {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new TeamRuleError(400, 'INVALID_BODY', 'Envie os campos a alterar.');
  }
  const input = body as Record<string, unknown>;

  const unknown = Object.keys(input).filter((k) => !(TEAM_PATCH_FIELDS as readonly string[]).includes(k));
  if (unknown.length > 0) {
    throw new TeamRuleError(400, 'FIELD_NOT_ALLOWED', 'Só é possível alterar o papel e a situação do membro.');
  }

  const patch: TeamPatch = {};
  if ('role' in input) {
    if (!isTeamRole(input.role)) {
      throw new TeamRuleError(400, 'INVALID_ROLE', 'Papel inválido.');
    }
    patch.role = input.role;
  }
  if ('is_active' in input) {
    if (typeof input.is_active !== 'boolean') {
      throw new TeamRuleError(400, 'INVALID_ACTIVE', 'Situação inválida.');
    }
    patch.is_active = input.is_active;
  }
  if (patch.role === undefined && patch.is_active === undefined) {
    throw new TeamRuleError(400, 'EMPTY_PATCH', 'Nenhuma alteração informada.');
  }
  return patch;
}

export interface MemberState {
  id: string;
  user_id: string;
  role: TeamRole;
  is_active: boolean;
}

export interface GuardInput {
  actorUserId: string;
  actorIsSuperadmin: boolean;
  target: MemberState;
  patch: TeamPatch;
  // Número de administradores ATIVOS da empresa, contando o alvo se ele for um.
  activeAdminCount: number;
  // Número de membros ATIVOS da empresa, contando o alvo se ele for um.
  activeMemberCount: number;
  // Limite do plano; null quando não há limite conhecido.
  maxTeamMembers: number | null;
}

// Aplica as travas. Lança TeamRuleError quando a mudança não pode ser feita.
export function assertTeamChangeAllowed(input: GuardInput): void {
  const { actorUserId, actorIsSuperadmin, target, patch } = input;

  const nextRole = patch.role ?? target.role;
  const nextActive = patch.is_active ?? target.is_active;
  const changesRole = nextRole !== target.role;
  const changesActive = nextActive !== target.is_active;

  if (!changesRole && !changesActive) {
    return; // nada muda de fato
  }

  // 1) Ninguém rebaixa nem desativa a si mesmo (a equipe da Nech, superadmin, pode).
  if (target.user_id === actorUserId && !actorIsSuperadmin) {
    if (changesRole || (changesActive && !nextActive)) {
      throw new TeamRuleError(
        403,
        'SELF_CHANGE_BLOCKED',
        'Você não pode alterar o seu próprio papel nem desativar o seu próprio acesso. Peça a outro administrador.'
      );
    }
  }

  // 2) A empresa nunca fica sem administrador ativo.
  const targetIsActiveAdmin = target.is_active && target.role === 'company_admin';
  const targetWillBeActiveAdmin = nextActive && nextRole === 'company_admin';
  if (targetIsActiveAdmin && !targetWillBeActiveAdmin && input.activeAdminCount <= 1) {
    throw new TeamRuleError(
      409,
      'LAST_ADMIN',
      'A empresa precisa ter pelo menos um administrador ativo. Promova outra pessoa antes.'
    );
  }

  // 3) Limite do plano: só vale quando alguém passa de inativo para ativo.
  if (!target.is_active && nextActive && input.maxTeamMembers !== null) {
    if (input.activeMemberCount >= input.maxTeamMembers) {
      throw new TeamRuleError(
        409,
        'TEAM_LIMIT_REACHED',
        `O plano permite até ${input.maxTeamMembers} membros ativos. Desative alguém ou fale com a Nech para mudar o plano.`
      );
    }
  }
}
