import type { NavItem } from '../components/AppShell';

// Rodapé do menu lateral (Etapa 3c). Funções puras: sem React, sem rede, sem armazenamento.

/** Itens deste grupo saem da lista principal e vão para o rodapé do menu. */
export const GRUPO_RODAPE = 'Conta';

/** Chave da preferência "menu recolhido" no navegador (quem lê/grava é o AppShell). */
export const CHAVE_MENU_RECOLHIDO = 'nech_menu_recolhido';

/** O menu só abre recolhido se a preferência salva for exatamente "1". */
export function interpretarMenuRecolhido(valor: string | null | undefined): boolean {
  return valor === '1';
}

/**
 * Separa o menu em lista principal e rodapé. O item "Ajuda" continua existindo no `nav`
 * (a barra do celular usa a lista completa); no rodapé ele aparece como "Central de ajuda".
 */
export function separarRodape(nav: readonly NavItem[]): { principais: NavItem[]; rodape: NavItem[] } {
  const principais: NavItem[] = [];
  const rodape: NavItem[] = [];
  for (const item of nav) {
    if (item.group === GRUPO_RODAPE) {
      rodape.push(item.to === '/ajuda' ? { ...item, label: 'Central de ajuda' } : item);
    } else {
      principais.push(item);
    }
  }
  return { principais, rodape };
}

const NOMES_DO_PLANO: Record<string, string> = {
  starter: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

const NOMES_DA_ASSINATURA: Record<string, string> = {
  active: 'Ativo',
  past_due: 'Pendência',
  suspended: 'Suspenso',
  cancelled: 'Cancelado',
};

function formatarData(iso: string): string | null {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return null;
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(data);
}

export interface DadosDoPlano {
  plan_tier?: string | null;
  subscription_status?: string | null;
  trial_ends_at?: string | null;
}

/**
 * Texto do bloco "Plano" do rodapé, só com dado REAL da empresa.
 * Sem plano conhecido devolve null (o bloco não aparece). Nunca inventa plano, preço ou data.
 */
export function rotuloDoPlano(empresa: DadosDoPlano | null | undefined): string | null {
  if (!empresa) return null;
  const plano = empresa.plan_tier ? NOMES_DO_PLANO[empresa.plan_tier] : undefined;
  if (!plano) return null;

  let situacao: string | null = null;
  if (empresa.subscription_status === 'trial') {
    const ate = empresa.trial_ends_at ? formatarData(empresa.trial_ends_at) : null;
    situacao = ate ? `Teste até ${ate}` : 'Teste';
  } else if (empresa.subscription_status) {
    situacao = NOMES_DA_ASSINATURA[empresa.subscription_status] ?? null;
  }
  return situacao ? `Plano ${plano} · ${situacao}` : `Plano ${plano}`;
}
