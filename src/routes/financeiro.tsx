import { createFileRoute } from '@tanstack/react-router';
import { FinancePanel } from '../components/finance/FinancePanel';

export const Route = createFileRoute('/financeiro')({
  component: Page,
});

function Page() {
  return <FinancePanel />;
}
