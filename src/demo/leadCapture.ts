/**
 * ÚNICO arquivo do fluxo de demonstração com código de rede (fetch).
 * Chamado APENAS quando o visitante CLICA em "Enviar" no formulário de lead.
 * Os demais arquivos do quiz/resultado NÃO têm fetch, supabase, whatsapp.
 */

import type { RespostasQuiz } from './quizDiagnostico';

export interface EnviarLeadInput {
  name: string;
  whatsapp: string;
  message?: string;
  consent: boolean;
  /** Dados do diagnóstico (vêm automaticamente, não do usuário) */
  diagnosticData: {
    sector: RespostasQuiz['setor'];
    team_size: RespostasQuiz['tamanho'];
    recommended_modules: string[];
  };
}

export interface EnviarLeadResult {
  ok: boolean;
  error?: string;
}

/**
 * Envia o lead para a API pública.
 * Só deve ser chamado no onSubmit do formulário (clique do usuário).
 */
export async function enviarLead(input: EnviarLeadInput): Promise<EnviarLeadResult> {
  try {
    const response = await fetch('/api/public/demo-lead', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: input.name,
        whatsapp: input.whatsapp,
        sector: input.diagnosticData.sector,
        team_size: input.diagnosticData.team_size,
        recommended_modules: input.diagnosticData.recommended_modules,
        message: input.message,
        consent: input.consent,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return { ok: false, error: data?.error || 'Erro ao enviar. Tente novamente.' };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: 'Erro de conexão. Verifique sua internet e tente novamente.' };
  }
}