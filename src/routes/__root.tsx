import { createRootRoute } from '@tanstack/react-router';
import { AppLayout } from '../app/AppLayout';
import { TabRouteSync } from '../app/TabRouteSync';
export const Route = createRootRoute({ component: () => (<><TabRouteSync /><AppLayout /></>) });