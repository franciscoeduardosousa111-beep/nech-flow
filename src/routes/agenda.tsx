import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useSession } from '../app/SessionProvider';
import { AgendaPanel } from '../components/agenda/AgendaPanel';
import { AppointmentPipeline } from '../components/agenda/AppointmentPipeline';
import { Tabs } from '../components/ui/custom/Tabs';

export const Route = createFileRoute('/agenda')({
  component: Page,
});

type Mode = 'calendar' | 'pipeline';

function Page() {
  const { isDemoDiagnostico } = useSession();
  const [mode, setMode] = useState<Mode>('calendar');

  // No modo demo, não mostra o alternador "Calendário | Funil" e renderiza só AgendaPanel
  if (isDemoDiagnostico) {
    return <AgendaPanel />;
  }

  return (
    <div className="space-y-5">
      <Tabs
        ariaLabel="Tipo de visão"
        items={[
          { id: 'calendar', label: 'Calendário' },
          { id: 'pipeline', label: 'Funil' },
        ]}
        activeId={mode}
        onChange={(id) => setMode(id === 'pipeline' ? 'pipeline' : 'calendar')}
      />

      <div role="tabpanel" id={`panel-${mode}`} aria-labelledby={`tab-${mode}`}>
        {mode === 'calendar' ? <AgendaPanel /> : <AppointmentPipeline />}
      </div>
    </div>
  );
}
