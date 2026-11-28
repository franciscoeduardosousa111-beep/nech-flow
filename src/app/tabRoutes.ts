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
};

export function pathToTab(pathname: string): AppTab | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const entry = Object.entries(TAB_TO_PATH).find(([, path]) => path === clean);
  return entry ? (entry[0] as AppTab) : null;
}