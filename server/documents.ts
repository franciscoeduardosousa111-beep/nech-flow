export const DOCUMENT_TYPES = ['contract', 'consent', 'prescription', 'certificate'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_STATUSES = ['draft', 'issued', 'signed'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export type DocumentInput = {
  type: DocumentType;
  title: string;
  content: string;
  issued_by: string | null;
};

export type DocumentUpdateInput = Partial<{
  title: string;
  content: string;
  issued_by: string | null;
  status: DocumentStatus;
}>;

function isStr(v: unknown): v is string {
  return typeof v === 'string';
}

export function canEditDocument(status: DocumentStatus): boolean {
  return status !== 'signed';
}

export function validateDocumentCreate(
  body: unknown,
): { ok: true; value: DocumentInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  const type = b.type;
  if (!DOCUMENT_TYPES.includes(type as DocumentType)) {
    return { ok: false, error: 'tipo invalido' };
  }
  const title = isStr(b.title) ? b.title.trim() : '';
  if (title.length < 1 || title.length > 200) return { ok: false, error: 'titulo 1-200' };
  const content = isStr(b.content) ? b.content : '';
  if (content.length > 20000) return { ok: false, error: 'conteudo >20000' };
  const issued_by = b.issued_by == null ? null : isStr(b.issued_by) ? b.issued_by.trim() || null : null;
  if (issued_by && issued_by.length > 120) return { ok: false, error: 'emitido_por <=120' };
  return { ok: true, value: { type: type as DocumentType, title, content, issued_by } };
}

export function validateDocumentUpdate(
  body: unknown,
): { ok: true; value: DocumentUpdateInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  const value: DocumentUpdateInput = {};
  if ('title' in b) {
    const t = isStr(b.title) ? b.title.trim() : '';
    if (t.length < 1 || t.length > 200) return { ok: false, error: 'titulo 1-200' };
    value.title = t;
  }
  if ('content' in b) {
    const c = isStr(b.content) ? b.content : '';
    if (c.length > 20000) return { ok: false, error: 'conteudo >20000' };
    value.content = c;
  }
  if ('issued_by' in b) {
    const v = b.issued_by == null ? null : isStr(b.issued_by) ? b.issued_by.trim() || null : null;
    if (v && v.length > 120) return { ok: false, error: 'emitido_por <=120' };
    value.issued_by = v;
  }
  if ('status' in b) {
    const s = b.status;
    if (!DOCUMENT_STATUSES.includes(s as DocumentStatus)) {
      return { ok: false, error: 'status invalido' };
    }
    value.status = s as DocumentStatus;
  }
  return { ok: true, value };
}