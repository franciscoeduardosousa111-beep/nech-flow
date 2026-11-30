import { useEffect, useState } from 'react';
import { useSession } from '../../app/SessionProvider';
import { documentTemplatesApi, type DocumentTemplate } from '../../lib/documentTemplatesApi';
import { DOCUMENT_TYPE_LABELS, type DocumentType } from '../../lib/documentsTypes';
import { TEMPLATE_PLACEHOLDERS } from '../../lib/documentTemplateFill';

const TYPES: DocumentType[] = ['contract', 'consent', 'prescription', 'certificate'];

type Draft = { id?: string; type: DocumentType; name: string; title: string; content: string };
const empty: Draft = { type: 'contract', name: '', title: '', content: '' };

export function DocumentTemplatesPanel() {
  const { authAccessToken, activeCompanyId } = useSession();
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!authAccessToken || !activeCompanyId) return;
    setErr(null);
    try { setTemplates(await documentTemplatesApi.list(authAccessToken, activeCompanyId)); }
    catch (e: any) { setErr(e?.message ?? 'Falha ao carregar'); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [authAccessToken, activeCompanyId]);

  const save = async () => {
    if (!authAccessToken || !activeCompanyId) return;
    if (!draft.name.trim()) { setErr('Nome do modelo obrigatório'); return; }
    if (!draft.title.trim()) { setErr('Título obrigatório'); return; }
    setBusy(true); setErr(null);
    try {
      const input = { type: draft.type, name: draft.name, title: draft.title, content: draft.content };
      if (draft.id) await documentTemplatesApi.update(authAccessToken, activeCompanyId, draft.id, input);
      else await documentTemplatesApi.create(authAccessToken, activeCompanyId, input);
      setDraft(empty);
      await load();
    } catch (e: any) { setErr(e?.message ?? 'Falha ao salvar'); }
    finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    if (!authAccessToken || !activeCompanyId) return;
    if (!confirm('Excluir este modelo? Documentos já criados não são afetados.')) return;
    try { await documentTemplatesApi.remove(authAccessToken, activeCompanyId, id); await load(); }
    catch (e: any) { setErr(e?.message ?? 'Falha ao excluir'); }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Modelos de documento</h2>
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{err}</div>}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{draft.id ? 'Editar modelo' : 'Novo modelo'}</h3>
          {draft.id && <button onClick={() => setDraft(empty)} className="text-xs text-slate-500">cancelar</button>}
        </div>
        <select className="rounded border p-2" value={draft.type}
          onChange={e => setDraft({ ...draft, type: e.target.value as DocumentType })}>
          {TYPES.map(t => <option key={t} value={t}>{DOCUMENT_TYPE_LABELS[t]}</option>)}
        </select>
        <input className="w-full rounded border p-2" placeholder="Nome do modelo (só você vê)"
          value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
        <input className="w-full rounded border p-2" placeholder="Título do documento"
          value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} />
        <textarea className="w-full rounded border p-2 text-sm" rows={10} placeholder="Texto do documento"
          value={draft.content} onChange={e => setDraft({ ...draft, content: e.target.value })} />
        <p className="text-xs text-slate-500">
          Campos automáticos: {TEMPLATE_PLACEHOLDERS.join('  ')}. Eles são trocados pelo nome do cliente, pela data de hoje e por quem emite.
        </p>
        <button disabled={busy} onClick={save} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
          {busy ? 'Salvando…' : 'Salvar modelo'}
        </button>
      </div>

      <ul className="space-y-2">
        {templates.map(t => (
          <li key={t.id} className="flex items-center justify-between rounded border p-3">
            <div>
              <div className="font-medium">{t.name}</div>
              <div className="text-xs text-slate-500">{DOCUMENT_TYPE_LABELS[t.type]}</div>
            </div>
            <div className="flex gap-3 text-sm">
              <button onClick={() => setDraft({ id: t.id, type: t.type, name: t.name, title: t.title, content: t.content })}>editar</button>
              <button className="text-rose-600" onClick={() => remove(t.id)}>excluir</button>
            </div>
          </li>
        ))}
        {templates.length === 0 && <li className="text-sm text-slate-500">Nenhum modelo ainda.</li>}
      </ul>
    </div>
  );
}
