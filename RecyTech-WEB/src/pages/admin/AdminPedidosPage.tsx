import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { OrderTimeline } from '@/components/shared/OrderTimeline';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorState } from '@/components/ui/FeedbackStates';
import { AdminTableSkeleton, DetailDialogSkeleton } from '@/components/ui/Skeletons';
import { Select, Textarea } from '@/components/ui/Input';
import { StatusPill } from '@/components/ui/StatusPill';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/features/admin/admin.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { formatAddressLine, formatDateTime } from '@/lib/maps';
import { AdminPermission, StatusPedido } from '@/types/api';

const STATUS_OPTIONS = [
  { value: StatusPedido.PENDENTE, label: 'Aguardando catador' },
  { value: StatusPedido.ACEITO, label: 'Aceita' },
  { value: StatusPedido.A_CAMINHO, label: 'Catador a caminho' },
  { value: StatusPedido.EM_COLETA, label: 'Em coleta' },
  { value: StatusPedido.CONCLUIDO, label: 'Concluída' },
  { value: StatusPedido.CANCELADO, label: 'Cancelada' },
];

/**
 * Gestão administrativa de todas as coletas da plataforma (`/admin/api/pedidos`).
 */
export function AdminPedidosPage() {
  const qc = useQueryClient();
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission(AdminPermission.PEDIDOS_GERENCIAR);

  const [statusFilter, setStatusFilter] = useState<string>('');
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [newStatus, setNewStatus] = useState<StatusPedido>(StatusPedido.PENDENTE);
  const [motivoCancelamento, setMotivoCancelamento] = useState('');

  const pedidosQuery = useQuery({
    queryKey: ['admin', 'pedidos', statusFilter],
    queryFn: () =>
      adminService.listPedidos(statusFilter ? (statusFilter as StatusPedido) : undefined),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'pedido', detailId],
    queryFn: () => adminService.getPedido(detailId!),
    enabled: Boolean(detailId),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      motivo,
    }: {
      id: number;
      status: StatusPedido;
      motivo?: string;
    }) =>
      adminService.updatePedidoStatus(id, {
        status,
        motivoCancelamento: motivo?.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Status da coleta atualizado administrativamente.');
      setEditId(null);
      setMotivoCancelamento('');
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível atualizar o status da coleta.');
    },
  });

  const openStatusModal = (id: number, currentStatus: StatusPedido) => {
    setEditId(id);
    setNewStatus(currentStatus);
    setMotivoCancelamento('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Coletas e chamadas</h1>
          <p className="mt-1 text-base text-muted">
            Monitore todas as solicitações da plataforma e intervenha quando necessário.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <Select
            label="Filtrar por status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholderOption="Todos os status"
            options={STATUS_OPTIONS}
          />
        </div>
      </div>

      {pedidosQuery.isLoading ? (
        <AdminTableSkeleton columns={8} rows={6} />
      ) : pedidosQuery.isError ? (
        <ErrorState
          message={parseApiError(pedidosQuery.error).message}
          onRetry={() => void pedidosQuery.refetch()}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Morador</th>
                  <th className="px-4 py-3 font-medium">Catador</th>
                  <th className="px-4 py-3 font-medium">Bairro / Cidade</th>
                  <th className="px-4 py-3 font-medium">Itens</th>
                  <th className="px-4 py-3 font-medium">Criado em</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(pedidosQuery.data ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-muted">
                      Nenhuma coleta encontrada para este filtro.
                    </td>
                  </tr>
                ) : (
                  (pedidosQuery.data ?? []).map((p) => (
                    <tr key={p.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3 font-semibold text-forest tabular-nums">#{p.id}</td>
                      <td className="px-4 py-3">
                        <StatusPill status={p.status} />
                      </td>
                      <td className="px-4 py-3 text-ink">{p.usuario?.nomeCompleto ?? '-'}</td>
                      <td className="px-4 py-3 text-muted">
                        {p.catador?.nomeCompleto ?? 'Aguardando'}
                      </td>
                      <td className="px-4 py-3 text-ink">
                        {p.endereco ? `${p.endereco.bairro}, ${p.endereco.cidade}` : '-'}
                      </td>
                      <td className="px-4 py-3 text-muted tabular-nums">
                        {p.itens?.length ?? 0} item(ns)
                      </td>
                      <td className="px-4 py-3 text-muted tabular-nums">
                        {formatDateTime(p.criadoEm)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                            onClick={() => setDetailId(p.id)}
                          >
                            Ver
                          </Button>
                          {canManage && (
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                              onClick={() => openStatusModal(p.id, p.status)}
                            >
                              Status
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Detalhes */}
      <Dialog
        open={Boolean(detailId)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        title={detailId ? `Detalhes da coleta #${detailId}` : 'Detalhes'}
        maxWidthClass="max-w-2xl"
      >
        {detailQuery.isLoading ? (
          <DetailDialogSkeleton />
        ) : detailQuery.isError ? (
          <ErrorState
            message={parseApiError(detailQuery.error).message}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detailQuery.data ? (
          <div className="space-y-5">
            <OrderTimeline
              status={detailQuery.data.status}
              cancelReason={detailQuery.data.motivoCancelamento}
            />

            <div className="grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2">
              <div>
                <p className="font-medium text-muted">Morador</p>
                <p className="mt-1 text-base text-ink">{detailQuery.data.usuario?.nomeCompleto}</p>
                <p className="text-muted">
                  {detailQuery.data.usuario?.dadosUsuario?.emailUsuario ?? '-'}{' '}
                  {detailQuery.data.usuario?.dadosUsuario?.telefone
                    ? `• ${detailQuery.data.usuario.dadosUsuario.telefone}`
                    : ''}
                </p>
              </div>
              <div>
                <p className="font-medium text-muted">Catador</p>
                <p className="mt-1 text-base text-ink">
                  {detailQuery.data.catador?.nomeCompleto ?? 'Não atribuído'}
                </p>
                {detailQuery.data.catador?.dadosCatador && (
                  <p className="text-muted">
                    {detailQuery.data.catador.dadosCatador.email}{' '}
                    {detailQuery.data.catador.dadosCatador.telefone
                      ? `• ${detailQuery.data.catador.dadosCatador.telefone}`
                      : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-sm font-medium text-muted">Endereço</p>
              <p className="mt-1 text-base text-ink">
                {formatAddressLine(detailQuery.data.endereco)}
              </p>
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-sm font-medium text-muted">Materiais</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {detailQuery.data.itens.map((item) => (
                  <span
                    key={item.id}
                    className="rounded-lg bg-surface-subtle px-3 py-1.5 text-sm text-forest"
                  >
                    {item.tipoLixo.nome} ({item.quantidade})
                  </span>
                ))}
              </div>
            </div>

            {(detailQuery.data.recusas?.length ?? 0) > 0 && (
              <div className="border-t border-border pt-4">
                <p className="text-sm font-medium text-muted">Recusas registradas</p>
                <ul className="mt-1 list-disc pl-5 text-sm text-ink">
                  {detailQuery.data.recusas?.map((r) => (
                    <li key={r.id}>
                      {r.catador?.nomeCompleto ?? 'Catador'} em {formatDateTime(r.criadoEm)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : null}
      </Dialog>

      {/* Modal de alteração de status */}
      <Dialog
        open={Boolean(editId)}
        onOpenChange={(open) => {
          if (!open) setEditId(null);
        }}
        title={editId ? `Alterar status da coleta #${editId}` : 'Alterar status'}
      >
        <div className="space-y-4">
          <Select
            label="Novo status"
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as StatusPedido)}
            options={STATUS_OPTIONS}
          />

          {newStatus === StatusPedido.CANCELADO && (
            <Textarea
              label="Motivo do cancelamento"
              placeholder="Ex.: Cancelado pela administração por solicitação do morador."
              maxLength={300}
              value={motivoCancelamento}
              onChange={(e) => setMotivoCancelamento(e.target.value)}
            />
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setEditId(null)}>
              Cancelar
            </Button>
            <Button
              variant="secondary"
              isLoading={updateStatusMutation.isPending}
              onClick={() => {
                if (editId) {
                  updateStatusMutation.mutate({
                    id: editId,
                    status: newStatus,
                    motivo: motivoCancelamento,
                  });
                }
              }}
            >
              Salvar status
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
