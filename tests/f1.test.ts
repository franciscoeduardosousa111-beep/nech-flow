import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COMPANY_SETTINGS_EDITABLE_FIELDS,
  COMPANY_VERTICALS,
  isValidIanaTimezone,
  normalizeTimeValue,
  validateCompanySettingsPatch,
} from '../server/companySettings';
import {
  TenantAccessError,
  assertCompanyScope,
  getCompanySettings,
  updateCompanySettings,
} from '../server/tenantRepository';
import { TenantActor } from '../src/types';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.
// Todo caminho que chegaria ao banco é barrado antes pelo guarda de escopo.

const COMPANY_A = '11111111-1111-4111-8111-111111111111';
const COMPANY_B = '22222222-2222-4222-8222-222222222222';

function actor(role: 'company_admin' | 'company_agent' | 'company_viewer', companyId = COMPANY_A): TenantActor {
  return {
    userId: '33333333-3333-4333-8333-333333333333',
    globalRole: 'standard_user',
    memberships: [{ companyId, role, isActive: true }],
  };
}

const superadmin: TenantActor = {
  userId: '44444444-4444-4444-8444-444444444444',
  globalRole: 'superadmin_nech',
  memberships: [],
};

let failures = 0;
async function runTest(name: string, fn: () => Promise<string> | string) {
  try {
    const details = await fn();
    console.log(`✅ [PASS] ${name} — ${details}`);
  } catch (err: any) {
    failures += 1;
    console.error(`❌ [FAIL] ${name} — ${err?.message || err}`);
  }
}

async function expectTenantError(fn: () => unknown, status: number) {
  try {
    await fn();
  } catch (err: any) {
    assert.ok(err instanceof TenantAccessError, `esperava TenantAccessError, veio ${err?.message}`);
    assert.equal(err.statusCode, status, `esperava ${status}, veio ${err.statusCode} (${err.code})`);
    return;
  }
  assert.fail(`esperava erro ${status}, mas não houve erro`);
}

function read(rel: string) {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

async function main() {
  await runTest('1. Valida e normaliza um PATCH correto', () => {
    const r = validateCompanySettingsPatch({
      name: '  Clínica   Sorriso ',
      vertical: 'odontologia',
      display_name: 'Sorriso',
      document: '12.345.678/0001-90',
      responsible_name: 'Dra. Ana',
      opening_time: '08:00',
      closing_time: '18:30',
      timezone: 'America/Sao_Paulo',
    });
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.update.name, 'Clínica Sorriso');
      assert.equal(r.update.vertical, 'odontologia');
      assert.equal(r.update.document, '12.345.678/0001-90');
    }
    return 'campos aceitos e espaços normalizados';
  });

  await runTest('2. Rejeita vertical inválida, vertical não-texto e as 10 válidas passam', () => {
    for (const bad of ['imobiliaria', '', 'ODONTOLOGIA', 5, null, {}]) {
      const r = validateCompanySettingsPatch({ vertical: bad });
      assert.equal(r.ok, false, `deveria rejeitar ${JSON.stringify(bad)}`);
    }
    for (const v of COMPANY_VERTICALS) {
      assert.equal(validateCompanySettingsPatch({ vertical: v }).ok, true, v);
    }
    assert.equal(COMPANY_VERTICALS.length, 10);
    return '10 chaves válidas; valores fora da lista rejeitados';
  });

  await runTest('3. Horário invertido, igual ou fora do formato é rejeitado', () => {
    const inverted = validateCompanySettingsPatch({ opening_time: '18:00', closing_time: '08:00' });
    assert.equal(inverted.ok, false);
    if (!inverted.ok) assert.equal(inverted.code, 'INVALID_BUSINESS_HOURS');
    assert.equal(validateCompanySettingsPatch({ opening_time: '09:00', closing_time: '09:00' }).ok, false);
    for (const bad of ['8:00', '24:00', '12:60', 'abc', 900, '08:00:00']) {
      assert.equal(validateCompanySettingsPatch({ opening_time: bad }).ok, false, String(bad));
    }
    return 'ordem e formato HH:MM conferidos';
  });

  await runTest('4. Mudar só um horário compara com o que já está gravado', () => {
    const current = { opening_time: '08:00:00', closing_time: '12:00:00' };
    assert.equal(validateCompanySettingsPatch({ closing_time: '07:00' }, current).ok, false);
    assert.equal(validateCompanySettingsPatch({ opening_time: '13:00' }, current).ok, false);
    assert.equal(validateCompanySettingsPatch({ closing_time: '19:00' }, current).ok, true);
    assert.equal(validateCompanySettingsPatch({ opening_time: null }, current).ok, true);
    assert.equal(normalizeTimeValue('08:00:00'), '08:00');
    assert.equal(normalizeTimeValue(null), null);
    return 'TIME do Postgres (HH:MM:SS) tratado';
  });

  await runTest('5. Fuso horário IANA', () => {
    assert.equal(isValidIanaTimezone('America/Sao_Paulo'), true);
    assert.equal(isValidIanaTimezone('America/Fortaleza'), true);
    assert.equal(isValidIanaTimezone('Marte/Olympus'), false);
    assert.equal(isValidIanaTimezone(''), false);
    assert.equal(validateCompanySettingsPatch({ timezone: 'Nada/Nada' }).ok, false);
    return 'fuso válido aceito, inválido rejeitado';
  });

  await runTest('6. company_id/id no corpo e campos desconhecidos são rejeitados', () => {
    for (const body of [
      { company_id: COMPANY_B, name: 'Outra' },
      { companyId: COMPANY_B },
      { id: COMPANY_B },
      { plan_tier: 'enterprise' },
      { status: 'active' },
      { monthly_ai_requests_limit: 999999 },
      { slug: 'novo' },
    ]) {
      const r = validateCompanySettingsPatch(body);
      assert.equal(r.ok, false, JSON.stringify(body));
      if (!r.ok) assert.equal(r.code, 'UNKNOWN_FIELD');
    }
    assert.deepEqual([...COMPANY_SETTINGS_EDITABLE_FIELDS].sort(), [
      'closing_time',
      'display_name',
      'document',
      'name',
      'opening_time',
      'responsible_name',
      'timezone',
      'vertical',
    ]);
    return 'campos comerciais e identificadores fora da lista de edição';
  });

  await runTest('7. Textos: HTML, tamanho, vazio e tipo', () => {
    assert.equal(validateCompanySettingsPatch({ name: '<b>x</b>' }).ok, false);
    assert.equal(validateCompanySettingsPatch({ name: 'a' }).ok, false);
    assert.equal(validateCompanySettingsPatch({ name: 'x'.repeat(121) }).ok, false);
    assert.equal(validateCompanySettingsPatch({ name: 123 }).ok, false);
    assert.equal(validateCompanySettingsPatch({ display_name: 'a<script>' }).ok, false);
    assert.equal(validateCompanySettingsPatch({ document: '123 <x>' }).ok, false);
    assert.equal(validateCompanySettingsPatch({ document: '1'.repeat(33) }).ok, false);
    const cleared = validateCompanySettingsPatch({ display_name: '  ', document: null, responsible_name: '' });
    assert.equal(cleared.ok, true);
    if (cleared.ok) {
      assert.equal(cleared.update.display_name, null);
      assert.equal(cleared.update.document, null);
      assert.equal(cleared.update.responsible_name, null);
    }
    return 'HTML, limites e limpeza de campos opcionais';
  });

  await runTest('8. Corpo vazio ou que não é objeto é rejeitado', () => {
    for (const bad of [undefined, null, 'x', 5, [], {}]) {
      assert.equal(validateCompanySettingsPatch(bad).ok, false);
    }
    return 'sem corpo, array, texto e objeto vazio rejeitados';
  });

  await runTest('9. PATCH: viewer e agent recebem 403; admin de OUTRA empresa 403; sem login 401', async () => {
    const body = { name: 'Nova' };
    await expectTenantError(() => updateCompanySettings(actor('company_viewer'), 't', COMPANY_A, body), 403);
    await expectTenantError(() => updateCompanySettings(actor('company_agent'), 't', COMPANY_A, body), 403);
    await expectTenantError(() => updateCompanySettings(actor('company_admin', COMPANY_B), 't', COMPANY_A, body), 403);
    await expectTenantError(() => updateCompanySettings(null as any, 't', COMPANY_A, body), 401);
    await expectTenantError(() => updateCompanySettings(actor('company_admin'), 't', 'nao-e-uuid', body), 400);
    return 'bloqueios acontecem antes de qualquer acesso ao banco';
  });

  await runTest('10. GET: sem login 401 e membro de outra empresa 403', async () => {
    await expectTenantError(() => getCompanySettings(null as any, 't', COMPANY_A), 401);
    await expectTenantError(() => getCompanySettings(actor('company_viewer', COMPANY_B), 't', COMPANY_A), 403);
    return 'leitura isolada por empresa';
  });

  await runTest('11. Escopo: admin e superadmin passam; viewer/agent não passam como admin', () => {
    assert.equal(assertCompanyScope(actor('company_admin'), COMPANY_A, ['company_admin']).role, 'company_admin');
    assert.equal(assertCompanyScope(superadmin, COMPANY_A, ['company_admin']).role, 'superadmin_nech');
    assert.throws(() => assertCompanyScope(actor('company_viewer'), COMPANY_A, ['company_admin']));
    assert.throws(() => assertCompanyScope(actor('company_agent'), COMPANY_A, ['company_admin']));
    const inactive: TenantActor = {
      ...actor('company_admin'),
      memberships: [{ companyId: COMPANY_A, role: 'company_admin', isActive: false }],
    };
    assert.throws(() => assertCompanyScope(inactive, COMPANY_A, ['company_admin']));
    return 'superadmin passa; membro inativo não';
  });

  await runTest('12. Migração 011: CHECK das 10 verticais, idempotência, backfill, sem RLS nova', () => {
    const sql = read('supabase/migrations/011_f1_company_vertical_settings.sql');
    assert.ok(/companies_vertical_check/.test(sql));
    for (const v of COMPANY_VERTICALS) {
      assert.ok(sql.includes(`'${v}'`), `vertical ${v} ausente na migração`);
    }
    assert.ok(/ADD COLUMN IF NOT EXISTS display_name/i.test(sql));
    assert.ok(/ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'America\/Sao_Paulo'/i.test(sql));
    assert.ok(/UPDATE\s+public\.companies/i.test(sql), 'backfill ausente');
    assert.ok(/opening_time < closing_time/i.test(sql));
    assert.equal(/CREATE\s+POLICY/i.test(sql), false, 'não deve criar política RLS nova');
    assert.equal(/DROP\s+(TABLE|COLUMN)/i.test(sql), false, 'não deve apagar nada');
    assert.equal(/\bROLLBACK\s*;/i.test(sql), false);
    return 'estrutura da migração conferida por leitura do arquivo';
  });

  await runTest('13. Rotas: PATCH com limitador e login; GET com login; sem VITE_ novo', () => {
    const server = read('server.ts');
    assert.ok(
      /app\.patch\('\/api\/companies\/:companyId\/settings', sameOriginTestGuard, configRateLimiter, requireAuth/.test(server)
    );
    assert.ok(/app\.get\('\/api\/companies\/:companyId\/settings', sameOriginTestGuard, requireAuth/.test(server));
    for (const file of [
      'server/companySettings.ts',
      'supabase/migrations/011_f1_company_vertical_settings.sql',
    ]) {
      assert.equal(/VITE_/.test(read(file)), false, `${file} não pode conter VITE_`);
    }
    return 'rotas protegidas; nenhum VITE_ em arquivo novo';
  });

  await runTest('14. Leitura não expõe campos comerciais nem de outra empresa', () => {
    const repo = read('server/tenantRepository.ts');
    const m = repo.match(/const COMPANY_SETTINGS_COLUMNS =\s*'([^']+)'/);
    assert.ok(m, 'COMPANY_SETTINGS_COLUMNS não encontrado');
    const cols = m![1].split(',').map((c) => c.trim());
    for (const forbidden of ['plan_tier', 'status', 'subscription_status', 'trial_ends_at', 'created_by', 'slug']) {
      assert.equal(cols.includes(forbidden), false, `coluna ${forbidden} não deve sair em /settings`);
    }
    const start = repo.indexOf('export async function getCompanySettings(');
    const end = repo.indexOf('export async function updateCompanySettings(');
    assert.ok(start > 0 && end > start);
    assert.ok(/\.eq\('id', scope\.companyId\)/.test(repo.slice(start, end)), 'consulta deve filtrar por scope.companyId');
    return 'colunas explícitas e filtro por empresa';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes da F1 passaram.');
}

main();
