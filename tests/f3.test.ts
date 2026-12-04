import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  APPOINTMENT_CREATE_FIELDS,
  APPOINTMENT_LIMITS,
  APPOINTMENT_PATCH_FIELDS,
  APPOINTMENT_STATUSES,
  checkTimeRange,
  parseAppointmentListQuery,
  parseInstant,
  validateAppointmentCreate,
  validateAppointmentPatch,
} from '../server/appointments';
import {
  TenantAccessError,
  createAppointment,
  getAppointment,
  listAppointments,
  updateAppointment,
} from '../server/tenantRepository';
import {
  APPOINTMENT_STATUS_META,
  APPOINTMENT_STATUS_ORDER,
  DEFAULT_CONFIRMATION_TEMPLATE,
  buildWhatsAppLink,
  canSendConfirmation,
  confirmationVarsFor,
  fillConfirmationTemplate,
  firstName,
} from '../src/lib/appointmentFormat';
import {
  addDays,
  dateInZone,
  dayRangeUtc,
  formatDateBr,
  formatDayHeading,
  isValidDateString,
  safeTimeZone,
  startOfWeek,
  timeInZone,
  todayInZone,
  zonedToUtc,
} from '../src/lib/zonedTime';
import { Appointment, TenantActor } from '../src/types';

// Estes testes NÃO usam rede, servidor ligado nem Supabase.
// Todo caminho que chegaria ao banco é barrado antes (escopo ou validação).
// Todos os dados abaixo são inventados.

const COMPANY_A = '11111111-1111-4111-8111-111111111111';
const COMPANY_B = '22222222-2222-4222-8222-222222222222';
const CONTACT_ID = '55555555-5555-4555-8555-555555555555';
const APPOINTMENT_ID = '66666666-6666-4666-8666-666666666666';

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

const VALID = {
  contact_id: CONTACT_ID,
  starts_at: '2026-12-01T14:00:00-03:00',
  ends_at: '2026-12-01T14:30:00-03:00',
};

function sampleAppointment(over: Partial<Appointment> = {}): Appointment {
  return {
    id: APPOINTMENT_ID,
    contact_id: CONTACT_ID,
    customer: { id: CONTACT_ID, name: 'Maria da Silva Teste', phone: '5588999991234', anonymized: false },
    professional_name: 'Dra. Teste',
    service: 'Avaliação',
    starts_at: '2026-12-01T17:00:00.000Z',
    ends_at: '2026-12-01T17:30:00.000Z',
    status: 'scheduled',
    notes: null,
    confirmation_sent_at: null,
    all_day: false,
    created_at: '2026-11-28T00:00:00.000Z',
    updated_at: '2026-11-28T00:00:00.000Z',
    ...over,
  };
}

async function main() {
  await runTest('1. Instante: exige fuso explícito e normaliza para UTC', () => {
    assert.equal(parseInstant('2026-12-01T14:00:00-03:00'), '2026-12-01T17:00:00.000Z');
    assert.equal(parseInstant('2026-12-01T17:00:00Z'), '2026-12-01T17:00:00.000Z');
    assert.equal(parseInstant('2026-12-01T17:00Z'), '2026-12-01T17:00:00.000Z');
    for (const bad of ['2026-12-01T14:00:00', '2026-12-01', '01/12/2026 14:00', 'amanhã', '', '2026-13-01T10:00:00Z', '1999-01-01T00:00:00Z', '2101-01-01T00:00:00Z']) {
      assert.equal(parseInstant(bad), null, `deveria recusar "${bad}"`);
    }
    assert.equal(parseInstant(null), null);
    assert.equal(parseInstant(123), null);
    return 'com fuso aceito; sem fuso, data solta, mês 13 e anos fora de 2000–2100 recusados';
  });

  await runTest('2. Duração: de 5 minutos a 12 horas, fim depois do início', () => {
    assert.equal(checkTimeRange('2026-12-01T17:00:00.000Z', '2026-12-01T17:30:00.000Z').ok, true);
    assert.equal(checkTimeRange('2026-12-01T17:00:00.000Z', '2026-12-01T17:05:00.000Z').ok, true);
    assert.equal(checkTimeRange('2026-12-01T17:00:00.000Z', '2026-12-02T05:00:00.000Z').ok, true);
    assert.equal(checkTimeRange('2026-12-01T17:00:00.000Z', '2026-12-01T17:00:00.000Z').ok, false);
    assert.equal(checkTimeRange('2026-12-01T17:30:00.000Z', '2026-12-01T17:00:00.000Z').ok, false);
    assert.equal(checkTimeRange('2026-12-01T17:00:00.000Z', '2026-12-01T17:04:00.000Z').ok, false);
    assert.equal(checkTimeRange('2026-12-01T17:00:00.000Z', '2026-12-02T05:01:00.000Z').ok, false);
    return 'limites de 5 min e 12 h conferidos nos dois lados';
  });

  await runTest('3. Criação: dados mínimos viram UTC; status e demais campos validados', () => {
    const r = validateAppointmentCreate({
      ...VALID,
      professional_name: '  Dra.   Teste ',
      service: 'Avaliação',
      status: 'confirmed',
      notes: 'Primeira consulta\r\ntrazer exames',
    });
    assert.ok(r.ok);
    if (r.ok) {
      assert.equal(r.update.contact_id, CONTACT_ID);
      assert.equal(r.update.starts_at, '2026-12-01T17:00:00.000Z');
      assert.equal(r.update.ends_at, '2026-12-01T17:30:00.000Z');
      assert.equal(r.update.professional_name, 'Dra. Teste');
      assert.equal(r.update.status, 'confirmed');
      assert.equal(r.update.notes, 'Primeira consulta\ntrazer exames');
    }
    const min = validateAppointmentCreate(VALID);
    assert.ok(min.ok);
    if (min.ok) assert.equal('status' in min.update, false, 'status só entra se enviado (o banco usa scheduled)');
    return 'normalização de espaços, quebra de linha e UTC';
  });

  await runTest('4. Criação: recusa o que está faltando ou errado', () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ starts_at: VALID.starts_at, ends_at: VALID.ends_at }, 'INVALID_FIELD'],
      [{ ...VALID, contact_id: 'nao-e-uuid' }, 'INVALID_FIELD'],
      [{ ...VALID, starts_at: undefined }, 'INVALID_TIME'],
      [{ ...VALID, ends_at: '2026-12-01T14:30:00' }, 'INVALID_TIME'],
      [{ ...VALID, ends_at: '2026-12-01T13:00:00-03:00' }, 'INVALID_TIME_RANGE'],
      [{ ...VALID, status: 'deleted' }, 'INVALID_STATUS'],
      [{ ...VALID, professional_name: '<b>x</b>' }, 'INVALID_FIELD'],
      [{ ...VALID, professional_name: 'x'.repeat(APPOINTMENT_LIMITS.professionalMax + 1) }, 'INVALID_FIELD'],
      [{ ...VALID, service: 'x'.repeat(APPOINTMENT_LIMITS.serviceMax + 1) }, 'INVALID_FIELD'],
      [{ ...VALID, notes: 'x'.repeat(APPOINTMENT_LIMITS.notesMax + 1) }, 'INVALID_FIELD'],
      [{ ...VALID, notes: 'oi\u0000tchau' }, 'INVALID_FIELD'],
      [{ ...VALID, confirmation_sent: true }, 'UNKNOWN_FIELD'],
      [{ ...VALID, created_by: 'x' }, 'UNKNOWN_FIELD'],
    ];
    for (const [body, code] of cases) {
      const r = validateAppointmentCreate(body);
      assert.equal(r.ok, false, JSON.stringify(body));
      if (r.ok === false) assert.equal(r.code, code, JSON.stringify(body));
    }
    for (const field of ['company_id', 'companyId', 'id']) {
      const r = validateAppointmentCreate({ ...VALID, [field]: 'x' });
      assert.equal(r.ok === false && r.code, 'UNKNOWN_FIELD', field);
    }
    assert.equal(validateAppointmentCreate(null).ok, false);
    assert.equal(validateAppointmentCreate([]).ok, false);
    return '13 casos inválidos com código claro, mais identificadores e corpo que não é objeto';
  });

  await runTest('5. PATCH: cliente não muda; vazio vira null; confirmation_sent só booleano', () => {
    const empty = validateAppointmentPatch({});
    assert.equal(empty.ok === false && empty.code, 'EMPTY_PATCH');
    const contact = validateAppointmentPatch({ contact_id: CONTACT_ID });
    assert.equal(contact.ok === false && contact.code, 'UNKNOWN_FIELD');
    const cleared = validateAppointmentPatch({ professional_name: '', service: null, notes: ' ' });
    assert.ok(cleared.ok);
    if (cleared.ok) assert.deepEqual(cleared.update, { professional_name: null, service: null, notes: null });
    const sent = validateAppointmentPatch({ confirmation_sent: true });
    assert.ok(sent.ok);
    if (sent.ok) assert.equal(sent.update.confirmation_sent, true);
    assert.equal(validateAppointmentPatch({ confirmation_sent: 'sim' }).ok, false);
    const onlyStart = validateAppointmentPatch({ starts_at: '2026-12-02T10:00:00Z' });
    assert.ok(onlyStart.ok, 'só o início passa na validação pura; o servidor confere com o fim gravado');
    const both = validateAppointmentPatch({ starts_at: '2026-12-02T10:00:00Z', ends_at: '2026-12-02T09:00:00Z' });
    assert.equal(both.ok === false && both.code, 'INVALID_TIME_RANGE');
    for (const s of APPOINTMENT_STATUSES) assert.ok(validateAppointmentPatch({ status: s }).ok, s);
    return 'status em todas as direções; início e fim juntos conferidos';
  });

  await runTest('6. Listagem: janela obrigatória, máximo 62 dias, filtros validados', () => {
    const ok = parseAppointmentListQuery({ from: '2026-11-28T03:00:00Z', to: '2026-11-29T03:00:00Z' });
    assert.ok(ok.ok);
    if (ok.ok) assert.deepEqual(ok.query, { from: '2026-11-28T03:00:00.000Z', to: '2026-11-29T03:00:00.000Z', status: 'all', contactId: null });
    const filtered = parseAppointmentListQuery({
      from: '2026-11-28T03:00:00Z',
      to: '2026-12-05T03:00:00Z',
      status: ['confirmed'],
      contact_id: CONTACT_ID,
    });
    assert.ok(filtered.ok);
    if (filtered.ok) {
      assert.equal(filtered.query.status, 'confirmed');
      assert.equal(filtered.query.contactId, CONTACT_ID);
    }
    const bads: Array<Record<string, unknown> | undefined> = [
      undefined,
      {},
      { from: '2026-11-28T03:00:00Z' },
      { from: '2026-11-29T03:00:00Z', to: '2026-11-28T03:00:00Z' },
      { from: '2026-11-28T03:00:00Z', to: '2026-11-28T03:00:00Z' },
      { from: '2026-01-01T00:00:00Z', to: '2026-06-01T00:00:00Z' },
      { from: '2026-11-28T03:00:00Z', to: '2026-11-29T03:00:00Z', status: 'x' },
      { from: '2026-11-28T03:00:00Z', to: '2026-11-29T03:00:00Z', contact_id: 'x' },
      { from: '2026-11-28', to: '2026-11-29' },
    ];
    for (const b of bads) assert.equal(parseAppointmentListQuery(b).ok, false, JSON.stringify(b));
    const sixtyTwo = parseAppointmentListQuery({ from: '2026-11-01T00:00:00Z', to: '2027-01-02T00:00:00Z' });
    assert.ok(sixtyTwo.ok, '62 dias exatos passam');
    return 'padrões seguros e 9 janelas ou filtros recusados';
  });

  await runTest('7. Fuso: horário local vira UTC certo e volta', () => {
    const sp = zonedToUtc('2026-11-28', '09:00', 'America/Sao_Paulo');
    assert.equal(sp?.toISOString(), '2026-11-28T12:00:00.000Z');
    assert.equal(timeInZone('2026-11-28T12:00:00.000Z', 'America/Sao_Paulo'), '09:00');
    assert.equal(zonedToUtc('2026-11-28', '09:00', 'America/Manaus')?.toISOString(), '2026-11-28T13:00:00.000Z');
    assert.equal(zonedToUtc('2026-11-28', '21:00', 'Asia/Tokyo')?.toISOString(), '2026-11-28T12:00:00.000Z');
    // Fuso com horário de verão: julho (UTC-4) e novembro depois da virada (UTC-5).
    assert.equal(zonedToUtc('2026-07-01', '12:00', 'America/New_York')?.toISOString(), '2026-07-01T16:00:00.000Z');
    assert.equal(zonedToUtc('2026-11-02', '12:00', 'America/New_York')?.toISOString(), '2026-11-02T17:00:00.000Z');
    assert.equal(zonedToUtc('2026-02-30', '09:00', 'America/Sao_Paulo'), null);
    assert.equal(zonedToUtc('2026-11-28', '25:00', 'America/Sao_Paulo'), null);
    assert.equal(zonedToUtc('2026-11-28', '9h', 'America/Sao_Paulo'), null);
    return 'Brasília, Manaus, Tóquio e Nova York com e sem horário de verão';
  });

  await runTest('8. Fuso: dia da empresa não é o dia UTC', () => {
    // 02:00 UTC de 29/11 ainda é 28/11 em Brasília (23:00).
    assert.equal(dateInZone('2026-11-29T02:00:00.000Z', 'America/Sao_Paulo'), '2026-11-28');
    assert.equal(timeInZone('2026-11-29T02:00:00.000Z', 'America/Sao_Paulo'), '23:00');
    assert.equal(todayInZone('America/Sao_Paulo', new Date('2026-11-29T02:00:00Z')), '2026-11-28');
    assert.equal(todayInZone('Asia/Tokyo', new Date('2026-11-29T02:00:00Z')), '2026-11-29');
    assert.deepEqual(dayRangeUtc('2026-11-28', 'America/Sao_Paulo', 1), {
      from: '2026-11-28T03:00:00.000Z',
      to: '2026-11-29T03:00:00.000Z',
    });
    assert.deepEqual(dayRangeUtc('2026-11-23', 'America/Sao_Paulo', 7), {
      from: '2026-11-23T03:00:00.000Z',
      to: '2026-11-30T03:00:00.000Z',
    });
    assert.equal(dayRangeUtc('lixo', 'America/Sao_Paulo', 1), null);
    assert.equal(safeTimeZone('Mundo/Inexistente'), 'America/Sao_Paulo');
    assert.equal(safeTimeZone(null), 'America/Sao_Paulo');
    assert.equal(safeTimeZone('Asia/Tokyo'), 'Asia/Tokyo');
    return 'virada do dia, janela de dia e de semana e fuso inválido';
  });

  await runTest('9. Calendário: soma de dias, semana de segunda a domingo e rótulos', () => {
    assert.equal(addDays('2026-11-30', 1), '2026-12-01');
    assert.equal(addDays('2026-03-01', -1), '2026-02-28');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(startOfWeek('2026-11-28'), '2026-11-23'); // sábado
    assert.equal(startOfWeek('2026-11-23'), '2026-11-23'); // segunda
    assert.equal(startOfWeek('2026-11-29'), '2026-11-23'); // domingo
    assert.equal(isValidDateString('2026-02-29'), false);
    assert.equal(isValidDateString('2028-02-29'), true);
    assert.equal(formatDateBr('2026-11-28'), '28/11/2026');
    assert.equal(formatDayHeading('2026-11-28'), 'sábado, 28/11');
    return 'virada de mês e ano bissexto, segunda como início da semana';
  });

  await runTest('10. Modelo de confirmação: variáveis trocadas no fuso da empresa', () => {
    const a = sampleAppointment();
    const vars = confirmationVarsFor(a, 'America/Sao_Paulo');
    assert.deepEqual(vars, { nome: 'Maria', profissional: 'Dra. Teste', data: '01/12/2026', hora: '14:00' });
    const text = fillConfirmationTemplate(DEFAULT_CONFIRMATION_TEMPLATE, vars);
    for (const piece of ['Maria', 'Dra. Teste', '01/12/2026', '14:00', 'SIM']) assert.ok(text.includes(piece), piece);
    assert.equal(/\{(nome|profissional|data|hora)\}/.test(text), false, 'nenhuma variável sobrando');
    const noPro = confirmationVarsFor(sampleAppointment({ professional_name: null }), 'America/Sao_Paulo');
    assert.equal(noPro.profissional, 'nossa equipe');
    assert.equal(fillConfirmationTemplate('Preço: $& e {x} {nome}', { nome: 'Ana', profissional: '', data: '', hora: '' }), 'Preço: $& e {x} Ana');
    assert.equal(firstName('  Maria   da Silva '), 'Maria');
    assert.equal(firstName(null), '');
    return 'nome, profissional, data e hora; "$&" no texto não vira substituição';
  });

  await runTest('11. Link do WhatsApp: telefone só com dígitos e mensagem codificada', () => {
    assert.equal(buildWhatsAppLink('5588999991234', 'Olá!'), 'https://wa.me/5588999991234?text=Ol%C3%A1!');
    assert.equal(buildWhatsAppLink('+55 (88) 99999-1234', 'a b'), 'https://wa.me/5588999991234?text=a%20b');
    assert.equal(buildWhatsAppLink('5588999991234', '   '), 'https://wa.me/5588999991234');
    assert.equal(buildWhatsAppLink('123', 'oi'), null);
    assert.equal(buildWhatsAppLink(null, 'oi'), null);
    assert.equal(buildWhatsAppLink('1'.repeat(16), 'oi'), null);
    const long = buildWhatsAppLink('5588999991234', 'x'.repeat(5000))!;
    assert.ok(long.length < 1100, 'mensagem cortada em 1000 caracteres');
    const evil = buildWhatsAppLink('5588999991234', 'a&phone=999#x')!;
    assert.equal(new URL(evil).searchParams.get('text'), 'a&phone=999#x', 'texto não vaza para outros parâmetros');
    return 'codificação, limite e telefone inválido';
  });

  await runTest('12. Quando o botão de confirmação aparece', () => {
    assert.equal(canSendConfirmation(sampleAppointment()), true);
    assert.equal(canSendConfirmation(sampleAppointment({ status: 'confirmed' })), true);
    for (const s of ['cancelled', 'no_show', 'completed'] as const) {
      assert.equal(canSendConfirmation(sampleAppointment({ status: s })), false, s);
    }
    assert.equal(canSendConfirmation(sampleAppointment({ customer: null })), false);
    assert.equal(
      canSendConfirmation(sampleAppointment({ customer: { id: CONTACT_ID, name: 'x', phone: null, anonymized: false } })),
      false
    );
    assert.equal(
      canSendConfirmation(sampleAppointment({ customer: { id: CONTACT_ID, name: 'x', phone: '5588999991234', anonymized: true } })),
      false
    );
    return 'só agendado ou confirmado, com telefone e sem anonimização';
  });

  await runTest('13. Status: todos têm rótulo e cor; ordem cobre todos', () => {
    assert.deepEqual([...APPOINTMENT_STATUS_ORDER].sort(), [...APPOINTMENT_STATUSES].sort());
    for (const s of APPOINTMENT_STATUSES) {
      const meta = APPOINTMENT_STATUS_META[s];
      assert.ok(meta.label && meta.badge.startsWith('bg-') && meta.bar.startsWith('border-l-'), s);
    }
    const colors = new Set(APPOINTMENT_STATUSES.map((s) => APPOINTMENT_STATUS_META[s].bar));
    assert.equal(colors.size, APPOINTMENT_STATUSES.length, 'cada status com cor própria');
    return `${APPOINTMENT_STATUSES.length} status, ${APPOINTMENT_STATUSES.length} cores diferentes`;
  });

  await runTest('14. Escrita: viewer recebe 403', async () => {
    await expectTenantError(() => createAppointment(actor('company_viewer'), 't', COMPANY_A, VALID), 403, 'INSUFFICIENT_ROLE');
    await expectTenantError(() => updateAppointment(actor('company_viewer'), 't', COMPANY_A, APPOINTMENT_ID, { status: 'confirmed' }), 403, 'INSUFFICIENT_ROLE');
    return 'viewer barrado em criar e atualizar';
  });

  await runTest('15. Isolamento: outra empresa, sem login e membro inativo', async () => {
    const other = actor('company_admin', COMPANY_B);
    const range = { from: '2026-11-28T03:00:00Z', to: '2026-11-29T03:00:00Z' };
    await expectTenantError(() => listAppointments(other, 't', COMPANY_A, range), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => getAppointment(other, 't', COMPANY_A, APPOINTMENT_ID), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => createAppointment(other, 't', COMPANY_A, VALID), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => updateAppointment(other, 't', COMPANY_A, APPOINTMENT_ID, { status: 'cancelled' }), 403, 'TENANT_ACCESS_DENIED');
    await expectTenantError(() => listAppointments(null as any, 't', COMPANY_A, range), 401, 'UNAUTHENTICATED');
    const inactive: TenantActor = {
      userId: '33333333-3333-4333-8333-333333333333',
      globalRole: 'standard_user',
      memberships: [{ companyId: COMPANY_A, role: 'company_admin', isActive: false }],
    };
    await expectTenantError(() => getAppointment(inactive, 't', COMPANY_A, APPOINTMENT_ID), 403, 'TENANT_ACCESS_DENIED');
    return 'outra empresa, sem login e membro inativo barrados';
  });

  await runTest('16. Identificadores e validação barram antes do banco', async () => {
    await expectTenantError(() => getAppointment(actor('company_admin'), 't', COMPANY_A, 'nao-e-uuid'), 400, 'INVALID_UUID');
    await expectTenantError(() => updateAppointment(actor('company_agent'), 't', COMPANY_A, 'nao-e-uuid', { status: 'confirmed' }), 400, 'INVALID_UUID');
    await expectTenantError(() => listAppointments(actor('company_admin'), 't', 'nao-e-uuid', {}), 400, 'INVALID_UUID');
    for (const role of ['company_admin', 'company_agent'] as const) {
      await expectTenantError(() => listAppointments(actor(role), 't', COMPANY_A, {}), 400, 'INVALID_RANGE');
      await expectTenantError(() => createAppointment(actor(role), 't', COMPANY_A, { ...VALID, company_id: COMPANY_B }), 400, 'UNKNOWN_FIELD');
      await expectTenantError(() => createAppointment(actor(role), 't', COMPANY_A, { ...VALID, ends_at: '2026-12-01T13:00:00-03:00' }), 400, 'INVALID_TIME_RANGE');
      await expectTenantError(() => updateAppointment(actor(role), 't', COMPANY_A, APPOINTMENT_ID, {}), 400, 'EMPTY_PATCH');
      await expectTenantError(() => updateAppointment(actor(role), 't', COMPANY_A, APPOINTMENT_ID, { status: 'deleted' }), 400, 'INVALID_STATUS');
    }
    return 'uuid, janela, campos proibidos, horário e status barrados sem tocar no Supabase';
  });

  await runTest('17. Migração 013: tabela, FK composta, CHECKs, RLS, GRANT e LGPD', () => {
    const sql = read('supabase/migrations/013_f3_appointments.sql');
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.appointments'));
    assert.ok(/FOREIGN KEY \(contact_id, company_id\)\s+REFERENCES public\.contacts\(id, company_id\)/.test(sql), 'FK composta com contacts');
    for (const check of [
      'appointments_status_check',
      'appointments_time_order_check',
      'appointments_duration_check',
      'appointments_professional_length_check',
      'appointments_service_length_check',
      'appointments_notes_length_check',
    ]) {
      assert.ok(sql.includes(check), check);
    }
    for (const status of ['scheduled', 'confirmed', 'cancelled', 'no_show', 'completed']) assert.ok(sql.includes(`'${status}'`), status);
    assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY') && sql.includes('FORCE ROW LEVEL SECURITY'));
    for (const policy of ['appointments_select', 'appointments_insert', 'appointments_update', 'appointments_delete']) {
      assert.ok(sql.includes(`CREATE POLICY ${policy}`), policy);
    }
    assert.equal((sql.match(/CREATE POLICY/g) || []).length, 4);
    assert.ok(sql.includes('is_company_member(company_id)'), 'leitura por membro');
    assert.ok(/appointments_delete[\s\S]*?ARRAY\['company_admin'\]\)/.test(sql), 'exclusão só do administrador');
    assert.ok(/REVOKE ALL ON TABLE public\.appointments FROM anon, authenticated/.test(sql));
    assert.ok(/GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.appointments TO authenticated, service_role/.test(sql));
    assert.equal(/\bGRANT\b[^;]*\bTO\b[^;]*\banon\b/i.test(sql), false, 'anon sem acesso');
    assert.ok(sql.includes('SECURITY INVOKER') && sql.includes('UPDATE public.appointments\n  SET notes = NULL'), 'LGPD limpa observações');
    assert.ok(sql.includes('CREATE INDEX IF NOT EXISTS idx_appointments_company_starts'));
    assert.ok(sql.includes('trg_appointments_updated_at'));
    return 'FK composta, 6 CHECKs, 4 políticas, GRANT sem anon e função LGPD atualizada';
  });

  await runTest('18. Código: logs sem dados pessoais e consultas presas à empresa', () => {
    const repo = read('server/tenantRepository.ts');
    const start = repo.indexOf('// F3: AGENDA');
    assert.ok(start > 0, 'bloco da F3 ausente');
    const block = repo.slice(start);
    const logs = block.match(/writeSystemLogIfConfigured\(\{[\s\S]*?\}\);/g) || [];
    assert.ok(logs.length >= 2, `esperava ao menos 2 logs, achei ${logs.length}`);
    for (const log of logs) {
      assert.equal(/\bname\b|phone|notes|email|professional_name|service/.test(log.replace(/changedFields/g, '')), false, `log com dado pessoal: ${log.slice(0, 120)}`);
    }
    assert.ok(block.includes('APPOINTMENT_CREATED') && block.includes('APPOINTMENT_STATUS_CHANGED') && block.includes('APPOINTMENT_UPDATED'));
    const eqCompany = block.match(/\.eq\('company_id', scope\.companyId\)|\.eq\('company_id', companyId\)/g) || [];
    assert.ok(eqCompany.length >= 6, `consultas devem filtrar por empresa (achei ${eqCompany.length})`);
    assert.equal(/\.delete\(\)/.test(block), false, 'a agenda não exclui: cancela por status');
    assert.ok(block.includes("error?.code === '23503'") && block.includes('CUSTOMER_NOT_FOUND'));
    assert.ok(block.includes("'CUSTOMER_ARCHIVED'"), 'recusa agendar cadastro arquivado');
    assert.ok(block.includes('isAnonymizedMetadata(contact.metadata)'), 'recusa agendar cadastro anonimizado');
    return 'logs só com ids, status e nomes de campos; sem delete; cadastro arquivado barrado';
  });

  await runTest('19. Rotas: autenticação, limitador nas escritas, sem exclusão', () => {
    const server = read('server.ts');
    const routes: Array<[string, boolean]> = [
      ["app.get('/api/companies/:companyId/appointments',", false],
      ["app.post('/api/companies/:companyId/appointments',", true],
      ["app.get('/api/companies/:companyId/appointments/:appointmentId',", false],
      ["app.patch('/api/companies/:companyId/appointments/:appointmentId',", true],
    ];
    for (const [prefix, limited] of routes) {
      const i = server.indexOf(prefix);
      assert.ok(i > 0, `rota ausente: ${prefix}`);
      const line = server.slice(i, server.indexOf('\n', i));
      assert.ok(line.includes('sameOriginTestGuard') && line.includes('requireAuth'), prefix);
      assert.equal(line.includes('configRateLimiter'), limited, prefix);
    }
    assert.equal(server.includes("app.delete('/api/companies/:companyId/appointments"), false);
    assert.deepEqual(
      [...APPOINTMENT_CREATE_FIELDS].sort(),
      ['all_day', 'contact_id', 'ends_at', 'notes', 'professional_name', 'service', 'starts_at', 'status'],
    );
    assert.deepEqual(
      [...APPOINTMENT_PATCH_FIELDS].sort(),
      ['all_day', 'confirmation_sent', 'ends_at', 'notes', 'professional_name', 'service', 'starts_at', 'status'],
    );
    return '4 rotas com guarda e autenticação; limitador em POST e PATCH; sem DELETE';
  });

  await runTest('20. Sem relógio e sem VITE_: nada é enviado sozinho', () => {
    const files = [
      'server/appointments.ts',
      'src/lib/appointmentFormat.ts',
      'src/lib/zonedTime.ts',
      'src/components/agenda/AgendaPanel.tsx',
      'src/components/agenda/AppointmentForm.tsx',
      'src/components/agenda/appointmentsApi.ts',
    ];
    for (const f of files) {
      const src = read(f);
      assert.equal(/import\.meta\.env\.VITE_|process\.env/.test(src), false, `${f}: variável de ambiente`);
      assert.equal(/setInterval|node-cron|cron\.schedule|schedule\(/.test(src), false, `${f}: rotina de relógio`);
    }
    const panel = read('src/components/agenda/AgendaPanel.tsx');
    assert.ok(panel.includes('rel="noopener noreferrer"') && panel.includes('target="_blank"'));
    assert.ok(panel.includes('Nada é enviado sozinho'));
    return 'sem setInterval, cron nem variável de ambiente; WhatsApp só por clique';
  });

  await runTest('21. Menu, rota e lista de migrações', () => {
    assert.ok(read('src/app/tabRoutes.ts').includes("agenda: '/agenda'"));
    assert.ok(read('src/app/SessionProvider.tsx').includes("'agenda'"));
    const layout = read('src/app/AppLayout.tsx');
    // Agora o código está formatado com label e to em linhas separadas
    assert.ok(layout.includes("label: verticalData.rotulos.agenda,") && layout.includes("to: '/agenda'"));
    assert.ok(fs.existsSync(path.join(process.cwd(), 'src/routes/agenda.tsx')));
    assert.ok(read('tests/phase10.test.ts').includes("'013_f3_appointments.sql'"));
    assert.ok(read('package.json').includes('"test:f3"'));
    return 'aba, rota /agenda, item de menu com rótulo da vertical, phase10 e script';
  });

  if (failures > 0) {
    console.error(`\n${failures} teste(s) falharam.`);
    process.exit(1);
  }
  console.log('\nTodos os testes da F3 passaram.');
}

main();