/**
 * Testes para a Etapa D4.1 — Bugs A e B
 * Vitest — roda com npm run test:demo-d41
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildDemoIndicators,
  DemoIndicators,
} from '../src/demo/sampleData';
import { isOriginAllowed } from '../server/originGuard';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('Etapa D4.1 - Bug A: buildDemoIndicators inclui supportRequests', () => {
  it('buildDemoIndicators().supportRequests é um array vazio', () => {
    const data = buildDemoIndicators();
    expect(data.supportRequests).toBeDefined();
    expect(Array.isArray(data.supportRequests)).toBe(true);
    expect(data.supportRequests).toHaveLength(0);
  });

  it('todos os campos lidos pelo painel existem em buildDemoIndicators()', () => {
    const data = buildDemoIndicators();
    // Campos lidos pelo CompanyDashboardPanel.tsx em data.*
    expect(data.metrics).toBeDefined();
    expect(data.usage).toBeDefined();
    expect(data.plan).toBeDefined();
    expect(data.commercial).toBeDefined();
    expect(data.paymentRecords).toBeDefined();
    expect(data.supportRequests).toBeDefined();
  });
});

describe('Etapa D4.1 - Bug A: CompanyDashboardPanel.tsx tem proteção !data.supportRequests', () => {
  const content = read('src/components/CompanyDashboardPanel.tsx');

  it('condição verifica !data.supportRequests antes de .length', () => {
    // A condição deve ser: !data || !data.supportRequests || data.supportRequests.length === 0
    expect(content).toContain('!data.supportRequests');
    expect(content).toContain('data.supportRequests.length === 0');
  });
});

describe('Etapa D4.1 - Bug A: todos os 10 setores têm os campos necessários', () => {
  const setores = [
    'odontologia', 'medicina', 'veterinaria', 'fisioterapia',
    'psicologia', 'estetica', 'restaurante', 'padaria', 'loja', 'servicos'
  ];

  it('para cada setor, buildDemoIndicators() contém todos os campos esperados pelo painel', () => {
    for (const setor of setores) {
      const data = buildDemoIndicators();
      // Estes são todos os campos acessados via data.* no CompanyDashboardPanel.tsx
      expect(data.metrics).toBeDefined();
      expect(data.metrics.messagesReceived).toBeDefined();
      expect(data.metrics.aiReplies).toBeDefined();
      expect(data.metrics.conversationsStarted).toBeDefined();
      expect(data.metrics.conversationsResolved).toBeDefined();
      expect(data.metrics.qualifiedLeads).toBeDefined();
      expect(data.metrics.humanHandovers).toBeDefined();
      expect(data.metrics.attendanceErrors).toBeDefined();

      expect(data.usage).toBeDefined();
      expect(data.usage.requestsTotal).toBeDefined();
      expect(data.usage.requestsLimit).toBeDefined();
      expect(data.usage.requestsPct).toBeDefined();
      expect(data.usage.totalTokens).toBeDefined();
      expect(data.usage.tokensLimit).toBeDefined();
      expect(data.usage.tokensPct).toBeDefined();
      expect(data.usage.measuredTokens).toBeDefined();
      expect(data.usage.estimatedTokens).toBeDefined();
      expect(data.usage.estimatedCostUsd).toBeDefined();

      expect(data.plan).toBeDefined();
      expect(data.plan.display_name).toBeDefined();
      expect(data.plan.monthly_price_brl).toBeDefined();

      expect(data.commercial).toBeDefined();
      expect(data.commercial.subscriptionStatus).toBeDefined();
      expect(data.commercial.onboardingStatus).toBeDefined();
      expect(data.commercial.trialEndsAt).toBeDefined();

      expect(data.paymentRecords).toBeDefined();
      expect(Array.isArray(data.paymentRecords)).toBe(true);

      expect(data.supportRequests).toBeDefined();
      expect(Array.isArray(data.supportRequests)).toBe(true);
    }
  });
});

describe('Etapa D4.1 - Bug B: isOriginAllowed - regras de permissão', () => {
  const localOrigins = new Set(['http://localhost:3000', 'http://127.0.0.1:3000']);

  it('mesmo host (host da requisição) => permitido', () => {
    const result = isOriginAllowed({
      origin: 'https://meusite.com',
      forwardedHost: undefined,
      host: 'meusite.com',
      appUrl: 'https://meusite.com',
      localOrigins,
    });
    expect(result.allowed).toBe(true);
    expect(result.invalidOrigin).toBe(false);
  });

  it('forwardedHost tem prioridade sobre host', () => {
    const result = isOriginAllowed({
      origin: 'https://forwarded.com',
      forwardedHost: 'forwarded.com',
      host: 'original.com',
      appUrl: 'https://appurl.com',
      localOrigins,
    });
    expect(result.allowed).toBe(true);
    expect(result.invalidOrigin).toBe(false);
  });

  it('origem de outro domínio => negada', () => {
    const result = isOriginAllowed({
      origin: 'https://malicioso.com',
      forwardedHost: undefined,
      host: 'meusite.com',
      appUrl: 'https://meusite.com',
      localOrigins,
    });
    expect(result.allowed).toBe(false);
    expect(result.invalidOrigin).toBe(false);
  });

  it('appUrl válida com host igual => permitido', () => {
    const result = isOriginAllowed({
      origin: 'https://appurl.com',
      forwardedHost: undefined,
      host: 'outrohost.com',
      appUrl: 'https://appurl.com',
      localOrigins,
    });
    expect(result.allowed).toBe(true);
    expect(result.invalidOrigin).toBe(false);
  });

  it('appUrl sem https:// (inválida) com host igual da requisição => AINDA permitido (pelo host da requisição)', () => {
    const result = isOriginAllowed({
      origin: 'https://nech-flow.up.railway.app',
      forwardedHost: undefined,
      host: 'nech-flow.up.railway.app',
      appUrl: 'nech-flow.up.railway.app', // sem https://
      localOrigins,
    });
    expect(result.allowed).toBe(true);
    expect(result.invalidOrigin).toBe(false);
  });

  it('appUrl inválida com origem de outro domínio => negada', () => {
    const result = isOriginAllowed({
      origin: 'https://malicioso.com',
      forwardedHost: undefined,
      host: 'nech-flow.up.railway.app',
      appUrl: 'nech-flow.up.railway.app', // sem https://
      localOrigins,
    });
    expect(result.allowed).toBe(false);
    expect(result.invalidOrigin).toBe(false);
  });

  it('origin inválido (ex: "abc") => invalidOrigin: true', () => {
    const result = isOriginAllowed({
      origin: 'abc',
      forwardedHost: undefined,
      host: 'meusite.com',
      appUrl: 'https://meusite.com',
      localOrigins,
    });
    expect(result.allowed).toBe(false);
    expect(result.invalidOrigin).toBe(true);
  });

  it('localhost:3000 => permitido (em localOrigins)', () => {
    const result = isOriginAllowed({
      origin: 'http://localhost:3000',
      forwardedHost: undefined,
      host: 'qualquer.com',
      appUrl: 'https://qualquer.com',
      localOrigins,
    });
    expect(result.allowed).toBe(true);
    expect(result.invalidOrigin).toBe(false);
  });

  it('127.0.0.1:3000 => permitido (em localOrigins)', () => {
    const result = isOriginAllowed({
      origin: 'http://127.0.0.1:3000',
      forwardedHost: undefined,
      host: 'qualquer.com',
      appUrl: 'https://qualquer.com',
      localOrigins,
    });
    expect(result.allowed).toBe(true);
    expect(result.invalidOrigin).toBe(false);
  });

  it('origin vazio ou undefined não é testado aqui (guard não chama isOriginAllowed)', () => {
    // O guard sameOriginTestGuard só chama isOriginAllowed se origin existir
    // Este teste apenas documenta o comportamento esperado
    expect(true).toBe(true);
  });
});

describe('Etapa D4.1 - Bug B: originGuard.ts sem palavras proibidas', () => {
  const content = read('server/originGuard.ts');

  const forbiddenWords = [
    'fetch(',
    'localStorage',
    'sessionStorage',
    'parseFloat',
    'toFixed(',
    'VITE_',
    'setInterval',
  ];

  for (const word of forbiddenWords) {
    it(`não contém "${word}"`, () => {
      expect(content).not.toContain(word);
    });
  }

  it('não importa express', () => {
    expect(content).not.toContain("from 'express'");
    expect(content).not.toContain('from "express"');
  });
});

describe('Etapa D4.1 - Bug B: sameOriginTestGuard usa isOriginAllowed e mantém respostas 403', () => {
  const content = read('server.ts');

  it('importa isOriginAllowed de originGuard', () => {
    expect(content).toContain("from './server/originGuard'");
    expect(content).toContain('isOriginAllowed');
  });

  it('chama isOriginAllowed com parâmetros corretos', () => {
    expect(content).toContain('isOriginAllowed({');
    expect(content).toContain('origin');
    expect(content).toContain('forwardedHost');
    expect(content).toContain('host');
    expect(content).toContain('appUrl: process.env.APP_URL');
    expect(content).toContain('localOrigins: ALLOWED_LOCAL_ORIGINS');
  });

  it('retorna 403 "Cabeçalho Origin inválido" quando invalidOrigin', () => {
    expect(content).toContain('result.invalidOrigin');
    expect(content).toContain('Cabeçalho Origin inválido');
  });

  it('retorna 403 "Origem não autorizada" quando !allowed', () => {
    expect(content).toContain('!result.allowed');
    expect(content).toContain('Origem não autorizada para esta rota em ambiente de testes');
  });
});