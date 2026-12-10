import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { StatusPill } from '@/components/ui/StatusPill';
import { adminService } from '@/features/admin/admin.service';
import { parseApiError } from '@/lib/errors';
import { formatDateTime, getStatusLabel } from '@/lib/maps';
import { StatusPedido } from '@/types/api';

const ORDERED_STATUSES: StatusPedido[] = [
  StatusPedido.PENDENTE,
  StatusPedido.ACEITO,
  StatusPedido.A_CAMINHO,
  StatusPedido.EM_COLETA,
  StatusPedido.CONCLUIDO,
  StatusPedido.CANCELADO,
];

/**
 * Painel executivo com métricas consolidadas da plataforma (`/admin/api/dashboard`).
 */
export function AdminDashboardPage() {
  const dashQuery = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: adminService.getDashboard,
  });

  if (dashQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-60" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (dashQuery.isError || !dashQuery.data) {
    return (
      <ErrorState
        message={parseApiError(dashQuery.error).message}
        onRetry={() => void dashQuery.refetch()}
      />
    );
  }

  const { totais, pedidosPorStatus, ultimosPedidos } = dashQuery.data;
  const maxStatusCount = Math.max(1, ...ORDERED_STATUSES.map((s) => pedidosPorStatus[s] ?? 0));

  const kpis = [
    { label: 'Moradores cadastrados', value: totais.usuarios, sub: `${totais.enderecos} endereços` },
    { label: 'Catadores parceiros', value: totais.catadores, sub: `${totais.veiculos} veículos` },
    { label: 'Coletas registradas', value: totais.pedidosTotal, sub: `${pedidosPorStatus.concluido} concluídas` },
    {
      label: 'Categorias ativas',
      value: totais.tiposLixoAtivos,
      sub: `${totais.tiposLixoTotal} no catálogo`,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest">Visão geral da operação</h1>
        <p className="mt-1 text-base text-muted">
          Indicadores em tempo real de moradores, catadores e chamadas de coleta.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-surface p-5">
            <p className="text-sm font-medium text-muted">{kpi.label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-forest tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-1 text-sm text-muted tabular-nums">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Distribuição por status */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-forest">
            Distribuição de coletas por status
          </h2>
          <Link to="/admin/coletas" className="text-sm font-medium text-emerald hover:text-forest">
            Gerenciar coletas
          </Link>
        </div>

        <div className="mt-5 space-y-3.5">
          {ORDERED_STATUSES.map((status) => {
            const count = pedidosPorStatus[status] ?? 0;
            const pct = Math.round((count / maxStatusCount) * 100);
            return (
              <div key={status} className="grid items-center gap-3 sm:grid-cols-12">
                <span className="text-sm font-medium text-ink sm:col-span-3">
                  {getStatusLabel(status)}
                </span>
                <div className="h-2.5 overflow-hidden rounded-full bg-surface-subtle sm:col-span-8">
                  <div
                    className="h-full rounded-full bg-emerald transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-right text-sm font-semibold text-forest tabular-nums sm:col-span-1">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Últimas coletas */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="font-display text-lg font-bold text-forest">Últimas chamadas</h2>
          <span className="text-sm text-muted tabular-nums">
            {ultimosPedidos.length} mais recentes
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-subtle/60 text-muted">
              <tr>
                <th className="px-5 py-3 font-medium">ID</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Morador</th>
                <th className="px-5 py-3 font-medium">Catador</th>
                <th className="px-5 py-3 font-medium">Cidade/Bairro</th>
                <th className="px-5 py-3 font-medium">Criado em</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ultimosPedidos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-muted">
                    Nenhuma coleta registrada até o momento.
                  </td>
                </tr>
              ) : (
                ultimosPedidos.map((pedido) => (
                  <tr key={pedido.id} className="hover:bg-surface-subtle/40">
                    <td className="px-5 py-3 font-semibold text-forest tabular-nums">
                      #{pedido.id}
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill status={pedido.status} />
                    </td>
                    <td className="px-5 py-3 text-ink">{pedido.usuario?.nomeCompleto ?? '-'}</td>
                    <td className="px-5 py-3 text-muted">
                      {pedido.catador?.nomeCompleto ?? 'Aguardando'}
                    </td>
                    <td className="px-5 py-3 text-ink">
                      {pedido.endereco
                        ? `${pedido.endereco.bairro}, ${pedido.endereco.cidade}`
                        : '-'}
                    </td>
                    <td className="px-5 py-3 text-muted tabular-nums">
                      {formatDateTime(pedido.criadoEm)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
