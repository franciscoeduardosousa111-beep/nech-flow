import { createFileRoute } from '@tanstack/react-router';
import { PriceTablesPanel } from '../components/settings/PriceTablesPanel';
import { SettingsShell } from '../components/settings/SettingsShell';

export const Route = createFileRoute('/tabelas')({
  component: Page,
});

function Page() {
  return (
    <SettingsShell>
      <PriceTablesPanel />
    </SettingsShell>
  );
}
