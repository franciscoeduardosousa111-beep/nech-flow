import { createFileRoute } from '@tanstack/react-router';
import { AgendaPanel } from '../components/agenda/AgendaPanel';

export const Route = createFileRoute('/agenda')({
  component: Page,
});

function Page() {
  return <AgendaPanel />;
}
