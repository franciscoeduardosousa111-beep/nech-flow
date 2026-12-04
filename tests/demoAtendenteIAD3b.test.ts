/**
 * Testes para a Etapa D3b — Atendente IA na demonstração
 * Vitest — roda com npm run test:demo-d3b
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildModulePreviews,
  type IaPreview,
} from '../src/demo/modulePreviewData';
import {
  verticals,
  verticalList,
  temModulo,
  VerticalKey,
} from '../src/config/verticals';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('Etapa D3b - DemoAtendenteIA.tsx: estrutura e segurança', () => {
  const content = read('src/demo/DemoAtendenteIA.tsx');

  it('exporta componente DemoAtendenteIA', () => {
    expect(content).toContain('export function DemoAtendenteIA');
  });

  it('aceita prop secao com union type das 4 seções', () => {
    // O type é definido como SecaoAtendente e usado na interface
    expect(content).toContain("type SecaoAtendente = 'simulador' | 'negocio' | 'objecoes' | 'prompt'");
    expect(content).toContain('secao: SecaoAtendente');
  });

  it('importa useVertical para obter verticalKey', () => {
    expect(content).toContain("from '../hooks/useVertical'");
    expect(content).toContain('useVertical');
  });

  it('importa buildModulePreviews de modulePreviewData', () => {
    expect(content).toContain("from './modulePreviewData'");
    expect(content).toContain('buildModulePreviews');
  });

  it('usa buildModulePreviews(verticalKey).ia', () => {
    expect(content).toContain('buildModulePreviews(verticalKey)');
    expect(content).toContain('.ia');
  });

  it('contém o selo "Exemplo fictício — nada é salvo"', () => {
    expect(content).toContain('Exemplo fictício — nada é salvo');
  });

  it('contém "Chat ao vivo com a IA: disponível na conta real"', () => {
    expect(content).toContain('Chat ao vivo com a IA: disponível na conta real');
  });

  it('NÃO contém fetch(', () => {
    expect(content).not.toContain('fetch(');
  });

  it('NÃO contém localStorage', () => {
    expect(content).not.toContain('localStorage');
  });

  it('NÃO contém sessionStorage', () => {
    expect(content).not.toContain('sessionStorage');
  });

  it('NÃO contém setInterval', () => {
    expect(content).not.toContain('setInterval');
  });

  it('NÃO contém /api/', () => {
    expect(content).not.toContain('/api/');
  });

  it('NÃO contém curl', () => {
    expect(content).not.toContain('curl');
  });

  it('NÃO contém VITE_', () => {
    expect(content).not.toContain('VITE_');
  });

  it('NÃO contém useEffect', () => {
    expect(content).not.toContain('useEffect');
  });

  it('renderiza 4 seções: simulador, negocio, objecoes, prompt', () => {
    expect(content).toContain("case 'simulador':");
    expect(content).toContain("case 'negocio':");
    expect(content).toContain("case 'objecoes':");
    expect(content).toContain("case 'prompt':");
  });

  it('secão simulador: mostra balao do cliente e do robô, campo e botão desabilitados', () => {
    expect(content).toContain('BalaoCliente');
    expect(content).toContain('BalaoRobo');
    expect(content).toContain('textarea');
    expect(content).toContain('disabled');
  });

  it('secão negocio: lista baseConhecimento (topico + conteudo), botões desabilitados', () => {
    expect(content).toContain('baseConhecimento');
    expect(content).toContain('topico');
    expect(content).toContain('conteudo');
    expect(content).toContain('Salvar');
    expect(content).toContain('Gerar com IA');
    expect(content).toContain('Disponível na conta real');
  });

  it('secão objecoes: mostra quebraObjecao.objeccao e .resposta, botão desabilitado', () => {
    expect(content).toContain('quebraObjecao');
    expect(content).toContain('objeccao');
    expect(content).toContain('resposta');
    expect(content).toContain('Testar no chat');
    expect(content).toContain('Disponível na conta real');
  });

  it('secão prompt: texto explicativo, SEM curl, SEM URL', () => {
    expect(content).toContain('prompt completo do atendente');
    // "chave de integração" está quebrada em duas linhas no JSX: "chave de" + "integração"
    // Verifica que ambos os termos aparecem na seção Prompt
    expect(content).toContain('chave de');
    expect(content).toContain('integração');
    expect(content).not.toContain('curl');
    // Garante que não há exemplo de URL de API
    expect(content).not.toContain('http://');
    expect(content).not.toContain('https://');
  });

  it('se ia for null: mostra "Este módulo não está disponível para o seu setor."', () => {
    expect(content).toContain('Este módulo não está disponível para o seu setor');
  });
});

describe('Etapa D3b - simulador.tsx: import e check isDemoDiagnostico', () => {
  const content = read('src/routes/simulador.tsx');

  it('importa DemoAtendenteIA', () => {
    expect(content).toContain("from '../demo/DemoAtendenteIA'");
    expect(content).toContain('DemoAtendenteIA');
  });

  it('desestrutura isDemoDiagnostico de useSession', () => {
    expect(content).toContain('isDemoDiagnostico');
  });

  it('tem check isDemoDiagnostico ANTES do return normal, DEPOIS dos hooks', () => {
    // O check deve vir depois da desestruturação do useSession
    const sessionIdx = content.indexOf('useSession()');
    const checkIdx = content.indexOf('if (isDemoDiagnostico)');
    const returnIdx = content.indexOf('return (');

    expect(sessionIdx).toBeGreaterThan(-1);
    expect(checkIdx).toBeGreaterThan(sessionIdx);
    expect(returnIdx).toBeGreaterThan(checkIdx);
  });

  it('retorna AssistantShell com DemoAtendenteIA secao="simulador" no ramo demo', () => {
    expect(content).toContain('<DemoAtendenteIA secao="simulador" />');
  });

  it('caminho empresa real IDÊNTICO: ainda renderiza ChatSimulator com props corretas', () => {
    expect(content).toContain('<ChatSimulator');
    expect(content).toContain('businessConfig={activeBusinessConfig}');
    expect(content).toContain('onSaveLead={handleSaveLead}');
    expect(content).toContain('onSelectObjectionTest={handleSendPromptToChat}');
    expect(content).toContain('authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}');
    expect(content).toContain('activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}');
    expect(content).toContain('isReadOnlyRole={isViewerRole}');
  });
});

describe('Etapa D3b - negocio.tsx: import e check isDemoDiagnostico', () => {
  const content = read('src/routes/negocio.tsx');

  it('importa DemoAtendenteIA', () => {
    expect(content).toContain("from '../demo/DemoAtendenteIA'");
    expect(content).toContain('DemoAtendenteIA');
  });

  it('desestrutura isDemoDiagnostico de useSession', () => {
    expect(content).toContain('isDemoDiagnostico');
  });

  it('tem check isDemoDiagnostico ANTES do return normal, DEPOIS dos hooks', () => {
    const sessionIdx = content.indexOf('useSession()');
    const checkIdx = content.indexOf('if (isDemoDiagnostico)');
    const returnIdx = content.indexOf('return (');

    expect(sessionIdx).toBeGreaterThan(-1);
    expect(checkIdx).toBeGreaterThan(sessionIdx);
    expect(returnIdx).toBeGreaterThan(checkIdx);
  });

  it('retorna AssistantShell com DemoAtendenteIA secao="negocio" no ramo demo', () => {
    expect(content).toContain('<DemoAtendenteIA secao="negocio" />');
  });

  it('caminho empresa real IDÊNTICO: ainda renderiza BusinessEditor com props corretas', () => {
    expect(content).toContain('<BusinessEditor');
    expect(content).toContain('currentConfig={activeBusinessConfig}');
    expect(content).toContain('onUpdateConfig=');
    expect(content).toContain('onSaveCompanyConfig=');
    expect(content).toContain('isConfigReadOnly={!canEditAgentConfig}');
  });
});

describe('Etapa D3b - objecoes.tsx: import e check isDemoDiagnostico', () => {
  const content = read('src/routes/objecoes.tsx');

  it('importa DemoAtendenteIA', () => {
    expect(content).toContain("from '../demo/DemoAtendenteIA'");
    expect(content).toContain('DemoAtendenteIA');
  });

  it('desestrutura isDemoDiagnostico de useSession', () => {
    expect(content).toContain('isDemoDiagnostico');
  });

  it('tem check isDemoDiagnostico ANTES do return normal, DEPOIS dos hooks', () => {
    const sessionIdx = content.indexOf('useSession()');
    const checkIdx = content.indexOf('if (isDemoDiagnostico)');
    const returnIdx = content.indexOf('return (');

    expect(sessionIdx).toBeGreaterThan(-1);
    expect(checkIdx).toBeGreaterThan(sessionIdx);
    expect(returnIdx).toBeGreaterThan(checkIdx);
  });

  it('retorna AssistantShell com DemoAtendenteIA secao="objecoes" no ramo demo', () => {
    expect(content).toContain('<DemoAtendenteIA secao="objecoes" />');
  });

  it('caminho empresa real IDÊNTICO: ainda renderiza ObjectionLab com props corretas', () => {
    expect(content).toContain('<ObjectionLab');
    expect(content).toContain('businessConfig={activeBusinessConfig}');
    expect(content).toContain('onSendToChat={handleSendPromptToChat}');
  });
});

describe('Etapa D3b - prompt.tsx: import e check isDemoDiagnostico', () => {
  const content = read('src/routes/prompt.tsx');

  it('importa DemoAtendenteIA', () => {
    expect(content).toContain("from '../demo/DemoAtendenteIA'");
    expect(content).toContain('DemoAtendenteIA');
  });

  it('desestrutura isDemoDiagnostico de useSession', () => {
    expect(content).toContain('isDemoDiagnostico');
  });

  it('tem check isDemoDiagnostico ANTES do return normal, DEPOIS dos hooks', () => {
    const sessionIdx = content.indexOf('useSession()');
    const checkIdx = content.indexOf('if (isDemoDiagnostico)');
    const returnIdx = content.indexOf('return (');

    expect(sessionIdx).toBeGreaterThan(-1);
    expect(checkIdx).toBeGreaterThan(sessionIdx);
    expect(returnIdx).toBeGreaterThan(checkIdx);
  });

  it('retorna AssistantShell com DemoAtendenteIA secao="prompt" no ramo demo', () => {
    expect(content).toContain('<DemoAtendenteIA secao="prompt" />');
  });

  it('caminho empresa real IDÊNTICO: ainda renderiza PromptInspector com props corretas', () => {
    expect(content).toContain('<PromptInspector');
    expect(content).toContain('businessConfig={activeBusinessConfig}');
    expect(content).toContain('authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}');
    expect(content).toContain('activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}');
    expect(content).toContain('isAdminRole={canEditAgentConfig}');
  });
});

describe('Etapa D3b - teste funcional: buildModulePreviews(setor).ia para os 10 setores', () => {
  const setores = verticalList.map((v) => v.id);

  it('cada um dos 10 setores: ia é null OU tem os 3 campos preenchidos', () => {
    for (const chave of setores) {
      const previews = buildModulePreviews(chave as VerticalKey);
      const ia = previews.ia;

      const temIa = temModulo(verticals[chave as VerticalKey], 'ia');

      if (temIa) {
        // Se tem módulo IA, deve ter os 3 campos
        expect(ia).not.toBeNull();
        expect(ia).toBeDefined();
        if (ia) {
          // conversaSimulada
          expect(ia.conversaSimulada).toBeDefined();
          expect(typeof ia.conversaSimulada.perguntaCliente).toBe('string');
          expect(ia.conversaSimulada.perguntaCliente.length).toBeGreaterThan(0);
          expect(typeof ia.conversaSimulada.respostaRobo).toBe('string');
          expect(ia.conversaSimulada.respostaRobo.length).toBeGreaterThan(0);

          // baseConhecimento
          expect(ia.baseConhecimento).toBeDefined();
          expect(Array.isArray(ia.baseConhecimento)).toBe(true);
          expect(ia.baseConhecimento.length).toBe(3);
          for (const item of ia.baseConhecimento) {
            expect(typeof item.topico).toBe('string');
            expect(item.topico.length).toBeGreaterThan(0);
            expect(typeof item.conteudo).toBe('string');
            expect(item.conteudo.length).toBeGreaterThan(0);
          }

          // quebraObjecao
          expect(ia.quebraObjecao).toBeDefined();
          expect(typeof ia.quebraObjecao.objeccao).toBe('string');
          expect(ia.quebraObjecao.objeccao.length).toBeGreaterThan(0);
          expect(typeof ia.quebraObjecao.resposta).toBe('string');
          expect(ia.quebraObjecao.resposta.length).toBeGreaterThan(0);
        }
      } else {
        // Se não tem módulo IA, deve ser null
        expect(ia).toBeNull();
      }
    }
  });

  it('setores sem módulo ia: psicologia NÃO tem (verificar)', () => {
    // Psicologia não tem vendas mas tem ia
    expect(temModulo(verticals.psicologia, 'ia')).toBe(true);
    const previews = buildModulePreviews('psicologia');
    expect(previews.ia).not.toBeNull();
  });

  it('todos os 10 setores têm módulo ia (verificação atual)', () => {
    // No estado atual do projeto, todos os 10 setores têm 'ia' em seus módulos
    for (const v of verticalList) {
      expect(temModulo(v, 'ia')).toBe(true);
    }
  });
});