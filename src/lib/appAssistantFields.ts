// Campos da base de conhecimento que a IA de ajuda pode PROPOR (nunca grava sozinha).
// Os limites são os mesmos que o servidor usa ao salvar a configuração.
// Seguro para o navegador e para o servidor: sem React, sem rede, sem armazenamento.

export const PROPOSABLE_FIELDS = [
  { key: 'nomeEmpresa', label: 'Nome da empresa', max: 120, hint: 'nome fantasia' },
  { key: 'nicho', label: 'Tipo de negócio', max: 120, hint: 'ramo de atuação' },
  { key: 'slogan', label: 'Slogan', max: 250, hint: 'frase curta da marca' },
  { key: 'produtosServicos', label: 'Produtos e serviços', max: 4000, hint: 'lista com um item por linha, começando com "- "' },
  { key: 'precos', label: 'Preços', max: 2500, hint: 'lista "- item: R$ valor", um por linha' },
  { key: 'promocoes', label: 'Promoções', max: 1500, hint: 'promoção vigente' },
  { key: 'formasPagamento', label: 'Formas de pagamento', max: 600, hint: 'PIX, cartão, parcelamento...' },
  { key: 'horarios', label: 'Horários', max: 400, hint: 'dias e horários de funcionamento e fechamento' },
  { key: 'endereco', label: 'Endereço', max: 400, hint: 'endereço ou "100% online"' },
  { key: 'prazos', label: 'Prazos', max: 600, hint: 'prazos de entrega ou agendamento' },
  { key: 'politicaTroca', label: 'Política de troca', max: 1000, hint: 'trocas, devoluções, cancelamento' },
  { key: 'garantias', label: 'Garantias', max: 1000, hint: 'garantias oferecidas' },
  { key: 'linkPagamento', label: 'Link de pagamento', max: 300, hint: 'URL' },
  { key: 'linkSite', label: 'Site', max: 300, hint: 'URL' },
  { key: 'whatsapp', label: 'WhatsApp', max: 40, hint: 'número com DDD' },
  { key: 'instagram', label: 'Instagram', max: 80, hint: '@usuario' },
  { key: 'atendimentoHumano', label: 'Atendimento humano', max: 400, hint: 'quem assume quando a IA transfere' },
  { key: 'perguntasFrequentes', label: 'Perguntas frequentes', max: 3000, hint: 'formato "P: ...\\nR: ..."' },
  { key: 'tomDeVoz', label: 'Tom de voz', max: 300, hint: 'como o atendente fala' },
] as const;

export type ProposableFieldKey = (typeof PROPOSABLE_FIELDS)[number]['key'];

export interface AppAssistantProposal {
  field: ProposableFieldKey;
  value: string;
}

export const MAX_PROPOSALS_PER_REPLY = 8;

const FIELD_BY_KEY = new Map<string, (typeof PROPOSABLE_FIELDS)[number]>(
  PROPOSABLE_FIELDS.map((f) => [f.key, f])
);

export function proposableFieldLabel(key: string): string {
  return FIELD_BY_KEY.get(key)?.label ?? key;
}

export function proposableFieldMax(key: string): number {
  return FIELD_BY_KEY.get(key)?.max ?? 0;
}

function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  // Remove caracteres de controle, mantendo tabulação e quebra de linha.
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

/**
 * Limpa as propostas vindas da IA: só campos conhecidos, texto sem controle, tamanho no limite,
 * sem repetir campo e sem valor vazio. Nunca lança.
 */
export function sanitizeProposals(raw: unknown): AppAssistantProposal[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: AppAssistantProposal[] = [];
  for (const item of raw) {
    if (out.length >= MAX_PROPOSALS_PER_REPLY) break;
    if (!item || typeof item !== 'object') continue;
    const field = (item as { field?: unknown }).field;
    if (typeof field !== 'string') continue;
    const def = FIELD_BY_KEY.get(field);
    if (!def || seen.has(field)) continue;
    const value = cleanText((item as { value?: unknown }).value).slice(0, def.max);
    if (!value) continue;
    seen.add(field);
    out.push({ field: def.key, value });
  }
  return out;
}
