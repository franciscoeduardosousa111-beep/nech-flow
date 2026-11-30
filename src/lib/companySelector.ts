// Lista do seletor "Empresa ativa" do topo. Código puro, sem React.
// Caso que motivou: o SuperAdmin não é membro de nenhuma empresa, então a lista de membros fica vazia
// e o seletor caía no modo demonstração mesmo com uma empresa real aberta.

export interface SelectorMembership {
  companyId: string;
  companyName: string;
  role: string;
}

export interface SelectorOption {
  companyId: string;
  companyName: string;
  /** Papel da pessoa na empresa; null quando a empresa foi aberta pelo SuperAdmin sem ser membro. */
  role: string | null;
}

/** O seletor de empresas reais aparece quando há alguma empresa para mostrar. */
export function shouldShowCompanySelector(params: {
  isAuthenticatedWorkspace: boolean;
  hasSession: boolean;
  membershipsCount: number;
  hasActiveWorkspace: boolean;
}): boolean {
  if (!params.isAuthenticatedWorkspace || !params.hasSession) return false;
  return params.membershipsCount > 0 || params.hasActiveWorkspace;
}

/**
 * Empresas do seletor: as de que a pessoa é membro e, se a empresa aberta não está entre elas
 * (SuperAdmin), ela entra na lista para o seletor mostrar a empresa certa.
 */
export function buildCompanySelectorOptions(
  memberships: readonly SelectorMembership[],
  active: { id: string; name: string } | null
): SelectorOption[] {
  const options: SelectorOption[] = memberships.map((m) => ({
    companyId: m.companyId,
    companyName: m.companyName,
    role: m.role,
  }));
  if (active && !options.some((o) => o.companyId === active.id)) {
    options.unshift({ companyId: active.id, companyName: active.name, role: null });
  }
  return options;
}
