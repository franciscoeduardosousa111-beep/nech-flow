// Rótulos e descrições dos papéis da equipe (F10). Seguro para o navegador.
import type { CompanyRole } from '../types';

export const TEAM_ROLE_LABELS: Record<CompanyRole, string> = {
  company_admin: 'Administrador',
  company_agent: 'Atendente',
  company_viewer: 'Visualizador',
};

export const TEAM_ROLE_HELP: Record<CompanyRole, string> = {
  company_admin: 'Vê e altera tudo da empresa, inclusive a equipe.',
  company_agent: 'Atende conversas, clientes e agenda.',
  company_viewer: 'Só consulta; não altera dados.',
};
