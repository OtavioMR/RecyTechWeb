import { Check } from 'lucide-react';
import { StatusPedido } from '@/types/api';

const STEPS: Array<{ status: StatusPedido; label: string }> = [
  { status: StatusPedido.PENDENTE, label: 'Solicitado' },
  { status: StatusPedido.ACEITO, label: 'Aceito' },
  { status: StatusPedido.A_CAMINHO, label: 'A caminho' },
  { status: StatusPedido.EM_COLETA, label: 'Em coleta' },
  { status: StatusPedido.CONCLUIDO, label: 'Concluída' },
];

const STATUS_INDEX: Record<StatusPedido, number> = {
  [StatusPedido.PENDENTE]: 0,
  [StatusPedido.ACEITO]: 1,
  [StatusPedido.A_CAMINHO]: 2,
  [StatusPedido.EM_COLETA]: 3,
  [StatusPedido.CONCLUIDO]: 4,
  [StatusPedido.CANCELADO]: -1,
};

/**
 * Linha do tempo visual da máquina de estados real de uma coleta (`Pedido`),
 * oferecendo feedback claro de progresso para Moradores e Catadores.
 */
export function OrderTimeline({
  status,
  cancelReason,
}: {
  status: StatusPedido;
  cancelReason?: string | null;
}) {
  if (status === StatusPedido.CANCELADO) {
    return (
      <div className="rounded-xl border border-status-cancel-fg/20 bg-status-cancel-bg px-4 py-3 text-sm text-status-cancel-fg">
        <p className="font-semibold">Coleta cancelada</p>
        {cancelReason && <p className="mt-1 text-status-cancel-fg/90">Motivo: {cancelReason}</p>}
      </div>
    );
  }

  const activeIndex = STATUS_INDEX[status] ?? 0;

  return (
    <ol aria-label="Progresso da coleta" className="grid grid-cols-5 gap-2">
      {STEPS.map((step, index) => {
        const isDone = index < activeIndex || status === StatusPedido.CONCLUIDO;
        const isCurrent = index === activeIndex && status !== StatusPedido.CONCLUIDO;

        return (
          <li key={step.status} className="flex flex-col items-center text-center">
            <div className="flex w-full items-center">
              <div
                className={`h-0.5 flex-1 ${
                  index === 0
                    ? 'bg-transparent'
                    : index <= activeIndex
                      ? 'bg-emerald'
                      : 'bg-border'
                }`}
              />
              <div
                className={[
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums',
                  'transition-colors duration-200',
                  isDone
                    ? 'border-emerald bg-emerald text-white'
                    : isCurrent
                      ? 'border-teal bg-status-active-bg text-teal ring-2 ring-teal/20'
                      : 'border-border bg-surface text-muted',
                ].join(' ')}
              >
                {isDone ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
              </div>
              <div
                className={`h-0.5 flex-1 ${
                  index === STEPS.length - 1
                    ? 'bg-transparent'
                    : index < activeIndex
                      ? 'bg-emerald'
                      : 'bg-border'
                }`}
              />
            </div>
            <span
              className={`mt-1.5 text-xs leading-tight ${
                isDone || isCurrent ? 'font-medium text-forest' : 'text-muted'
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
