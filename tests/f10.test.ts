import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  TEAM_PATCH_FIELDS,
  TEAM_ROLES,
  TeamRuleError,
  assertTeamChangeAllowed,
  validateTeamPatch,
  type GuardInput,
} from '../server/team';
import { TenantAccessError, listCompanyTeam, updateCompanyMember } from '../server/tenantRepository';
import { TenantActor } from '../src/types';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.
// Todo caminho que chegaria ao banco é barrado antes (escopo ou validação).
// Todos os dados abaixo são inventados.

const COMPANY_A = '11111111-1111-4111-8111-111111111111';
const COMPANY_B = '22222222-2222-4222-8222-222222222222';
const MEMBER_ID = '44444444-4444-4444-8444-444444444444';
const ME = '33333333-3333-4333-8333-333333333333';
const OTHER = '55555555-5555-4555-8555-555555555555';

function actor(role: 'company_admin' | 'company_agent' | 'company_viewer', companyId = COMPANY_A): TenantActor {
  return { userId: ME, globalRole: 'standard_user', memberships: [{ companyId, role, isActive: true }] };
}

let failures = 0;
async function runTest(name: string, fn: () => Promise<string> | string) {
  try {
    const details = await fn();
    console.log(`✅ [PASS] ${name} — ${details}`);
  } catch (err: any) {
    failures++;
    console.error(`❌ [FAIL] ${name} — ${err?.message || err}`);
  }
}

function read(rel: string) {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

function expectRule(fn: () => void, status: number, code: string) {
  try {
    fn();
  } catch (err: any) {
    assert.ok(err instanceof TeamRuleError, `esperava TeamRuleError, veio ${err?.message}`);
    assert.equal(err.statusCode, status);
    assert.equal(err.code, code);
    return;
  }
  assert.fail(`esperava ${code}`);
}

async function expectTenantError(fn: () => Promise<unknown>, status: number, code: string) {
  try {
    await fn();
  } catch (err: any) {
    assert.ok(err instanceof TenantAccessError, `esperava TenantAccessError, veio ${err?.message}`);
    assert.equal(err.statusCode, status);
    assert.equal(err.code, code);
    return;
  }
  assert.fail(`esperava ${code}`);
}

const baseGuard = (over: Partial<GuardInput> = {}): GuardInput => ({
  actorUserId: ME,
  actorIsSuperadmin: false,
  target: { id: MEMBER_ID, user_id: OTHER, role: 'company_agent', is_active: true },
  patch: {},
  activeAdminCount: 2,
  activeMemberCount: 3,
  maxTeamMembers: 10,
  ...over,
});

async function main() {
  await runTest('1. PATCH: só papel e situação, com tipos exatos', () => {
    assert.deepEqual([...TEAM_PATCH_FIELDS], ['role', 'is_active']);
    assert.deepEqual(validateTeamPatch({ role: 'company_viewer' }), { role: 'company_viewer' });
    assert.deepEqual(validateTeamPatch({ is_active: false }), { is_active: false });
    assert.deepEqual(validateTeamPatch({ role: 'company_admin', is_active: true }), { role: 'company_admin', is_active: true });
    return 'aceita papel válido e booleano';
  });

  await runTest('2. PATCH: recusa campo extra, papel inválido, tipo errado e corpo vazio', () => {
    expectRule(() => validateTeamPatch({ user_id: OTHER }), 400, 'FIELD_NOT_ALLOWED');
    expectRule(() => validateTeamPatch({ company_id: COMPANY_B, role: 'company_agent' }), 400, 'FIELD_NOT_ALLOWED');
    expectRule(() => validateTeamPatch({ role: 'superadmin_nech' }), 400, 'INVALID_ROLE');
    expectRule(() => validateTeamPatch({ role: 5 }), 400, 'INVALID_ROLE');
    expectRule(() => validateTeamPatch({ is_active: 'false' }), 400, 'INVALID_ACTIVE');
    expectRule(() => validateTeamPatch({}), 400, 'EMPTY_PATCH');
    expectRule(() => validateTeamPatch(null), 400, 'INVALID_BODY');
    expectRule(() => validateTeamPatch([]), 400, 'INVALID_BODY');
    assert.deepEqual([...TEAM_ROLES], ['company_admin', 'company_agent', 'company_viewer']);
    return 'superadmin_nech, company_id e user_id não passam';
  });

  await runTest('3. Trava: ninguém rebaixa nem desativa a si mesmo', () => {
    const self = { id: MEMBER_ID, user_id: ME, role: 'company_admin' as const, is_active: true };
    expectRule(() => assertTeamChangeAllowed(baseGuard({ target: self, patch: { role: 'company_agent' } })), 403, 'SELF_CHANGE_BLOCKED');
    expectRule(() => assertTeamChangeAllowed(baseGuard({ target: self, patch: { is_active: false } })), 403, 'SELF_CHANGE_BLOCKED');
    // superadmin da Nech não é barrado por esta trava
    assertTeamChangeAllowed(baseGuard({ actorIsSuperadmin: true, target: self, patch: { role: 'company_agent' } }));
    return 'admin comum barrado; superadmin liberado';
  });

  await runTest('4. Trava: a empresa nunca fica sem administrador ativo', () => {
    const admin = { id: MEMBER_ID, user_id: OTHER, role: 'company_admin' as const, is_active: true };
    expectRule(() => assertTeamChangeAllowed(baseGuard({ target: admin, patch: { role: 'company_agent' }, activeAdminCount: 1 })), 409, 'LAST_ADMIN');
    expectRule(() => assertTeamChangeAllowed(baseGuard({ target: admin, patch: { is_active: false }, activeAdminCount: 1 })), 409, 'LAST_ADMIN');
    assertTeamChangeAllowed(baseGuard({ target: admin, patch: { role: 'company_agent' }, activeAdminCount: 2 }));
    // desativar um atendente não mexe na regra do último admin
    assertTeamChangeAllowed(baseGuard({ patch: { is_active: false }, activeAdminCount: 1 }));
    return 'último admin protegido; com 2 admins pode rebaixar';
  });

  await runTest('5. Trava: limite do plano só vale ao reativar', () => {
    const off = { id: MEMBER_ID, user_id: OTHER, role: 'company_agent' as const, is_active: false };
    expectRule(() => assertTeamChangeAllowed(baseGuard({ target: off, patch: { is_active: true }, activeMemberCount: 3, maxTeamMembers: 3 })), 409, 'TEAM_LIMIT_REACHED');
    assertTeamChangeAllowed(baseGuard({ target: off, patch: { is_active: true }, activeMemberCount: 2, maxTeamMembers: 3 }));
    assertTeamChangeAllowed(baseGuard({ target: off, patch: { is_active: true }, activeMemberCount: 50, maxTeamMembers: null }));
    // trocar papel de quem já está ativo não conta no limite
    assertTeamChangeAllowed(baseGuard({ patch: { role: 'company_viewer' }, activeMemberCount: 3, maxTeamMembers: 3 }));
    return 'bloqueia no limite; sem limite conhecido libera; troca de papel não conta';
  });

  await runTest('6. Alteração sem efeito real passa sem travas', () => {
    const self = { id: MEMBER_ID, user_id: ME, role: 'company_admin' as const, is_active: true };
    assertTeamChangeAllowed(baseGuard({ target: self, patch: { role: 'company_admin', is_active: true }, activeAdminCount: 1 }));
    return 'mesmo papel e mesma situação não disparam trava';
  });

  await runTest('7. Escopo: só administrador da própria empresa chega ao banco', async () => {
    await expectTenantError(() => listCompanyTeam(actor('company_agent'), 't', COMPANY_A), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => listCompanyTeam(actor('company_viewer'), 't', COMPANY_A), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => listCompanyTeam(actor('company_admin', COMPANY_B), 't', COMPANY_A), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => updateCompanyMember(actor('company_agent'), 't', COMPANY_A, MEMBER_ID, { role: 'company_admin' }), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => updateCompanyMember(actor('company_admin', COMPANY_B), 't', COMPANY_A, MEMBER_ID, { is_active: false }), 403, 'TENANT_ACCESS_DENIED');
    const inactive: TenantActor = { userId: ME, globalRole: 'standard_user', memberships: [{ companyId: COMPANY_A, role: 'company_admin', isActive: false }] };
    await expectTenantError(() => listCompanyTeam(inactive, 't', COMPANY_A), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => listCompanyTeam({ userId: '', globalRole: 'standard_user', memberships: [] }, 't', COMPANY_A), 401, 'UNAUTHENTICATED');
    return 'atendente, visualizador, outra empresa, membro inativo e sem login barrados';
  });

  await runTest('8. Identificadores inválidos barram antes do banco', async () => {
    await expectTenantError(() => updateCompanyMember(actor('company_admin'), 't', COMPANY_A, 'nao-e-uuid', { is_active: false }), 400, 'INVALID_UUID');
    await expectTenantError(() => listCompanyTeam(actor('company_admin'), 't', 'nao-e-uuid'), 400, 'INVALID_UUID');
    return 'uuid inválido vira 400';
  });

  await runTest('9. Rotas: autenticação, limitador no PATCH e nenhuma exclusão', () => {
    const src = read('server.ts');
    const get = src.match(/app\.get\('\/api\/companies\/:companyId\/team',[^\n]*/);
    const patch = src.match(/app\.patch\('\/api\/companies\/:companyId\/team\/:memberId',[^\n]*/);
    assert.ok(get && get[0].includes('requireAuth') && get[0].includes('sameOriginTestGuard'));
    assert.ok(patch && patch[0].includes('requireAuth') && patch[0].includes('configRateLimiter') && patch[0].includes('sameOriginTestGuard'));
    assert.equal(/app\.(delete|post|put)\('\/api\/companies\/:companyId\/team/.test(src), false);
    return 'GET e PATCH protegidos; sem POST, PUT nem DELETE na equipe';
  });

  await runTest('10. Código: consultas presas à empresa, sem dados pessoais em logs, sem exclusão', () => {
    const repo = read('server/tenantRepository.ts');
    const start = repo.indexOf('// F10: EQUIPE DA EMPRESA');
    const end = repo.indexOf('export async function deleteCompanyLead(');
    assert.ok(start > 0 && end > start);
    const block = repo.slice(start, end);
    assert.ok(block.includes(".eq('company_id', scope.companyId)"));
    assert.ok(block.includes(".eq('id', validMemberId)"));
    assert.equal(/\.delete\(\)/.test(block), false, 'não pode excluir membro');
    // nome e e-mail só são lidos de usuários que são membros desta empresa
    assert.ok(block.includes(".in('id', rows.map((r) => r.user_id))"));
    const logs = block.match(/console\.(log|error|warn)\([^;]*\);/gs) || [];
    for (const l of logs) {
      assert.equal(/full_name|email|\.name\b/.test(l), false, `log com dado pessoal: ${l}`);
    }
    return 'filtro por empresa e membro; sem delete; leitura de perfis só dos membros; logs só com ids';
  });

  await runTest('11. Front: sem import de servidor, sem variável de ambiente e sem exclusão', () => {
    for (const f of ['src/components/team/TeamPanel.tsx', 'src/components/team/teamApi.ts', 'src/lib/teamRoles.ts']) {
      const src = read(f);
      assert.equal(/from '(\.\.\/)+server\//.test(src), false, `${f}: import de servidor`);
      assert.equal(/import\.meta\.env\.VITE_|process\.env/.test(src), false, `${f}: variável de ambiente`);
      assert.equal(/'DELETE'/.test(src), false, `${f}: exclusão`);
    }
    return 'tela, API e rótulos seguros para o navegador';
  });

  await runTest('12. Menu, rota, aba, script e lista de migrações', () => {
    assert.ok(read('src/app/tabRoutes.ts').includes("equipe: '/equipe'"));
    assert.ok(read('src/app/SessionProvider.tsx').includes("'equipe'"));
    const layout = read('src/app/AppLayout.tsx');
    assert.ok(/to: '\/ajustes',\s*\n\s*match: \['\/equipe', '\/contas', '\/catalogo', '\/tabelas'\]/.test(layout), 'menu único Ajustes cobre /equipe e /contas');
    const shell = read('src/components/settings/SettingsShell.tsx');
    assert.ok(/company_admin'[^\n]*superadmin_nech/.test(shell), 'aba só para administrador');
    assert.ok(/canSeeTeam \? \[\{ label: 'Equipe', to: '\/equipe' \}\]/.test(shell), 'aba Equipe condicionada');
    assert.ok(fs.existsSync(path.join(process.cwd(), 'src/routes/equipe.tsx')));
    assert.ok(read('src/routeTree.gen.ts').includes('/equipe'));
    assert.ok(read('tests/phase10.test.ts').includes("'014_f8_lgpd_conversations.sql'"));
    assert.ok(read('package.json').includes('"test:f10"'));
    return 'aba, rota /equipe, aba Equipe só para admin em Ajustes, phase10 com a 014 e script';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes da F10 passaram.');
}

main();
