import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Eye } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderTimeline } from '@/components/shared/OrderTimeline';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState } from '@/components/ui/FeedbackStates';
import { PedidoCardSkeleton } from '@/components/ui/Skeletons';
import { StatusPill } from '@/components/ui/StatusPill';
import { CancelPedidoDialog } from '@/features/morador/CancelPedidoDialog';
import { moradorService } from '@/features/morador/morador.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { formatAddressLine, formatDateTime } from '@/lib/maps';
import { LIVE_POLLING_MS } from '@/lib/queryClient';
import { getVolumeMeta } from '@/lib/volume';
import { StatusPedido, type Pedido } from '@/types/api';

const ACTIVE_STATUSES = new Set<StatusPedido>([
  StatusPedido.PENDENTE,
  StatusPedido.ACEITO,
  StatusPedido.A_CAMINHO,
  StatusPedido.EM_COLETA,
]);

/**
 * Histórico e acompanhamento de solicitações de coleta do Morador.
 * Layout limpo estilo Atividade Uber/99: em andamento no topo e histórico cronológico abaixo.
 */
export function MoradorColetasPage() {
  const qc = useQueryClient();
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

  const activeList = useMemo(
    () => (pedidosQuery.data ?? []).filter((p) => ACTIVE_STATUSES.has(p.status)),
    [pedidosQuery.data],
  );

  const historyList = useMemo(
    () => (pedidosQuery.data ?? []).filter((p) => !ACTIVE_STATUSES.has(p.status)),
    [pedidosQuery.data],
  );

  const renderPedidoCard = (pedido: Pedido, isActiveCard: boolean) => {
    const canCancel =
      pedido.status === StatusPedido.PENDENTE || pedido.status === StatusPedido.ACEITO;

    return (
      <article
        key={pedido.id}
        className={[
          'rounded-2xl border bg-surface p-4',
          isActiveCard ? 'border-emerald/40 shadow-xs' : 'border-border',
        ].join(' ')}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="font-display text-base font-bold text-forest tabular-nums">
                Coleta #{pedido.id}
              </h3>
              <StatusPill status={pedido.status} />
            </div>
            <p className="mt-1 text-sm text-muted tabular-nums">
              Solicitada em {formatDateTime(pedido.criadoEm)}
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

        {isActiveCard && (
          <div className="mt-4">
            <OrderTimeline
              status={pedido.status}
              cancelReason={pedido.motivoCancelamento}
            />
          </div>
        )}

        <p className="mt-2.5 text-sm text-ink">
          {pedido.endereco.apelido ? `${pedido.endereco.apelido} — ` : ''}
          {formatAddressLine(pedido.endereco)}
        </p>

        {pedido.catador && (
          <div className="mt-2.5 flex items-center gap-2 text-sm text-muted">
            <UserAvatar
              name={pedido.catador.nomeCompleto}
              avatarUrl={pedido.catador.avatarUrl}
              size="sm"
            />
            <span>Catador: {pedido.catador.nomeCompleto}</span>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {pedido.itens.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1.5 rounded-lg bg-surface-subtle px-2.5 py-1 text-xs font-medium text-forest"
            >
              <span>{item.tipoLixo.nome}</span>
              <span className="text-muted">({getVolumeMeta(item.quantidade).shortLabel})</span>
            </span>
          ))}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-forest">Minhas coletas</h1>
        <p className="mt-0.5 text-sm text-muted">
          Acompanhe sua coleta atual e consulte o histórico de retiradas realizadas.
        </p>
      </div>

      {pedidosQuery.isLoading ? (
        <PedidoCardSkeleton count={3} variant="morador" />
      ) : pedidosQuery.isError ? (
        <ErrorState
          message={parseApiError(pedidosQuery.error).message}
          onRetry={() => void pedidosQuery.refetch()}
        />
      ) : (pedidosQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="Nenhuma coleta solicitada"
          description="Quando você chamar um catador, o acompanhamento e o histórico aparecerão aqui."
          action={
            <Link to="/morador">
              <Button variant="primary">Solicitar primeira coleta</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {activeList.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-forest">Em andamento</h2>
              <div className="space-y-2.5">
                {activeList.map((pedido) => renderPedidoCard(pedido, true))}
              </div>
            </section>
          )}

          {historyList.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-forest">Histórico de coletas</h2>
              <div className="space-y-2.5">
                {historyList.map((pedido) => renderPedidoCard(pedido, false))}
              </div>
            </section>
          )}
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
