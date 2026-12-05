import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Printer } from 'lucide-react';
import { Badge } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { Select } from '../ui/custom/Select';
import { documentsApi } from '../../lib/documentsApi';
import { documentTemplatesApi, type DocumentTemplate } from '../../lib/documentTemplatesApi';
import { fillTemplateText } from '../../lib/documentTemplateFill';
import { printDocument } from '../../lib/documentPrint';
import {
  DOCUMENT_STATUS_LABELS, DOCUMENT_TYPE_LABELS,
  type DocumentRow, type DocumentType,
} from '../../lib/documentsTypes';

const TYPES: DocumentType[] = ['contract', 'consent', 'prescription', 'certificate'];

// Documento bloqueado (assinado ou só leitura) continua legível.
const readableWhenOff = 'disabled:!opacity-100 disabled:!bg-gray-100 disabled:!text-gray-600';
const errorClass = 'rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700';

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
        <Button variant="ghost" size="sm" onClick={() => setViewing(null)}>
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Button>
        <h3 className="font-display text-base font-semibold text-gray-900">Histórico · {DOCUMENT_TYPE_LABELS[viewing]}</h3>
        {list.length === 0 && (
          <Card>
            <EmptyState icon="file-text" title="Nenhum documento deste tipo." />
          </Card>
        )}
        <ul className="space-y-3">
          {list.map(d => (
            <li key={d.id}>
              <Card className="!p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-gray-900 [overflow-wrap:anywhere]">{d.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <Badge tone={d.status === 'signed' ? 'success' : d.status === 'issued' ? 'info' : 'warning'}>
                      {DOCUMENT_STATUS_LABELS[d.status]}
                    </Badge>
                    <span>{new Date(d.created_at).toLocaleDateString('pt-BR')}</span>
                  </div>
                </div>
                <Button size="sm" onClick={() => setEditing(d)}>Abrir</Button>
              </Card>
            </li>
          ))}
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
      {err && <div role="alert" className={errorClass}>{err}</div>}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {TYPES.map(t => {
          const count = byType(t).length;
          return (
            <div key={t}>
              <Card className="!p-5 h-full space-y-2">
                <h3 className="font-display text-base font-semibold text-gray-900">{DOCUMENT_TYPE_LABELS[t]}</h3>
                <div className="text-xs text-gray-500">{count} documento(s)</div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {!readOnly && (
                    <Button size="sm" variant="primary" onClick={() => setCreating(t)}>
                      <Plus className="h-4 w-4" /> Novo
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setViewing(t)}>Ver histórico</Button>
                </div>
              </Card>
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
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> Voltar
      </Button>
      <h3 className="font-display text-base font-semibold text-gray-900">{isNew ? 'Novo' : 'Editar'} · {DOCUMENT_TYPE_LABELS[theType]}</h3>
      {err && <div role="alert" className={errorClass}>{err}</div>}
      <Card className="space-y-3">
        {isNew && !locked && templates.length > 0 && (
          <Select
            label="Modelo"
            className="!appearance-auto !pr-3"
            defaultValue=""
            onChange={e => { applyTemplate(e.target.value); e.target.value = ''; }}
            options={[{ value: '', label: 'Usar um modelo…' }, ...templates.map(t => ({ value: t.id, label: t.name }))]}
          />
        )}
        <Input label="Título" className={readableWhenOff}
          value={title} onChange={e => setTitle(e.target.value)} disabled={locked} />
        <label className="block text-xs font-medium text-gray-700">
          Conteúdo
          <textarea className={`mt-1.5 w-full rounded-[12px] border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-sm font-normal text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed ${readableWhenOff}`} rows={12}
            value={content} onChange={e => setContent(e.target.value)} disabled={locked} />
        </label>
        <Input label="Emitido por" className={readableWhenOff}
          value={issuedBy} onChange={e => setIssuedBy(e.target.value)} disabled={locked} />
        {!isNew && (
          <Select
            label="Situação"
            className="!appearance-auto !pr-3 disabled:!opacity-100"
            value={status}
            onChange={e => setStatus(e.target.value as any)}
            disabled={locked}
            options={[
              { value: 'draft', label: 'Rascunho' },
              { value: 'issued', label: 'Emitido' },
              { value: 'signed', label: 'Assinado' },
            ]}
          />
        )}
      </Card>
      {warningMessage && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">{warningMessage}</div>}
      <div className="flex flex-wrap justify-end gap-2">
        {!isNew && (
          <Button
            onClick={() => printDocument({ type: theType, title, content, issued_by: issuedBy.trim() || null, created_at: doc!.created_at }, customerName)}>
            <Printer className="h-4 w-4" /> Imprimir / PDF
          </Button>
        )}
        {!locked && (
          <Button variant="primary" isLoading={busy} onClick={save}>
            {busy ? 'Salvando…' : 'Salvar'}
          </Button>
        )}
      </div>
    </div>
  );
}
