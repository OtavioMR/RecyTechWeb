import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AdminAuthProvider } from '@/features/admin/AdminAuthContext';
import { AuthProvider } from '@/features/auth/AuthContext';
import { RealtimeProvider } from '@/features/realtime/RealtimeContext';
import { ThemeProvider } from '@/features/theme/ThemeContext';
import { queryClient } from '@/lib/queryClient';

/**
 * Árvore raiz de provedores da aplicação (ErrorBoundary, Tema, TanStack Query,
 * sessões isoladas de Usuário/Catador e Administrador).
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RealtimeProvider>
              <AdminAuthProvider>
                {children}
              </AdminAuthProvider>
            </RealtimeProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
