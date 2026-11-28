import { createFileRoute } from '@tanstack/react-router';
import { CustomerDetailPanel } from '../components/customers/CustomerDetailPanel';

export const Route = createFileRoute('/clientes/$id')({
  component: Page,
});

function Page() {
  const { id } = Route.useParams();
  return <CustomerDetailPanel customerId={id} />;
}
