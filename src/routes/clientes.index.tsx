import { createFileRoute } from '@tanstack/react-router';
import { CustomersPanel } from '../components/customers/CustomersPanel';

export const Route = createFileRoute('/clientes/')({
  component: Page,
});

function Page() {
  return <CustomersPanel />;
}
