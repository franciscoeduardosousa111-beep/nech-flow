import { DOCUMENT_TYPES, type DocumentType } from './documents';

export type DocumentTemplateInput = {
  type: DocumentType;
  name: string;
  title: string;
  content: string;
};

function isStr(v: unknown): v is string {
  return typeof v === 'string';
}

export function validateDocumentTemplateInput(
  body: unknown,
): { ok: true; value: DocumentTemplateInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  if (!DOCUMENT_TYPES.includes(b.type as DocumentType)) return { ok: false, error: 'tipo invalido' };
  const name = isStr(b.name) ? b.name.trim() : '';
  if (name.length < 1 || name.length > 120) return { ok: false, error: 'nome 1-120' };
  const title = isStr(b.title) ? b.title.trim() : '';
  if (title.length < 1 || title.length > 200) return { ok: false, error: 'titulo 1-200' };
  const content = isStr(b.content) ? b.content : '';
  if (content.length > 20000) return { ok: false, error: 'conteudo >20000' };
  return { ok: true, value: { type: b.type as DocumentType, name, title, content } };
}
