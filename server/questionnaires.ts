export const QUESTION_KINDS = ['text', 'yes_no_unknown'] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];

export const FILLED_BY_OPTIONS = ['professional', 'customer'] as const;
export type FilledBy = (typeof FILLED_BY_OPTIONS)[number];

export const QUESTIONNAIRE_STATUSES = ['draft', 'finalized'] as const;
export type QuestionnaireStatus = (typeof QUESTIONNAIRE_STATUSES)[number];

export type QuestionInput =
  | { id: string; kind: 'text'; label: string; maxChars: number }
  | { id: string; kind: 'yes_no_unknown'; label: string };

export type TemplateInput = {
  name: string;
  is_default: boolean;
  questions: QuestionInput[];
};

export type QuestionnaireCreateInput = {
  template_id: string;
  filled_by: FilledBy;
  filled_at: string;
};

export type AnswerInput =
  | { question_id: string; kind: 'text'; value: string }
  | { question_id: string; kind: 'yes_no_unknown'; value: 'sim' | 'nao' | 'nao_sei' };

function isStr(v: unknown): v is string {
  return typeof v === 'string';
}

function validateQuestion(raw: unknown): QuestionInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = isStr(r.id) ? r.id.trim() : '';
  if (!id) return null;
  const label = isStr(r.label) ? r.label.trim() : '';
  if (label.length < 1 || label.length > 500) return null;
  const kind = r.kind;
  if (kind === 'text') {
    const max = typeof r.maxChars === 'number' ? r.maxChars : 0;
    if (!Number.isInteger(max) || max < 1 || max > 5000) return null;
    return { id, kind: 'text', label, maxChars: max };
  }
  if (kind === 'yes_no_unknown') {
    return { id, kind: 'yes_no_unknown', label };
  }
  return null;
}

export function validateTemplateInput(
  body: unknown,
): { ok: true; value: TemplateInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  const name = isStr(b.name) ? b.name.trim() : '';
  if (name.length < 1 || name.length > 120) return { ok: false, error: 'nome 1-120' };
  const is_default = b.is_default === true;
  if (!Array.isArray(b.questions)) return { ok: false, error: 'perguntas obrigatorias' };
  if (b.questions.length > 100) return { ok: false, error: 'maximo 100 perguntas' };
  const questions: QuestionInput[] = [];
  for (const q of b.questions) {
    const v = validateQuestion(q);
    if (!v) return { ok: false, error: 'pergunta invalida' };
    questions.push(v);
  }
  return { ok: true, value: { name, is_default, questions } };
}

export function validateQuestionnaireCreate(
  body: unknown,
): { ok: true; value: QuestionnaireCreateInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  const template_id = isStr(b.template_id) ? b.template_id.trim() : '';
  if (!template_id) return { ok: false, error: 'template_id obrigatorio' };
  const filled_by = b.filled_by;
  if (!FILLED_BY_OPTIONS.includes(filled_by as FilledBy)) {
    return { ok: false, error: 'filled_by profissional ou cliente' };
  }
  const filled_at = isStr(b.filled_at) ? b.filled_at : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(filled_at)) return { ok: false, error: 'data YYYY-MM-DD' };
  return { ok: true, value: { template_id, filled_by: filled_by as FilledBy, filled_at } };
}

export function validateAnswers(
  body: unknown,
): { ok: true; value: AnswerInput[] } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  if (!Array.isArray(b.answers)) return { ok: false, error: 'answers obrigatorio' };
  const answers: AnswerInput[] = [];
  for (const a of b.answers) {
    if (!a || typeof a !== 'object') return { ok: false, error: 'resposta invalida' };
    const r = a as Record<string, unknown>;
    const question_id = isStr(r.question_id) ? r.question_id : '';
    if (!question_id) return { ok: false, error: 'question_id obrigatorio' };
    const kind = r.kind;
    if (kind === 'text') {
      const value = isStr(r.value) ? r.value : '';
      if (value.length > 5000) return { ok: false, error: 'texto >5000' };
      answers.push({ question_id, kind: 'text', value });
    } else if (kind === 'yes_no_unknown') {
      const value = r.value;
      if (value !== 'sim' && value !== 'nao' && value !== 'nao_sei') {
        return { ok: false, error: 'resposta sim/nao/nao_sei' };
      }
      answers.push({ question_id, kind: 'yes_no_unknown', value });
    } else {
      return { ok: false, error: 'tipo de resposta invalido' };
    }
  }
  return { ok: true, value: answers };
}

export function validateStatus(raw: unknown): QuestionnaireStatus | null {
  return raw === 'draft' || raw === 'finalized' ? raw : null;
}