// Abas do Atendente IA. Cada aba continua sendo uma rota própria; esta lista só liga uma à outra.
// Função pura: sem React, sem rede, sem armazenamento.

export type AssistantTabId = 'visao' | 'config' | 'simulador' | 'objecoes' | 'prompt' | 'ajuda';

export interface AssistantTab {
  id: AssistantTabId;
  label: string;
  to: string;
}

export const ASSISTANT_TABS: readonly AssistantTab[] = [
  { id: 'visao', label: 'Visão geral', to: '/atendente-ia' },
  { id: 'config', label: 'Configuração', to: '/negocio' },
  { id: 'simulador', label: 'Simulador', to: '/simulador' },
  { id: 'objecoes', label: 'Objeções', to: '/objecoes' },
  { id: 'prompt', label: 'Prompt', to: '/prompt' },
  { id: 'ajuda', label: 'Ajuda com o app', to: '/ajuda-ia' },
];

/** Qual aba está ativa para este endereço? Endereço desconhecido cai em "Visão geral". */
export function assistantTabFor(pathname: string): AssistantTabId {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const found = ASSISTANT_TABS.find((tab) => clean === tab.to || clean.startsWith(`${tab.to}/`));
  return found ? found.id : 'visao';
}

/** Endereço da aba, ou null se o id não existir. */
export function assistantTabPath(id: string): string | null {
  const found = ASSISTANT_TABS.find((tab) => tab.id === id);
  return found ? found.to : null;
}
