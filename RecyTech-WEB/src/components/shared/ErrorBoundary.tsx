import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Barreira global de erro React para impedir tela branca em falhas inesperadas
 * de renderização, oferecendo recuperação imediata ao usuário.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Erro inesperado capturado pelo ErrorBoundary:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-dvh items-center justify-center bg-canvas px-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-forest">
              Algo inesperado aconteceu
            </h1>
            <p className="mt-2 text-base text-muted">
              Ocorreu uma falha ao exibir esta tela. Recarregue a página ou volte ao início.
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button variant="primary" onClick={() => window.location.reload()}>
                Recarregar página
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  window.location.href = '/';
                }}
              >
                Ir para o início
              </Button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
