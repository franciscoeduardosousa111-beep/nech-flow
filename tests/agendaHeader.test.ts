import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const rota = read('src/routes/agenda.tsx');
const painel = read('src/components/agenda/AgendaPanel.tsx');
const grade = read('src/components/agenda/AgendaMonthGrid.tsx');
const ramoDemo = painel.slice(painel.indexOf('if (isDemoDiagnostico)'), painel.indexOf('if (!isAuthenticatedWorkspace)'));

describe('Etapa 6c-1 - Agenda: cabeçalho, abas e grade do mês no visual novo', () => {
  it('a rota usa o componente Tabs com Calendário e Funil e mantém a demo só com o calendário', () => {
    expect(rota).toContain("from '../components/ui/custom/Tabs'");
    expect(rota).toContain('ariaLabel="Tipo de visão"');
    expect(rota).toContain("label: 'Calendário'");
    expect(rota).toContain("label: 'Funil'");
    expect(rota).toContain('<AgendaPanel />');
    expect(rota).toContain('<AppointmentPipeline />');
    const demo = rota.slice(rota.indexOf('if (isDemoDiagnostico)'), rota.indexOf('return <AgendaPanel />;') + 30);
    expect(demo).not.toContain('Tabs');
  });

  it('o painel usa PageHeading, Button e Input do tema', () => {
    expect(painel).toContain("from '../ui/custom/PageHeading'");
    expect(painel).toContain('<PageHeading');
    expect(painel).toContain('<Button');
    expect(painel).toContain('<Input');
  });

  it('só quem pode escrever vê o botão de novo; os textos continuam vindo do setor', () => {
    expect(painel).toContain('canWrite ? (');
    expect(painel).toContain('{txt.novo}');
    expect(painel).toContain('{txt.nenhum} neste período.');
  });

  it('mantém a barra de datas e o modo Dia/Semana/Mês', () => {
    expect(painel).toContain('aria-label="Período anterior"');
    expect(painel).toContain('aria-label="Próximo período"');
    expect(painel).toContain('aria-label="Escolher data"');
    expect(painel).toContain("['day', 'Dia']");
    expect(painel).toContain("['week', 'Semana']");
    expect(painel).toContain("['month', 'Mês']");
  });

  it('o ramo demo continua só de exemplo: botões travados, selo e nada de rede', () => {
    expect(ramoDemo).toContain('Exemplo fictício — nada é salvo');
    expect(ramoDemo).toContain('<Button variant="primary" disabled');
    expect(ramoDemo).not.toContain('fetch(');
    expect(ramoDemo).not.toContain('onClick');
  });

  it('a grade do mês só mostra: clique abre o dia, tem legenda e não altera dados', () => {
    expect(grade).toContain('onClick={() => onSelectDay(day)}');
    expect(grade).toContain('aria-label="Legenda das situações"');
    expect(grade).toContain('APPOINTMENT_STATUS_ORDER');
    expect(grade).not.toMatch(/\.(delete|remove|set)\(/);
    expect(grade).not.toContain('fetch(');
  });
});
