import type { AppTab } from './SessionProvider';

export const TAB_TO_PATH: Record<AppTab, string> = {
  dashboard: '/',
  inbox: '/mensagens',
  crm: '/vendas',
  chat: '/simulador',
  nicho: '/negocio',
  objecoes: '/objecoes',
  prompt: '/prompt',
  widget: '/integracoes',
  central: '/plataforma',
  auth: '/login',
  ajustes: '/ajustes',
  clientes: '/clientes',
  agenda: '/agenda',
  equipe: '/equipe',
  financeiro: '/financeiro',
  ajuda: '/ajuda',
  contas: '/contas',
  estoque: '/estoque',
  catalogo: '/catalogo',
  tabelas: '/tabelas',
  questionarios: '/questionarios',
};

export function pathToTab(pathname: string): AppTab | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  // A ficha (/clientes/<id>) pertence à aba Clientes.
  if (clean.startsWith('/clientes/')) return 'clientes';
  const entry = Object.entries(TAB_TO_PATH).find(([, path]) => path === clean);
  return entry ? (entry[0] as AppTab) : null;
}