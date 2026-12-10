import { useQuery } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StatusPill } from '@/components/ui/StatusPill';
import { ActivePickupPanel } from '@/features/catador/ActivePickupPanel';
import { catadorService } from '@/features/catador/catador.service';
import { parseApiError } from '@/lib/errors';
import { formatAddressLine, formatDateTime } from '@/lib/maps';
import { LIVE_POLLING_MS } from '@/lib/queryClient';
import { QuantidadeItem, StatusPedido } from '@/types/api';

type CatadorFilter = 'todas' | 'ativas' | 'concluidas' | 'canceladas';

const ACTIVE_STATUSES = new Set<StatusPedido>([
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
 * Painel de corridas ativas e histórico de coletas do Catador (`/pedidos/meus`).
 */
export function CatadorColetasPage() {
  const [filter, setFilter] = useState<CatadorFilter>('todas');

  const coletasQuery = useQuery({
    queryKey: ['catador', 'coletas'],
    queryFn: () => catadorService.listMinhasColetas(),
    refetchInterval: (query) => {
      const hasActive = query.state.data?.some((p) => ACTIVE_STATUSES.has(p.status));
      return hasActive ? LIVE_POLLING_MS : false;
    },
    refetchIntervalInBackground: false,
  });

  const activeOrders = useMemo(
    () => (coletasQuery.data ?? []).filter((p) => ACTIVE_STATUSES.has(p.status)),
    [coletasQuery.data],
  );

  const filteredHistory = useMemo(() => {
    const list = coletasQuery.data ?? [];
    if (filter === 'ativas') return list.filter((p) => ACTIVE_STATUSES.has(p.status));
    if (filter === 'concluidas') return list.filter((p) => p.status === StatusPedido.CONCLUIDO);
    if (filter === 'canceladas') return list.filter((p) => p.status === StatusPedido.CANCELADO);
    return list.filter((p) => !ACTIVE_STATUSES.has(p.status));
  }, [coletasQuery.data, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Minhas coletas</h1>
          <p className="mt-1 text-base text-muted">
            Conduza suas retiradas em andamento e acompanhe o histórico concluído.
          </p>
        </div>

        <SegmentedControl<CatadorFilter>
          ariaLabel="Filtrar coletas do catador"
          value={filter}
          onChange={setFilter}
          size="sm"
          options={[
            { value: 'todas', label: 'Histórico' },
            { value: 'ativas', label: 'Em andamento' },
            { value: 'concluidas', label: 'Concluídas' },
            { value: 'canceladas', label: 'Canceladas' },
          ]}
        />
      </div>

      {coletasQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : coletasQuery.isError ? (
        <ErrorState
          message={parseApiError(coletasQuery.error).message}
          onRetry={() => void coletasQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          {(filter === 'todas' || filter === 'ativas') &&
            activeOrders.map((pedido) => <ActivePickupPanel key={pedido.id} pedido={pedido} />)}

          {filter !== 'ativas' && (
            <>
              {filteredHistory.length === 0 && activeOrders.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-5 w-5" />}
                  title="Nenhuma coleta registrada"
                  description="Aceite uma solicitação no Radar de Coletas para iniciar seu histórico."
                />
              ) : (
                <div className="space-y-3">
                  {filteredHistory.map((pedido) => (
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
                            Morador: {pedido.usuario.nomeCompleto} • Criada em{' '}
                            {formatDateTime(pedido.criadoEm)}
                          </p>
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

                      {pedido.motivoCancelamento && (
                        <p className="mt-3 text-sm text-status-cancel-fg">
                          Motivo: {pedido.motivoCancelamento}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
