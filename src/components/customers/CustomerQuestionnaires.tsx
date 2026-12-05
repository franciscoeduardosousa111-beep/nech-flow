import { useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Badge } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { Select } from '../ui/custom/Select';
import { questionnairesApi } from '../../lib/questionnairesApi';
import type {
  Questionnaire, QuestionnaireAnswer, QuestionnaireTemplate,
} from '../../lib/questionnaireTypes';

type Props = {
  authToken: string;
  companyId: string;
  customerId: string;
  readOnly?: boolean;
};

export function CustomerQuestionnaires({ authToken, companyId, customerId, readOnly }: Props) {
  const [list, setList] = useState<Questionnaire[]>([]);
  const [templates, setTemplates] = useState<QuestionnaireTemplate[]>([]);
  const [open, setOpen] = useState<Questionnaire | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [templateId, setTemplateId] = useState('');
  const [filledBy, setFilledBy] = useState<'professional'|'customer'>('professional');
  const [filledAt, setFilledAt] = useState(new Date().toISOString().slice(0, 10));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    setErr(null);
    try {
      const [qs, tpls] = await Promise.all([
        questionnairesApi.listForCustomer(authToken, companyId, customerId),
        questionnairesApi.listTemplates(authToken, companyId),
      ]);
      setList(qs); setTemplates(tpls);
    } catch (e: any) { setErr(e?.message ?? 'Falha ao carregar'); }
  };
  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [authToken, companyId, customerId]);

  const criar = async () => {
    if (!templateId) { setErr('Escolha um modelo'); return; }
    setBusy(true);
    try {
      await questionnairesApi.create(authToken, companyId, customerId, { template_id: templateId, filled_by: filledBy, filled_at: filledAt });
      setShowNew(false); setTemplateId(''); await reload();
    } catch (e: any) { setErr(e?.message ?? 'Falha ao criar'); }
    finally { setBusy(false); }
  };

  if (open) return <FillQuestionnaire q={open} authToken={authToken} companyId={companyId} readOnly={readOnly} onBack={() => { setOpen(null); void reload(); }} />;

  return (
    <div className="space-y-4">
      {err && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {err}
        </div>
      )}

      {!readOnly && (
        <div className="space-y-3">
          <Button variant={showNew ? 'default' : 'primary'} onClick={() => setShowNew(!showNew)}>
            {!showNew && <Plus className="h-4 w-4" />}
            {showNew ? 'Cancelar' : 'Novo questionário'}
          </Button>
          {showNew && (
            <Card className="grid gap-3 md:grid-cols-4">
              <div className="md:col-span-2">
                <Select
                  label="Modelo"
                  className="!appearance-auto !pr-3"
                  value={templateId}
                  onChange={e => setTemplateId(e.target.value)}
                  options={[{ value: '', label: '— Modelo —' }, ...templates.map(t => ({ value: t.id, label: t.name }))]}
                />
              </div>
              <Select
                label="Preenchido por"
                className="!appearance-auto !pr-3"
                value={filledBy}
                onChange={e => setFilledBy(e.target.value as any)}
                options={[
                  { value: 'professional', label: 'Pelo profissional' },
                  { value: 'customer', label: 'Pelo cliente' },
                ]}
              />
              <Input label="Data" type="date" value={filledAt} onChange={e => setFilledAt(e.target.value)} />
              <div className="flex justify-end md:col-span-4">
                <Button variant="primary" isLoading={busy} onClick={criar}>
                  {busy ? 'Criando…' : 'Criar'}
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {list.length === 0 && (
        <Card>
          <EmptyState icon="file-text" title="Nenhum questionário ainda." />
        </Card>
      )}

      <ul className="space-y-3">
        {list.map(q => (
          <li key={q.id}>
            <Card className="!p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-gray-900 [overflow-wrap:anywhere]">{q.template_name}</div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <Badge tone={q.status === 'finalized' ? 'success' : 'warning'}>
                    {q.status === 'finalized' ? 'Finalizado' : 'Rascunho'}
                  </Badge>
                  <span>{q.filled_at} · {q.filled_by === 'professional' ? 'Profissional' : 'Cliente'}</span>
                </div>
              </div>
              <Button size="sm" onClick={() => setOpen(q)}>Abrir</Button>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FillQuestionnaire({
  q, authToken, companyId, readOnly, onBack,
}: { q: Questionnaire; authToken: string; companyId: string; readOnly?: boolean; onBack: () => void }) {
  const [answers, setAnswers] = useState<QuestionnaireAnswer[]>(q.answers);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isFinal = q.status === 'finalized' || readOnly;

  const setAnswer = (questionId: string, value: string) => {
    setAnswers(prev => prev.map(a => {
      if (a.question_id !== questionId) return a;
      if (a.kind === 'text') return { ...a, value };
      return { ...a, value: value as any };
    }));
  };

  const salvar = async () => {
    setBusy(true); setErr(null);
    try { await questionnairesApi.saveAnswers(authToken, companyId, q.id, answers); onBack(); }
    catch (e: any) { setErr(e?.message ?? 'Falha ao salvar'); }
    finally { setBusy(false); }
  };

  const finalizar = async () => {
    if (!confirm('Finalizar? Não poderá editar depois.')) return;
    setBusy(true); setErr(null);
    try {
      await questionnairesApi.saveAnswers(authToken, companyId, q.id, answers);
      await questionnairesApi.finalize(authToken, companyId, q.id);
      onBack();
    } catch (e: any) { setErr(e?.message ?? 'Falha ao finalizar'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> Voltar
      </Button>
      <div>
        <h3 className="font-display text-base font-semibold text-gray-900">{q.template_name}</h3>
        <div className="mt-1 text-xs text-gray-500">
          {q.filled_at} · {q.filled_by === 'professional' ? 'Profissional' : 'Cliente'} ·{' '}
          {isFinal ? 'Finalizado' : 'Rascunho'}
        </div>
      </div>
      {err && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {err}
        </div>
      )}

      <div className="space-y-3">
        {q.template_questions.map((question, i) => {
          const ans = answers.find(a => a.question_id === question.id);
          return (
            <div key={question.id}>
            <Card className="!p-4 space-y-3">
              <div className="text-sm font-semibold text-gray-900">#{i + 1} · {question.label}</div>
              {question.kind === 'text' ? (
                <textarea disabled={isFinal} maxLength={question.maxChars}
                  aria-label={question.label}
                  className="w-full rounded-[12px] border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-600" rows={3}
                  value={ans && ans.kind === 'text' ? ans.value : ''}
                  onChange={e => setAnswer(question.id, e.target.value)} />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(['sim','nao','nao_sei'] as const).map(v => {
                    const label = v === 'sim' ? 'Sim' : v === 'nao' ? 'Não' : 'Não sei';
                    const selected = ans && ans.kind === 'yes_no_unknown' && ans.value === v;
                    return (
                      <span key={v}>
                        <Button size="sm" disabled={isFinal}
                          variant={selected ? 'primary' : 'default'}
                          aria-pressed={Boolean(selected)}
                          className={selected ? 'disabled:!opacity-100' : ''}
                          onClick={() => setAnswer(question.id, v)}>
                          {label}
                        </Button>
                      </span>
                    );
                  })}
                </div>
              )}
            </Card>
            </div>
          );
        })}
      </div>

      {!isFinal && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button disabled={busy} onClick={salvar}>
            {busy ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button variant="primary" disabled={busy} onClick={finalizar}>
            Finalizar
          </Button>
        </div>
      )}
    </div>
  );
}
