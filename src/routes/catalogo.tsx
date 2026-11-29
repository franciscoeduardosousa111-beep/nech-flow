import { createFileRoute } from '@tanstack/react-router';
import { CatalogPanel } from '../components/settings/CatalogPanel';
import { SettingsShell } from '../components/settings/SettingsShell';

export const Route = createFileRoute('/catalogo')({
  component: Page,
});

function Page() {
  return (
    <SettingsShell>
      <CatalogPanel />
    </SettingsShell>
  );
}
