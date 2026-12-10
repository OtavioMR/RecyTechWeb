import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/AuthContext';
import { catadorService } from '@/features/catador/catador.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { formatPhoneInput } from '@/lib/maps';

const accountSchema = z.object({
  nomeCompleto: z.string().trim().min(3, 'Informe seu nome completo.').max(120),
  nomeUsuario: z.string().trim().min(3, 'Mínimo de 3 caracteres.').max(50),
  email: z.string().trim().email('Informe um e-mail válido.'),
  senha: z
    .string()
    .optional()
    .refine((v) => !v || v.length >= 6, 'A nova senha deve ter pelo menos 6 caracteres.'),
});

const contactSchema = z.object({
  telefone: z
    .string()
    .trim()
    .min(8, 'Informe um telefone válido com DDD.')
    .max(20, 'Máximo de 20 caracteres.'),
});

type AccountValues = z.infer<typeof accountSchema>;
type ContactValues = z.infer<typeof contactSchema>;

/**
 * Perfil do Catador (`/catadores/me` + `/dados-catador/me`), sem coleta de CPF.
 */
export function CatadorPerfilPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { logout, refreshSession } = useAuth();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['catador', 'me'],
    queryFn: catadorService.getMe,
  });

  const accountForm = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
  });

  const contactForm = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
  });

  useEffect(() => {
    if (!meQuery.data) return;
    accountForm.reset({
      nomeCompleto: meQuery.data.nomeCompleto,
      nomeUsuario: meQuery.data.nomeUsuario,
      email: meQuery.data.dadosCatador?.email ?? '',
      senha: '',
    });
    contactForm.reset({
      telefone: meQuery.data.dadosCatador?.telefone ?? '',
    });
  }, [meQuery.data, accountForm, contactForm]);

  const updateAccountMutation = useMutation({
    mutationFn: catadorService.updateMe,
    onSuccess: async () => {
      toast.success('Dados de acesso atualizados.');
      accountForm.setValue('senha', '');
      await qc.invalidateQueries({ queryKey: ['catador', 'me'] });
      await refreshSession();
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível atualizar os dados da conta.');
    },
  });

  const updateContactMutation = useMutation({
    mutationFn: catadorService.updateDadosContato,
    onSuccess: async () => {
      toast.success('Telefone atualizado.');
      await qc.invalidateQueries({ queryKey: ['catador', 'me'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível atualizar o telefone.');
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: catadorService.deleteMe,
    onSuccess: () => {
      toast.success('Sua conta de catador foi removida.');
      logout();
      navigate('/', { replace: true });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível remover sua conta.');
    },
  });

  if (meQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (meQuery.isError) {
    return (
      <ErrorState
        message={parseApiError(meQuery.error).message}
        onRetry={() => void meQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest">Minha conta</h1>
        <p className="mt-1 text-base text-muted">
          Atualize seus dados cadastrais e telefone obrigatório para aceitar coletas.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={accountForm.handleSubmit((values) =>
            updateAccountMutation.mutate({
              nomeCompleto: values.nomeCompleto,
              nomeUsuario: values.nomeUsuario,
              email: values.email.toLowerCase(),
              senha: values.senha?.trim() ? values.senha : undefined,
            }),
          )}
          className="space-y-4 rounded-2xl border border-border bg-surface p-6"
          noValidate
        >
          <h2 className="font-display text-lg font-bold text-forest">Dados de acesso</h2>

          <Input
            label="Nome completo"
            error={accountForm.formState.errors.nomeCompleto?.message}
            {...accountForm.register('nomeCompleto')}
          />

          <Input
            label="Nome de usuário"
            error={accountForm.formState.errors.nomeUsuario?.message}
            {...accountForm.register('nomeUsuario')}
          />

          <Input
            label="E-mail"
            type="email"
            error={accountForm.formState.errors.email?.message}
            {...accountForm.register('email')}
          />

          <Input
            label="Nova senha (opcional)"
            type="password"
            placeholder="Deixe em branco para manter a atual"
            error={accountForm.formState.errors.senha?.message}
            {...accountForm.register('senha')}
          />

          <Button
            type="submit"
            variant="teal"
            isLoading={updateAccountMutation.isPending}
          >
            Salvar dados da conta
          </Button>
        </form>

        <div className="space-y-6">
          <form
            onSubmit={contactForm.handleSubmit((values) =>
              updateContactMutation.mutate({ telefone: values.telefone }),
            )}
            className="space-y-4 rounded-2xl border border-border bg-surface p-6"
            noValidate
          >
            <h2 className="font-display text-lg font-bold text-forest">Telefone operacional</h2>
            <p className="text-sm text-muted">
              Obrigatório para aceitar novas solicitações de coleta no radar.
            </p>

            <Input
              label="Telefone / WhatsApp"
              type="tel"
              placeholder="(11) 99999-8888"
              error={contactForm.formState.errors.telefone?.message}
              {...contactForm.register('telefone', {
                onChange: (e) => {
                  e.target.value = formatPhoneInput(e.target.value);
                },
              })}
            />

            <Button
              type="submit"
              variant="secondary"
              isLoading={updateContactMutation.isPending}
            >
              Atualizar telefone
            </Button>
          </form>

          <section className="rounded-2xl border border-status-cancel-fg/25 bg-surface p-6">
            <h2 className="font-display text-lg font-bold text-status-cancel-fg">
              Excluir conta
            </h2>
            <p className="mt-1 text-base text-muted">
              Remove sua conta de catador, veículos cadastrados e dados de contato.
            </p>
            <div className="mt-4">
              <Button variant="danger" onClick={() => setDeleteDialogOpen(true)}>
                Excluir minha conta
              </Button>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Excluir conta de catador"
        description="Esta ação é permanente. Todos os seus veículos e dados de acesso serão removidos."
        confirmLabel="Sim, excluir minha conta"
        isLoading={deleteAccountMutation.isPending}
        onConfirm={() => deleteAccountMutation.mutate()}
      />
    </div>
  );
}
