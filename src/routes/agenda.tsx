import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useSession } from '../app/SessionProvider';
import { AgendaPanel } from '../components/agenda/AgendaPanel';
import { AppointmentPipeline } from '../components/agenda/AppointmentPipeline';

export const Route = createFileRoute('/agenda')({
  component: Page,
});

function Page() {
  const { isDemoDiagnostico } = useSession();
  const [mode, setMode] = useState<'calendar' | 'pipeline'>('calendar');

  // No modo demo, não mostra o alternador "Calendário | Funil" e renderiza só AgendaPanel
  if (isDemoDiagnostico) {
    return <AgendaPanel />;
  }

  return (
    <div className="space-y-5">
      <div role="group" aria-label="Tipo de visão" className="inline-flex rounded-xl bg-gray-100 p-1">
        {(
          [
            ['calendar', 'Calendário'],
            ['pipeline', 'Funil'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              mode === key ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'calendar' ? <AgendaPanel /> : <AppointmentPipeline />}
    </div>
  );
}
