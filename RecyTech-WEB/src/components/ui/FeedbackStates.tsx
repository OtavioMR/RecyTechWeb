import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './Button';

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-surface-subtle ${className}`}
    />
  );
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

/**
 * Estado vazio informativo com orientação clara para o próximo passo do usuário.
 */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-subtle text-forest">
        {icon}
      </div>
      <h3 className="mt-4 font-display text-base font-semibold text-forest">{title}</h3>
      <p className="mt-1.5 max-w-md text-base text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

/**
 * Estado de erro recuperável para falhas de API/rede, evitando telas quebradas.
 */
export function ErrorState({
  title = 'Não foi possível carregar os dados',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-status-cancel-fg/25 bg-surface px-6 py-10 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-status-cancel-bg text-status-cancel-fg">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-display text-base font-semibold text-forest">{title}</h3>
      <p className="mt-1.5 max-w-md text-base text-muted">{message}</p>
      {onRetry && (
        <div className="mt-5">
          <Button variant="outline" onClick={onRetry} leftIcon={<RefreshCw className="h-4 w-4" />}>
            Tentar novamente
          </Button>
        </div>
      )}
    </div>
  );
}
