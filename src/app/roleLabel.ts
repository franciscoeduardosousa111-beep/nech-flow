// Nome do perfil em português para mostrar na tela. Função pura.
import { TEAM_ROLE_LABELS } from '../lib/teamRoles';

export function rotuloDoPerfil(role: string | null | undefined): string | null {
  if (role === 'superadmin_nech') return 'Superadministrador';
  if (role === 'company_admin' || role === 'company_agent' || role === 'company_viewer') {
    return TEAM_ROLE_LABELS[role];
  }
  return null;
}
