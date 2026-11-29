import { createFileRoute } from '@tanstack/react-router';
import { HelpPanel } from '../components/help/HelpPanel';

export const Route = createFileRoute('/ajuda')({
  component: Page,
});

function Page() {
  return <HelpPanel />;
}
