import { useEffect, useState } from 'react';
import { useSession } from '../../app/SessionProvider';
import { questionnairesApi } from '../../lib/questionnairesApi';
import type { Question, QuestionnaireTemplate } from '../../lib/questionnaireTypes';

type Draft = { id?: string; name: string; is_default: boolean; questions: Question[] };

const empty: Draft = { name: '', is_default: false, questions: [] };

export function QuestionnaireTemplatesPanel() {
  const { authAccessToken, activeCompanyId } = useSession();
  const [templates, setTemplates] = useState<QuestionnaireTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!authAccessToken || !activeCompanyId) return;
    setLoading(true); setErr(null);
    try { setTemplates(await questionnairesApi.listTemplates(authAccessToken, activeCompanyId)); }
    catch (e: any) { setErr(e?.message ?? 'Falha ao carregar'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [authAccessToken, activeCompanyId]);

  const addQuestion = (kind: Question['kind']) => {
    const id = `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (kind === 'text') {
      setDraft({ ...draft, questions: [...draft.questions, { id, kind: 'text', label: '', maxChars: 500 }] });
    } else {
      setDraft({ ...draft, questions: [...draft.questions, { id, kind: 'yes_no_unknown', label: '' }] });
    }
  };

  const updateQuestion = (id: string, patch: Partial<Question>) => {
    setDraft({ ...draft, questions: draft.questions.map(q => q.id === id ? { ...q, ...patch } as Question : q) });
  };

  const removeQuestion = (id: string) => setDraft({ ...draft, questions: draft.questions.filter(q => q.id !== id) });

  const save = async () => {
    if (!authAccessToken || !activeCompanyId) return;
    if (!draft.name.trim()) { setErr('Nome obrigatório'); return; }
    setBusy(true); setErr(null);
    try {
      if (draft.id) {
        await questionnairesApi.updateTemplate(authAccessToken, activeCompanyId, draft.id, { name: draft.name, is_default: draft.is_default, questions: draft.questions });
      } else {
        await questionnairesApi.createTemplate(authAccessToken, activeCompanyId, { name: draft.name, is_default: draft.is_default, questions: draft.questions });
      }
      setDraft(empty);
      await load();
    } catch (e: any) { setErr(e?.message ?? 'Falha ao salvar'); }
    finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    if (!authAccessToken || !activeCompanyId) return;
    if (!confirm('Excluir este modelo?')) return;
    try { await questionnairesApi.deleteTemplate(authAccessToken, activeCompanyId, id); await load(); }
    catch (e: any) { setErr(e?.message ?? 'Falha ao excluir'); }
  };

  const edit = (t: QuestionnaireTemplate) => setDraft({ id: t.id, name: t.name, is_default: t.is_default, questions: t.questions });

  return (
    <div className="space-y-4">
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{err}</div>}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{draft.id ? 'Editar modelo' : 'Novo modelo'}</h3>
          {draft.id && <button onClick={() => setDraft(empty)} className="text-xs text-slate-500">cancelar</button>}
        </div>
        <input className="w-full rounded border p-2" placeholder="Nome do modelo"
          value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={draft.is_default} onChange={e => setDraft({ ...draft, is_default: e.target.checked })} />
          Marcar como padrão
        </label>

        <div className="space-y-2">
          {draft.questions.map((q, i) => (
            <div key={q.id} className="rounded border p-2 space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>#{i + 1}</span>
                <span>{q.kind === 'text' ? 'Texto livre' : 'Sim/Não/Não sei'}</span>
                <button className="ml-auto text-rose-600" onClick={() => removeQuestion(q.id)}>remover</button>
              </div>
              <input className="w-full rounded border p-1.5 text-sm" placeholder="Pergunta"
                value={q.label} onChange={e => updateQuestion(q.id, { label: e.target.value })} />
              {q.kind === 'text' && (
                <input type="number" min={1} max={5000} className="w-32 rounded border p-1.5 text-sm"
                  placeholder="máx. caracteres" value={q.maxChars}
                  onChange={e => updateQuestion(q.id, { maxChars: Number(e.target.value) } as any)} />
              )}
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <button onClick={() => addQuestion('text')} className="rounded border px-3 py-1.5 text-sm">+ Texto</button>
          <button onClick={() => addQuestion('yes_no_unknown')} className="rounded border px-3 py-1.5 text-sm">+ Sim/Não/Não sei</button>
        </div>

        <button disabled={busy} onClick={save} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
          {busy ? 'Salvando…' : 'Salvar modelo'}
        </button>
      </div>

      {loading ? <div className="p-4 text-sm text-slate-500">Carregando…</div> : (
        <ul className="space-y-2">
          {templates.map(t => (
            <li key={t.id} className="rounded border p-3 flex items-center justify-between">
              <div>
                <div className="font-medium">{t.name} {t.is_default && <span className="ml-2 text-xs text-indigo-600">padrão</span>}</div>
                <div className="text-xs text-slate-500">{t.questions.length} pergunta(s)</div>
              </div>
              <div className="flex gap-2">
                <button className="text-sm" onClick={() => edit(t)}>editar</button>
                <button className="text-sm text-rose-600" onClick={() => remove(t.id)}>excluir</button>
              </div>
            </li>
          ))}
          {templates.length === 0 && <li className="text-sm text-slate-500">Nenhum modelo ainda.</li>}
        </ul>
      )}
    </div>
  );
}