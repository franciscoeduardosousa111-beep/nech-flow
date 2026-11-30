import { DOCUMENT_TYPE_LABELS, type DocumentType } from './documentsTypes';

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export type PrintableDocument = {
  type: DocumentType;
  title: string;
  content: string;
  issued_by: string | null;
  created_at: string;
};

// Monta a página de impressão. Todo texto do usuário é escapado.
export function buildPrintHtml(doc: PrintableDocument, customerName?: string): string {
  const date = new Date(doc.created_at).toLocaleDateString('pt-BR');
  const lines: string[] = [];
  lines.push(`<h1>${escapeHtml(doc.title)}</h1>`);
  lines.push(
    `<p class="meta">${escapeHtml(DOCUMENT_TYPE_LABELS[doc.type])}${
      customerName ? ` · ${escapeHtml(customerName)}` : ''
    } · ${escapeHtml(date)}</p>`,
  );
  lines.push(`<div class="body">${escapeHtml(doc.content)}</div>`);
  if (doc.issued_by) {
    lines.push(`<div class="sign"><div class="line"></div><p>${escapeHtml(doc.issued_by)}</p></div>`);
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>
@page{margin:20mm}
body{font-family:Arial,Helvetica,sans-serif;color:#111;font-size:12pt;line-height:1.5}
h1{font-size:18pt;margin:0 0 4px}
.meta{color:#555;font-size:10pt;margin:0 0 20px}
.body{white-space:pre-wrap}
.sign{margin-top:60px;width:280px;text-align:center}
.sign .line{border-top:1px solid #111;margin-bottom:4px}
</style></head><body>${lines.join('')}</body></html>`;
}

// Abre a janela de impressão do navegador (de lá dá para "Salvar como PDF").
// Só roda quando a pessoa clica no botão.
export function printDocument(doc: PrintableDocument, customerName?: string): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  frame.srcdoc = buildPrintHtml(doc, customerName);
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } finally {
      setTimeout(() => frame.remove(), 1000);
    }
  };
  document.body.appendChild(frame);
}
