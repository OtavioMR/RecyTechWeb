import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Eye } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderTimeline } from '@/components/shared/OrderTimeline';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StatusPill } from '@/components/ui/StatusPill';
import { CancelPedidoDialog } from '@/features/morador/CancelPedidoDialog';
import { moradorService } from '@/features/morador/morador.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { formatAddressLine, formatDateTime } from '@/lib/maps';
import { LIVE_POLLING_MS } from '@/lib/queryClient';
import { QuantidadeItem, StatusPedido, type Pedido } from '@/types/api';

type FilterTab = 'todas' | 'ativas' | 'concluidas' | 'canceladas';

const ACTIVE_STATUSES = new Set<StatusPedido>([
  StatusPedido.PENDENTE,
  StatusPedido.ACEITO,
  StatusPedido.A_CAMINHO,
  StatusPedido.EM_COLETA,
]);

const VOLUME_LABELS: Record<QuantidadeItem, string> = {
  [QuantidadeItem.POUCO]: 'Pouco',
  [QuantidadeItem.MEDIO]: 'Médio',
  [QuantidadeItem.MUITO]: 'Muito',
};

/**
 * Histórico e acompanhamento de todas as solicitações de coleta do Morador.
 */
export function MoradorColetasPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<FilterTab>('todas');
  const [detailPedido, setDetailPedido] = useState<Pedido | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Pedido | null>(null);

  const pedidosQuery = useQuery({
    queryKey: ['morador', 'pedidos'],
    queryFn: () => moradorService.listMeusPedidos(),
    refetchInterval: (query) => {
      const hasActive = query.state.data?.some((p) => ACTIVE_STATUSES.has(p.status));
      return hasActive ? LIVE_POLLING_MS : false;
    },
    refetchIntervalInBackground: false,
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo?: string }) =>
      moradorService.cancelarPedido(id, { motivoCancelamento: motivo }),
    onSuccess: (updated) => {
      toast.success('Solicitação cancelada.');
      setCancelTarget(null);
      if (detailPedido?.id === updated.id) {
        setDetailPedido(updated);
      }
      void qc.invalidateQueries({ queryKey: ['morador', 'pedidos'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível cancelar a coleta.');
    },
  });

  const filtered = useMemo(() => {
    const list = pedidosQuery.data ?? [];
    if (filter === 'ativas') return list.filter((p) => ACTIVE_STATUSES.has(p.status));
    if (filter === 'concluidas') return list.filter((p) => p.status === StatusPedido.CONCLUIDO);
    if (filter === 'canceladas') return list.filter((p) => p.status === StatusPedido.CANCELADO);
    return list;
  }, [pedidosQuery.data, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Minhas coletas</h1>
          <p className="mt-1 text-base text-muted">
            Acompanhe pedidos em andamento e consulte seu histórico de retiradas.
          </p>
        </div>

        <SegmentedControl<FilterTab>
          ariaLabel="Filtrar coletas por situação"
          value={filter}
          onChange={setFilter}
          size="sm"
          options={[
            { value: 'todas', label: 'Todas' },
            { value: 'ativas', label: 'Em andamento' },
            { value: 'concluidas', label: 'Concluídas' },
            { value: 'canceladas', label: 'Canceladas' },
          ]}
        />
      </div>

      {pedidosQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : pedidosQuery.isError ? (
        <ErrorState
          message={parseApiError(pedidosQuery.error).message}
          onRetry={() => void pedidosQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="Nenhuma coleta encontrada"
          description={
            filter === 'todas'
              ? 'Você ainda não realizou nenhuma solicitação de coleta.'
              : 'Não há coletas nesta categoria no momento.'
          }
          action={
            filter === 'todas' ? (
              <Link to="/morador">
                <Button variant="primary">Solicitar primeira coleta</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((pedido) => {
            const canCancel =
              pedido.status === StatusPedido.PENDENTE || pedido.status === StatusPedido.ACEITO;

            return (
              <article
                key={pedido.id}
                className="rounded-2xl border border-border bg-surface p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-base font-bold text-forest tabular-nums">
                        Coleta #{pedido.id}
                      </h2>
                      <StatusPill status={pedido.status} />
                    </div>
                    <p className="mt-1 text-sm text-muted tabular-nums">
                      Criada em {formatDateTime(pedido.criadoEm)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Eye className="h-4 w-4" />}
                      onClick={() => setDetailPedido(pedido)}
                    >
                      Detalhes
                    </Button>
                    {canCancel && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-status-cancel-fg hover:bg-status-cancel-bg"
                        onClick={() => setCancelTarget(pedido)}
                      >
                        Cancelar
                      </Button>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-base text-ink">{formatAddressLine(pedido.endereco)}</p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {pedido.itens.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-surface-subtle px-2.5 py-1 text-sm text-forest"
                    >
                      <span>{item.tipoLixo.nome}</span>
                      <span className="text-muted">({VOLUME_LABELS[item.quantidade]})</span>
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(detailPedido)}
        onOpenChange={(open) => {
          if (!open) setDetailPedido(null);
        }}
        title={detailPedido ? `Detalhes da coleta #${detailPedido.id}` : 'Detalhes'}
        maxWidthClass="max-w-xl"
      >
        {detailPedido && (
          <div className="space-y-5">
            <OrderTimeline
              status={detailPedido.status}
              cancelReason={detailPedido.motivoCancelamento}
            />

            <div className="grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2">
              <div>
                <p className="font-medium text-muted">Status atual</p>
                <div className="mt-1">
                  <StatusPill status={detailPedido.status} />
                </div>
              </div>
              <div>
                <p className="font-medium text-muted">Catador responsável</p>
                <p className="mt-1 text-base text-ink">
                  {detailPedido.catador?.nomeCompleto ?? 'Ainda não atribuído'}
                </p>
              </div>
              <div>
                <p className="font-medium text-muted">Solicitado em</p>
                <p className="mt-1 text-ink tabular-nums">{formatDateTime(detailPedido.criadoEm)}</p>
              </div>
              {detailPedido.aceitoEm && (
                <div>
                  <p className="font-medium text-muted">Aceito em</p>
                  <p className="mt-1 text-ink tabular-nums">{formatDateTime(detailPedido.aceitoEm)}</p>
                </div>
              )}
              {detailPedido.concluidoEm && (
                <div>
                  <p className="font-medium text-muted">Concluído em</p>
                  <p className="mt-1 text-ink tabular-nums">
                    {formatDateTime(detailPedido.concluidoEm)}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-sm font-medium text-muted">Endereço</p>
              <p className="mt-1 text-base text-ink">{formatAddressLine(detailPedido.endereco)}</p>
            </div>

            {detailPedido.observacao && (
              <div className="border-t border-border pt-4">
                <p className="text-sm font-medium text-muted">Observação</p>
                <p className="mt-1 text-base text-ink">{detailPedido.observacao}</p>
              </div>
            )}
          </div>
        )}
      </Dialog>

      <CancelPedidoDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        isLoading={cancelMutation.isPending}
        onConfirm={(motivo) => {
          if (cancelTarget) {
            cancelMutation.mutate({ id: cancelTarget.id, motivo });
          }
        }}
      />
    </div>
  );
}
