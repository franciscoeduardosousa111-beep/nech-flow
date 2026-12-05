// Quanto da base de conhecimento do atendente já está preenchida.
// Só conta campos reais da configuração; não inventa número.
// Função pura: sem React, sem rede, sem armazenamento.

export const ESSENTIAL_FIELDS = [
  { key: 'produtosServicos', label: 'Produtos e serviços' },
  { key: 'precos', label: 'Preços' },
  { key: 'horarios', label: 'Horários' },
  { key: 'formasPagamento', label: 'Formas de pagamento' },
  { key: 'endereco', label: 'Endereço' },
  { key: 'perguntasFrequentes', label: 'Perguntas frequentes' },
] as const;

export interface KnowledgeProgress {
  filled: number;
  total: number;
  missing: string[];
}

export function knowledgeProgress(config: unknown): KnowledgeProgress {
  const source: Record<string, unknown> =
    typeof config === 'object' && config !== null ? (config as Record<string, unknown>) : {};
  const missing: string[] = [];
  let filled = 0;
  for (const field of ESSENTIAL_FIELDS) {
    const value = source[field.key];
    if (typeof value === 'string' && value.trim().length > 0) filled += 1;
    else missing.push(field.label);
  }
  return { filled, total: ESSENTIAL_FIELDS.length, missing };
}
