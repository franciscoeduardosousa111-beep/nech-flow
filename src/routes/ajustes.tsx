import { createFileRoute } from '@tanstack/react-router';
import { CompanySettingsPanel } from '../components/settings/CompanySettingsPanel';
import { SettingsShell } from '../components/settings/SettingsShell';

export const Route = createFileRoute('/ajustes')({
  component: Page,
});

function Page() {
  return (
    <SettingsShell>
      <CompanySettingsPanel />
    </SettingsShell>
  );
}
