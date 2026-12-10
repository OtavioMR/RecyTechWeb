import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { Input } from '@/components/ui/Input';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/features/admin/admin.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { formatPhoneInput } from '@/lib/maps';
import { AdminPermission, type Catador } from '@/types/api';

const editCatadorSchema = z.object({
  nomeCompleto: z.string().trim().min(3, 'Mínimo de 3 caracteres.'),
  nomeUsuario: z.string().trim().min(3, 'Mínimo de 3 caracteres.'),
  email: z.string().trim().email('E-mail inválido.'),
  telefone: z.string().trim().optional(),
});

type EditCatadorValues = z.infer<typeof editCatadorSchema>;

/**
 * Gestão administrativa de Catadores parceiros (`/admin/api/catadores`).
 */
export function AdminCatadoresPage() {
  const qc = useQueryClient();
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission(AdminPermission.CATADORES_GERENCIAR);

  const [busca, setBusca] = useState('');
  const [debouncedBusca, setDebouncedBusca] = useState('');
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Catador | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Catador | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedBusca(busca), 300);
    return () => clearTimeout(t);
  }, [busca]);

  const catadoresQuery = useQuery({
    queryKey: ['admin', 'catadores', debouncedBusca],
    queryFn: () => adminService.listCatadores(debouncedBusca),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'catador', detailId],
    queryFn: () => adminService.getCatador(detailId!),
    enabled: Boolean(detailId),
  });

  const form = useForm<EditCatadorValues>({
    resolver: zodResolver(editCatadorSchema),
  });

  useEffect(() => {
    if (!editing) return;
    form.reset({
      nomeCompleto: editing.nomeCompleto,
      nomeUsuario: editing.nomeUsuario,
      email: editing.dadosCatador?.email ?? '',
      telefone: editing.dadosCatador?.telefone ?? '',
    });
  }, [editing, form]);

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: EditCatadorValues }) =>
      adminService.updateCatador(id, {
        nomeCompleto: values.nomeCompleto,
        nomeUsuario: values.nomeUsuario,
        email: values.email.toLowerCase(),
        telefone: values.telefone?.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Catador atualizado.');
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível atualizar o catador.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: adminService.removeCatador,
    onSuccess: () => {
      toast.success('Catador removido.');
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível remover este catador.');
      setDeleteTarget(null);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Catadores parceiros</h1>
          <p className="mt-1 text-base text-muted">
            Consulte dados de contato, veículos registrados e histórico de atuação.
          </p>
        </div>

        <div className="w-full sm:w-80">
          <Input
            label="Buscar catador"
            type="search"
            placeholder="Nome, usuário ou e-mail..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
      </div>

      {catadoresQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : catadoresQuery.isError ? (
        <ErrorState
          message={parseApiError(catadoresQuery.error).message}
          onRetry={() => void catadoresQuery.refetch()}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Nome completo</th>
                  <th className="px-4 py-3 font-medium">Usuário</th>
                  <th className="px-4 py-3 font-medium">E-mail</th>
                  <th className="px-4 py-3 font-medium">Telefone</th>
                  <th className="px-4 py-3 font-medium">Veículos</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(catadoresQuery.data ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted">
                      Nenhum catador encontrado.
                    </td>
                  </tr>
                ) : (
                  (catadoresQuery.data ?? []).map((c) => (
                    <tr key={c.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3 font-semibold text-forest tabular-nums">#{c.id}</td>
                      <td className="px-4 py-3 font-medium text-ink">{c.nomeCompleto}</td>
                      <td className="px-4 py-3 text-muted">@{c.nomeUsuario}</td>
                      <td className="px-4 py-3 text-ink">{c.dadosCatador?.email ?? '-'}</td>
                      <td className="px-4 py-3 text-muted tabular-nums">
                        {c.dadosCatador?.telefone || 'Não informado'}
                      </td>
                      <td className="px-4 py-3 text-muted tabular-nums">
                        {c.veiculos?.length ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                            onClick={() => setDetailId(c.id)}
                          >
                            Ver
                          </Button>
                          {canManage && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                                onClick={() => setEditing(c)}
                              >
                                Editar
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-status-cancel-fg hover:bg-status-cancel-bg"
                                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                                onClick={() => setDeleteTarget(c)}
                              >
                                Remover
                              </Button>
                            </>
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

      <Dialog
        open={Boolean(detailId)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        title={detailQuery.data ? detailQuery.data.nomeCompleto : 'Detalhes do catador'}
        maxWidthClass="max-w-xl"
      >
        {detailQuery.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : detailQuery.isError ? (
          <ErrorState
            message={parseApiError(detailQuery.error).message}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detailQuery.data ? (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="font-medium text-muted">E-mail</p>
                <p className="text-ink">{detailQuery.data.dadosCatador?.email ?? '-'}</p>
              </div>
              <div>
                <p className="font-medium text-muted">Telefone</p>
                <p className="text-ink tabular-nums">
                  {detailQuery.data.dadosCatador?.telefone ?? 'Não informado'}
                </p>
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="font-medium text-muted">Veículos cadastrados</p>
              {(detailQuery.data.veiculos?.length ?? 0) === 0 ? (
                <p className="mt-1 text-muted">Nenhum veículo cadastrado.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {detailQuery.data.veiculos?.map((v) => (
                    <li key={v.id} className="rounded-lg bg-surface-subtle px-3 py-2 text-ink">
                      <strong>{v.modelo}</strong> • Placa <span className="tabular-nums">{v.placa}</span> • Porte {v.porte}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        title="Editar catador"
      >
        <form
          onSubmit={form.handleSubmit((values) => {
            if (editing) {
              updateMutation.mutate({ id: editing.id, values });
            }
          })}
          className="space-y-4"
          noValidate
        >
          <Input
            label="Nome completo"
            error={form.formState.errors.nomeCompleto?.message}
            {...form.register('nomeCompleto')}
          />
          <Input
            label="Nome de usuário"
            error={form.formState.errors.nomeUsuario?.message}
            {...form.register('nomeUsuario')}
          />
          <Input
            label="E-mail"
            type="email"
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />
          <Input
            label="Telefone"
            type="tel"
            error={form.formState.errors.telefone?.message}
            {...form.register('telefone', {
              onChange: (e) => {
                e.target.value = formatPhoneInput(e.target.value);
              },
            })}
          />
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button type="submit" variant="secondary" isLoading={updateMutation.isPending}>
              Salvar alterações
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remover catador"
        description={
          deleteTarget
            ? `Tem certeza que deseja remover "${deleteTarget.nomeCompleto}"? Catadores com coletas vinculadas não podem ser excluídos.`
            : ''
        }
        confirmLabel="Remover catador"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget.id);
          }
        }}
      />
    </div>
  );
}
