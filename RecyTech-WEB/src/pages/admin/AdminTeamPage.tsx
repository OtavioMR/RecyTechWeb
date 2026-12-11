import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { ErrorState } from '@/components/ui/FeedbackStates';
import { AdminTableSkeleton } from '@/components/ui/Skeletons';
import { Input, Select } from '@/components/ui/Input';
import { ActivePill } from '@/components/ui/StatusPill';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/features/admin/admin.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { AdminLevel, AdminPermission, type Administrador } from '@/types/api';

const LEVEL_LABELS: Record<AdminLevel, string> = {
  [AdminLevel.SUPER_ADMIN]: 'Super Admin (Owner)',
  [AdminLevel.ADMIN]: 'Administrador',
  [AdminLevel.OPERADOR]: 'Operador',
  [AdminLevel.VISUALIZADOR]: 'Visualizador',
};

const createAdminSchema = z.object({
  nomeCompleto: z.string().trim().min(3, 'Mínimo de 3 caracteres.'),
  email: z.string().trim().email('Informe um e-mail válido.'),
  senha: z.string().min(12, 'A senha deve ter pelo menos 12 caracteres.').max(72, 'Máximo de 72 caracteres.'),
  nivel: z.nativeEnum(AdminLevel),
});

const editAdminSchema = z.object({
  nomeCompleto: z.string().trim().min(3, 'Mínimo de 3 caracteres.'),
  email: z.string().trim().email('Informe um e-mail válido.'),
  senha: z
    .string()
    .optional()
    .refine((v) => !v || v.length >= 12, 'A nova senha deve ter pelo menos 12 caracteres.'),
  nivel: z.nativeEnum(AdminLevel),
});

/**
 * Gestão da equipe administrativa com RBAC hierárquico (`/admin/api/administradores`).
 * Protege o Super Administrador (Owner) contra edição/exclusão pela API e UI.
 */
export function AdminTeamPage() {
  const qc = useQueryClient();
  const { hasPermission, canManageTargetAdmin } = useAdminAuth();
  const canManage = hasPermission(AdminPermission.ADMINS_GERENCIAR);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Administrador | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<AdminPermission[]>([]);
  const [ativo, setAtivo] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Administrador | null>(null);

  const adminsQuery = useQuery({
    queryKey: ['admin', 'administradores'],
    queryFn: adminService.listAdmins,
  });

  const catalogQuery = useQuery({
    queryKey: ['admin', 'permissoes'],
    queryFn: adminService.getPermissionsCatalog,
  });

  const form = useForm<{
    nomeCompleto: string;
    email: string;
    senha?: string;
    nivel: AdminLevel;
  }>({
    resolver: zodResolver(editing ? editAdminSchema : createAdminSchema),
  });

  const groupedCatalog = useMemo(() => {
    const items = catalogQuery.data?.catalog ?? [];
    const groups = new Map<string, typeof items>();
    for (const item of items) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries());
  }, [catalogQuery.data]);

  useEffect(() => {
    if (!formOpen) return;
    const assignable = catalogQuery.data?.assignableLevels ?? [AdminLevel.OPERADOR];
    const defaults = catalogQuery.data?.defaultPermissionsByLevel;

    if (editing) {
      form.reset({
        nomeCompleto: editing.nomeCompleto,
        email: editing.email,
        senha: '',
        nivel: editing.nivel,
      });
      setSelectedPerms(editing.permissoes ?? []);
      setAtivo(editing.ativo);
    } else {
      const defaultLevel = assignable[0] ?? AdminLevel.VISUALIZADOR;
      form.reset({
        nomeCompleto: '',
        email: '',
        senha: '',
        nivel: defaultLevel,
      });
      setSelectedPerms(
        defaults && defaultLevel !== AdminLevel.SUPER_ADMIN ? (defaults[defaultLevel] ?? []) : [],
      );
      setAtivo(true);
    }
  }, [formOpen, editing, catalogQuery.data, form]);

  const handleLevelChange = (nextLevel: AdminLevel) => {
    form.setValue('nivel', nextLevel);
    if (!editing && nextLevel !== AdminLevel.SUPER_ADMIN) {
      const preset = catalogQuery.data?.defaultPermissionsByLevel?.[nextLevel];
      if (preset) {
        const allowedKeys = new Set((catalogQuery.data?.catalog ?? []).map((c) => c.key));
        setSelectedPerms(preset.filter((p) => allowedKeys.has(p)));
      }
    }
  };

  const togglePerm = (perm: AdminPermission) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const saveMutation = useMutation({
    mutationFn: (values: { nomeCompleto: string; email: string; senha?: string; nivel: AdminLevel }) => {
      if (editing) {
        return adminService.updateAdmin(editing.id, {
          nomeCompleto: values.nomeCompleto,
          email: values.email.toLowerCase(),
          senha: values.senha?.trim() ? values.senha : undefined,
          nivel: values.nivel,
          permissoes: selectedPerms,
          ativo,
        });
      }
      return adminService.createAdmin({
        nomeCompleto: values.nomeCompleto,
        email: values.email.toLowerCase(),
        senha: values.senha ?? '',
        nivel: values.nivel,
        permissoes: selectedPerms,
        ativo,
      });
    },
    onSuccess: () => {
      toast.success(editing ? 'Administrador atualizado.' : 'Administrador cadastrado.');
      setFormOpen(false);
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível salvar o administrador.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: adminService.removeAdmin,
    onSuccess: () => {
      toast.success('Administrador removido.');
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível remover o administrador.');
      setDeleteTarget(null);
    },
  });

  const assignableLevels = catalogQuery.data?.assignableLevels ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Equipe administrativa</h1>
          <p className="mt-1 text-base text-muted">
            Administradores subordinados acessam somente os módulos e permissões atribuídos.
          </p>
        </div>

        {canManage && assignableLevels.length > 0 && (
          <Button
            variant="secondary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Novo administrador
          </Button>
        )}
      </div>

      {adminsQuery.isLoading ? (
        <AdminTableSkeleton columns={canManage ? 7 : 6} rows={5} />
      ) : adminsQuery.isError ? (
        <ErrorState
          message={parseApiError(adminsQuery.error).message}
          onRetry={() => void adminsQuery.refetch()}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Nome</th>
                  <th className="px-4 py-3 font-medium">E-mail</th>
                  <th className="px-4 py-3 font-medium">Nível</th>
                  <th className="px-4 py-3 font-medium">Permissões</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {canManage && <th className="px-4 py-3 font-medium text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(adminsQuery.data ?? []).map((item) => {
                  const canEditItem = canManage && canManageTargetAdmin(item);
                  return (
                    <tr key={item.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3 font-semibold text-forest tabular-nums">
                        #{item.id}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">{item.nomeCompleto}</td>
                      <td className="px-4 py-3 text-muted">{item.email}</td>
                      <td className="px-4 py-3 text-ink">
                        {LEVEL_LABELS[item.nivel] ?? item.nivel}
                      </td>
                      <td className="px-4 py-3 text-muted tabular-nums">
                        {item.nivel === AdminLevel.SUPER_ADMIN
                          ? 'Acesso total'
                          : `${item.permissoes?.length ?? 0} permissão(ões)`}
                      </td>
                      <td className="px-4 py-3">
                        <ActivePill active={item.ativo} />
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          {canEditItem ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                                onClick={() => {
                                  setEditing(item);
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
                                onClick={() => setDeleteTarget(item)}
                              >
                                Remover
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted">Protegido</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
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
        title={editing ? 'Editar administrador' : 'Novo administrador subordinado'}
        maxWidthClass="max-w-xl"
      >
        <form
          onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
          className="space-y-4"
          noValidate
        >
          <Input
            label="Nome completo"
            error={form.formState.errors.nomeCompleto?.message}
            {...form.register('nomeCompleto')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="E-mail"
              type="email"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
            <Input
              label={editing ? 'Nova senha (opcional)' : 'Senha inicial'}
              type="password"
              placeholder={editing ? 'Manter atual' : 'Mínimo 12 caracteres'}
              error={form.formState.errors.senha?.message}
              {...form.register('senha')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Nível hierárquico"
              value={form.watch('nivel') ?? ''}
              onChange={(e) => handleLevelChange(e.target.value as AdminLevel)}
              options={assignableLevels.map((lvl) => ({
                value: lvl,
                label: LEVEL_LABELS[lvl] ?? lvl,
              }))}
            />

            <div className="flex flex-col justify-end">
              <label className="flex h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-border px-3.5 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={(e) => setAtivo(e.target.checked)}
                  className="h-4 w-4 accent-emerald"
                />
                <span>Conta ativa</span>
              </label>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <p className="text-sm font-semibold text-forest">Permissões granulares</p>
            <div className="mt-3 space-y-4">
              {groupedCatalog.map(([category, items]) => (
                <div key={category}>
                  <p className="text-xs font-semibold text-muted">{category}</p>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    {items.map((perm) => (
                      <label
                        key={perm.key}
                        className="flex cursor-pointer items-start gap-2 rounded-lg border border-border p-2.5 text-sm hover:bg-surface-subtle/50"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPerms.includes(perm.key)}
                          onChange={() => togglePerm(perm.key)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-emerald"
                        />
                        <span>
                          <span className="block font-medium text-ink">{perm.label}</span>
                          <span className="block text-xs text-muted">{perm.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="secondary" isLoading={saveMutation.isPending}>
              {editing ? 'Salvar alterações' : 'Cadastrar administrador'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remover administrador"
        description={
          deleteTarget
            ? `Tem certeza que deseja remover "${deleteTarget.nomeCompleto}" da equipe administrativa?`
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
