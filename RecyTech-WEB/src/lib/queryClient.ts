import { QueryClient } from '@tanstack/react-query';
import { isNonRetryableClientError } from './errors';

/**
 * Intervalo de polling ao vivo para acompanhamento de coletas (12 segundos = 5 req/min),
 * mantendo folga confortável abaixo do `ThrottlerGuard` global (60 req/min).
 */
export const LIVE_POLLING_MS = 12_000;

/**
 * Instância única do `QueryClient` configurada para evitar rajadas de requisição
 * ao trocar de aba e suprimir retentativas em erros `4xx` do cliente.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (isNonRetryableClientError(error)) {
          return false;
        }
        return failureCount < 1;
      },
    },
    mutations: {
      retry: false,
    },
  },
});
