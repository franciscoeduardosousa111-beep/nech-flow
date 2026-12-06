import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';

// strictNullChecks está desligado no projeto; o cast evita o erro de tipo do TanStack.
// Remover o cast quando o strictNullChecks for ligado.
export const router = createRouter({ routeTree } as never);