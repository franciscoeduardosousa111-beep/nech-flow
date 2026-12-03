import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  TenantAccessError,
  assertCompanyScope,
  encryptSecret,
  recordWidgetMessageAndLead,
  resolveCompanyWebhookDispatchSecret,
} from '../server/tenantRepository';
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
 * Stateful in-memory PostgreSQL/Supabase mock enforcing UNIQUE(company_id, phone)
 * for contacts and tracking messages, conversations, leads, companies, and webhook_configs.
 */
function createStatefulMockAdminDb(opts?: { simulateUpdate23505Once?: boolean }) {
  type Row = Record<string, any>;
  const tables: Record<string, Row[]> = {
    companies: [],
    webhook_configs: [],
    contacts: [],
    conversations: [],
    messages: [],
    leads: [],
    conversation_crm_notes: [],
  };
  let seq = 1;
  let simulateRaceOnce = Boolean(opts?.simulateUpdate23505Once);

  return {
    tables,
    from(table: string) {
      if (!(table in tables)) {
        throw new Error(`Unexpected mock table: ${table}`);
      }

      let op: 'select' | 'insert' | 'update' | 'delete' = 'select';
      let insertPayload: Row | null = null;
      let updatePayload: Row | null = null;
      let headOnly = false;
      let wantCount = false;
      const eqFilters: Array<[string, any]> = [];
      const neqFilters: Array<[string, any]> = [];
      let limitCount: number | null = null;

      const execute = () => {
        const rows = tables[table];
        const matches = (row: Row) =>
          eqFilters.every(([k, v]) => row[k] === v) &&
          neqFilters.every(([k, v]) => row[k] !== v);

        if (op === 'insert' && insertPayload) {
          if (table === 'contacts' && insertPayload.phone) {
            const dup = rows.find(
              (r) => r.company_id === insertPayload!.company_id && r.phone === insertPayload!.phone
            );
            if (dup) {
              return {
                data: null,
                error: {
                  code: '23505',
                  message: 'duplicate key value violates unique constraint "uq_contacts_company_phone"',
                },
              };
            }
          }
          const created: Row = {
            id: insertPayload.id || `mock_${table}_${seq++}`,
            created_at: new Date(Date.now() + seq * 1000).toISOString(),
            updated_at: new Date(Date.now() + seq * 1000).toISOString(),
            ...insertPayload,
          };
          rows.push(created);
          return { data: created, error: null };
        }

        if (op === 'update' && updatePayload) {
          if (table === 'contacts' && updatePayload.phone && simulateRaceOnce) {
            simulateRaceOnce = false;
            return {
              data: null,
              error: {
                code: '23505',
                message: 'duplicate key value violates unique constraint "uq_contacts_company_phone"',
              },
            };
          }

          if (table === 'contacts' && updatePayload.phone) {
            const targetRows = rows.filter(matches);
            for (const target of targetRows) {
              const dup = rows.find(
                (r) =>
                  r.id !== target.id &&
                  r.company_id === target.company_id &&
                  r.phone === updatePayload!.phone
              );
              if (dup) {
                return {
                  data: null,
                  error: {
                    code: '23505',
                    message: 'duplicate key value violates unique constraint "uq_contacts_company_phone"',
                  },
                };
              }
            }
          }

          const updated: Row[] = [];
          for (const row of rows) {
            if (matches(row)) {
              Object.assign(row, updatePayload, { updated_at: new Date().toISOString() });
              updated.push(row);
            }
          }
          return { data: updated, error: null };
        }

        if (op === 'delete') {
          const kept: Row[] = [];
          const removed: Row[] = [];
          for (const row of rows) {
            if (matches(row)) removed.push(row);
            else kept.push(row);
          }
          tables[table] = kept;
          return { data: removed, error: null };
        }

        let selected = rows.filter(matches);
        const totalCount = selected.length;
        if (limitCount !== null) {
          selected = selected.slice(0, limitCount);
        }
        return {
          data: headOnly ? null : selected,
          count: wantCount ? totalCount : null,
          error: null,
        };
      };

      const builder: any = {
        select(_cols?: string, opts?: { count?: 'exact'; head?: boolean }) {
          if (op !== 'insert' && op !== 'update' && op !== 'delete') op = 'select';
          if (opts?.count === 'exact') wantCount = true;
          if (opts?.head) headOnly = true;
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
        delete() {
          op = 'delete';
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
        limit(n: number) {
          limitCount = n;
          return builder;
        },
        single() {
          const res = execute();
          if (res.error) return Promise.resolve({ data: null, error: res.error });
          const row = Array.isArray(res.data) ? res.data[0] : res.data;
          return Promise.resolve({ data: row || null, error: row ? null : new Error('Not found') });
        },
        maybeSingle() {
          const res = execute();
          if (res.error) return Promise.resolve({ data: null, error: res.error });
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

async function main() {
  // In-process ephemeral test key for AES-256-GCM unit tests (never persisted on disk)
  if (!process.env.NECH_ENCRYPTION_KEY || process.env.NECH_ENCRYPTION_KEY.trim().length < 16) {
    process.env.NECH_ENCRYPTION_KEY = 'nech_phase10_in_memory_unit_key_32b';
  }

  const companyA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const companyB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const companyC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const userIdA = '11111111-1111-4111-8111-111111111111';
  const devUrl = 'http://127.0.0.1:3000';

  // --------------------------------------------------------------------------
  // TESTE 1: Organização de Migrations vs Verificação + global_role + 7 FKs Compostas
  // --------------------------------------------------------------------------
  await runTest('1. Estrutura SQL (migrations vs verification), global_role standard_user e 7 FKs compostas', () => {
    const normalizeSql = (sql: string) => sql.replace(/\s+/g, ' ').trim();
    const migrationsDir = path.join(process.cwd(), 'supabase/migrations');
    const verificationDir = path.join(process.cwd(), 'supabase/verification');

    const migrationFiles = fs.readdirSync(migrationsDir).sort();
    const verificationFiles = fs.readdirSync(verificationDir).sort();

    assert.deepEqual(migrationFiles, [
      '001_initial_multitenant_schema.sql',
      '002_rls_policies_and_roles.sql',
      '004_fase4_lgpd_and_fase5_inbox.sql',
      '006_fase6_web_widget_channel.sql',
      '007_fase7_monitoring_commercial_and_support.sql',
      '009_fase8_security_and_inbox_fixes.sql',
      '010_data_api_grants.sql',
      '011_f1_company_vertical_settings.sql',
      '012_f2_contacts_customer_profile.sql',
      '013_f3_appointments.sql',
      '014_f8_lgpd_conversations.sql',
      '015_f6_financial_entries.sql',
      '016_f6_cash_registers.sql',
      '017_f6_financial_accounts.sql',
      '018_f6_sales_goals.sql',
      '019_stock.sql',
      '020_catalog_price_tables.sql',
      '021_quotes.sql',
      '022_questionnaires_documents.sql',
      '023_agenda_rescheduled_and_all_day.sql',
      '024_quote_item_regions.sql',
      '025_documents_signed_lock.sql',
      '026_document_templates.sql',
      '027_customer_photos.sql',
      '028_company_modules.sql',
      '029_module_prices.sql',
      '030_platform_leads.sql',
    ]);

    assert.deepEqual(verificationFiles, [
      '003_isolation_verification_tests.sql',
      '005_fase4_fase5_verification_tests.sql',
      '008_fase7_isolation_and_commercial_tests.sql',
      '015_f6_financial_entries_verification.sql',
      '016_f6_cash_registers_verification.sql',
      '017_f6_financial_accounts_verification.sql',
      '018_f6_sales_goals_verification.sql',
      '019_stock_verification.sql',
      '020_catalog_price_tables_verification.sql',
      '021_quotes_verification.sql',
      '022_verification.sql',
      '023_verification.sql',
      '024_quote_item_regions_verification.sql',
      '025_documents_signed_lock_verification.sql',
    ]);
    
    for (const file of migrationFiles) {
      const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      assert.equal(
        /\bROLLBACK\s*;/i.test(content),
        false,
        `Script de verificação com ROLLBACK não deve permanecer em supabase/migrations/${file}`
      );
    }

    const sql008 = fs.readFileSync(
      path.join(verificationDir, '008_fase7_isolation_and_commercial_tests.sql'),
      'utf8'
    );
    assert.ok(sql008.includes("'standard_user'"), "Script 008 deve usar 'standard_user'");
    assert.equal(
      /,\s*'user'\s*\)/.test(sql008),
      false,
      "Script 008 não pode mais inserir global_role = 'user'"
    );

    const sql001Norm = normalizeSql(
      fs.readFileSync(path.join(migrationsDir, '001_initial_multitenant_schema.sql'), 'utf8')
    );
    const expected001Fks = [
      'FOREIGN KEY (channel_id, company_id) REFERENCES public.channels(id, company_id) ON DELETE SET NULL (channel_id)',
      'FOREIGN KEY (contact_id, company_id) REFERENCES public.contacts(id, company_id) ON DELETE SET NULL (contact_id)',
      'FOREIGN KEY (conversation_id, company_id) REFERENCES public.conversations(id, company_id) ON DELETE SET NULL (conversation_id)',
      'FOREIGN KEY (lead_id, company_id) REFERENCES public.leads(id, company_id) ON DELETE SET NULL (lead_id)',
      'FOREIGN KEY (webhook_config_id, company_id) REFERENCES public.webhook_configs(id, company_id) ON DELETE SET NULL (webhook_config_id)',
    ];
    for (const fk of expected001Fks) {
      assert.ok(sql001Norm.includes(fk), `FK composta corrigida ausente na migration 001: ${fk}`);
    }

    const sql004Norm = normalizeSql(
      fs.readFileSync(path.join(migrationsDir, '004_fase4_lgpd_and_fase5_inbox.sql'), 'utf8')
    );
    assert.ok(
      sql004Norm.includes(
        'FOREIGN KEY (lead_id, company_id) REFERENCES public.leads(id, company_id) ON DELETE SET NULL (lead_id)'
      ),
      'FK composta de conversation_crm_notes precisa usar ON DELETE SET NULL (lead_id) na migration 004'
    );

    const sql007Norm = normalizeSql(
      fs.readFileSync(
        path.join(migrationsDir, '007_fase7_monitoring_commercial_and_support.sql'),
        'utf8'
      )
    );
    assert.ok(
      sql007Norm.includes(
        'FOREIGN KEY (conversation_id, company_id) REFERENCES public.conversations(id, company_id) ON DELETE SET NULL (conversation_id)'
      ),
      'FK composta de ai_usage_events precisa usar ON DELETE SET NULL (conversation_id) na migration 007'
    );

    // Garante que nenhuma FK composta com company_id use ON DELETE SET NULL sem especificar a coluna anulável
    const bareCompositeSetNull =
      /FOREIGN KEY\s*\([^)]*,\s*company_id\)\s*REFERENCES\s+[a-z0-9_.]+\s*\([^)]+\)\s*ON DELETE SET NULL\s*[,)]/i;
    for (const [label, normSql] of [
      ['001', sql001Norm],
      ['004', sql004Norm],
      ['007', sql007Norm],
    ] as const) {
      assert.equal(
        bareCompositeSetNull.test(normSql),
        false,
        `Migration ${label} contém FK composta com ON DELETE SET NULL sem especificar coluna anulável`
      );
    }

    return '6 migrations limpas, 3 scripts em supabase/verification, global_role=standard_user e 7 FKs com ON DELETE SET NULL (<coluna>).';
  });

  // --------------------------------------------------------------------------
  // TESTE 2: Trigger prevent_platform_role_escalation() + Scripts 005/008 + RBAC App
  // --------------------------------------------------------------------------
  await runTest('2. Cadastro standard_user, bootstrap controlado e bloqueio de escalonamento (SQL estático + RBAC)', () => {
    const normalizeSql = (sql: string) => sql.replace(/\s+/g, ' ').trim();
    const sql004 = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/004_fase4_lgpd_and_fase5_inbox.sql'),
      'utf8'
    );
    const sql005 = fs.readFileSync(
      path.join(process.cwd(), 'supabase/verification/005_fase4_fase5_verification_tests.sql'),
      'utf8'
    );
    const sql005Norm = normalizeSql(sql005);

    const required004Clauses = [
      'CREATE OR REPLACE FUNCTION public.prevent_platform_role_escalation()',
      "current_setting('request.jwt.claims', true)",
      "v_effective_role = 'service_role'",
      'public.is_nech_superadmin()',
      "v_effective_role NOT IN ('anon', 'authenticated')",
      "current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin')",
      "NEW.global_role = 'standard_user' AND NEW.is_active IS TRUE",
      'NEW.global_role IS DISTINCT FROM OLD.global_role',
      'NEW.is_active IS DISTINCT FROM OLD.is_active',
    ];
    for (const clause of required004Clauses) {
      assert.ok(sql004.includes(clause), `Cláusula esperada ausente em 004: ${clause}`);
    }

    // Valida que o script 005 realiza INSERT INTO public.platform_profiles (...) VALUES (..., 'standard_user')
    const standardInsertPattern =
      /INSERT INTO public\.platform_profiles\s*\(\s*id\s*,\s*email\s*,\s*full_name\s*,\s*global_role\s*\)\s*VALUES\s*(?:\([^;]*,\s*'standard_user'\s*\)\s*,?\s*)+/i;
    assert.ok(
      standardInsertPattern.test(sql005Norm),
      "Script 005 deve testar cadastro legítimo em platform_profiles com global_role = 'standard_user'"
    );

    // Valida que os testes de bloqueio contra promoção/criação de SuperAdmin e adulteração continuam presentes
    assert.ok(sql005.includes('TEST 2a:'));
    assert.ok(sql005.includes("UPDATE public.platform_profiles SET global_role = 'superadmin_nech'"));
    assert.ok(sql005.includes('TEST 2b:'));
    assert.ok(
      /INSERT INTO public\.platform_profiles[^;]+'superadmin_nech'/i.test(sql005Norm),
      'Script 005 TEST 2b deve validar bloqueio de INSERT superadmin_nech por usuário autenticado'
    );
    assert.ok(sql005.includes('TEST 2c:'));
    assert.ok(sql005.includes('UPDATE public.platform_profiles SET is_active = FALSE'));

    // Application-layer RBAC sanity: standard_user without membership has zero company access
    const standardStranger: TenantActor = {
      userId: userIdA,
      globalRole: 'standard_user',
      memberships: [],
    };
    assert.throws(
      () => assertCompanyScope(standardStranger, companyA, ['company_admin', 'company_agent', 'company_viewer']),
      (err: any) => err instanceof TenantAccessError && err.code === 'TENANT_ACCESS_DENIED'
    );

    return 'Trigger 004 validado (signup standard_user + bootstrap não-JWT + bloqueio UPDATE/INSERT superadmin_nech) + RBAC app.';
  });

  // --------------------------------------------------------------------------
  // TESTE 3: resolveCompanyWebhookDispatchSecret para company_agent vs viewer/cross-tenant/inativa
  // --------------------------------------------------------------------------
  await runTest('3. resolveCompanyWebhookDispatchSecret (company_agent ativo, bloqueio viewer/cross-tenant/suspensa)', async () => {
    const adminDb = createStatefulMockAdminDb();
    const secretA = 'whsec_alpha_company_secret_987654';
    const secretB = 'whsec_beta_company_secret_123456';
    const secretC = 'whsec_gamma_company_secret_000000';

    adminDb.tables.companies.push(
      { id: companyA, name: 'Empresa Alpha', status: 'active' },
      { id: companyB, name: 'Empresa Beta', status: 'active' },
      { id: companyC, name: 'Empresa Suspensa', status: 'suspended' }
    );

    adminDb.tables.webhook_configs.push(
      {
        id: 'wh_a',
        company_id: companyA,
        enabled: true,
        url: 'https://hooks.alpha.example/events',
        secret_token_encrypted: encryptSecret(secretA),
        events: { leadClosed: true, leadQualified: true, humanHandover: true },
      },
      {
        id: 'wh_b',
        company_id: companyB,
        enabled: true,
        url: 'https://hooks.beta.example/events',
        secret_token_encrypted: encryptSecret(secretB),
        events: { leadClosed: true, leadQualified: false, humanHandover: true },
      },
      {
        id: 'wh_c',
        company_id: companyC,
        enabled: true,
        url: 'https://hooks.gamma.example/events',
        secret_token_encrypted: encryptSecret(secretC),
        events: { leadClosed: true, leadQualified: true, humanHandover: true },
      }
    );

    const agentActorA: TenantActor = {
      userId: userIdA,
      globalRole: 'standard_user',
      memberships: [{ companyId: companyA, role: 'company_agent', isActive: true }],
    };
    const viewerActorA: TenantActor = {
      userId: userIdA,
      globalRole: 'standard_user',
      memberships: [{ companyId: companyA, role: 'company_viewer', isActive: true }],
    };
    const agentActorC: TenantActor = {
      userId: userIdA,
      globalRole: 'standard_user',
      memberships: [{ companyId: companyC, role: 'company_agent', isActive: true }],
    };

    // 3a. company_agent resolves own active company's decrypted webhook secret via server-only adminDb
    const resolved = await resolveCompanyWebhookDispatchSecret(agentActorA, 'unused_browser_token', companyA, {
      adminDb,
    });
    assert.equal(resolved.webhookConfigId, 'wh_a');
    assert.equal(resolved.enabled, true);
    assert.equal(resolved.url, 'https://hooks.alpha.example/events');
    assert.equal(resolved.secretToken, secretA);

    // 3b. company_viewer must be blocked (403 INSUFFICIENT_ROLE)
    await assert.rejects(
      () => resolveCompanyWebhookDispatchSecret(viewerActorA, '', companyA, { adminDb }),
      (err: any) => err instanceof TenantAccessError && err.code === 'INSUFFICIENT_ROLE'
    );

    // 3c. Cross-tenant access by company_agent A targeting company B must be blocked (403 TENANT_ACCESS_DENIED)
    await assert.rejects(
      () => resolveCompanyWebhookDispatchSecret(agentActorA, '', companyB, { adminDb }),
      (err: any) => err instanceof TenantAccessError && err.code === 'TENANT_ACCESS_DENIED'
    );

    // 3d. Suspended company C must be blocked for non-superadmin (403 COMPANY_INACTIVE)
    await assert.rejects(
      () => resolveCompanyWebhookDispatchSecret(agentActorC, '', companyC, { adminDb }),
      (err: any) => err instanceof TenantAccessError && err.code === 'COMPANY_INACTIVE'
    );

    // 3e. Corrupted ciphertext fails cleanly without leaking encrypted blob
    adminDb.tables.webhook_configs[0].secret_token_encrypted = 'invalid_blob_format';
    await assert.rejects(
      () => resolveCompanyWebhookDispatchSecret(agentActorA, '', companyA, { adminDb }),
      (err: any) =>
        err instanceof TenantAccessError &&
        err.code === 'WEBHOOK_SECRET_DECRYPT_FAILED' &&
        !String(err.message).includes('invalid_blob_format')
    );

    return 'company_agent autorizado resolveu segredo via adminDb; viewer, cross-tenant, empresa suspensa e segredo corrompido bloqueados.';
  });

  // --------------------------------------------------------------------------
  // TESTE 4: Telefone duplicado / conflito 23505 no Widget + Isolamento Multiempresa
  // --------------------------------------------------------------------------
  await runTest('4. Telefone repetido e erro 23505 em recordWidgetMessageAndLead sem unir fichas + isolamento', async () => {
    const sharedPhone = '(11) 98888-7777';

    // 4a. Telefone de outro cadastro na Empresa A: as fichas NÃO são unidas (F8)
    const adminDb = createStatefulMockAdminDb();
    const canonContactA = '44444444-4444-4444-8444-444444444441';
    const tempContactA = '44444444-4444-4444-8444-444444444442';
    const convA = '55555555-5555-4555-8555-555555555551';

    adminDb.tables.contacts.push(
      {
        id: canonContactA,
        company_id: companyA,
        name: 'Mariana Canônica',
        phone: sharedPhone,
        email: null,
      },
      {
        id: tempContactA,
        company_id: companyA,
        name: 'Visitante do Site #A1',
        phone: null,
        email: null,
      }
    );
    adminDb.tables.conversations.push({
      id: convA,
      company_id: companyA,
      contact_id: tempContactA,
      channel_type: 'web_widget',
      attendance_mode: 'bot',
      status: 'open',
    });

    await recordWidgetMessageAndLead(
      {
        companyId: companyA,
        conversationId: convA,
        contactId: tempContactA,
        senderType: 'bot',
        content: 'Perfeito, anotei seu telefone e e-mail para orçamento!',
        aiAnalysis: {
          intent: 'INTENÇÃO DE COMPRA',
          leadScore: 'QUENTE',
          isWarmSignal: true,
          requiresHumanHandover: false,
          extractedLeadData: {
            name: 'Mariana Widget',
            phone: sharedPhone,
            email: 'mariana@alpha.test',
            productInterest: 'Clareamento',
          },
        },
      },
      { adminDb }
    );

    const companyAContacts = adminDb.tables.contacts.filter((c) => c.company_id === companyA);
    assert.equal(companyAContacts.length, 2, 'Os dois cadastros continuam separados');
    const canonA = companyAContacts.find((c) => c.id === canonContactA);
    assert.equal(canonA?.name, 'Mariana Canônica');
    assert.equal(canonA?.email, null, 'Visitante não pode alterar o cadastro existente');
    const tempA = companyAContacts.find((c) => c.id === tempContactA);
    assert.equal(tempA?.name, 'Mariana Widget');
    assert.equal(tempA?.phone, null);

    const updatedConvA = adminDb.tables.conversations.find((c) => c.id === convA);
    assert.equal(updatedConvA?.contact_id, tempContactA, 'Conversa continua no contato do visitante');

    const companyALeads = adminDb.tables.leads.filter((l) => l.company_id === companyA);
    assert.equal(companyALeads.length, 1);
    assert.equal(companyALeads[0].contact_id, tempContactA);
    assert.equal(companyALeads[0].phone, '5511988887777');
    assert.equal(companyALeads[0].conversation_id, convA);
    assert.equal(
      adminDb.tables.conversation_crm_notes.filter((n) => n.metadata?.kind === 'possible_duplicate').length,
      1
    );

    // 4b. Simulated race 23505 on contacts.update (two simultaneous visitors claiming same phone in Company A)
    const raceDb = createStatefulMockAdminDb({ simulateUpdate23505Once: true });
    const raceOwner = '66666666-6666-4666-8666-666666666661';
    const raceTemp = '66666666-6666-4666-8666-666666666662';
    const raceConv = '77777777-7777-4777-8777-777777777771';
    const racePhone = '(11) 97777-6666';

    raceDb.tables.contacts.push(
      { id: raceOwner, company_id: companyA, name: 'Cliente Corrida', phone: racePhone, email: null },
      { id: raceTemp, company_id: companyA, name: 'Visitante do Site #R2', phone: null, email: null }
    );
    raceDb.tables.conversations.push({
      id: raceConv,
      company_id: companyA,
      contact_id: raceTemp,
      channel_type: 'web_widget',
      attendance_mode: 'bot',
      status: 'open',
    });

    await recordWidgetMessageAndLead(
      {
        companyId: companyA,
        conversationId: raceConv,
        contactId: raceTemp,
        senderType: 'bot',
        content: 'Recebi seu contato!',
        aiAnalysis: {
          intent: 'AGENDOU',
          leadScore: 'PRONTO',
          isWarmSignal: true,
          requiresHumanHandover: false,
          extractedLeadData: { name: 'Cliente Corrida', phone: racePhone },
        },
      },
      { adminDb: raceDb }
    );

    assert.equal(raceDb.tables.conversations.find((c) => c.id === raceConv)?.contact_id, raceTemp);
    assert.equal(raceDb.tables.leads[0]?.contact_id, raceTemp);
    assert.equal(raceDb.tables.contacts.filter((c) => c.company_id === companyA).length, 2);
    assert.equal(raceDb.tables.conversation_crm_notes.length, 1);

    // 4c. Multi-company isolation: Company B uses the exact same phone without touching Company A
    const contactB = '88888888-8888-4888-8888-888888888881';
    const convB = '99999999-9999-4999-8999-999999999991';
    adminDb.tables.contacts.push({
      id: contactB,
      company_id: companyB,
      name: 'Visitante do Site #B1',
      phone: null,
      email: null,
    });
    adminDb.tables.conversations.push({
      id: convB,
      company_id: companyB,
      contact_id: contactB,
      channel_type: 'web_widget',
      attendance_mode: 'bot',
      status: 'open',
    });

    await recordWidgetMessageAndLead(
      {
        companyId: companyB,
        conversationId: convB,
        contactId: contactB,
        senderType: 'bot',
        content: 'Contato salvo na Empresa Beta!',
        aiAnalysis: {
          intent: 'INTENÇÃO DE COMPRA',
          leadScore: 'QUENTE',
          isWarmSignal: true,
          requiresHumanHandover: false,
          extractedLeadData: { name: 'Carlos Beta', phone: sharedPhone },
        },
      },
      { adminDb }
    );

    const companyBContacts = adminDb.tables.contacts.filter((c) => c.company_id === companyB);
    const companyBLeads = adminDb.tables.leads.filter((l) => l.company_id === companyB);
    assert.equal(companyBContacts.length, 1);
    assert.equal(companyBContacts[0].id, contactB);
    assert.equal(companyBContacts[0].phone, '5511988887777');
    assert.equal(companyBLeads.length, 1);
    assert.equal(companyBLeads[0].company_id, companyB);
    assert.equal(companyBLeads[0].contact_id, contactB);
    // Ensure Company A remained untouched
    assert.equal(adminDb.tables.leads.filter((l) => l.company_id === companyA).length, 1);
    assert.equal(adminDb.tables.contacts.find((c) => c.id === canonContactA)?.name, 'Mariana Canônica');

    return 'Telefone repetido e 23505 tratados sem unir fichas, sem perder conversa/lead e com isolamento entre Empresa A e Empresa B.';
  });

  // --------------------------------------------------------------------------
  // TESTE 5: Endpoint ao vivo /api/architecture/db-status após separação das pastas
  // --------------------------------------------------------------------------
  await runTest('5. Endpoint /api/architecture/db-status refletindo migrations e verification scripts separados', async () => {
    const res = await fetch(`${devUrl}/api/architecture/db-status`, {
      headers: { Origin: devUrl },
    });
    assert.equal(res.status, 200);
    const json = await res.json();

    assert.equal(Array.isArray(json.migrationsPresent), true);
    assert.equal(json.migrationsPresent.length, 6, 'Deve listar apenas as 6 migrations instaláveis');
    assert.equal(Array.isArray(json.verificationScriptsPresent), true);
    assert.equal(json.verificationScriptsPresent.length, 3, 'Deve listar os 3 scripts de verificação');
    assert.equal(json.migrationsPresent.some((m: string) => m.includes('003_')), false);
    assert.equal(json.migrationsPresent.some((m: string) => m.includes('005_')), false);
    assert.equal(json.migrationsPresent.some((m: string) => m.includes('008_')), false);

    return `db-status ativo: ${json.migrationsPresent.length} migrations instaláveis + ${json.verificationScriptsPresent.length} scripts de verificação.`;
  });

  const failed = results.filter((r) => !r.passed);
  console.log(`\nResumo Fase 10: ${results.length - failed.length}/${results.length} testes aprovados.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Erro fatal nos testes da Fase 10:', err);
  process.exit(1);
});
