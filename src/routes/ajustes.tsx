import { createFileRoute } from '@tanstack/react-router';
import { CompanySettingsPanel } from '../components/settings/CompanySettingsPanel';

export const Route = createFileRoute('/ajustes')({
  component: Page,
});

function Page() {
  return <CompanySettingsPanel />;
}
