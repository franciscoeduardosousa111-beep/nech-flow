import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const editor = read('src/components/BusinessEditor.tsx');
const rota = read('src/routes/negocio.tsx');
const session = read('src/app/SessionProvider.tsx');
const server = read('server.ts');

describe('Atendente IA > Configuração: gerar com IA e salvar', () => {
  it('empresa real gera pela rota da empresa; a rota de sandbox continua bloqueada em produção', () => {
    expect(server).toContain("app.post('/api/generate-business-preset', sameOriginTestGuard, guardSandboxRoute");
    const i = server.indexOf("app.post('/api/companies/:companyId/generate-business-preset'");
    expect(i).toBeGreaterThan(-1);
    const trecho = server.slice(i, i + 900);
    expect(trecho).toContain('requireAuth');
    expect(trecho).toContain('aiRateLimiter');
    expect(trecho).toContain("['company_admin']");
    expect(trecho).not.toContain('guardSandboxRoute');
    expect(trecho).not.toContain('storeSandboxConfig');
  });

  it('o front chama a rota da empresa com o token, e o editor usa onGeneratePreset', () => {
    expect(session).toContain('/generate-business-preset`');
    expect(session).toContain('handleGenerateCompanyPreset,');
    expect(rota).toContain('onGeneratePreset={isAuthenticatedWorkspace ? handleGenerateCompanyPreset : undefined}');
    expect(editor).toContain('await onGeneratePreset(aiPromptInput)');
    // caminho antigo (sandbox) preservado
    expect(editor).toContain("fetch('/api/generate-business-preset'");
    expect(editor).toContain('nicheDescription: aiPromptInput');
  });

  it('a edição não é apagada por re-renderização e há aviso de alterações não salvas', () => {
    expect(editor).toContain('JSON.stringify(currentConfig)');
    expect(editor).toContain('}, [currentConfigKey]);');
    expect(editor).not.toMatch(/\}, \[currentConfig\]\);/);
    expect(editor).toContain('hasUnsavedChanges');
    expect(editor).toContain('beforeunload');
    expect(editor).toContain('alterações não salvas');
  });
});
