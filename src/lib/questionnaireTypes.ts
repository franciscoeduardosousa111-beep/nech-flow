export type QuestionKind = 'text' | 'yes_no_unknown';
export type FilledBy = 'professional' | 'customer';
export type QuestionnaireStatus = 'draft' | 'finalized';

export type Question =
  | { id: string; kind: 'text'; label: string; maxChars: number }
  | { id: string; kind: 'yes_no_unknown'; label: string };

export type QuestionnaireTemplate = {
  id: string;
  company_id: string;
  name: string;
  is_default: boolean;
  questions: Question[];
  created_at: string;
  updated_at: string;
};

export type QuestionnaireAnswer =
  | { question_id: string; kind: 'text'; value: string }
  | { question_id: string; kind: 'yes_no_unknown'; value: 'sim' | 'nao' | 'nao_sei' };

export type Questionnaire = {
  id: string;
  company_id: string;
  customer_id: string;
  template_id: string;
  template_name: string;
  template_questions: Question[];
  filled_by: FilledBy;
  filled_at: string;
  status: QuestionnaireStatus;
  answers: QuestionnaireAnswer[];
  created_at: string;
  updated_at: string;
};