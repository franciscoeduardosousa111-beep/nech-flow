import { useEffect, useState } from 'react';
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
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{err}</div>}

      {!readOnly && (
        <div>
          <button onClick={() => setShowNew(!showNew)} className="rounded bg-slate-900 px-4 py-2 text-white">
            {showNew ? 'Cancelar' : 'Novo questionário'}
          </button>
          {showNew && (
            <div className="mt-3 grid gap-2 rounded border p-3 md:grid-cols-4">
              <select className="rounded border p-2 md:col-span-2" value={templateId} onChange={e => setTemplateId(e.target.value)}>
                <option value="">— Modelo —</option>
                {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select className="rounded border p-2" value={filledBy} onChange={e => setFilledBy(e.target.value as any)}>
                <option value="professional">Pelo profissional</option>
                <option value="customer">Pelo cliente</option>
              </select>
              <input type="date" className="rounded border p-2" value={filledAt} onChange={e => setFilledAt(e.target.value)} />
              <button disabled={busy} onClick={criar} className="md:col-span-4 rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
                {busy ? 'Criando…' : 'Criar'}
              </button>
            </div>
          )}
        </div>
      )}

      <ul className="space-y-2">
        {list.map(q => (
          <li key={q.id} className="rounded border p-3 flex items-center justify-between">
            <div>
              <div className="font-medium">{q.template_name}</div>
              <div className="text-xs text-slate-500">
                {q.filled_at} · {q.filled_by === 'professional' ? 'Profissional' : 'Cliente'} ·{' '}
                <span className={q.status === 'finalized' ? 'text-emerald-600' : 'text-amber-600'}>
                  {q.status === 'finalized' ? 'Finalizado' : 'Rascunho'}
                </span>
              </div>
            </div>
            <button className="text-sm" onClick={() => setOpen(q)}>abrir</button>
          </li>
        ))}
        {list.length === 0 && <li className="text-sm text-slate-500">Nenhum questionário ainda.</li>}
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
    <div className="space-y-3">
      <button onClick={onBack} className="text-sm text-indigo-600">← voltar</button>
      <h3 className="font-semibold">{q.template_name}</h3>
      <div className="text-xs text-slate-500">
        {q.filled_at} · {q.filled_by === 'professional' ? 'Profissional' : 'Cliente'} ·{' '}
        {isFinal ? 'Finalizado' : 'Rascunho'}
      </div>
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{err}</div>}

      <div className="space-y-3">
        {q.template_questions.map((question, i) => {
          const ans = answers.find(a => a.question_id === question.id);
          return (
            <div key={question.id} className="rounded border p-3 space-y-2">
              <div className="text-sm font-medium">#{i + 1} · {question.label}</div>
              {question.kind === 'text' ? (
                <textarea disabled={isFinal} maxLength={question.maxChars}
                  className="w-full rounded border p-2 text-sm" rows={3}
                  value={ans && ans.kind === 'text' ? ans.value : ''}
                  onChange={e => setAnswer(question.id, e.target.value)} />
              ) : (
                <div className="flex gap-2">
                  {(['sim','nao','nao_sei'] as const).map(v => {
                    const label = v === 'sim' ? 'Sim' : v === 'nao' ? 'Não' : 'Não sei';
                    const selected = ans && ans.kind === 'yes_no_unknown' && ans.value === v;
                    return (
                      <button key={v} disabled={isFinal}
                        onClick={() => setAnswer(question.id, v)}
                        className={`rounded border px-3 py-1.5 text-sm ${selected ? 'bg-slate-900 text-white' : ''}`}>
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!isFinal && (
        <div className="flex gap-2">
          <button disabled={busy} onClick={salvar} className="rounded border px-4 py-2 disabled:opacity-50">
            {busy ? 'Salvando…' : 'Salvar'}
          </button>
          <button disabled={busy} onClick={finalizar} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
            Finalizar
          </button>
        </div>
      )}
    </div>
  );
}