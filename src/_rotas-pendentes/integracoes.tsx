import { WidgetChannelPanel } from '../components/WidgetChannelPanel';
import { WebhookConfigPanel } from '../components/WebhookConfigPanel';

export default function Integracoes() {
  return (
    <div className="grid grid-cols-1 gap-6 min-h-screen">
      <WidgetChannelPanel />
      <WebhookConfigPanel />
    </div>
  );
}