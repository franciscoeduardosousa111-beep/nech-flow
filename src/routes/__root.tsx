import { createRootRoute, useRouterState } from '@tanstack/react-router';
import { AppLayout } from '../app/AppLayout';
import { TabRouteSync } from '../app/TabRouteSync';
import { Outlet } from '@tanstack/react-router';

export const Route = createRootRoute({
  component: () => {
    const pathname = useRouterState({ select: (state) => state.location.pathname });
    const isDemo = pathname.startsWith('/demonstracao');
    if (isDemo) {
      return <Outlet />;
    }
    return (
      <>
        <TabRouteSync />
        <AppLayout />
      </>
    );
  },
});