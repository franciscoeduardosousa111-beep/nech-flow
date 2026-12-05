import React, { useEffect, useState } from 'react';
import { useSession } from '../../app/SessionProvider';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { SectionHeading } from '../ui/custom/PageHeading';
import { Select } from '../ui/custom/Select';
import { documentTemplatesApi, type DocumentTemplate } from '../../lib/documentTemplatesApi';
import { DOCUMENT_TYPE_LABELS, type DocumentType } from '../../lib/documentsTypes';
import { TEMPLATE_PLACEHOLDERS } from '../../lib/documentTemplateFill';

const TYPES: DocumentType[] = ['contract', 'consent', 'prescription', 'certificate'];

type Draft = { id?: string; type: DocumentType; name: string; title: string; content: string };
const empty: Draft = { type: 'contract', name: '', title: '', content: '' };

const TYPE_OPTIONS = TYPES.map((t) => ({ value: t, label: DOCUMENT_TYPE_LABELS[t] }));

export function DocumentTemplatesPanel() {
  const { authAccessToken, activeCompanyId } = useSession();
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [busy, setBusy] = useState(false);
  const contentId = React.useId();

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
    <div className="space-y-5">
      <SectionHeading title="Modelos de documento" subtitle="Contratos, termos, receitas e atestados prontos para preencher." />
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
        <Select
          label="Tipo de documento"
          options={TYPE_OPTIONS}
          value={draft.type}
          className="!appearance-auto !pr-3"
          onChange={(e) => setDraft({ ...draft, type: e.target.value as DocumentType })}
        />
        <Input
          label="Nome do modelo (só você vê)"
          placeholder="Nome do modelo (só você vê)"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <Input
          label="Título do documento"
          placeholder="Título do documento"
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
        <div>
          <label htmlFor={contentId} className="mb-1.5 block text-xs font-medium text-gray-700">
            Texto do documento
          </label>
          <textarea
            id={contentId}
            className="w-full rounded-[12px] border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 transition-colors hover:border-gray-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            rows={10}
            placeholder="Texto do documento"
            value={draft.content}
            onChange={(e) => setDraft({ ...draft, content: e.target.value })}
          />
        </div>
        <p className="text-xs text-gray-500">
          Campos automáticos: {TEMPLATE_PLACEHOLDERS.join('  ')}. Eles são trocados pelo nome do cliente, pela data de hoje e por quem emite.
        </p>
        <Button variant="primary" isLoading={busy} onClick={save}>
          {busy ? 'Salvando…' : 'Salvar modelo'}
        </Button>
      </Card>

      <Card className="!p-6">
        <ul className="divide-y divide-gray-100">
          {templates.map((t) => (
            <li key={t.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-semibold text-gray-900">{t.name}</div>
                <div className="text-xs text-gray-500">{DOCUMENT_TYPE_LABELS[t.type]}</div>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => setDraft({ id: t.id, type: t.type, name: t.name, title: t.title, content: t.content })}>
                  editar
                </Button>
                <Button variant="danger" onClick={() => remove(t.id)}>
                  excluir
                </Button>
              </div>
            </li>
          ))}
        </ul>
        {templates.length === 0 && <EmptyState icon="file-text" title="Nenhum modelo ainda." className="!py-8" />}
      </Card>
    </div>
  );
}
