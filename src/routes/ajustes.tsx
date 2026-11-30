import { createFileRoute } from '@tanstack/react-router';
import { useVertical } from '../hooks/useVertical';
import { textosVertical } from '../lib/verticalText';
import { CompanySettingsPanel } from '../components/settings/CompanySettingsPanel';
import { SettingsShell } from '../components/settings/SettingsShell';

export const Route = createFileRoute('/ajustes')({
  component: Page,
});

function Page() {
  const { key: verticalKey, data: vertical } = useVertical();
  const txt = textosVertical(vertical);

  return (
    <SettingsShell>
      <CompanySettingsPanel>{/* vertical labels available via txt */}</CompanySettingsPanel>
    </SettingsShell>
  );
}