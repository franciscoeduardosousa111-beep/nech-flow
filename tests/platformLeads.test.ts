import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateDemoLeadInput,
  validateUpdateLeadStatusInput,
  SETORES_VALIDOS,
  MODULOS_VALIDOS,
  STATUS_VALIDOS,
} from '../server/platformLeads';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('platformLeads - validação pura', () => {
  const baseInput = {
    name: 'João Silva',
    whatsapp: '11999999999',
    sector: 'odontologia',
    team_size: 'so_eu',
    recommended_modules: ['ia', 'mensagens'],
    message: 'Quero saber mais',
    consent: true,
  };

  describe('validateDemoLeadInput', () => {
    it('aceita payload válido completo', () => {
      const result = validateDemoLeadInput(baseInput);
      expect(result.ok).toBe(true);
      expect(result.sanitized).toBeDefined();
      expect(result.sanitized?.name).toBe('João Silva');
      expect(result.sanitized?.whatsapp).toBe('11999999999');
      expect(result.sanitized?.sector).toBe('odontologia');
      expect(result.sanitized?.consent).toBe(true);
    });

    it('aceita payload sem campos opcionais', () => {
      const { team_size, recommended_modules, message, ...minimal } = baseInput;
      const result = validateDemoLeadInput(minimal);
      expect(result.ok).toBe(true);
      expect(result.sanitized?.team_size).toBeUndefined();
      expect(result.sanitized?.recommended_modules).toEqual([]);
      expect(result.sanitized?.message).toBeUndefined();
    });

    it('rejeita name muito curto', () => {
      const result = validateDemoLeadInput({ ...baseInput, name: 'J' });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('2 e 120');
    });

    it('rejeita name muito longo', () => {
      const result = validateDemoLeadInput({ ...baseInput, name: 'a'.repeat(121) });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('2 e 120');
    });

    it('rejeita whatsapp com menos de 10 dígitos', () => {
      const result = validateDemoLeadInput({ ...baseInput, whatsapp: '119999999' });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('10 a 13');
    });

    it('rejeita whatsapp com mais de 13 dígitos', () => {
      const result = validateDemoLeadInput({ ...baseInput, whatsapp: '119999999999999' });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('10 a 13');
    });

    it('remove caracteres não numéricos do whatsapp', () => {
      const result = validateDemoLeadInput({ ...baseInput, whatsapp: '(11) 99999-9999' });
      expect(result.ok).toBe(true);
      expect(result.sanitized?.whatsapp).toBe('11999999999');
    });

    it('rejeita setor inválido', () => {
      const result = validateDemoLeadInput({ ...baseInput, sector: 'invalido' });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Setor inválido');
    });

    it('aceita todos os 10 setores válidos', () => {
      for (const sector of SETORES_VALIDOS) {
        const result = validateDemoLeadInput({ ...baseInput, sector });
        expect(result.ok).toBe(true);
      }
    });

    it('rejeita módulo inválido em recommended_modules', () => {
      const result = validateDemoLeadInput({ ...baseInput, recommended_modules: ['ia', 'invalido'] });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Módulo inválido');
    });

    it('remove duplicatas de recommended_modules mantendo ordem', () => {
      const result = validateDemoLeadInput({ ...baseInput, recommended_modules: ['ia', 'mensagens', 'ia'] });
      expect(result.ok).toBe(true);
      expect(result.sanitized?.recommended_modules).toEqual(['ia', 'mensagens']);
    });

    it('rejeita message > 500 chars', () => {
      const result = validateDemoLeadInput({ ...baseInput, message: 'a'.repeat(501) });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('500');
    });

    it('rejeita consent !== true (boolean)', () => {
      const result = validateDemoLeadInput({ ...baseInput, consent: false });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Consentimento');
    });

    it('rejeita consent ausente', () => {
      const { consent, ...noConsent } = baseInput;
      const result = validateDemoLeadInput(noConsent);
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Consentimento');
    });

    it('rejeita consent como string "true"', () => {
      const result = validateDemoLeadInput({ ...baseInput, consent: 'true' as any });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Consentimento');
    });

    it('rejeita campos desconhecidos (allowlist estrita)', () => {
      const result = validateDemoLeadInput({ ...baseInput, campoExtra: 'valor' });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Campo não permitido');
    });

    it('honeypot (website preenchido) retorna ok=true com flag especial', () => {
      const result = validateDemoLeadInput({ ...baseInput, website: 'spam' });
      expect(result.ok).toBe(true);
      expect(result.error).toBe('HONEYPOT_TRIGGERED');
    });

    it('honeypot vazio não dispara', () => {
      const result = validateDemoLeadInput({ ...baseInput, website: '' });
      expect(result.ok).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('rejeita payload que não é objeto', () => {
      expect(validateDemoLeadInput(null).ok).toBe(false);
      expect(validateDemoLeadInput('string').ok).toBe(false);
      expect(validateDemoLeadInput([]).ok).toBe(false);
      expect(validateDemoLeadInput(123).ok).toBe(false);
    });

    it('team_size muito longo é rejeitado', () => {
      const result = validateDemoLeadInput({ ...baseInput, team_size: 'a'.repeat(51) });
      expect(result.ok).toBe(false);
    });
  });

  describe('validateUpdateLeadStatusInput', () => {
    it('aceita status válido', () => {
      for (const status of STATUS_VALIDOS) {
        const result = validateUpdateLeadStatusInput({ status });
        expect(result.ok).toBe(true);
        expect(result.sanitized?.status).toBe(status);
      }
    });

    it('rejeita status inválido', () => {
      const result = validateUpdateLeadStatusInput({ status: 'invalido' });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Status inválido');
    });

    it('rejeita campos extras', () => {
      const result = validateUpdateLeadStatusInput({ status: 'new', extra: 'valor' });
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Campo não permitido');
    });

    it('rejeita payload não-objeto', () => {
      expect(validateUpdateLeadStatusInput(null).ok).toBe(false);
      expect(validateUpdateLeadStatusInput([]).ok).toBe(false);
    });
  });
});

describe('platformLeads - varredura de segurança no server.ts', () => {
  const serverContent = read('server.ts');

  it('rota POST /api/public/demo-lead existe', () => {
    expect(serverContent).toContain("/api/public/demo-lead");
  });

  it('rota GET /api/platform/demo-leads existe', () => {
    expect(serverContent).toContain("/api/platform/demo-leads");
  });

  it('rota PATCH /api/platform/demo-leads/:id existe', () => {
    expect(serverContent).toContain("/api/platform/demo-leads/:id");
  });

  it('POST /api/public/demo-lead tem rate limiter demo_lead (5 por 60s)', () => {
    expect(serverContent).toContain("name: 'demo_lead'");
    expect(serverContent).toContain('maxRequests: 5');
    expect(serverContent).toContain('windowMs: 60_000');
  });

  it('GET /api/platform/demo-leads exige requireSuperAdmin', () => {
    expect(serverContent).toMatch(/\/api\/platform\/demo-leads.*requireSuperAdmin/);
  });

  it('PATCH /api/platform/demo-leads/:id exige requireSuperAdmin', () => {
    expect(serverContent).toMatch(/\/api\/platform\/demo-leads.*requireSuperAdmin/);
  });

  it('usa getSupabaseAdminClient (service role) para salvar', () => {
    expect(serverContent).toContain('getSupabaseAdminClient');
  });

  it('getSupabaseAdminClient é IMPORTADO de ./server/supabaseClient (nunca mais passa sem import)', () => {
    const importLine = serverContent
      .split('\n')
      .find((line) => /^\s*import\b/.test(line) && line.includes('getSupabaseAdminClient'));
    expect(importLine, 'getSupabaseAdminClient deve aparecer numa linha de import do server.ts').toBeDefined();
    expect(importLine).toContain('./server/supabaseClient');
  });

  it('HONEYPOT_TRIGGERED é verificado ANTES do insert em platform_leads', () => {
    const honeypotIdx = serverContent.indexOf('HONEYPOT_TRIGGERED');
    const insertIdx = serverContent.indexOf("from('platform_leads').insert");
    expect(honeypotIdx).toBeGreaterThan(-1);
    expect(insertIdx).toBeGreaterThan(-1);
    expect(honeypotIdx).toBeLessThan(insertIdx);
  });

  it('PATCH /api/platform/demo-leads/:id valida UUID antes de consultar o banco', () => {
    const patchRouteIdx = serverContent.indexOf("app.patch('/api/platform/demo-leads/:id'");
    expect(patchRouteIdx).toBeGreaterThan(-1);
    // Procura a validação de UUID logo após o início do handler
    const uuidValidationIdx = serverContent.indexOf('uuidRegex.test(req.params.id)', patchRouteIdx);
    expect(uuidValidationIdx).toBeGreaterThan(-1);
    // A validação deve vir antes do getSupabaseAdminClient
    const adminClientIdx = serverContent.indexOf('getSupabaseAdminClient', patchRouteIdx);
    expect(adminClientIdx).toBeGreaterThan(-1);
    expect(uuidValidationIdx).toBeLessThan(adminClientIdx);
  });
});

describe('platformLeads - varredura de segurança nos arquivos do quiz/resultado', () => {
  const files = [
    'src/demo/quizDiagnostico.ts',
    'src/demo/QuizDiagnosticoUI.tsx',
    'src/demo/ResultadoDiagnostico.tsx',
  ];

  const forbiddenPatterns = [
    'fetch(',
    'localStorage.',
    'sessionStorage.',
    'supabase.',
    'whatsapp.',
    'WhatsApp.',
    '/api/',
    'document.cookie',
    'sendPrompt',
    'generateContent',
    'GoogleGenerativeAI',
  ];

  for (const file of files) {
    const content = read(file);
    for (const pattern of forbiddenPatterns) {
      it(`${file} não contém "${pattern}"`, () => {
        expect(content).not.toContain(pattern);
      });
    }
  }

  it('src/demo/leadCapture.ts PODE ter fetch (exceção única)', () => {
    const content = read('src/demo/leadCapture.ts');
    expect(content).toContain('fetch(');
  });

  it('src/demo/LeadForm.tsx NÃO tem fetch direto', () => {
    const content = read('src/demo/LeadForm.tsx');
    // LeadForm usa enviarLead() que está em leadCapture.ts
    expect(content).not.toContain('fetch(');
  });
});

describe('SQL migration 030_platform_leads.sql', () => {
  const sql = read('supabase/migrations/030_platform_leads.sql');

  it('cria tabela platform_leads', () => {
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.platform_leads');
  });

  it('NÃO tem company_id como coluna (exceção consciente)', () => {
    // O comentário menciona company_id para explicar a exceção, mas a tabela não deve ter a coluna
    expect(sql).not.toContain('company_id uuid');
    expect(sql).not.toContain('company_id text');
    expect(sql).not.toContain('company_id,');
    expect(sql).not.toContain('company_id PRIMARY');
  });

  it('tem CHECK name 2..120', () => {
    expect(sql).toContain("CHECK (char_length(name) BETWEEN 2 AND 120)");
  });

  it('tem CHECK whatsapp só dígitos 10..13', () => {
    expect(sql).toContain("CHECK (whatsapp ~ '^\\d{10,13}$')");
  });

  it('tem CHECK sector válido (10 chaves)', () => {
    expect(sql).toContain("'odontologia','medicina','veterinaria','fisioterapia','psicologia'");
    expect(sql).toContain("'estetica','restaurante','padaria','loja','servicos'");
  });

  it('tem CHECK consent = true', () => {
    expect(sql).toContain("CHECK (consent = true)");
  });

  it('tem CHECK status in new,contacted,won,lost', () => {
    expect(sql).toContain("CHECK (status IN ('new','contacted','won','lost'))");
  });

  it('ativa RLS', () => {
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
  });

  it('NÃO tem policies para anon/authenticated', () => {
    expect(sql).not.toContain('CREATE POLICY');
    expect(sql).not.toContain('FOR ALL');
  });

  it('REVOKE ALL de anon e authenticated', () => {
    expect(sql).toContain("REVOKE ALL ON public.platform_leads FROM anon, authenticated");
  });

  it('comentário explica exceção à regra company_id', () => {
    expect(sql).toContain('Exceção consciente à regra');
  });
});