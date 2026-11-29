import { createFileRoute } from '@tanstack/react-router';
import { SettingsShell } from '../components/settings/SettingsShell';
import { QuestionnaireTemplatesPanel } from '../components/settings/QuestionnaireTemplatesPanel';

export const Route = createFileRoute('/questionarios')({
  component: QuestionariosPage,
});

function QuestionariosPage() {
  return (
    <SettingsShell>
      <QuestionnaireTemplatesPanel />
    </SettingsShell>
  );
}