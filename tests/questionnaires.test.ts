import { describe, it, expect } from 'vitest';
import {
  validateAnswers, validateQuestionnaireCreate, validateTemplateInput,
} from '../server/questionnaires.js';

describe('validateTemplateInput', () => {
  const base = { name: 'Anamnese', is_default: false, questions: [
    { id: 'q1', kind: 'text', label: 'Queixa principal?', maxChars: 500 },
    { id: 'q2', kind: 'yes_no_unknown', label: 'Faz uso de medicação?' },
  ]};
  it('aceita válido', () => { expect(validateTemplateInput(base).ok).toBe(true); });
  it('recusa nome vazio', () => { expect(validateTemplateInput({ ...base, name: '' }).ok).toBe(false); });
  it('recusa pergunta sem id', () => {
    expect(validateTemplateInput({ ...base, questions: [{ kind: 'text', label: 'x', maxChars: 10 }] }).ok).toBe(false);
  });
  it('recusa pergunta com tipo inválido', () => {
    expect(validateTemplateInput({ ...base, questions: [{ id: 'q', kind: 'slider', label: 'x' }] }).ok).toBe(false);
  });
  it('recusa maxChars zero', () => {
    expect(validateTemplateInput({ ...base, questions: [{ id: 'q', kind: 'text', label: 'x', maxChars: 0 }] }).ok).toBe(false);
  });
});

describe('validateQuestionnaireCreate', () => {
  const base = { template_id: 'tpl1', filled_by: 'professional' as const, filled_at: '2026-11-29' };
  it('aceita válido', () => { expect(validateQuestionnaireCreate(base).ok).toBe(true); });
  it('recusa template vazio', () => { expect(validateQuestionnaireCreate({ ...base, template_id: '' }).ok).toBe(false); });
  it('recusa filled_by inválido', () => { expect(validateQuestionnaireCreate({ ...base, filled_by: 'bot' }).ok).toBe(false); });
  it('recusa data em formato errado', () => { expect(validateQuestionnaireCreate({ ...base, filled_at: '29/11/2026' }).ok).toBe(false); });
});

describe('validateAnswers', () => {
  it('aceita texto e sim/nao/nao_sei', () => {
    const r = validateAnswers({ answers: [
      { question_id: 'q1', kind: 'text', value: 'dor' },
      { question_id: 'q2', kind: 'yes_no_unknown', value: 'sim' },
    ]});
    expect(r.ok).toBe(true);
  });
  it('recusa valor inválido em sim/nao/nao_sei', () => {
    const r = validateAnswers({ answers: [{ question_id: 'q1', kind: 'yes_no_unknown', value: 'talvez' }] });
    expect(r.ok).toBe(false);
  });
  it('recusa texto > 5000', () => {
    const r = validateAnswers({ answers: [{ question_id: 'q1', kind: 'text', value: 'x'.repeat(5001) }] });
    expect(r.ok).toBe(false);
  });
  it('recusa corpo sem answers', () => { expect(validateAnswers({}).ok).toBe(false); });
});