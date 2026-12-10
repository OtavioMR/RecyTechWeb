import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AdminAuthProvider } from '@/features/admin/AdminAuthContext';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ThemeProvider, useTheme } from '@/features/theme/ThemeContext';
import { queryClient } from '@/lib/queryClient';

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      theme={resolvedTheme}
      toastOptions={{
        duration: 4500,
      }}
    />
  );
}

/**
 * Árvore raiz de provedores da aplicação (ErrorBoundary, Tema, TanStack Query,
 * sessões isoladas de Usuário/Catador e Administrador, e Toasts).
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <AdminAuthProvider>
              {children}
              <ThemedToaster />
            </AdminAuthProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
