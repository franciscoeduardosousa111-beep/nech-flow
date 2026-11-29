import { createFileRoute } from '@tanstack/react-router';
import { StockPanel } from '../components/stock/StockPanel';

export const Route = createFileRoute('/estoque')({
  component: Page,
});

function Page() {
  return <StockPanel />;
}
