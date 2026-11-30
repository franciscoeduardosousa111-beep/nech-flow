import { describe, it, expect } from 'vitest';
import {
  validateDocumentCreate, validateDocumentUpdate,
  DOCUMENT_TYPES, DOCUMENT_STATUSES, canEditDocument,
} from '../server/documents.js';

describe('validateDocumentCreate', () => {
  const base = { type: 'contract', title: 'Contrato X', content: 'texto', issued_by: null };
  it('aceita válido', () => { expect(validateDocumentCreate(base).ok).toBe(true); });
  it('recusa tipo inválido', () => { expect(validateDocumentCreate({ ...base, type: 'exame' }).ok).toBe(false); });
  it('recusa título vazio', () => { expect(validateDocumentCreate({ ...base, title: ' ' }).ok).toBe(false); });
  it('recusa conteúdo > 20000', () => {
    expect(validateDocumentCreate({ ...base, content: 'x'.repeat(20001) }).ok).toBe(false);
  });
  it('aceita todos os tipos oficiais', () => {
    for (const t of DOCUMENT_TYPES) {
      expect(validateDocumentCreate({ ...base, type: t }).ok).toBe(true);
    }
  });
});

describe('canEditDocument', () => {
  it('retorna true para rascunho', () => { expect(canEditDocument('draft')).toBe(true); });
  it('retorna true para emitido', () => { expect(canEditDocument('issued')).toBe(true); });
  it('retorna false para signed', () => { expect(canEditDocument('signed')).toBe(false); });
});

describe('validateDocumentUpdate', () => {
  it('aceita status válido', () => {
    for (const s of DOCUMENT_STATUSES) {
      expect(validateDocumentUpdate({ status: s }).ok).toBe(true);
    }
  });
  it('recusa status inválido', () => { expect(validateDocumentUpdate({ status: 'cancelado' }).ok).toBe(false); });
  it('aceita patch vazio', () => { expect(validateDocumentUpdate({}).ok).toBe(true); });
});