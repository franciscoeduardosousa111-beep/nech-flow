import { createFileRoute } from '@tanstack/react-router';
import { SettingsShell } from '../components/settings/SettingsShell';
import { TeamPanel } from '../components/team/TeamPanel';

export const Route = createFileRoute('/equipe')({
  component: Page,
});

function Page() {
  return (
    <SettingsShell>
      <TeamPanel />
    </SettingsShell>
  );
}
