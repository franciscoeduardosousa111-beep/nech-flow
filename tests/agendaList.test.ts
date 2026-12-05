import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const painel = fs.readFileSync(path.join(process.cwd(), 'src/components/agenda/AgendaPanel.tsx'), 'utf8');
const ramoDemo = painel.slice(painel.indexOf('if (isDemoDiagnostico)'), painel.indexOf('if (!isAuthenticatedWorkspace)'));
const linha = painel.slice(painel.indexOf('function AppointmentRow'), painel.indexOf('function ConfirmationBox'));

describe('Etapa 6c-2 - Agenda: lista do dia e ações no visual novo', () => {
  it('usa Card, Badge, Select, EmptyState e Button do tema', () => {
    for (const nome of ['Card', 'Badge', 'Select', 'EmptyState', 'Button']) {
      expect(painel).toContain(`<${nome}`);
      expect(painel).toContain(`import { ${nome} } from '../ui/custom/${nome}'`);
    }
  });

  it('a linha do agendamento mantém todas as ações e a barra colorida da situação', () => {
    expect(linha).toContain('meta.bar');
    expect(linha).toContain('aria-label="Alterar situação"');
    expect(linha).toContain('props.onChangeStatus(e.target.value as AppointmentStatus)');
    expect(linha).toContain('Confirmar pelo WhatsApp');
    expect(linha).toContain('onClick={props.onEdit}');
    expect(linha).toContain('{canWrite && (');
    expect(linha).toContain('to={`/clientes/${a.contact_id}` as never}');
  });

  it('o estado vazio e o vocabulário continuam vindo do setor', () => {
    expect(painel).toContain('${txt.nenhum} neste período.');
    expect(painel).toContain('"${txt.novo}"');
    expect(painel).not.toContain('Nenhum agendamento neste período');
  });

  it('WhatsApp continua só por clique do usuário', () => {
    expect(painel).toContain('Nada é enviado sozinho');
    expect(painel).toContain('target="_blank"');
    expect(painel).toContain('rel="noopener noreferrer"');
    expect(painel).not.toMatch(/setInterval|setTimeout/);
  });

  it('o ramo demo continua só de exemplo, sem rede e sem ações', () => {
    expect(ramoDemo).toContain('Exemplo fictício — nada é salvo');
    expect(ramoDemo).toContain('<Card');
    expect(ramoDemo).not.toContain('fetch(');
    expect(ramoDemo).not.toContain('onClick');
    expect(ramoDemo).not.toContain('onChange');
  });
});
