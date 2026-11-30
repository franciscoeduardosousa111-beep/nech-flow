// Preenche os campos automáticos de um modelo de documento.
// Campos aceitos: {{cliente}}, {{data}}, {{emitido_por}}. Os demais ficam como estão.

export const TEMPLATE_PLACEHOLDERS = ['{{cliente}}', '{{data}}', '{{emitido_por}}'] as const;

export function fillTemplateText(
  text: string,
  values: { cliente: string; data: string; emitido_por: string },
): string {
  return text
    .replace(/\{\{\s*cliente\s*\}\}/gi, values.cliente)
    .replace(/\{\{\s*data\s*\}\}/gi, values.data)
    .replace(/\{\{\s*emitido_por\s*\}\}/gi, values.emitido_por);
}
