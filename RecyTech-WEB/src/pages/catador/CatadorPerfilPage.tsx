import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, LogOut, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AvatarCropDialog } from '@/components/shared/AvatarCropDialog';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { ErrorState } from '@/components/ui/FeedbackStates';
import { ProfilePageSkeleton } from '@/components/ui/Skeletons';
import { Input } from '@/components/ui/Input';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/features/auth/AuthContext';
import { catadorService } from '@/features/catador/catador.service';
import { validateAvatarFile } from '@/lib/avatar';
import { parseApiError } from '@/lib/errors';
import { formatPhoneInput } from '@/lib/maps';

const accountSchema = z.object({
  nomeCompleto: z.string().trim().min(3, 'Informe seu nome completo.').max(120),
  email: z.string().trim().email('Informe um e-mail válido.'),
  senha: z
    .string()
    .optional()
    .refine((v) => !v || v.length >= 6, 'A nova senha deve ter pelo menos 6 caracteres.'),
  senhaAtual: z.string().max(72, 'Máximo de 72 caracteres.').optional(),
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
 * Perfil do Catador (`/catadores/me` + `/dados-catador/me`), com foto e tema.
 */
export function CatadorPerfilPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { logout, refreshSession } = useAuth();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [avatarFeedback, setAvatarFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [accountFeedback, setAccountFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [contactFeedback, setContactFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      email: meQuery.data.dadosCatador?.email ?? '',
      senha: '',
      senhaAtual: '',
    });
    contactForm.reset({
      telefone: meQuery.data.dadosCatador?.telefone ?? '',
    });
  }, [meQuery.data, accountForm, contactForm]);

  const updateAccountMutation = useMutation({
    mutationFn: catadorService.updateMe,
    onSuccess: async (_data, variables) => {
      // Troca de e-mail/senha revoga a sessão no servidor (REC-08): exige novo login.
      if (variables.senhaAtual) {
        logout();
        navigate('/entrar', { replace: true });
        return;
      }
      setAccountFeedback({ type: 'ok', text: 'Dados de acesso atualizados.' });
      accountForm.setValue('senha', '');
      accountForm.setValue('senhaAtual', '');
      await qc.invalidateQueries({ queryKey: ['catador', 'me'] });
      await refreshSession();
    },
    onError: (err) => {
      setAccountFeedback({
        type: 'error',
        text: parseApiError(err).message || 'Não foi possível atualizar os dados da conta.',
      });
    },
  });

  const updateContactMutation = useMutation({
    mutationFn: catadorService.updateDadosContato,
    onSuccess: async () => {
      setContactFeedback({ type: 'ok', text: 'Telefone atualizado.' });
      await qc.invalidateQueries({ queryKey: ['catador', 'me'] });
    },
    onError: (err) => {
      setContactFeedback({
        type: 'error',
        text: parseApiError(err).message || 'Não foi possível atualizar o telefone.',
      });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: catadorService.deleteMe,
    onSuccess: () => {
      logout();
      navigate('/', { replace: true });
    },
    onError: (err) => {
      setDeleteDialogOpen(false);
      setDeleteError(parseApiError(err).message || 'Não foi possível remover sua conta.');
    },
  });

  const handleAvatarSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarFeedback(null);
    try {
      validateAvatarFile(file);
      setPendingAvatarFile(file);
    } catch (error) {
      setAvatarFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Não foi possível ler a imagem selecionada.',
      });
    }
  };

  const handleConfirmAvatarCrop = async (dataUrl: string) => {
    setUploadingAvatar(true);
    setAvatarFeedback(null);
    try {
      await catadorService.updateMe({ avatarUrl: dataUrl });
      await qc.invalidateQueries({ queryKey: ['catador', 'me'] });
      await refreshSession();
      setAvatarFeedback({ type: 'ok', text: 'Foto de perfil atualizada.' });
      setPendingAvatarFile(null);
    } catch (error) {
      setAvatarFeedback({
        type: 'error',
        text: parseApiError(error).message || 'Não foi possível atualizar sua foto.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    setAvatarFeedback(null);
    try {
      await catadorService.updateMe({ avatarUrl: null });
      await qc.invalidateQueries({ queryKey: ['catador', 'me'] });
      await refreshSession();
      setAvatarFeedback({ type: 'ok', text: 'Foto de perfil removida.' });
    } catch (error) {
      setAvatarFeedback({
        type: 'error',
        text: parseApiError(error).message || 'Não foi possível remover a foto.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const onSaveAccount = (values: AccountValues) => {
    const email = values.email.toLowerCase();
    const novaSenha = values.senha?.trim() ? values.senha : undefined;
    const credenciaisMudam = Boolean(novaSenha) || email !== (meQuery.data?.dadosCatador?.email ?? '');
    if (credenciaisMudam && !values.senhaAtual) {
      accountForm.setError('senhaAtual', {
        message: 'Informe a senha atual para alterar e-mail ou senha.',
      });
      return;
    }
    updateAccountMutation.mutate({
      nomeCompleto: values.nomeCompleto,
      email,
      senha: novaSenha,
      senhaAtual: credenciaisMudam ? values.senhaAtual : undefined,
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  if (meQuery.isLoading) {
    return <ProfilePageSkeleton variant="workspace" />;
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
          Atualize sua foto, dados cadastrais, telefone obrigatório e tema de aparência.
        </p>
      </div>

      <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <UserAvatar
              name={meQuery.data?.nomeCompleto}
              avatarUrl={meQuery.data?.avatarUrl}
              size="xl"
            />
            <div>
              <h2 className="font-display text-lg font-bold text-forest">
                {meQuery.data?.nomeCompleto}
              </h2>
              <p className="text-sm text-muted">{meQuery.data?.dadosCatador?.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleAvatarSelected}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={uploadingAvatar}
              leftIcon={<Camera className="h-4 w-4" />}
              onClick={() => fileInputRef.current?.click()}
            >
              Alterar foto
            </Button>
            {meQuery.data?.avatarUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploadingAvatar}
                leftIcon={<Trash2 className="h-4 w-4" />}
                onClick={() => void handleRemoveAvatar()}
              >
                Remover
              </Button>
            )}
          </div>
        </div>

        {avatarFeedback && (
          <p
            role="status"
            className={`text-xs font-medium ${
              avatarFeedback.type === 'ok' ? 'text-teal' : 'text-status-cancel-fg'
            }`}
          >
            {avatarFeedback.text}
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={accountForm.handleSubmit(onSaveAccount)}
          className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-6"
          noValidate
        >
          <h2 className="font-display text-lg font-bold text-forest">Dados de acesso</h2>

          <Input
            label="Nome completo"
            error={accountForm.formState.errors.nomeCompleto?.message}
            {...accountForm.register('nomeCompleto')}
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

          <Input
            label="Senha atual"
            type="password"
            autoComplete="current-password"
            placeholder="Obrigatória para alterar e-mail ou senha"
            error={accountForm.formState.errors.senhaAtual?.message}
            {...accountForm.register('senhaAtual')}
          />

          {accountFeedback && (
            <p
              role="status"
              className={`text-xs font-medium ${
                accountFeedback.type === 'ok' ? 'text-teal' : 'text-status-cancel-fg'
              }`}
            >
              {accountFeedback.text}
            </p>
          )}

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
            className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-6"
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

            {contactFeedback && (
              <p
                role="status"
                className={`text-xs font-medium ${
                  contactFeedback.type === 'ok' ? 'text-teal' : 'text-status-cancel-fg'
                }`}
              >
                {contactFeedback.text}
              </p>
            )}

            <Button
              type="submit"
              variant="secondary"
              isLoading={updateContactMutation.isPending}
            >
              Atualizar telefone
            </Button>
          </form>

          <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-6">
            <h2 className="font-display text-lg font-bold text-forest">Aparência</h2>
            <p className="text-sm text-muted">
              Por padrão o aplicativo segue o tema do seu sistema operacional.
            </p>
            <ThemeToggle variant="segmented" />
          </section>

          <section className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="font-display text-lg font-bold text-forest">Sessão</h2>
              <p className="mt-0.5 text-sm text-muted">
                Encerre sua sessão neste dispositivo com segurança.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={handleLogout}
            >
              Sair da conta
            </Button>
          </section>

          <section className="rounded-2xl border border-status-cancel-fg/25 bg-surface p-4 shadow-xs sm:p-6">
            <h2 className="font-display text-lg font-bold text-status-cancel-fg">
              Excluir conta
            </h2>
            <p className="mt-1 text-base text-muted">
              Remove sua conta de catador, veículos cadastrados e dados de contato.
            </p>
            {deleteError && (
              <p role="alert" className="mt-2 text-xs font-medium text-status-cancel-fg">
                {deleteError}
              </p>
            )}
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

      <AvatarCropDialog
        open={Boolean(pendingAvatarFile)}
        file={pendingAvatarFile}
        isSaving={uploadingAvatar}
        confirmVariant="teal"
        onClose={() => {
          if (!uploadingAvatar) setPendingAvatarFile(null);
        }}
        onConfirm={handleConfirmAvatarCrop}
      />
    </div>
  );
}
