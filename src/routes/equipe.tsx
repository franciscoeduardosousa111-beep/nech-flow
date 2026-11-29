import { createFileRoute } from '@tanstack/react-router';
import { TeamPanel } from '../components/team/TeamPanel';

export const Route = createFileRoute('/equipe')({
  component: Page,
});

function Page() {
  return <TeamPanel />;
}
