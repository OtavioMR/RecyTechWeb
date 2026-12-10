import { getStatusLabel } from '@/lib/maps';
import { StatusPedido } from '@/types/api';

const STATUS_CLASSES: Record<StatusPedido, string> = {
  [StatusPedido.PENDENTE]: 'bg-status-pending-bg text-status-pending-fg',
  [StatusPedido.ACEITO]: 'bg-status-active-bg text-status-active-fg',
  [StatusPedido.A_CAMINHO]: 'bg-status-active-bg text-status-active-fg',
  [StatusPedido.EM_COLETA]: 'bg-status-progress-bg text-status-progress-fg',
  [StatusPedido.CONCLUIDO]: 'bg-status-done-bg text-status-done-fg',
  [StatusPedido.CANCELADO]: 'bg-status-cancel-bg text-status-cancel-fg',
};

/**
 * Indicador semântico reservado exclusivamente para estados operacionais reais
 * de pedidos de coleta e registros ativos/inativos em tabelas administrativas.
 */
export function StatusPill({ status }: { status: StatusPedido }) {
  const classes = STATUS_CLASSES[status] ?? 'bg-surface-subtle text-muted';

  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-sm font-medium ${classes}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

export function ActivePill({ active }: { active: boolean }) {
  return (
    <span
      className={[
        'inline-flex items-center rounded-md px-2.5 py-1 text-sm font-medium',
        active
          ? 'bg-status-done-bg text-status-done-fg'
          : 'bg-surface-subtle text-muted',
      ].join(' ')}
    >
      {active ? 'Ativo' : 'Inativo'}
    </span>
  );
}
