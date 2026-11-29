import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  WIDGET_REQUEST_LIMITS,
  appointmentRequestKey,
  appointmentRequestNote,
  parseAppointmentRequest,
} from '../server/widgetRequests';
import { recordWidgetMessageAndLead } from '../server/tenantRepository';
import { buildSystemPrompt } from '../src/utils/promptGenerator';
import { NICHE_PRESETS } from '../src/data/presets';

// Sem rede, sem servidor e sem Supabase: o banco é um dublê em memória.
// Todos os dados são inventados.

const COMPANY = '11111111-1111-4111-8111-111111111111';
const OTHER_COMPANY = '22222222-2222-4222-8222-222222222222';
const CONVERSATION = '33333333-3333-4333-8333-333333333333';
const VISITOR = '44444444-4444-4444-8444-444444444444';
const CUSTOMER = '55555555-5555-4555-8555-555555555555';

type Row = Record<string, any>;

function createDb(options: { status?: string; failNotes?: boolean } = {}) {
  const tables: Record<string, Row[]> = {
    contacts: [{ id: VISITOR, company_id: COMPANY, name: 'Visitante do Site #T1', phone: null, email: null }],
    conversations: [
      { id: CONVERSATION, company_id: COMPANY, contact_id: VISITOR, status: options.status || 'open', attendance_mode: 'bot' },
    ],
    messages: [],
    leads: [],
    conversation_crm_notes: [],
  };
  let seq = 0;
  return {
    tables,
    from(table: string) {
      assert.ok(table in tables, `tabela inesperada: ${table}`);
      let op = 'select';
      let payload: Row = {};
      const filters: Array<(row: Row) => boolean> = [];
      const run = () => {
        if (op === 'insert') {
          if (table === 'conversation_crm_notes' && options.failNotes) {
            return { data: null, error: new Error('falha simulada') };
          }
          tables[table].push({ id: `row${++seq}`, ...payload });
          return { data: null, error: null };
        }
        const found = tables[table].filter((row) => filters.every((f) => f(row)));
        if (op === 'update') found.forEach((row) => Object.assign(row, payload));
        if (op === 'delete') assert.fail('o robô não pode apagar registros');
        return { data: found, error: null, count: found.length };
      };
      const query: any = {
        select: () => query,
        insert: (p: Row) => ((op = 'insert'), (payload = p), query),
        update: (p: Row) => ((op = 'update'), (payload = p), query),
        delete: () => ((op = 'delete'), query),
        eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), query),
        neq: (k: string, v: unknown) => (filters.push((r) => r[k] !== v), query),
        order: () => query,
        limit: () => query,
        maybeSingle: async () => {
          const result: any = run();
          return { data: result.data?.[0] || null, error: result.error };
        },
        then: (ok: any, bad: any) => Promise.resolve(run()).then(ok, bad),
      };
      return query;
    },
  };
}

const fullRequest = {
  name: 'Pessoa Teste',
  phone: '(88) 99999-0000',
  service: 'Limpeza',
  preferredDateTime: '05/12 às 14h',
};

function send(db: ReturnType<typeof createDb>, analysis: Row, companyId = COMPANY) {
  return recordWidgetMessageAndLead(
    { companyId, conversationId: CONVERSATION, contactId: VISITOR, senderType: 'bot', content: 'Certo!', aiAnalysis: analysis },
    { adminDb: db },
  );
}

const results: boolean[] = [];
async function test(name: string, fn: () => unknown | Promise<unknown>) {
  try {
    await fn();
    results.push(true);
    console.log(`✅ [PASS] ${results.length}. ${name}`);
  } catch (error: any) {
    results.push(false);
    console.log(`❌ [FAIL] ${results.length}. ${name} — ${error.message}`);
  }
}

async function main() {
  await test('Pedido completo é aceito e o telefone é normalizado', () => {
    const request = parseAppointmentRequest({ appointmentRequest: fullRequest });
    assert.deepEqual(request, { name: 'Pessoa Teste', phone: '5588999990000', service: 'Limpeza', preference: '05/12 às 14h' });
  });

  await test('Pedido incompleto, inválido ou ausente é ignorado', () => {
    for (const key of Object.keys(fullRequest)) {
      assert.equal(parseAppointmentRequest({ appointmentRequest: { ...fullRequest, [key]: '' } }), null, key);
      assert.equal(parseAppointmentRequest({ appointmentRequest: { ...fullRequest, [key]: 'null' } }), null, key);
    }
    assert.equal(parseAppointmentRequest({ appointmentRequest: { ...fullRequest, phone: '123' } }), null);
    for (const value of [null, undefined, 'texto', [], 3]) {
      assert.equal(parseAppointmentRequest({ appointmentRequest: value }), null);
    }
    assert.equal(parseAppointmentRequest(null), null);
  });

  await test('Textos: sem HTML, com limite e sem telefone ou e-mail na nota', () => {
    const request = parseAppointmentRequest({
      appointmentRequest: {
        ...fullRequest,
        service: `<b>Limpeza</b> ligar (88) 99999-0000 a@b.com ${'x'.repeat(300)}`,
        preferredDateTime: '05/12/2026 às 14:30',
      },
    })!;
    assert.ok(request.service.length <= WIDGET_REQUEST_LIMITS.serviceMax + 40);
    const note = appointmentRequestNote(request);
    assert.ok(!/[<>]/.test(note));
    assert.ok(!note.includes('99999-0000') && !note.includes('a@b.com') && !note.includes('Pessoa Teste'));
    assert.ok(note.includes('05/12/2026 às 14:30'), 'data e hora são preservadas');
    assert.ok(note.includes('Nada foi marcado na agenda'));
  });

  await test('Datas com ponto ou hífen não são confundidas com telefone', () => {
    for (const preferredDateTime of ['05.12.2026 de manhã', '05-12-2026', '5 12 2026 às 10h']) {
      const request = parseAppointmentRequest({ appointmentRequest: { ...fullRequest, preferredDateTime } });
      assert.equal(request?.preference, preferredDateTime);
    }
  });

  await test('Chave ignora acento, maiúsculas e pontuação', () => {
    assert.equal(
      appointmentRequestKey({ service: 'Avaliação', preference: 'Terça, 14h' }),
      appointmentRequestKey({ service: 'avaliacao', preference: 'terca 14h' }),
    );
  });

  await test('Pedido gera uma nota, deixa a conversa aguardando humano e não repete', async () => {
    const db = createDb();
    await send(db, { appointmentRequest: fullRequest });
    await send(db, { appointmentRequest: fullRequest });
    const notes = db.tables.conversation_crm_notes.filter((n) => n.metadata.kind === 'appointment_request');
    assert.equal(notes.length, 1);
    assert.equal(notes[0].company_id, COMPANY);
    assert.equal(db.tables.conversations[0].status, 'waiting_human');
    assert.equal(db.tables.conversations[0].attendance_mode, 'bot', 'o robô não é pausado sozinho');
    assert.equal(db.tables.contacts[0].phone, '5588999990000');
    assert.equal(db.tables.leads.length, 1);
    assert.equal(db.tables.leads[0].product_interest, 'Limpeza');
  });

  await test('Mudança no pedido gera uma segunda nota', async () => {
    const db = createDb();
    await send(db, { appointmentRequest: fullRequest });
    await send(db, { appointmentRequest: { ...fullRequest, preferredDateTime: '06/12 às 9h' } });
    assert.equal(db.tables.conversation_crm_notes.length, 2);
  });

  await test('Telefone de cliente existente: fichas não são unidas nem alteradas', async () => {
    const db = createDb();
    const customer = { id: CUSTOMER, company_id: COMPANY, name: 'Cliente Antigo', phone: '5588999990000', email: null };
    db.tables.contacts.push({ ...customer });
    for (let i = 0; i < 2; i++) {
      await send(db, { extractedLeadData: { name: 'Outra Pessoa', phone: '(88) 99999-0000', email: 'x@teste.test' } });
    }
    assert.deepEqual(db.tables.contacts.find((c) => c.id === CUSTOMER), customer);
    assert.equal(db.tables.contacts.length, 2);
    assert.equal(db.tables.conversations[0].contact_id, VISITOR);
    assert.equal(db.tables.leads[0].contact_id, VISITOR);
    assert.equal(db.tables.conversation_crm_notes.filter((n) => n.metadata.kind === 'possible_duplicate').length, 1);
  });

  await test('Pedido de atendente deixa a conversa aguardando humano, com uma nota', async () => {
    const db = createDb();
    await send(db, { requiresHumanHandover: true });
    await send(db, { requiresHumanHandover: true });
    assert.equal(db.tables.conversations[0].status, 'waiting_human');
    assert.equal(db.tables.conversation_crm_notes.filter((n) => n.metadata.kind === 'human_requested').length, 1);
  });

  await test('Conversa já assumida pela equipe não volta para a fila', async () => {
    const db = createDb({ status: 'in_human_care' });
    await send(db, { requiresHumanHandover: true });
    assert.equal(db.tables.conversations[0].status, 'in_human_care');
  });

  await test('Conversa comum não muda de situação nem cria nota', async () => {
    const db = createDb();
    await send(db, { isWarmSignal: true });
    assert.equal(db.tables.conversations[0].status, 'open');
    assert.equal(db.tables.conversation_crm_notes.length, 0);
  });

  await test('Falha ao gravar o pedido não é escondida', async () => {
    await assert.rejects(send(createDb({ failNotes: true }), { appointmentRequest: fullRequest }), /falha simulada/);
  });

  await test('Outra empresa não altera contato nem conversa', async () => {
    const db = createDb();
    await send(db, { appointmentRequest: fullRequest }, OTHER_COMPANY);
    assert.equal(db.tables.contacts[0].phone, null);
    assert.equal(db.tables.conversations[0].status, 'open');
  });

  await test('Prompt proíbe confirmar horário e pede o campo appointmentRequest', () => {
    const prompt = buildSystemPrompt(NICHE_PRESETS[0]);
    assert.ok(prompt.includes('NÃO vê a agenda'));
    assert.ok(prompt.includes('"appointmentRequest"'));
  });

  await test('Rota do widget renova o token quando a conversa muda; nada de união no código', () => {
    const server = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    assert.ok(server.includes('if (ensured.conversationId !== conversationId)'));
    const repo = fs.readFileSync(path.join(process.cwd(), 'server/tenantRepository.ts'), 'utf8');
    assert.ok(!repo.includes('reconcileSameCompanyPhoneContact'));
  });

  const passed = results.filter(Boolean).length;
  console.log(`\nResumo F8 (parte 1): ${passed}/${results.length} testes aprovados.`);
  if (passed !== results.length) process.exit(1);
}

main();
