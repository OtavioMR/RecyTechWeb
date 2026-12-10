import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { MaterialIcon } from '@/components/shared/MaterialIcon';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { ErrorState } from '@/components/ui/FeedbackStates';
import { AdminTableSkeleton } from '@/components/ui/Skeletons';
import { Input, Textarea } from '@/components/ui/Input';
import { ActivePill } from '@/components/ui/StatusPill';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/features/admin/admin.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { AdminPermission, type TipoLixo } from '@/types/api';

const tipoLixoSchema = z.object({
  nome: z.string().trim().min(2, 'Mínimo de 2 caracteres.').max(80),
  descricao: z.string().trim().max(200).optional(),
});

type TipoLixoValues = z.infer<typeof tipoLixoSchema>;

/**
 * Gestão de categorias de lixo reciclável (`/admin/api/tipos-lixo`).
 */
export function AdminTiposLixoPage() {
  const qc = useQueryClient();
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission(AdminPermission.TIPOS_LIXO_GERENCIAR);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TipoLixo | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TipoLixo | null>(null);

  const tiposQuery = useQuery({
    queryKey: ['admin', 'tipos-lixo'],
    queryFn: adminService.listTiposLixo,
  });

  const form = useForm<TipoLixoValues>({
    resolver: zodResolver(tipoLixoSchema),
  });

  useEffect(() => {
    if (!formOpen) return;
    if (editing) {
      form.reset({
        nome: editing.nome,
        descricao: editing.descricao ?? '',
      });
    } else {
      form.reset({ nome: '', descricao: '' });
    }
  }, [formOpen, editing, form]);

  const saveMutation = useMutation({
    mutationFn: (values: TipoLixoValues) => {
      const payload = {
        nome: values.nome,
        descricao: values.descricao?.trim() || undefined,
      };
      return editing
        ? adminService.updateTipoLixo(editing.id, payload)
        : adminService.createTipoLixo(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Categoria atualizada.' : 'Categoria criada.');
      setFormOpen(false);
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['public', 'tipos-lixo'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível salvar a categoria.');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, ativo }: { id: number; ativo: boolean }) =>
      adminService.updateTipoLixo(id, { ativo }),
    onSuccess: () => {
      toast.success('Status da categoria atualizado.');
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['public', 'tipos-lixo'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível alterar o status da categoria.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: adminService.removeTipoLixo,
    onSuccess: () => {
      toast.success('Categoria removida.');
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['public', 'tipos-lixo'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível remover a categoria.');
      setDeleteTarget(null);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Tipos de lixo reciclável</h1>
          <p className="mt-1 text-base text-muted">
            Controle as categorias exibidas para os moradores no momento da solicitação.
          </p>
        </div>

        {canManage && (
          <Button
            variant="secondary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Nova categoria
          </Button>
        )}
      </div>

      {tiposQuery.isLoading ? (
        <AdminTableSkeleton columns={canManage ? 5 : 4} rows={6} />
      ) : tiposQuery.isError ? (
        <ErrorState
          message={parseApiError(tiposQuery.error).message}
          onRetry={() => void tiposQuery.refetch()}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Categoria</th>
                  <th className="px-4 py-3 font-medium">Descrição</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {canManage && <th className="px-4 py-3 font-medium text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(tiposQuery.data ?? []).map((tipo) => (
                  <tr key={tipo.id} className="hover:bg-surface-subtle/40">
                    <td className="px-4 py-3 font-semibold text-forest tabular-nums">#{tipo.id}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <MaterialIcon name={tipo.nome} size="sm" />
                        <span className="font-medium text-ink">{tipo.nome}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">{tipo.descricao || '-'}</td>
                    <td className="px-4 py-3">
                      <ActivePill active={tipo.ativo} />
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Power className="h-3.5 w-3.5" />}
                            onClick={() =>
                              toggleMutation.mutate({ id: tipo.id, ativo: !tipo.ativo })
                            }
                          >
                            {tipo.ativo ? 'Desativar' : 'Ativar'}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setEditing(tipo);
                              setFormOpen(true);
                            }}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-status-cancel-fg hover:bg-status-cancel-bg"
                            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => setDeleteTarget(tipo)}
                          >
                            Remover
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        title={editing ? 'Editar categoria' : 'Nova categoria reciclável'}
      >
        <form
          onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
          className="space-y-4"
          noValidate
        >
          <Input
            label="Nome da categoria"
            placeholder="Ex.: Baterias e Pilhas"
            error={form.formState.errors.nome?.message}
            {...form.register('nome')}
          />
          <Textarea
            label="Descrição orientativa (opcional)"
            placeholder="Ex.: Pilhas alcalinas, baterias de celular e notebooks"
            maxLength={200}
            error={form.formState.errors.descricao?.message}
            {...form.register('descricao')}
          />
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="secondary" isLoading={saveMutation.isPending}>
              {editing ? 'Salvar alterações' : 'Criar categoria'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remover categoria"
        description={
          deleteTarget
            ? `Deseja remover "${deleteTarget.nome}"? Categorias já vinculadas a coletas não podem ser excluídas, apenas desativadas.`
            : ''
        }
        confirmLabel="Remover"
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
