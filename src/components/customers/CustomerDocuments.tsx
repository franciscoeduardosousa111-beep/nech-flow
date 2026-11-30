import { useEffect, useState } from 'react';
import { documentsApi } from '../../lib/documentsApi';
import { documentTemplatesApi, type DocumentTemplate } from '../../lib/documentTemplatesApi';
import { fillTemplateText } from '../../lib/documentTemplateFill';
import { printDocument } from '../../lib/documentPrint';
import {
  DOCUMENT_STATUS_LABELS, DOCUMENT_TYPE_LABELS,
  type DocumentRow, type DocumentType,
} from '../../lib/documentsTypes';

const TYPES: DocumentType[] = ['contract', 'consent', 'prescription', 'certificate'];

type Props = {
  authToken: string;
  companyId: string;
  customerId: string;
  customerName?: string;
  readOnly?: boolean;
};

export function CustomerDocuments({ authToken, companyId, customerId, customerName, readOnly }: Props) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState<DocumentType | null>(null);
  const [viewing, setViewing] = useState<DocumentType | null>(null);
  const [editing, setEditing] = useState<DocumentRow | null>(null);

  const reload = async () => {
    setErr(null);
    try { setDocs(await documentsApi.list(authToken, companyId, customerId)); }
    catch (e: any) { setErr(e?.message ?? 'Falha ao carregar'); }
  };
  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [authToken, companyId, customerId]);

  const byType = (t: DocumentType) => docs.filter(d => d.type === t);

  if (editing) {
    return (
      <DocumentEditor
        authToken={authToken}
        companyId={companyId}
        customerId={customerId}
        customerName={customerName}
        doc={editing}
        onBack={() => { setEditing(null); void reload(); }}
        readOnly={readOnly}
      />
    );
  }

  if (viewing) {
    const list = byType(viewing);
    return (
      <div className="space-y-3">
        <button className="text-sm text-indigo-600" onClick={() => setViewing(null)}>← voltar</button>
        <h3 className="font-semibold">Histórico · {DOCUMENT_TYPE_LABELS[viewing]}</h3>
        <ul className="space-y-2">
          {list.map(d => (
            <li key={d.id} className="rounded border p-3 flex items-center justify-between">
              <div>
                <div className="font-medium">{d.title}</div>
                <div className="text-xs text-slate-500">
                  {new Date(d.created_at).toLocaleDateString('pt-BR')} · {DOCUMENT_STATUS_LABELS[d.status]}
                </div>
              </div>
              <button className="text-sm" onClick={() => setEditing(d)}>abrir</button>
            </li>
          ))}
          {list.length === 0 && <li className="text-sm text-slate-500">Nenhum documento deste tipo.</li>}
        </ul>
      </div>
    );
  }

  if (creating) {
    return (
      <DocumentEditor
        authToken={authToken}
        companyId={companyId}
        customerId={customerId}
        customerName={customerName}
        type={creating}
        onBack={() => { setCreating(null); void reload(); }}
        readOnly={readOnly}
      />
    );
  }

  return (
    <div className="space-y-4">
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{err}</div>}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {TYPES.map(t => {
          const count = byType(t).length;
          return (
            <div key={t} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="font-semibold">{DOCUMENT_TYPE_LABELS[t]}</div>
              <div className="text-xs text-slate-500">{count} documento(s)</div>
              <div className="flex gap-2 pt-1">
                {!readOnly && (
                  <button className="rounded bg-slate-900 px-3 py-1.5 text-sm text-white"
                    onClick={() => setCreating(t)}>Novo</button>
                )}
                <button className="rounded border px-3 py-1.5 text-sm"
                  onClick={() => setViewing(t)}>Ver histórico</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DocumentEditor({
  authToken,
  companyId,
  customerId,
  customerName,
  doc,
  type,
  onBack,
  readOnly,
}: {
  authToken: string;
  companyId: string;
  customerId: string;
  customerName?: string;
  doc?: DocumentRow;
  type?: DocumentType;
  onBack: () => void;
  readOnly?: boolean;
}) {
  const isNew = !doc;
  const theType = doc?.type ?? type!;
  const [title, setTitle] = useState(doc?.title ?? '');
  const [content, setContent] = useState(doc?.content ?? '');
  const [issuedBy, setIssuedBy] = useState(doc?.issued_by ?? '');
  const [status, setStatus] = useState(doc?.status ?? 'draft');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);

  useEffect(() => {
    if (!isNew) return;
    documentTemplatesApi.list(authToken, companyId)
      .then(all => setTemplates(all.filter(t => t.type === theType)))
      .catch(() => setTemplates([]));
  }, [authToken, companyId, isNew, theType]);

  const applyTemplate = (id: string) => {
    const t = templates.find(x => x.id === id);
    if (!t) return;
    if ((title.trim() || content.trim()) && !window.confirm('Isso substitui o título e o texto atuais. Continuar?')) return;
    const values = {
      cliente: customerName ?? '',
      data: new Date().toLocaleDateString('pt-BR'),
      emitido_por: issuedBy.trim(),
    };
    setTitle(fillTemplateText(t.title, values));
    setContent(fillTemplateText(t.content, values));
  };

  // Um documento assinado não pode ser editado
  const locked = readOnly || doc?.status === 'signed';

  // Mensagem de aviso para documentos assinados
  const warningMessage = doc?.status === 'signed' ? 'Documento assinado: não pode mais ser alterado.' : '';

  const save = async () => {
    if (!title.trim()) { setErr('Título obrigatório'); return; }
    setBusy(true); setErr(null);
    try {
      if (isNew) {
        await documentsApi.create(authToken, companyId, customerId, {
          type: theType,
          title,
          content,
          issued_by: issuedBy.trim() || null,
        });
        onBack();
        return;
      }
      // Confirmação antes de assinar
      if (status === 'signed') {
        const confirmed = window.confirm('Depois de assinado, o documento não poderá ser alterado. Continuar?');
        if (!confirmed) return;
      }
      await documentsApi.update(authToken, companyId, doc!.id, {
        title,
        content,
        issued_by: issuedBy.trim() || null,
        status: status as any,
      });
      onBack();
    } catch (e: any) {
      setErr(e?.message ?? 'Falha ao salvar');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <button onClick={onBack} className="text-sm text-indigo-600">← voltar</button>
      <h3 className="font-semibold">{isNew ? 'Novo' : 'Editar'} · {DOCUMENT_TYPE_LABELS[theType]}</h3>
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{err}</div>}
      {isNew && !locked && templates.length > 0 && (
        <select className="w-full rounded border p-2" defaultValue="" onChange={e => { applyTemplate(e.target.value); e.target.value = ''; }}>
          <option value="">Usar um modelo…</option>
          {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      )}
      <input className="w-full rounded border p-2" placeholder="Título"
        value={title} onChange={e => setTitle(e.target.value)} disabled={locked} />
      <textarea className="w-full rounded border p-2 font-mono text-sm" rows={12}
        placeholder="Conteúdo" value={content} onChange={e => setContent(e.target.value)} disabled={locked} />
      <input className="w-full rounded border p-2" placeholder="Emitido por"
        value={issuedBy} onChange={e => setIssuedBy(e.target.value)} disabled={locked} />
      {!isNew && (
        <select className="rounded border p-2" value={status} onChange={e => setStatus(e.target.value as any)} disabled={locked}>
          <option value="draft">Rascunho</option>
          <option value="issued">Emitido</option>
          <option value="signed">Assinado</option>
        </select>
      )}
      {warningMessage && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{warningMessage}</div>}
      <div className="flex gap-2">
        {!locked && (
          <button disabled={busy} onClick={save} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
            {busy ? 'Salvando…' : 'Salvar'}
          </button>
        )}
        {!isNew && (
          <button type="button" className="rounded border px-4 py-2"
            onClick={() => printDocument({ type: theType, title, content, issued_by: issuedBy.trim() || null, created_at: doc!.created_at }, customerName)}>
            Imprimir / PDF
          </button>
        )}
      </div>
    </div>
  );
}