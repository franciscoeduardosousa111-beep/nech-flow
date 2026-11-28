import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  TenantAccessError,
  assertCompanyScope,
  saveNextAgentConfigVersion,
} from '../server/tenantRepository';
import {
  appendSandboxWidgetMessage,
  createOrResumeSandboxWidgetConversation,
  getSandboxWidgetAggregateMetrics,
  listSandboxWidgetLeads,
  resolveSandboxWidgetConversation,
  takeoverSandboxWidgetConversation,
} from '../server/sandboxWidgetStore';
import { NICHE_PRESETS } from '../src/data/presets';
import { TenantActor } from '../src/types';

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => Promise<string> | string) {
  try {
    const details = await fn();
    results.push({ name, passed: true, details });
    console.log(`✅ [PASS] ${name} — ${details}`);
  } catch (err: any) {
    const msg = err?.message || String(err);
    results.push({ name, passed: false, details: msg });
    console.error(`❌ [FAIL] ${name} — ${msg}`);
  }
}

/**
 * Stateful in-memory Supabase query builder mock for testing multi-version
 * agent_configs writes and company-scoped updates without touching any live DB.
 */
function createMockAgentConfigDb() {
  type Row = Record<string, any>;
  const rows: Row[] = [];
  let seq = 1;

  return {
    rows,
    from(table: string) {
      assert.equal(table, 'agent_configs', `Unexpected table ${table}`);

      let op: 'select' | 'insert' | 'update' = 'select';
      let insertPayload: Row | null = null;
      let updatePayload: Row | null = null;
      const eqFilters: Array<[string, any]> = [];
      const neqFilters: Array<[string, any]> = [];
      const orderBys: Array<{ col: string; ascending: boolean }> = [];
      let limitCount: number | null = null;

      const execute = () => {
        const matches = (row: Row) =>
          eqFilters.every(([k, v]) => row[k] === v) &&
          neqFilters.every(([k, v]) => row[k] !== v);

        if (op === 'insert' && insertPayload) {
          const created: Row = {
            id: `cfg_${seq++}`,
            created_at: new Date(Date.now() + seq * 1000).toISOString(),
            ...insertPayload,
          };
          rows.push(created);
          return { data: created, error: null };
        }

        if (op === 'update' && updatePayload) {
          const updated: Row[] = [];
          for (const row of rows) {
            if (matches(row)) {
              Object.assign(row, updatePayload);
              updated.push(row);
            }
          }
          return { data: updated, error: null };
        }

        let selected = rows.filter(matches);
        if (orderBys.length > 0) {
          selected = [...selected].sort((a, b) => {
            for (const o of orderBys) {
              const av = a[o.col];
              const bv = b[o.col];
              if (av === bv) continue;
              const cmp = av < bv ? -1 : 1;
              return o.ascending ? cmp : -cmp;
            }
            return 0;
          });
        }
        if (limitCount !== null) {
          selected = selected.slice(0, limitCount);
        }
        return { data: selected, error: null };
      };

      const builder: any = {
        select() {
          if (op !== 'insert' && op !== 'update') op = 'select';
          return builder;
        },
        insert(payload: Row) {
          op = 'insert';
          insertPayload = payload;
          return builder;
        },
        update(payload: Row) {
          op = 'update';
          updatePayload = payload;
          return builder;
        },
        eq(col: string, val: any) {
          eqFilters.push([col, val]);
          return builder;
        },
        neq(col: string, val: any) {
          neqFilters.push([col, val]);
          return builder;
        },
        order(col: string, opts?: { ascending?: boolean }) {
          orderBys.push({ col, ascending: opts?.ascending !== false });
          return builder;
        },
        limit(n: number) {
          limitCount = n;
          return builder;
        },
        single() {
          const res = execute();
          const row = Array.isArray(res.data) ? res.data[0] : res.data;
          return Promise.resolve({ data: row || null, error: row ? null : new Error('Not found') });
        },
        maybeSingle() {
          const res = execute();
          const row = Array.isArray(res.data) ? res.data[0] || null : res.data || null;
          return Promise.resolve({ data: row, error: null });
        },
        then(onFulfilled: any, onRejected: any) {
          return Promise.resolve(execute()).then(onFulfilled, onRejected);
        },
      };

      return builder;
    },
  };
}

async function waitForServer(baseUrl: string, timeoutMs = 12000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Servidor de teste em ${baseUrl} não respondeu em ${timeoutMs}ms.`);
}

async function main() {
  // --------------------------------------------------------------------------
  // TESTE 1: Versionamento da Base de Conhecimento + Isolamento/RBAC de Escopo
  // --------------------------------------------------------------------------
  await runTest('1. Versionamento da Base de Conhecimento (saveNextAgentConfigVersion)', async () => {
    const db = createMockAgentConfigDb();
    const companyA = '11111111-1111-4111-8111-111111111111';
    const companyB = '22222222-2222-4222-8222-222222222222';
    const userId = '33333333-3333-4333-8333-333333333333';

    const v1 = await saveNextAgentConfigVersion({
      db,
      companyId: companyA,
      updatedByUserId: userId,
      businessData: { ...NICHE_PRESETS[0], id: companyA, nomeEmpresa: 'Empresa A v1' },
    });
    const v2 = await saveNextAgentConfigVersion({
      db,
      companyId: companyA,
      updatedByUserId: userId,
      businessData: { ...NICHE_PRESETS[0], id: companyA, nomeEmpresa: 'Empresa A v2' },
    });
    const v3 = await saveNextAgentConfigVersion({
      db,
      companyId: companyA,
      updatedByUserId: userId,
      businessData: { ...NICHE_PRESETS[0], id: companyA, nomeEmpresa: 'Empresa A v3' },
    });
    const b1 = await saveNextAgentConfigVersion({
      db,
      companyId: companyB,
      updatedByUserId: userId,
      businessData: { ...NICHE_PRESETS[1], id: companyB, nomeEmpresa: 'Empresa B v1' },
    });

    assert.equal(v1.version, 1);
    assert.equal(v2.version, 2);
    assert.equal(v3.version, 3);
    assert.equal(b1.version, 1);

    const rowsA = db.rows.filter((r) => r.company_id === companyA);
    const activeA = rowsA.filter((r) => r.is_active === true);
    assert.equal(activeA.length, 1, 'Somente 1 versão deve permanecer ativa por empresa');
    assert.equal(activeA[0].version, 3);
    assert.equal(activeA[0].agent_name, 'Empresa A v3');
    assert.equal(rowsA.find((r) => r.version === 1)?.is_active, false);
    assert.equal(rowsA.find((r) => r.version === 2)?.is_active, false);

    const activeB = db.rows.filter((r) => r.company_id === companyB && r.is_active === true);
    assert.equal(activeB.length, 1, 'Empresa B não pode ter versão desativada por update da Empresa A');

    // RBAC & Tenant scope assertions
    const adminA: TenantActor = {
      userId,
      globalRole: null,
      memberships: [{ companyId: companyA, role: 'company_admin', isActive: true }],
    };
    const agentA: TenantActor = {
      userId,
      globalRole: null,
      memberships: [{ companyId: companyA, role: 'company_agent', isActive: true }],
    };

    assert.throws(
      () => assertCompanyScope(adminA, companyB, ['company_admin']),
      (err: any) => err instanceof TenantAccessError && err.code === 'TENANT_ACCESS_DENIED'
    );
    assert.throws(
      () => assertCompanyScope(agentA, companyA, ['company_admin']),
      (err: any) => err instanceof TenantAccessError && err.code === 'INSUFFICIENT_ROLE'
    );

    return 'Sequência v1 -> v2 -> v3 gerada corretamente, versões anteriores desativadas e isolamento/RBAC validados.';
  });

  // --------------------------------------------------------------------------
  // TESTE 2: Validação Estrutural da Migration 009 (RLS companies_update)
  // --------------------------------------------------------------------------
  await runTest('2. Validação estrutural da Migration 009 (RLS companies_update + trigger anti-escalonamento)', () => {
    const migrationPath = path.join(process.cwd(), 'supabase/migrations/009_fase8_security_and_inbox_fixes.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8');

    const requiredClauses = [
      'DROP POLICY IF EXISTS companies_update ON public.companies;',
      'CREATE POLICY companies_update_superadmin ON public.companies',
      'CREATE POLICY companies_update_admin ON public.companies',
      'CREATE OR REPLACE FUNCTION public.prevent_company_commercial_tampering()',
      'SECURITY DEFINER',
      'SET search_path = public, auth',
      'NEW.status IS DISTINCT FROM OLD.status',
      'NEW.plan_tier IS DISTINCT FROM OLD.plan_tier',
      'NEW.onboarding_status IS DISTINCT FROM OLD.onboarding_status',
      'NEW.subscription_status IS DISTINCT FROM OLD.subscription_status',
      'NEW.monthly_ai_requests_limit IS DISTINCT FROM OLD.monthly_ai_requests_limit',
      'NEW.monthly_tokens_limit IS DISTINCT FROM OLD.monthly_tokens_limit',
      'CREATE TRIGGER trg_guard_company_commercial_fields',
      'idx_agent_configs_company_active_version',
    ];

    for (const clause of requiredClauses) {
      assert.ok(sql.includes(clause), `Cláusula obrigatória ausente na migration 009: ${clause}`);
    }

    return 'Migration 009 validada estaticamente (políticas separadas, trigger BEFORE UPDATE e índice de versão). Execução em PostgreSQL pendente de ambiente.';
  });

  // --------------------------------------------------------------------------
  // TESTE 3: Proteção de Rotas de Diagnóstico e Sandbox em NODE_ENV=production
  // --------------------------------------------------------------------------
  await runTest('3. Proteção de rotas de diagnóstico e Sandbox em ambiente de produção', async () => {
    const prodPort = 3099;
    const prodUrl = `http://127.0.0.1:${prodPort}`;
    const child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['tsx', 'server.ts'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(prodPort),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    });

    try {
      await waitForServer(prodUrl, 15000);

      const healthRes = await fetch(`${prodUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthBody = await healthRes.json();
      assert.equal(healthBody.environment, 'production_hardened');
      assert.equal('models' in healthBody, false, '/api/health não pode expor models em produção');
      assert.equal('recentAiErrors' in healthBody, false, '/api/health não pode expor recentAiErrors em produção');
      assert.equal('database' in healthBody, false, '/api/health não pode expor detalhes de database em produção');

      const diagPaths = ['/api/system/health-runtime', '/api/architecture/db-status'];
      for (const p of diagPaths) {
        const res = await fetch(`${prodUrl}${p}`, {
          headers: { Origin: prodUrl },
        });
        assert.ok(
          res.status === 401 || res.status === 403 || res.status === 503,
          `Rota diagnóstica ${p} deveria bloquear acesso sem SuperAdmin em produção, retornou ${res.status}`
        );
      }

      const sandboxChecks: Array<{ method: 'GET' | 'POST'; path: string; body?: any }> = [
        { method: 'GET', path: '/api/sandbox/indicators?businessId=clinica_odonto' },
        { method: 'GET', path: '/api/sandbox-widget/leads?businessId=clinica_odonto' },
        { method: 'GET', path: '/api/sandbox-widget/inbox?businessId=clinica_odonto' },
        { method: 'POST', path: '/api/test-configs', body: { config: NICHE_PRESETS[0] } },
        {
          method: 'POST',
          path: '/api/chat',
          body: { businessId: 'clinica_odonto', messages: [{ role: 'user', content: 'Oi' }] },
        },
        {
          method: 'POST',
          path: '/api/generate-business-preset',
          body: { nicheDescription: 'Academia teste' },
        },
        {
          method: 'POST',
          path: '/api/webhook/dispatch',
          body: { url: 'https://example.com/hook', event: 'lead.test', data: {} },
        },
      ];

      for (const item of sandboxChecks) {
        const res = await fetch(`${prodUrl}${item.path}`, {
          method: item.method,
          headers: {
            'Content-Type': 'application/json',
            Origin: prodUrl,
          },
          ...(item.body ? { body: JSON.stringify(item.body) } : {}),
        });
        assert.equal(
          res.status,
          403,
          `Rota ${item.method} ${item.path} deveria retornar 403 em produção, retornou ${res.status}`
        );
        const json = await res.json();
        assert.equal(json.code, 'SANDBOX_DISABLED_IN_PRODUCTION');
      }

      return 'Servidor em NODE_ENV=production bloqueou 7 rotas sandbox (403), protegeu diagnósticos e enxugou /api/health.';
    } finally {
      child.kill('SIGTERM');
    }
  });

  // --------------------------------------------------------------------------
  // TESTE 4 e TESTE 5: Fluxo real HTTP no servidor dev (Widget -> CRM + Isolamento + Encerramento Inbox + Indicadores)
  // --------------------------------------------------------------------------
  const devUrl = 'http://127.0.0.1:3000';
  const suffix = Date.now();
  const bizAId = `sandbox_f8_a_${suffix}`;
  const bizBId = `sandbox_f8_b_${suffix}`;

  await runTest('4. Associação de Leads do Widget ao CRM + Isolamento por Empresa (Store + HTTP ao vivo)', async () => {
    // 4A. Unit check on sandboxWidgetStore: phone/email extraction without isWarmSignal still creates web_widget lead
    const unitConv = createOrResumeSandboxWidgetConversation({
      businessId: `unit_a_${suffix}`,
      widgetId: `nw_test_unit_${suffix}`,
      visitorKey: 'wv_unit_1',
      visitorName: 'Carlos Teste',
    });
    appendSandboxWidgetMessage({
      businessId: `unit_a_${suffix}`,
      conversationId: unitConv.id,
      senderType: 'bot',
      content: 'Recebi seu contato!',
      aiAnalysis: {
        intent: 'INFORMAÇÃO',
        leadScore: 'MORNO',
        isWarmSignal: false,
        requiresHumanHandover: false,
        extractedLeadData: { name: 'Carlos Teste', phone: '(11) 99999-0000' },
      },
    });
    assert.equal(listSandboxWidgetLeads(`unit_a_${suffix}`).length, 1);
    assert.equal(listSandboxWidgetLeads(`unit_b_${suffix}`).length, 0);

    // 4B. Live HTTP test on port 3000 with two isolated companies
    for (const [bizId, name] of [
      [bizAId, `Clínica Alpha ${suffix}`],
      [bizBId, `Loja Beta ${suffix}`],
    ]) {
      const cfgRes = await fetch(`${devUrl}/api/test-configs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: devUrl },
        body: JSON.stringify({
          config: { ...NICHE_PRESETS[0], id: bizId, nomeEmpresa: name },
        }),
      });
      assert.equal(cfgRes.status, 200, `Falha ao registrar empresa sandbox ${bizId}`);
    }

    const chARes = await fetch(`${devUrl}/api/sandbox-widget/channel?businessId=${encodeURIComponent(bizAId)}`, {
      headers: { Origin: devUrl },
    });
    const chBRes = await fetch(`${devUrl}/api/sandbox-widget/channel?businessId=${encodeURIComponent(bizBId)}`, {
      headers: { Origin: devUrl },
    });
    assert.equal(chARes.status, 200);
    assert.equal(chBRes.status, 200);
    const chA = await chARes.json();
    const chB = await chBRes.json();
    assert.notEqual(chA.widgetId, chB.widgetId);

    // Send warm widget message to Company A
    const msgARes = await fetch(`${devUrl}/api/widget/${encodeURIComponent(chA.widgetId)}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: devUrl },
      body: JSON.stringify({
        content: 'Quero agendar uma avaliação e saber o preço, meu WhatsApp é (11) 98765-4321.',
      }),
    });
    assert.equal(msgARes.status, 201);
    const msgAData = await msgARes.json();
    assert.ok(msgAData.conversationId);

    const leadsARes = await fetch(`${devUrl}/api/sandbox-widget/leads?businessId=${encodeURIComponent(bizAId)}`, {
      headers: { Origin: devUrl },
    });
    const leadsBRes = await fetch(`${devUrl}/api/sandbox-widget/leads?businessId=${encodeURIComponent(bizBId)}`, {
      headers: { Origin: devUrl },
    });
    const leadsA = (await leadsARes.json()).leads;
    const leadsB = (await leadsBRes.json()).leads;

    assert.equal(leadsA.length, 1, 'Empresa A deve receber 1 lead gerado pelo Widget');
    assert.equal(leadsA[0].origem, 'web_widget');
    assert.equal(leadsB.length, 0, 'Empresa B não pode visualizar leads gerados no Widget da Empresa A');

    // Cross-tenant PATCH attempt must fail with 404
    const crossPatchRes = await fetch(`${devUrl}/api/sandbox-widget/leads/${encodeURIComponent(leadsA[0].id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: devUrl },
      body: JSON.stringify({ businessId: bizBId, patch: { status: 'ganho_fechado' } }),
    });
    assert.equal(crossPatchRes.status, 404, 'Atualização cross-tenant de lead do widget deve ser bloqueada');

    // Valid same-tenant PATCH must succeed
    const samePatchRes = await fetch(`${devUrl}/api/sandbox-widget/leads/${encodeURIComponent(leadsA[0].id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: devUrl },
      body: JSON.stringify({ businessId: bizAId, patch: { status: 'ganho_fechado' } }),
    });
    assert.equal(samePatchRes.status, 200);
    const patchedJson = await samePatchRes.json();
    assert.equal(patchedJson.lead.status, 'ganho_fechado');

    return `Lead ${leadsA[0].id} criado via Widget para ${bizAId}, isolado de ${bizBId} (0 leads), cross-tenant PATCH bloqueado (404).`;
  });

  await runTest('5. Encerramento de conversas na Inbox + bloqueio pós-conclusão + atualização de indicadores', async () => {
    // 5A. Live HTTP resolution flow for bizAId conversation
    const inboxRes = await fetch(`${devUrl}/api/sandbox-widget/inbox?businessId=${encodeURIComponent(bizAId)}`, {
      headers: { Origin: devUrl },
    });
    assert.equal(inboxRes.status, 200);
    const inboxData = await inboxRes.json();
    assert.equal(inboxData.conversations.length, 1);
    const convId = inboxData.conversations[0].conversation.id;

    // Human takeover first
    const takeRes = await fetch(
      `${devUrl}/api/sandbox-widget/conversations/${encodeURIComponent(convId)}/takeover`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: devUrl },
        body: JSON.stringify({ businessId: bizAId, reason: 'Assumido para fechamento' }),
      }
    );
    assert.equal(takeRes.status, 200);
    const taken = await takeRes.json();
    assert.equal(taken.conversation.attendance_mode, 'human');
    assert.equal(taken.conversation.status, 'in_human_care');

    // Cross-tenant resolve attempt from bizBId must fail with 404
    const crossResolve = await fetch(
      `${devUrl}/api/sandbox-widget/conversations/${encodeURIComponent(convId)}/resolve`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: devUrl },
        body: JSON.stringify({ businessId: bizBId }),
      }
    );
    assert.equal(crossResolve.status, 404);

    // Same-tenant resolve must mark status='resolved' & attendance_mode='closed'
    const resolveRes = await fetch(
      `${devUrl}/api/sandbox-widget/conversations/${encodeURIComponent(convId)}/resolve`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: devUrl },
        body: JSON.stringify({ businessId: bizAId, reason: 'Atendimento concluído no teste' }),
      }
    );
    assert.equal(resolveRes.status, 200);
    const resolved = await resolveRes.json();
    assert.equal(resolved.conversation.status, 'resolved');
    assert.equal(resolved.conversation.attendance_mode, 'closed');

    // Replying to resolved conversation must return 409 CONVERSATION_RESOLVED
    const replyAfterResolve = await fetch(
      `${devUrl}/api/sandbox-widget/conversations/${encodeURIComponent(convId)}/messages`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: devUrl },
        body: JSON.stringify({ businessId: bizAId, content: 'Mensagem após encerramento' }),
      }
    );
    assert.equal(replyAfterResolve.status, 409);
    const replyErr = await replyAfterResolve.json();
    assert.equal(replyErr.code, 'CONVERSATION_RESOLVED');

    // Indicators must reflect resolved=1 AND preserve historical handover=1 & qualifiedLead=1
    const indRes = await fetch(`${devUrl}/api/sandbox/indicators?businessId=${encodeURIComponent(bizAId)}`, {
      headers: { Origin: devUrl },
    });
    assert.equal(indRes.status, 200);
    const indData = await indRes.json();
    assert.equal(indData.metrics.conversationsStarted, 1);
    assert.equal(indData.metrics.conversationsResolved, 1);
    assert.equal(indData.metrics.humanHandovers, 1);
    assert.equal(indData.metrics.qualifiedLeads, 1);
    assert.ok(indData.metrics.messagesReceived >= 1);
    assert.ok(indData.metrics.aiReplies >= 1);

    // Also verify authenticated resolve endpoint fails closed when Supabase is not configured / unauthenticated
    const authResolveRes = await fetch(
      `${devUrl}/api/companies/11111111-1111-4111-8111-111111111111/inbox/conversations/22222222-2222-4222-8222-222222222222/resolve`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: devUrl },
        body: JSON.stringify({}),
      }
    );
    assert.ok(
      authResolveRes.status === 401 || authResolveRes.status === 503,
      `Rota autenticada resolve deveria falhar fechada sem Supabase/JWT, retornou ${authResolveRes.status}`
    );

    // 5B. Direct store metrics assertion as well
    const unitBiz = `unit_resolve_${suffix}`;
    const uConv = createOrResumeSandboxWidgetConversation({
      businessId: unitBiz,
      widgetId: `nw_test_r_${suffix}`,
      visitorKey: 'wv_r_1',
    });
    takeoverSandboxWidgetConversation(unitBiz, uConv.id);
    resolveSandboxWidgetConversation(unitBiz, uConv.id);
    const uMetrics = getSandboxWidgetAggregateMetrics(unitBiz);
    assert.equal(uMetrics.conversationsResolved, 1);
    assert.equal(uMetrics.humanHandovers, 1);

    return 'Takeover -> Resolve (status=resolved, mode=closed) -> Bloqueio 409 -> Indicadores (resolved=1, handovers=1, qualifiedLeads=1) validados.';
  });

  const failed = results.filter((r) => !r.passed);
  console.log(`\nResumo Fase 8: ${results.length - failed.length}/${results.length} testes aprovados.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Erro fatal nos testes da Fase 8:', err);
  process.exit(1);
});
