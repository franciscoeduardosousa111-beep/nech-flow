import { createFileRoute } from '@tanstack/react-router';
import { SettingsShell } from '../components/settings/SettingsShell';
import { QuestionnaireTemplatesPanel } from '../components/settings/QuestionnaireTemplatesPanel';
import { DocumentTemplatesPanel } from '../components/settings/DocumentTemplatesPanel';

export const Route = createFileRoute('/questionarios')({
  component: QuestionariosPage,
});

function QuestionariosPage() {
  return (
    <SettingsShell>
      <QuestionnaireTemplatesPanel />
      <div className="mt-10">
        <DocumentTemplatesPanel />
      </div>
    </SettingsShell>
  );
}