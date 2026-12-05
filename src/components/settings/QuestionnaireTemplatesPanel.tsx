import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { Badge } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { SectionHeading } from '../ui/custom/PageHeading';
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
    <div className="space-y-5">
      <SectionHeading title="Modelos de questionário" subtitle="Perguntas que você usa na ficha do cliente." />

      {err && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">{err}</div>}

      <Card className="!p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-gray-900">{draft.id ? 'Editar modelo' : 'Novo modelo'}</h3>
          {draft.id && (
            <Button variant="ghost" size="sm" onClick={() => setDraft(empty)}>
              cancelar
            </Button>
          )}
        </div>
        <Input
          label="Nome do modelo"
          placeholder="Nome do modelo"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-gray-300 text-indigo-600"
            checked={draft.is_default}
            onChange={(e) => setDraft({ ...draft, is_default: e.target.checked })}
          />
          Marcar como padrão
        </label>

        <div className="space-y-3">
          {draft.questions.map((q, i) => (
            <div key={q.id} className="space-y-2 rounded-2xl border border-gray-200 bg-gray-50 p-3">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span>#{i + 1}</span>
                <Badge tone="muted">{q.kind === 'text' ? 'Texto livre' : 'Sim/Não/Não sei'}</Badge>
                <Button variant="danger" size="sm" className="ml-auto" onClick={() => removeQuestion(q.id)}>
                  remover
                </Button>
              </div>
              <Input
                aria-label={`Pergunta ${i + 1}`}
                placeholder="Pergunta"
                value={q.label}
                onChange={(e) => updateQuestion(q.id, { label: e.target.value })}
              />
              {q.kind === 'text' && (
                <div className="w-40">
                  <Input
                    type="number"
                    min={1}
                    max={5000}
                    aria-label={`Máximo de caracteres da pergunta ${i + 1}`}
                    placeholder="máx. caracteres"
                    value={String(q.maxChars)}
                    onChange={(e) => updateQuestion(q.id, { maxChars: Number(e.target.value) } as any)}
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => addQuestion('text')}>
            <Plus className="h-4 w-4" /> Texto
          </Button>
          <Button onClick={() => addQuestion('yes_no_unknown')}>
            <Plus className="h-4 w-4" /> Sim/Não/Não sei
          </Button>
        </div>

        <Button variant="primary" isLoading={busy} onClick={save}>
          {busy ? 'Salvando…' : 'Salvar modelo'}
        </Button>
      </Card>

      {loading ? (
        <div className="p-4 text-sm text-gray-500">Carregando…</div>
      ) : (
        <Card className="!p-6">
          <ul className="divide-y divide-gray-100">
            {templates.map((t) => (
              <li key={t.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    {t.name} {t.is_default && <Badge tone="brand">padrão</Badge>}
                  </div>
                  <div className="text-xs text-gray-500">{t.questions.length} pergunta(s)</div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => edit(t)}>editar</Button>
                  <Button variant="danger" onClick={() => remove(t.id)}>
                    excluir
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {templates.length === 0 && <EmptyState icon="file-text" title="Nenhum modelo ainda." className="!py-8" />}
        </Card>
      )}
    </div>
  );
}
