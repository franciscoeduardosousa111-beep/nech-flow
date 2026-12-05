import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const form = fs.readFileSync(path.join(process.cwd(), 'src/components/agenda/AppointmentForm.tsx'), 'utf8');
const picker = form.slice(form.indexOf('export function CustomerPicker'));

describe('Etapa 6c-3 - Agenda: formulário de agendamento no visual novo', () => {
  it('usa Input, Select, Toggle e Button do tema', () => {
    for (const nome of ['Input', 'Select', 'Toggle', 'Button']) {
      expect(form).toContain(`import { ${nome} } from '../ui/custom/${nome}'`);
      expect(form).toContain(`<${nome}`);
    }
  });

  it('mantém a lógica de validação e de envio', () => {
    expect(form).toContain('onValidationError(`Escolha o ${txt.clienteMin} ${txt.deArtigo} ${txt.singular}.`)');
    expect(form).toContain("onValidationError('O horário de término deve ser diferente do início.')");
    expect(form).toContain("onValidationError('Data ou horário inválido.')");
    expect(form).toContain('zonedToUtc(form.date, form.start, timeZone)');
    expect(form).toContain('if (!initial && picked) payload.contact_id = picked.id;');
    expect(form).toContain('export function addMinutesToTime');
  });

  it('o vocabulário continua vindo do setor e a situação só aparece ao editar', () => {
    expect(form).toContain('textosVertical(vertical)');
    expect(form).toContain('label={txt.profissional}');
    expect(form).toContain('{initial && (');
    expect(form).not.toContain('Escolha o cliente do agendamento');
    expect(form).not.toContain('Cadastre o cliente primeiro');
  });

  it('o campo de observações tem rótulo ligado ao campo', () => {
    expect(form).toContain('const notesId = React.useId();');
    expect(form).toContain('htmlFor={notesId}');
    expect(form).toContain('id={notesId}');
  });

  it('o seletor de cliente continua exportado (o Financeiro também usa) e com a mesma interface', () => {
    expect(form).toContain('export function CustomerPicker');
    expect(picker).toContain("status: 'active'");
    expect(picker).toContain('onPick({ id: c.id, name: c.name })');
    expect(picker).toContain('onPick(null)');
    expect(fs.readFileSync(path.join(process.cwd(), 'src/components/finance/EntryForm.tsx'), 'utf8')).toContain(
      "import { CustomerPicker } from '../agenda/AppointmentForm'",
    );
  });

  it('sem relógio, variável de ambiente nem envio automático', () => {
    expect(form).not.toMatch(/setInterval|node-cron|cron\.schedule|import\.meta\.env|process\.env/);
  });
});
