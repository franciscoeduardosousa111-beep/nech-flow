export type DocumentType = 'contract' | 'consent' | 'prescription' | 'certificate';
export type DocumentStatus = 'draft' | 'issued' | 'signed';

export type DocumentRow = {
  id: string;
  company_id: string;
  customer_id: string;
  type: DocumentType;
  title: string;
  content: string;
  issued_by: string | null;
  status: DocumentStatus;
  created_at: string;
  updated_at: string;
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  contract: 'Contrato',
  consent: 'Termo de Consentimento',
  prescription: 'Receituário',
  certificate: 'Atestado',
};

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  draft: 'Rascunho',
  issued: 'Emitido',
  signed: 'Assinado',
};