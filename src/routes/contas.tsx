import { createFileRoute } from '@tanstack/react-router';
import { AccountsPanel } from '../components/settings/AccountsPanel';
import { SettingsShell } from '../components/settings/SettingsShell';

export const Route = createFileRoute('/contas')({
  component: Page,
});

function Page() {
  return (
    <SettingsShell>
      <AccountsPanel />
    </SettingsShell>
  );
}
