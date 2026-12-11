import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/FeedbackStates';
import { ProfilePageSkeleton } from '@/components/ui/Skeletons';
import { Input } from '@/components/ui/Input';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/features/admin/admin.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { AdminLevel } from '@/types/api';

const profileSchema = z.object({
  nomeCompleto: z.string().trim().min(3, 'Mínimo de 3 caracteres.'),
  senha: z
    .string()
    .optional()
    .refine((v) => !v || v.length >= 12, 'A nova senha deve ter pelo menos 12 caracteres.'),
  senhaAtual: z.string().max(72, 'Máximo de 72 caracteres.').optional(),
});

type ProfileValues = z.infer<typeof profileSchema>;

const LEVEL_LABELS: Record<AdminLevel, string> = {
  [AdminLevel.SUPER_ADMIN]: 'Super Administrador (Owner)',
  [AdminLevel.ADMIN]: 'Administrador',
  [AdminLevel.OPERADOR]: 'Operador',
  [AdminLevel.VISUALIZADOR]: 'Visualizador',
};

/**
 * Conta pessoal do administrador autenticado (`/admin/api/me`).
 */
export function AdminProfilePage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { refreshAdmin, logout } = useAdminAuth();

  const meQuery = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: adminService.getMe,
  });

  const catalogQuery = useQuery({
    queryKey: ['admin', 'permissoes'],
    queryFn: adminService.getPermissionsCatalog,
  });

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    if (!meQuery.data) return;
    form.reset({
      nomeCompleto: meQuery.data.nomeCompleto,
      senha: '',
      senhaAtual: '',
    });
  }, [meQuery.data, form]);

  const updateMutation = useMutation({
    mutationFn: adminService.updateMe,
    onSuccess: async (_data, variables) => {
      // Troca de senha revoga a sessão no servidor (REC-08): exige novo login.
      if (variables.senhaAtual) {
        toast.success('Senha alterada. Faça login novamente.');
        logout();
        navigate('/admin/login', { replace: true });
        return;
      }
      toast.success('Dados pessoais atualizados.');
      form.setValue('senha', '');
      form.setValue('senhaAtual', '');
      await qc.invalidateQueries({ queryKey: ['admin', 'me'] });
      await refreshAdmin();
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível atualizar seu perfil.');
    },
  });

  if (meQuery.isLoading) {
    return <ProfilePageSkeleton variant="admin" />;
  }

  if (meQuery.isError || !meQuery.data) {
    return (
      <ErrorState
        message={parseApiError(meQuery.error).message}
        onRetry={() => void meQuery.refetch()}
      />
    );
  }

  const me = meQuery.data;
  const permissionMap = new Map(
    (catalogQuery.data?.allCatalog ?? []).map((item) => [item.key, item]),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest">Minha conta administrativa</h1>
        <p className="mt-1 text-base text-muted">
          Atualize seu nome ou senha e consulte suas permissões atribuídas.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={form.handleSubmit((values) => {
            const novaSenha = values.senha?.trim() ? values.senha : undefined;
            if (novaSenha && !values.senhaAtual) {
              form.setError('senhaAtual', { message: 'Informe a senha atual para alterar a senha.' });
              return;
            }
            updateMutation.mutate({
              nomeCompleto: values.nomeCompleto,
              senha: novaSenha,
              senhaAtual: novaSenha ? values.senhaAtual : undefined,
            });
          })}
          className="space-y-4 rounded-2xl border border-border bg-surface p-6"
          noValidate
        >
          <h2 className="font-display text-lg font-bold text-forest">Dados pessoais</h2>

          <Input
            label="Nome completo"
            error={form.formState.errors.nomeCompleto?.message}
            {...form.register('nomeCompleto')}
          />

          <Input label="E-mail" type="email" value={me.email} disabled />

          <Input
            label="Nova senha (opcional)"
            type="password"
            placeholder="Deixe em branco para manter a atual"
            error={form.formState.errors.senha?.message}
            {...form.register('senha')}
          />

          <Input
            label="Senha atual"
            type="password"
            autoComplete="current-password"
            placeholder="Obrigatória para alterar a senha"
            error={form.formState.errors.senhaAtual?.message}
            {...form.register('senhaAtual')}
          />

          <Button type="submit" variant="secondary" isLoading={updateMutation.isPending}>
            Salvar alterações
          </Button>
        </form>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-bold text-forest">Nível e permissões</h2>
          <p className="mt-1 text-base font-medium text-ink">
            {LEVEL_LABELS[me.nivel] ?? me.nivel}
          </p>

          <div className="mt-4 border-t border-border pt-4">
            <p className="text-sm font-medium text-muted">Permissões ativas</p>
            <ul className="mt-2 space-y-2 text-sm">
              {(me.permissoes ?? []).map((permKey) => {
                const info = permissionMap.get(permKey);
                return (
                  <li key={permKey} className="rounded-lg bg-surface-subtle px-3 py-2">
                    <span className="font-medium text-forest">{info?.label ?? permKey}</span>
                    {info?.description && (
                      <span className="block text-xs text-muted">{info.description}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>

      <section className="space-y-3 rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-bold text-forest">Aparência</h2>
        <p className="text-sm text-muted">
          Por padrão o aplicativo segue automaticamente o tema do seu sistema operacional.
        </p>
        <ThemeToggle variant="segmented" />
      </section>
    </div>
  );
}
