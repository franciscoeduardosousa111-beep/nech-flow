import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CUSTOMER_EDITABLE_FIELDS,
  CUSTOMER_LIMITS,
  buildCustomerSearchFilter,
  isValidBirthDate,
  isValidCpf,
  normalizePhone,
  normalizeTags,
  parseCustomerListQuery,
  sanitizeSearchTerm,
  validateCustomerCreate,
  validateCustomerPatch,
} from '../server/customers';
import {
  TenantAccessError,
  createCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} from '../server/tenantRepository';
import { TenantActor } from '../src/types';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.
// Todo caminho que chegaria ao banco é barrado antes (escopo ou validação).
// Todos os dados abaixo são inventados. O CPF de teste 529.982.247-25 é um
// número válido só pelo cálculo dos dígitos, de uso comum em exemplos.

const COMPANY_A = '11111111-1111-4111-8111-111111111111';
const COMPANY_B = '22222222-2222-4222-8222-222222222222';
const CUSTOMER_ID = '55555555-5555-4555-8555-555555555555';

function actor(role: 'company_admin' | 'company_agent' | 'company_viewer', companyId = COMPANY_A): TenantActor {
  return {
    userId: '33333333-3333-4333-8333-333333333333',
    globalRole: 'standard_user',
    memberships: [{ companyId, role, isActive: true }],
  };
}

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

async function expectTenantError(fn: () => unknown, status: number, code?: string) {
  try {
    await fn();
  } catch (err: any) {
    assert.ok(err instanceof TenantAccessError, `esperava TenantAccessError, veio ${err?.message}`);
    assert.equal(err.statusCode, status, `esperava ${status}, veio ${err.statusCode} (${err.code})`);
    if (code) assert.equal(err.code, code);
    return;
  }
  assert.fail(`esperava erro ${status}, mas não houve erro`);
}

function read(rel: string) {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

const NOW = new Date('2026-06-15T12:00:00Z');

async function main() {
  await runTest('1. Telefone: normaliza para dígitos com DDI 55', () => {
    assert.equal(normalizePhone('(88) 99999-1234'), '5588999991234');
    assert.equal(normalizePhone('+55 88 99999-1234'), '5588999991234');
    assert.equal(normalizePhone('088 99999-1234'), '5588999991234');
    assert.equal(normalizePhone('5588999991234'), '5588999991234');
    assert.equal(normalizePhone('(88) 3571-1234'), '558835711234');
    assert.equal(normalizePhone('+1 415 555 0132'), '14155550132');
    return 'celular, fixo, com zero na frente e internacional';
  });

  await runTest('2. Telefone: recusa números inválidos', () => {
    for (const bad of ['', 'abc', '12345', '(00) 99999-1234', '(88) 89999-1234', '(88) 9999-1234', '55 123', '1'.repeat(16)]) {
      assert.equal(normalizePhone(bad), null, `deveria recusar "${bad}"`);
    }
    assert.equal(normalizePhone(null), null);
    assert.equal(normalizePhone(123), null);
    return 'DDD inválido, nono dígito faltando, curto e longo demais';
  });

  await runTest('3. CPF: dígitos verificadores', () => {
    assert.equal(isValidCpf('529.982.247-25'), true);
    assert.equal(isValidCpf('52998224725'), true);
    assert.equal(isValidCpf('529.982.247-24'), false);
    assert.equal(isValidCpf('111.111.111-11'), false);
    assert.equal(isValidCpf('123'), false);
    assert.equal(isValidCpf(null), false);
    return 'válido, dígito errado, repetido e curto';
  });

  await runTest('4. Data de nascimento: calendário e limites', () => {
    assert.equal(isValidBirthDate('1990-02-28', NOW), true);
    assert.equal(isValidBirthDate('2024-02-29', NOW), true);
    assert.equal(isValidBirthDate('2026-06-15', NOW), true);
    assert.equal(isValidBirthDate('2026-06-16', NOW), false, 'futura');
    assert.equal(isValidBirthDate('2023-02-29', NOW), false, 'não é bissexto');
    assert.equal(isValidBirthDate('1990-13-01', NOW), false);
    assert.equal(isValidBirthDate('1899-12-31', NOW), false);
    assert.equal(isValidBirthDate('15/06/1990', NOW), false);
    return 'bissexto, futura, mês 13, antes de 1900 e formato errado';
  });

  await runTest('5. Etiquetas: limpa, deduplica e limita', () => {
    const ok = normalizeTags([' VIP ', 'vip', 'Retorno  em 6 meses', '']);
    assert.ok(ok.ok);
    if (ok.ok) assert.deepEqual(ok.value, ['VIP', 'Retorno em 6 meses']);
    assert.equal(normalizeTags('vip').ok, false);
    assert.equal(normalizeTags(['<b>x</b>']).ok, false);
    assert.equal(normalizeTags(['a'.repeat(CUSTOMER_LIMITS.tagMax + 1)]).ok, false);
    const many = Array.from({ length: CUSTOMER_LIMITS.tagsMax + 1 }, (_, i) => `t${i}`);
    assert.equal(normalizeTags(many).ok, false);
    return 'deduplica sem diferenciar maiúscula, recusa HTML, tamanho e quantidade';
  });

  await runTest('6. Criação válida: normaliza todos os campos', () => {
    const r = validateCustomerCreate(
      {
        name: '  Maria   de Teste ',
        phone: '(88) 99999-1234',
        email: ' MARIA@Exemplo.com ',
        birth_date: '1985-07-20',
        document: '529.982.247-25',
        notes: 'Prefere  contato à tarde.\r\nSegunda linha.',
        tags: ['VIP'],
      },
      NOW
    );
    assert.ok(r.ok, r.ok === false ? r.message : '');
    if (r.ok) {
      assert.equal(r.update.name, 'Maria de Teste');
      assert.equal(r.update.phone, '5588999991234');
      assert.equal(r.update.email, 'maria@exemplo.com');
      assert.equal(r.update.document, '52998224725');
      assert.equal(r.update.notes, 'Prefere  contato à tarde.\nSegunda linha.');
      assert.deepEqual(r.update.tags, ['VIP']);
    }
    return 'nome, telefone, e-mail, CPF só com dígitos, notas e etiquetas';
  });

  await runTest('7. Criação exige nome e recusa campos fora da lista', () => {
    const noName = validateCustomerCreate({ phone: '(88) 99999-1234' }, NOW);
    assert.equal(noName.ok, false);
    const tooShort = validateCustomerCreate({ name: 'A' }, NOW);
    assert.equal(tooShort.ok, false);
    const html = validateCustomerCreate({ name: '<script>x</script>' }, NOW);
    assert.equal(html.ok, false);
    for (const field of ['company_id', 'companyId', 'id', 'metadata', 'external_id', 'created_at']) {
      const r = validateCustomerCreate({ name: 'Fulano', [field]: 'x' }, NOW);
      assert.equal(r.ok, false, `campo ${field} deveria ser recusado`);
      if (r.ok === false) assert.equal(r.code, 'UNKNOWN_FIELD');
    }
    assert.equal(validateCustomerCreate(null, NOW).ok, false);
    assert.equal(validateCustomerCreate([], NOW).ok, false);
    return 'sem nome, curto, HTML e campos proibidos';
  });

  await runTest('8. Campos opcionais aceitam vazio e null (viram null)', () => {
    const r = validateCustomerPatch(
      { phone: '', email: null, birth_date: ' ', document: '', notes: null },
      NOW
    );
    assert.ok(r.ok);
    if (r.ok) {
      assert.deepEqual(r.update, { phone: null, email: null, birth_date: null, document: null, notes: null });
    }
    return 'cinco campos limpos';
  });

  await runTest('9. PATCH recusa valores inválidos com código claro', () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ phone: '123' }, 'INVALID_PHONE'],
      [{ email: 'sem-arroba' }, 'INVALID_EMAIL'],
      [{ birth_date: '2999-01-01' }, 'INVALID_BIRTH_DATE'],
      [{ document: '111.111.111-11' }, 'INVALID_DOCUMENT'],
      [{ status: 'deleted' }, 'INVALID_STATUS'],
      [{ tags: 'vip' }, 'INVALID_TAGS'],
    ];
    for (const [body, code] of cases) {
      const r = validateCustomerPatch(body, NOW);
      assert.equal(r.ok, false, JSON.stringify(body));
      if (r.ok === false) assert.equal(r.code, code, JSON.stringify(body));
    }
    const empty = validateCustomerPatch({}, NOW);
    assert.equal(empty.ok === false && empty.code, 'EMPTY_PATCH');
    const long = validateCustomerPatch({ notes: 'x'.repeat(CUSTOMER_LIMITS.notesMax + 1) }, NOW);
    assert.equal(long.ok, false);
    const ctrl = validateCustomerPatch({ notes: 'oi\u0000tchau' }, NOW);
    assert.equal(ctrl.ok, false);
    return 'seis códigos de erro, patch vazio, notas longas e caractere de controle';
  });

  await runTest('10. Arquivar e reativar via status', () => {
    const a = validateCustomerPatch({ status: 'archived' }, NOW);
    const b = validateCustomerPatch({ status: 'active' }, NOW);
    assert.ok(a.ok && b.ok);
    if (a.ok && b.ok) {
      assert.equal(a.update.status, 'archived');
      assert.equal(b.update.status, 'active');
    }
    return 'status aceito nas duas direções';
  });

  await runTest('11. Busca: termo sanitizado e filtro seguro', () => {
    assert.equal(sanitizeSearchTerm('  Ana,(x)%_\\ Souza '), 'Ana x Souza');
    assert.equal(sanitizeSearchTerm('joão@ex.com'), 'joão@ex.com');
    assert.equal(buildCustomerSearchFilter('   '), null);
    assert.equal(buildCustomerSearchFilter(',,,'), null);
    const f = buildCustomerSearchFilter('Ana');
    assert.equal(f, 'name.ilike.%Ana%,email.ilike.%Ana%');
    const g = buildCustomerSearchFilter('(88) 9999');
    assert.ok(g && g.includes('phone.ilike.%889999%'), String(g));
    const evil = buildCustomerSearchFilter('x),company_id.neq.00000000-0000-4000-8000-000000000000,(y');
    assert.ok(evil && !evil.includes('),') && !/\(/.test(evil), String(evil));
    assert.equal(evil!.split(',').length <= 3, true, 'o termo não pode criar condições novas');
    return 'vírgula, parênteses, % e _ removidos; telefone só com dígitos';
  });

  await runTest('12. Listagem: parâmetros com padrões seguros', () => {
    assert.deepEqual(parseCustomerListQuery(undefined), { q: '', status: 'active', page: 1, pageSize: 20 });
    const a = parseCustomerListQuery({ q: 'Ana', status: 'all', page: '3', pageSize: '500' });
    assert.deepEqual(a, { q: 'Ana', status: 'all', page: 3, pageSize: CUSTOMER_LIMITS.pageSizeMax });
    const b = parseCustomerListQuery({ status: 'qualquer', page: '-4', pageSize: 'abc' });
    assert.deepEqual(b, { q: '', status: 'active', page: 1, pageSize: 20 });
    const c = parseCustomerListQuery({ q: ['Ana', 'Beto'], status: ['archived'] });
    assert.equal(c.q, 'Ana');
    assert.equal(c.status, 'archived');
    return 'padrão ativo, página 1, 20 por página, máximo 50';
  });

  await runTest('13. Escrita: viewer recebe 403; leitura passa do guarda', async () => {
    await expectTenantError(() => createCustomer(actor('company_viewer'), 't', COMPANY_A, { name: 'Fulano' }), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => updateCustomer(actor('company_viewer'), 't', COMPANY_A, CUSTOMER_ID, { notes: 'x' }), 403, 'INSUFFICIENT_ROLE');
    return 'viewer barrado em criar e atualizar';
  });

  await runTest('14. Isolamento: outra empresa e sem login', async () => {
    const other = actor('company_admin', COMPANY_B);
    await expectTenantError(() => listCustomers(other, 't', COMPANY_A), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => getCustomer(other, 't', COMPANY_A, CUSTOMER_ID), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => createCustomer(other, 't', COMPANY_A, { name: 'Fulano' }), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => updateCustomer(other, 't', COMPANY_A, CUSTOMER_ID, { notes: 'x' }), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => listCustomers(null as any, 't', COMPANY_A), 401, 'UNAUTHENTICATED');
    const inactive: TenantActor = {
      userId: '33333333-3333-4333-8333-333333333333',
      globalRole: 'standard_user',
      memberships: [{ companyId: COMPANY_A, role: 'company_admin', isActive: false }],
    };
    await expectTenantError(() => getCustomer(inactive, 't', COMPANY_A, CUSTOMER_ID), 403, 'TENANT_ACCESS_DENIED');
    return 'outra empresa, sem login e membro inativo barrados';
  });

  await runTest('15. Identificadores inválidos viram 400', async () => {
    await expectTenantError(() => getCustomer(actor('company_admin'), 't', COMPANY_A, 'nao-e-uuid'), 400, 'INVALID_UUID');
    await expectTenantError(() => updateCustomer(actor('company_agent'), 't', COMPANY_A, 'nao-e-uuid', { notes: 'x' }), 400, 'INVALID_UUID');
    await expectTenantError(() => listCustomers(actor('company_admin'), 't', 'nao-e-uuid'), 400, 'INVALID_UUID');
    return 'company_id e customer_id validados antes do banco';
  });

  await runTest('16. Validação roda antes do banco (admin e agent)', async () => {
    for (const role of ['company_admin', 'company_agent'] as const) {
      await expectTenantError(() => createCustomer(actor(role), 't', COMPANY_A, { phone: '(88) 99999-1234' }), 400);
      await expectTenantError(() => createCustomer(actor(role), 't', COMPANY_A, { name: 'Fulano', company_id: COMPANY_B }), 400, 'UNKNOWN_FIELD');
      await expectTenantError(() => updateCustomer(actor(role), 't', COMPANY_A, CUSTOMER_ID, { document: '000.000.000-00' }), 400, 'INVALID_DOCUMENT');
      await expectTenantError(() => updateCustomer(actor(role), 't', COMPANY_A, CUSTOMER_ID, {}), 400, 'EMPTY_PATCH');
    }
    return 'erros 400 sem tocar no Supabase';
  });

  await runTest('17. Migração 012: colunas, CHECKs, anonimização e sem RLS nova', () => {
    const sql = read('supabase/migrations/012_f2_contacts_customer_profile.sql');
    for (const col of ['birth_date DATE', 'document TEXT', 'notes TEXT', "status TEXT NOT NULL DEFAULT 'active'", "tags TEXT[] NOT NULL DEFAULT '{}'"]) {
      assert.ok(sql.includes(col), `falta ${col}`);
    }
    assert.ok(/ADD COLUMN IF NOT EXISTS birth_date/.test(sql));
    assert.ok(sql.includes("CHECK (status IN ('active', 'archived'))"));
    assert.ok(sql.includes('cardinality(tags) <= 10'));
    assert.ok(sql.includes('char_length(notes) <= 2000'));
    assert.equal(/CREATE POLICY|DROP POLICY|ALTER TABLE[^;]*ENABLE ROW LEVEL SECURITY/i.test(sql), false, 'sem políticas novas');
    assert.equal(/\bROLLBACK\s*;/i.test(sql), false);
    const fn = sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.anonymize_contact_lgpd'));
    for (const piece of ['birth_date = NULL', 'document = NULL', 'notes = NULL', "tags = '{}'", "status = 'archived'", 'phone = NULL', 'email = NULL', "has_company_role(p_company_id, ARRAY['company_admin'])", 'SECURITY INVOKER']) {
      assert.ok(fn.includes(piece), `anonimização sem: ${piece}`);
    }
    return 'cinco colunas, CHECKs, função LGPD reescrita, nenhuma política nova';
  });

  await runTest('18. Código: sem dados pessoais em logs e consultas presas à empresa', () => {
    const repo = read('server/tenantRepository.ts');
    const start = repo.indexOf('// F2: CLIENTES');
    assert.ok(start > 0);
    // O bloco da F2 termina onde começa o da F3 (a agenda foi acrescentada depois no mesmo arquivo).
    const end = repo.indexOf('// F3: AGENDA');
    const block = repo.slice(start, end > start ? end : undefined);
    const logCalls = block.match(/writeSystemLogIfConfigured\(\{[\s\S]*?\}\);/g) || [];
    assert.equal(logCalls.length, 2, 'esperava 2 chamadas de log');
    for (const call of logCalls) {
      for (const forbidden of ['name', 'phone', 'email', 'document', 'notes', 'birth_date']) {
        assert.equal(new RegExp(`\\b${forbidden}\\s*:`).test(call), false, `log não pode ter ${forbidden}`);
      }
    }
    const eqCompany = block.match(/\.eq\('company_id', scope\.companyId\)/g) || [];
    assert.ok(eqCompany.length >= 4, `consultas devem filtrar por empresa (achei ${eqCompany.length})`);
    assert.ok(block.includes("error?.code === '23505'") && block.includes('409'));
    const summary = block.match(/const CUSTOMER_SUMMARY_COLUMNS =\s*'([^']+)'/);
    assert.ok(summary);
    assert.equal(/document|notes/.test(summary![1]), false, 'lista não expõe CPF nem observações');
    return 'logs só com ids e nomes de campos; lista sem CPF e observações; 23505 vira 409';
  });

  await runTest('19. Rotas: autenticação, limitador nas escritas e lista de campos', () => {
    const server = read('server.ts');
    const routes: Array<[string, boolean]> = [
      ["app.get('/api/companies/:companyId/customers',", false],
      ["app.post('/api/companies/:companyId/customers',", true],
      ["app.get('/api/companies/:companyId/customers/:customerId',", false],
      ["app.patch('/api/companies/:companyId/customers/:customerId',", true],
    ];
    for (const [prefix, limited] of routes) {
      const i = server.indexOf(prefix);
      assert.ok(i > 0, `rota ausente: ${prefix}`);
      const line = server.slice(i, server.indexOf('\n', i));
      assert.ok(line.includes('sameOriginTestGuard') && line.includes('requireAuth'), prefix);
      assert.equal(line.includes('configRateLimiter'), limited, prefix);
    }
    assert.deepEqual([...CUSTOMER_EDITABLE_FIELDS].sort(), ['birth_date', 'document', 'email', 'name', 'notes', 'phone', 'status', 'tags']);
    return '4 rotas com guarda e autenticação; limitador em POST e PATCH';
  });

  await runTest('20. phase10 lista a migração 012', () => {
    assert.ok(read('tests/phase10.test.ts').includes("'012_f2_contacts_customer_profile.sql'"));
    return 'lista fixa atualizada';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes da F2 passaram.');
}

main();
