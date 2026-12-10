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
import { moradorService } from '@/features/morador/morador.service';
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
 * Perfil do Morador (`/usuarios/me` + `/dados-usuario/me`).
 * Não coleta nem exibe CPF, seguindo a diretriz LGPD da API.
 */
export function MoradorPerfilPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { logout, refreshSession } = useAuth();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['morador', 'me'],
    queryFn: moradorService.getMe,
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
      email: meQuery.data.dadosUsuario?.emailUsuario ?? '',
      senha: '',
    });
    contactForm.reset({
      telefone: meQuery.data.dadosUsuario?.telefone ?? '',
    });
  }, [meQuery.data, accountForm, contactForm]);

  const updateAccountMutation = useMutation({
    mutationFn: moradorService.updateMe,
    onSuccess: async () => {
      toast.success('Dados da conta atualizados.');
      accountForm.setValue('senha', '');
      await qc.invalidateQueries({ queryKey: ['morador', 'me'] });
      await refreshSession();
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível atualizar seus dados.');
    },
  });

  const updateContactMutation = useMutation({
    mutationFn: moradorService.updateDadosContato,
    onSuccess: async () => {
      toast.success('Telefone de contato atualizado.');
      await qc.invalidateQueries({ queryKey: ['morador', 'me'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível atualizar seu telefone.');
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: moradorService.deleteMe,
    onSuccess: () => {
      toast.success('Sua conta foi removida.');
      logout();
      navigate('/', { replace: true });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível excluir sua conta.');
    },
  });

  const onSaveAccount = (values: AccountValues) => {
    updateAccountMutation.mutate({
      nomeCompleto: values.nomeCompleto,
      nomeUsuario: values.nomeUsuario,
      email: values.email.toLowerCase(),
      senha: values.senha?.trim() ? values.senha : undefined,
    });
  };

  const onSaveContact = (values: ContactValues) => {
    updateContactMutation.mutate({
      telefone: values.telefone,
    });
  };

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
          Gerencie suas informações de acesso e telefone de contato para retiradas.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={accountForm.handleSubmit(onSaveAccount)}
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
            variant="primary"
            isLoading={updateAccountMutation.isPending}
          >
            Salvar dados da conta
          </Button>
        </form>

        <div className="space-y-6">
          <form
            onSubmit={contactForm.handleSubmit(onSaveContact)}
            className="space-y-4 rounded-2xl border border-border bg-surface p-6"
            noValidate
          >
            <h2 className="font-display text-lg font-bold text-forest">Contato para coleta</h2>
            <p className="text-sm text-muted">
              A RecyTech não solicita nem armazena CPF nesta plataforma.
            </p>

            <Input
              label="Telefone / WhatsApp"
              type="tel"
              placeholder="(11) 98765-4321"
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
              Remove permanentemente sua conta de morador, seus endereços e dados de contato.
            </p>
            <div className="mt-4">
              <Button
                variant="danger"
                onClick={() => setDeleteDialogOpen(true)}
              >
                Excluir minha conta
              </Button>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Excluir conta permanentemente"
        description="Esta ação não pode ser desfeita. Todos os seus endereços e dados de acesso serão removidos."
        confirmLabel="Sim, excluir minha conta"
        isLoading={deleteAccountMutation.isPending}
        onConfirm={() => deleteAccountMutation.mutate()}
      />
    </div>
  );
}
