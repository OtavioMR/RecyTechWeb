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
import { moradorService } from '@/features/morador/morador.service';
import { validateAvatarFile } from '@/lib/avatar';
import { parseApiError } from '@/lib/errors';
import { formatPhoneInput } from '@/lib/maps';

const accountSchema = z.object({
  nomeCompleto: z.string().trim().min(3, 'Informe seu nome completo.').max(120),
  email: z.string().trim().email('Informe um e-mail válido.'),
  senha: z
    .string()
    .optional()
    .refine((v) => !v || v.length >= 8, 'A nova senha deve ter pelo menos 8 caracteres.'),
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
 * Perfil do Morador (`/usuarios/me` + `/dados-usuario/me`).
 * Permite editar foto de perfil, nome, e-mail, senha, telefone e tema.
 */
export function MoradorPerfilPage() {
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
      email: meQuery.data.dadosUsuario?.emailUsuario ?? '',
      senha: '',
      senhaAtual: '',
    });
    contactForm.reset({
      telefone: meQuery.data.dadosUsuario?.telefone ?? '',
    });
  }, [meQuery.data, accountForm, contactForm]);

  const updateAccountMutation = useMutation({
    mutationFn: moradorService.updateMe,
    onSuccess: async (_data, variables) => {
      // Troca de e-mail/senha revoga a sessão no servidor (REC-08): exige novo login.
      if (variables.senhaAtual) {
        logout();
        navigate('/entrar', { replace: true });
        return;
      }
      setAccountFeedback({ type: 'ok', text: 'Dados da conta atualizados.' });
      accountForm.setValue('senha', '');
      accountForm.setValue('senhaAtual', '');
      await qc.invalidateQueries({ queryKey: ['morador', 'me'] });
      await refreshSession();
    },
    onError: (err) => {
      setAccountFeedback({
        type: 'error',
        text: parseApiError(err).message || 'Não foi possível atualizar seus dados.',
      });
    },
  });

  const updateContactMutation = useMutation({
    mutationFn: moradorService.updateDadosContato,
    onSuccess: async () => {
      setContactFeedback({ type: 'ok', text: 'Telefone de contato atualizado.' });
      await qc.invalidateQueries({ queryKey: ['morador', 'me'] });
    },
    onError: (err) => {
      setContactFeedback({
        type: 'error',
        text: parseApiError(err).message || 'Não foi possível atualizar seu telefone.',
      });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: moradorService.deleteMe,
    onSuccess: () => {
      logout();
      navigate('/', { replace: true });
    },
    onError: (err) => {
      setDeleteDialogOpen(false);
      setDeleteError(parseApiError(err).message || 'Não foi possível excluir sua conta.');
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
      await moradorService.updateMe({ avatarUrl: dataUrl });
      await qc.invalidateQueries({ queryKey: ['morador', 'me'] });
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
      await moradorService.updateMe({ avatarUrl: null });
      await qc.invalidateQueries({ queryKey: ['morador', 'me'] });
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

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const onSaveAccount = (values: AccountValues) => {
    const email = values.email.toLowerCase();
    const novaSenha = values.senha?.trim() ? values.senha : undefined;
    const credenciaisMudam = Boolean(novaSenha) || email !== (meQuery.data?.dadosUsuario?.emailUsuario ?? '');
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

  const onSaveContact = (values: ContactValues) => {
    updateContactMutation.mutate({
      telefone: values.telefone,
    });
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
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-forest">Minha conta</h1>
        <p className="mt-0.5 text-sm text-muted">
          Personalize sua foto, dados de acesso, telefone para retiradas e aparência.
        </p>
      </div>

      {/* Cartão de Foto de Perfil */}
      <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <UserAvatar
              name={meQuery.data?.nomeCompleto}
              avatarUrl={meQuery.data?.avatarUrl}
              size="lg"
            />
            <div>
              <h2 className="font-display text-base font-bold text-forest">
                {meQuery.data?.nomeCompleto}
              </h2>
              <p className="text-xs text-muted">{meQuery.data?.dadosUsuario?.emailUsuario}</p>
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
              avatarFeedback.type === 'ok' ? 'text-emerald' : 'text-status-cancel-fg'
            }`}
          >
            {avatarFeedback.text}
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={accountForm.handleSubmit(onSaveAccount)}
          className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xs"
          noValidate
        >
          <h2 className="font-display text-base font-bold text-forest">Dados de acesso</h2>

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
                accountFeedback.type === 'ok' ? 'text-emerald' : 'text-status-cancel-fg'
              }`}
            >
              {accountFeedback.text}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            isLoading={updateAccountMutation.isPending}
          >
            Salvar dados da conta
          </Button>
        </form>

        <div className="space-y-4">
          <form
            onSubmit={contactForm.handleSubmit(onSaveContact)}
            className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xs"
            noValidate
          >
            <h2 className="font-display text-base font-bold text-forest">Contato para coleta</h2>
            <p className="text-xs text-muted">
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

            {contactFeedback && (
              <p
                role="status"
                className={`text-xs font-medium ${
                  contactFeedback.type === 'ok' ? 'text-emerald' : 'text-status-cancel-fg'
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

          <section className="space-y-2.5 rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <h2 className="font-display text-base font-bold text-forest">Aparência</h2>
            <p className="text-xs text-muted">
              Por padrão o aplicativo segue o tema do seu sistema operacional.
            </p>
            <ThemeToggle variant="segmented" />
          </section>

          <section className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-bold text-forest">Sessão</h2>
              <p className="mt-0.5 text-xs text-muted">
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

          <section className="rounded-2xl border border-status-cancel-fg/25 bg-surface p-4 shadow-xs">
            <h2 className="font-display text-base font-bold text-status-cancel-fg">
              Excluir conta
            </h2>
            <p className="mt-1 text-sm text-muted">
              Remove permanentemente sua conta de morador, seus endereços e dados de contato.
            </p>
            {deleteError && (
              <p role="alert" className="mt-2 text-xs font-medium text-status-cancel-fg">
                {deleteError}
              </p>
            )}
            <div className="mt-3">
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

      <AvatarCropDialog
        open={Boolean(pendingAvatarFile)}
        file={pendingAvatarFile}
        isSaving={uploadingAvatar}
        onClose={() => {
          if (!uploadingAvatar) setPendingAvatarFile(null);
        }}
        onConfirm={handleConfirmAvatarCrop}
      />
    </div>
  );
}
