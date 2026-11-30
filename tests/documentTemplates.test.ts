import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { validateDocumentTemplateInput } from '../server/documentTemplates.js';
import { fillTemplateText } from '../src/lib/documentTemplateFill.js';
import { buildPrintHtml, escapeHtml } from '../src/lib/documentPrint.js';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const base = { type: 'contract', name: 'Contrato padrão', title: 'Contrato', content: 'Olá {{cliente}}' };

describe('validateDocumentTemplateInput', () => {
  it('aceita válido', () => { expect(validateDocumentTemplateInput(base).ok).toBe(true); });
  it('recusa tipo inválido', () => { expect(validateDocumentTemplateInput({ ...base, type: 'exame' }).ok).toBe(false); });
  it('recusa nome vazio', () => { expect(validateDocumentTemplateInput({ ...base, name: ' ' }).ok).toBe(false); });
  it('recusa título vazio', () => { expect(validateDocumentTemplateInput({ ...base, title: '' }).ok).toBe(false); });
  it('recusa conteúdo > 20000', () => {
    expect(validateDocumentTemplateInput({ ...base, content: 'x'.repeat(20001) }).ok).toBe(false);
  });
  it('recusa corpo inválido', () => { expect(validateDocumentTemplateInput(null).ok).toBe(false); });
});

describe('fillTemplateText', () => {
  const v = { cliente: 'Maria', data: '30/11/2026', emitido_por: 'Dra. Ana' };
  it('troca os campos automáticos', () => {
    expect(fillTemplateText('{{cliente}} em {{ data }} por {{emitido_por}}', v)).toBe('Maria em 30/11/2026 por Dra. Ana');
  });
  it('deixa campos desconhecidos como estão', () => {
    expect(fillTemplateText('{{outro}}', v)).toBe('{{outro}}');
  });
});

describe('impressão', () => {
  it('escapa HTML do usuário', () => {
    expect(escapeHtml('<script>"a"&\'b\'</script>')).toBe('&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;');
    const html = buildPrintHtml({
      type: 'consent', title: '<b>T</b>', content: '<img src=x onerror=alert(1)>', issued_by: '<i>Dra</i>',
      created_at: '2026-11-30T12:00:00Z',
    }, '<u>Cliente</u>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>T</b>');
    expect(html).not.toContain('<u>Cliente</u>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
  it('não mostra assinatura sem "emitido por"', () => {
    const html = buildPrintHtml({ type: 'contract', title: 'T', content: 'c', issued_by: null, created_at: '2026-11-30T12:00:00Z' });
    expect(html).not.toContain('class="sign"');
  });
});

describe('segurança do módulo de modelos', () => {
  it('migration 026 tem RLS forçada, escrita só admin e sem acesso anon', () => {
    const sql = read('supabase/migrations/026_document_templates.sql');
    expect(sql).toContain('FORCE ROW LEVEL SECURITY');
    expect(sql).toMatch(/doctemp_insert[\s\S]*ARRAY\['company_admin'\]/);
    expect(sql).toMatch(/doctemp_delete[\s\S]*ARRAY\['company_admin'\]/);
    expect(sql).toContain('REVOKE ALL ON public.document_templates FROM anon');
    expect(sql).not.toMatch(/ROLLBACK\s*;/i);
  });
  it('repositório filtra por company_id e não usa VITE_', () => {
    const repo = read('server/documentTemplatesRepository.ts');
    expect((repo.match(/\.eq\('company_id', companyId\)/g) || []).length).toBeGreaterThanOrEqual(3);
    expect(repo).not.toContain('VITE_');
    expect(repo).toContain("assertCompanyScope(actor, companyId, ['company_admin'])");
  });
  it('rotas têm guarda, autenticação e limitador nas escritas', () => {
    const server = read('server.ts');
    const routes: Array<[string, boolean]> = [
      ["app.get('/api/companies/:companyId/document-templates',", false],
      ["app.post('/api/companies/:companyId/document-templates',", true],
      ["app.patch('/api/companies/:companyId/document-templates/:templateId',", true],
      ["app.delete('/api/companies/:companyId/document-templates/:templateId',", true],
    ];
    for (const [prefix, limited] of routes) {
      const i = server.indexOf(prefix);
      expect(i).toBeGreaterThan(0);
      const line = server.slice(i, server.indexOf('\n', i));
      expect(line).toContain('sameOriginTestGuard');
      expect(line).toContain('requireAuth');
      expect(line.includes('configRateLimiter')).toBe(limited);
    }
  });
  it('não há envio automático nem temporizador nos arquivos novos', () => {
    for (const f of ['src/lib/documentPrint.ts', 'src/components/settings/DocumentTemplatesPanel.tsx']) {
      const src = read(f);
      expect(src).not.toContain('setInterval');
      expect(src).not.toContain('wa.me');
    }
  });
});
