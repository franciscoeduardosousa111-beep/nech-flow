import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const funil = fs.readFileSync(path.join(process.cwd(), 'src/components/agenda/AppointmentPipeline.tsx'), 'utf8');

describe('Etapa 6c-4 - Agenda: funil no visual novo', () => {
  it('usa PageHeading, Button e Select do tema', () => {
    for (const nome of ['PageHeading', 'Button', 'Select']) {
      expect(funil).toContain(`import { ${nome} } from '../ui/custom/${nome}'`);
      expect(funil).toContain(`<${nome}`);
    }
  });

  it('mantém arrastar, mover e a confirmação de cancelamento', () => {
    expect(funil).toContain('draggable={canWrite && !busyId}');
    expect(funil).toContain("e.dataTransfer.setData('text/plain', a.id)");
    expect(funil).toContain("void move(e.dataTransfer.getData('text/plain'), status)");
    expect(funil).toContain("if (!canWrite || busyId || !authAccessToken || !activeCompanyId) return;");
    expect(funil).toContain("status === 'cancelled' && !window.confirm(");
    expect(funil).toContain('parseKanbanStatus(e.target.value)');
  });

  it('só quem pode escrever vê o seletor; leitura mostra o aviso', () => {
    expect(funil).toContain('{canWrite && (');
    expect(funil).toContain('Seu acesso é somente leitura.');
    expect(funil).toContain('aria-label="Alterar situação"');
  });

  it('mantém a barra de período e o vocabulário do setor', () => {
    expect(funil).toContain('aria-label="Período anterior"');
    expect(funil).toContain('aria-label="Próximo período"');
    expect(funil).toContain("['week', 'Semana']");
    expect(funil).toContain("['month', 'Mês']");
    expect(funil).toContain('{txt.nenhum} nesta coluna.');
    expect(funil).toContain('Nenhuma mensagem é enviada');
  });

  it('só grava a situação: sem WhatsApp, relógio nem variável de ambiente', () => {
    expect(funil).not.toMatch(/wa\.me|buildWhatsAppLink|setInterval|node-cron|import\.meta\.env|process\.env/);
  });
});
