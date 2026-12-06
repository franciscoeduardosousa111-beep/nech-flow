// Roteiro do tour guiado. Os passos são fixos (escritos a partir da Central de ajuda),
// para o tour nunca ensinar um botão que não existe e funcionar mesmo sem IA.
// Só entram telas que a empresa tem ligadas e que o papel da pessoa pode abrir.
// Função pura: sem React, sem rede, sem armazenamento.

import { HELP_TOPICS } from './helpContent';
import type { ModuloVertical } from '../config/verticals';

export type TourStatus = 'pending' | 'completed' | 'dismissed';

export interface TourStep {
  id: string;
  title: string;
  text: string;
  tip?: string;
  /** Tela aberta neste passo. */
  to: string;
  /** Item do menu que fica em destaque (mesmo valor de `to` do menu). null = nenhum. */
  menuTo: string | null;
  /** Texto do botão de ação extra do passo (ex.: abrir a aba de ajuda). */
  actionLabel?: string;
}

export interface TourInput {
  hasModule: (modulo: ModuloVertical) => boolean;
  role: string | null;
  labels: { clientes: string; agenda: string };
}

function topic(id: string) {
  return HELP_TOPICS.find((t) => t.id === id);
}

function fromTopic(id: string, extra: Pick<TourStep, 'id' | 'title' | 'to' | 'menuTo'>): TourStep {
  const t = topic(id);
  return { ...extra, text: t?.summary ?? '', tip: t?.steps[0] };
}

export function buildTourSteps(input: TourInput): TourStep[] {
  const { hasModule, role, labels } = input;
  const canSeeFinance = role === 'company_admin' || role === 'company_agent';
  const steps: TourStep[] = [];

  steps.push({
    id: 'inicio',
    title: 'Bem-vindo(a) ao Nech Flow',
    text: 'Esta é a tela de Indicadores, o resumo da sua empresa. O menu à esquerda leva a cada parte do app. Vou te mostrar as principais, uma de cada vez.',
    to: '/',
    menuTo: '/',
  });

  if (hasModule('clientes')) {
    steps.push(fromTopic('clientes', { id: 'clientes', title: labels.clientes, to: '/clientes', menuTo: '/clientes' }));
  }
  if (hasModule('agenda')) {
    steps.push(fromTopic('agenda', { id: 'agenda', title: labels.agenda, to: '/agenda', menuTo: '/agenda' }));
  }
  if (hasModule('vendas')) {
    steps.push(fromTopic('vendas', { id: 'vendas', title: 'Vendas', to: '/vendas', menuTo: '/vendas' }));
  }
  if (hasModule('mensagens')) {
    steps.push(fromTopic('mensagens', { id: 'mensagens', title: 'Mensagens', to: '/mensagens', menuTo: '/mensagens' }));
  }
  if (hasModule('financeiro') && canSeeFinance) {
    steps.push(fromTopic('financeiro', { id: 'financeiro', title: 'Financeiro', to: '/financeiro', menuTo: '/financeiro' }));
    steps.push(fromTopic('estoque', { id: 'estoque', title: 'Estoque', to: '/estoque', menuTo: '/estoque' }));
  }
  if (hasModule('ia')) {
    steps.push(
      fromTopic('atendente-ia', { id: 'atendente-ia', title: 'Atendente IA', to: '/atendente-ia', menuTo: '/simulador' })
    );
  }
  if (hasModule('mensagens')) {
    steps.push(fromTopic('widget', { id: 'integracoes', title: 'Canais e integrações', to: '/integracoes', menuTo: '/integracoes' }));
  }
  steps.push(fromTopic('ajustes', { id: 'ajustes', title: 'Ajustes', to: '/ajustes', menuTo: '/ajustes' }));

  if (hasModule('ia')) {
    steps.push({
      id: 'ajuda-ia',
      title: 'Tire dúvidas e configure conversando',
      text: 'Na aba "Ajuda com o app" do Atendente IA você pergunta como usar qualquer parte do app e responde às perguntas da IA para ela ajudar a configurar o seu atendente (preços, horários, endereço...). Ela sempre mostra o que vai preencher e só grava quando você clicar em Aplicar.',
      to: '/ajuda-ia',
      menuTo: '/simulador',
      actionLabel: 'Concluir e abrir a ajuda',
    });
  } else {
    steps.push({
      id: 'ajuda',
      title: 'Central de ajuda',
      text: 'Sempre que tiver dúvida, abra a Central de ajuda no menu. Ela explica cada tela passo a passo.',
      to: '/ajuda',
      menuTo: '/ajuda',
    });
  }

  return steps;
}

export interface InviteInput {
  /** O servidor consegue guardar o estado do tour (migration rodada, pessoa membro da empresa). */
  available: boolean;
  status: TourStatus | null;
  isRealCompany: boolean;
  isDemo: boolean;
  isSuperadmin: boolean;
  tourOpen: boolean;
}

/** O cartão "Começar tour" deve aparecer agora? */
export function shouldShowTourInvite(input: InviteInput): boolean {
  if (!input.available || input.status !== 'pending') return false;
  if (!input.isRealCompany || input.isDemo || input.isSuperadmin) return false;
  return !input.tourOpen;
}

export function clampStepIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), total - 1);
}
