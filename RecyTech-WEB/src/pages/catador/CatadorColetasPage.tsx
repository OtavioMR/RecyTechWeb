import { useQuery } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import { useMemo } from 'react';
import { EmptyState, ErrorState } from '@/components/ui/FeedbackStates';
import { PedidoCardSkeleton } from '@/components/ui/Skeletons';
import { StatusPill } from '@/components/ui/StatusPill';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { ActivePickupPanel } from '@/features/catador/ActivePickupPanel';
import { catadorService } from '@/features/catador/catador.service';
import { useRealtime } from '@/features/realtime/RealtimeContext';
import { parseApiError } from '@/lib/errors';
import { formatAddressLine, formatDateTime } from '@/lib/maps';
import { LIVE_POLLING_MS } from '@/lib/queryClient';
import { getVolumeMeta } from '@/lib/volume';
import { StatusPedido } from '@/types/api';

const ACTIVE_STATUSES = new Set<StatusPedido>([
  StatusPedido.ACEITO,
  StatusPedido.A_CAMINHO,
  StatusPedido.EM_COLETA,
]);

/**
 * Painel de corridas ativas e histórico de coletas do Catador (`/pedidos/meus`).
 */
export function CatadorColetasPage() {
  const { isConnected } = useRealtime();
  const coletasQuery = useQuery({
    queryKey: ['catador', 'coletas'],
    queryFn: () => catadorService.listMinhasColetas(),
    refetchInterval: (query) => {
      if (isConnected) return false;
      const hasActive = query.state.data?.some((p) => ACTIVE_STATUSES.has(p.status));
      return hasActive ? LIVE_POLLING_MS : false;
    },
    refetchIntervalInBackground: false,
  });

  const activeOrders = useMemo(
    () => (coletasQuery.data ?? []).filter((p) => ACTIVE_STATUSES.has(p.status)),
    [coletasQuery.data],
  );

  const historyOrders = useMemo(
    () => (coletasQuery.data ?? []).filter((p) => !ACTIVE_STATUSES.has(p.status)),
    [coletasQuery.data],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest">Minhas coletas</h1>
        <p className="mt-1 text-base text-muted">
          Conduza suas retiradas em andamento e acompanhe o histórico concluído.
        </p>
      </div>

      {coletasQuery.isLoading ? (
        <div className="space-y-4">
          <PedidoCardSkeleton count={1} variant="catador-active" />
          <PedidoCardSkeleton count={2} variant="morador" />
        </div>
      ) : coletasQuery.isError ? (
        <ErrorState
          message={parseApiError(coletasQuery.error).message}
          onRetry={() => void coletasQuery.refetch()}
        />
      ) : (coletasQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="Nenhuma coleta registrada"
          description="Aceite uma solicitação no Radar de Coletas para iniciar seu histórico."
        />
      ) : (
        <div className="space-y-8">
          {activeOrders.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-forest">Em andamento</h2>
              <div className="space-y-4">
                {activeOrders.map((pedido) => (
                  <ActivePickupPanel key={pedido.id} pedido={pedido} />
                ))}
              </div>
            </section>
          )}

          {historyOrders.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-forest">Histórico de coletas</h2>
              <div className="space-y-3">
                {historyOrders.map((pedido) => (
                  <article
                    key={pedido.id}
                    className="rounded-2xl border border-border bg-surface p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="font-display text-base font-bold text-forest tabular-nums">
                            Coleta #{pedido.id}
                          </h3>
                          <StatusPill status={pedido.status} />
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 text-sm text-muted tabular-nums">
                          <UserAvatar
                            name={pedido.usuario.nomeCompleto}
                            avatarUrl={pedido.usuario.avatarUrl}
                            size="sm"
                          />
                          <span>
                            {pedido.usuario.nomeCompleto} • {formatDateTime(pedido.criadoEm)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 text-base text-ink">{formatAddressLine(pedido.endereco)}</p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {pedido.itens.map((item) => (
                        <span
                          key={item.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-surface-subtle px-2.5 py-1 text-xs font-medium text-forest"
                        >
                          <span>{item.tipoLixo.nome}</span>
                          <span className="text-muted">
                            ({getVolumeMeta(item.quantidade).shortLabel})
                          </span>
                        </span>
                      ))}
                    </div>

                    {pedido.motivoCancelamento && (
                      <p className="mt-3 text-sm text-status-cancel-fg">
                        Motivo: {pedido.motivoCancelamento}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
