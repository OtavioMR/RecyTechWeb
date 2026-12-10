import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/AuthContext';
import { authService } from '@/features/auth/auth.service';
import { parseApiError } from '@/lib/errors';
import { Role } from '@/types/api';

const registerMoradorSchema = z
  .object({
    nomeCompleto: z
      .string()
      .trim()
      .min(3, 'Informe seu nome completo.')
      .max(120, 'Máximo de 120 caracteres.'),
    nomeUsuario: z
      .string()
      .trim()
      .min(3, 'O nome de usuário deve ter pelo menos 3 caracteres.')
      .max(50, 'Máximo de 50 caracteres.')
      .regex(/^[a-zA-Z0-9._-]+$/, 'Use apenas letras, números, ponto, hífen ou underline.'),
    email: z.string().trim().email('Informe um e-mail válido.'),
    senha: z
      .string()
      .min(6, 'A senha deve ter pelo menos 6 caracteres.')
      .max(100, 'Máximo de 100 caracteres.'),
    confirmarSenha: z.string().min(1, 'Confirme sua senha.'),
  })
  .refine((data) => data.senha === data.confirmarSenha, {
    message: 'As senhas não coincidem.',
    path: ['confirmarSenha'],
  });

type RegisterMoradorValues = z.infer<typeof registerMoradorSchema>;

/**
 * Cadastro de Morador (`POST /usuarios`) com login automático em seguida,
 * respeitando a diretriz LGPD (sem coleta de CPF).
 */
export function RegisterMoradorPage() {
  const { user, isLoading, loginUsuario } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterMoradorValues>({
    resolver: zodResolver(registerMoradorSchema),
  });

  if (!isLoading && user) {
    return <Navigate to={user.role === Role.CATADOR ? '/catador' : '/morador'} replace />;
  }

  const onSubmit = async (values: RegisterMoradorValues) => {
    setServerError(null);
    try {
      await authService.registerUsuario({
        nomeCompleto: values.nomeCompleto,
        nomeUsuario: values.nomeUsuario,
        email: values.email.toLowerCase(),
        senha: values.senha,
      });

      await loginUsuario({
        email: values.email.toLowerCase(),
        senha: values.senha,
      });

      toast.success('Conta de morador criada com sucesso.');
      navigate('/morador', { replace: true });
    } catch (error) {
      setServerError(parseApiError(error).message);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col justify-between bg-canvas px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-lg items-center justify-between">
        <Link to="/" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40">
          <BrandMark />
        </Link>
        <Link to="/entrar?perfil=morador" className="text-sm font-medium text-forest hover:text-emerald">
          Já tenho conta
        </Link>
      </div>

      <section className="mx-auto my-8 w-full max-w-lg rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-forest">Criar conta de morador</h1>
        <p className="mt-1.5 text-base text-muted">
          Cadastre-se para agendar retiradas de materiais recicláveis no seu endereço.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            label="Nome completo"
            placeholder="Ex.: Maria Oliveira"
            error={errors.nomeCompleto?.message}
            {...register('nomeCompleto')}
          />

          <Input
            label="Nome de usuário"
            placeholder="Ex.: maria.oliveira"
            hint="Identificador único sem espaços."
            error={errors.nomeUsuario?.message}
            {...register('nomeUsuario')}
          />

          <Input
            label="E-mail"
            type="email"
            autoComplete="email"
            placeholder="maria@exemplo.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Senha"
              type="password"
              autoComplete="new-password"
              placeholder="Mínimo 6 caracteres"
              error={errors.senha?.message}
              {...register('senha')}
            />
            <Input
              label="Confirmar senha"
              type="password"
              autoComplete="new-password"
              placeholder="Repita a senha"
              error={errors.confirmarSenha?.message}
              {...register('confirmarSenha')}
            />
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-status-cancel-fg/25 bg-status-cancel-bg px-4 py-3 text-sm text-status-cancel-fg"
            >
              {serverError}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isSubmitting}>
            Criar conta e continuar
          </Button>
        </form>

        <div className="mt-6 border-t border-border pt-5 text-sm text-muted">
          Quer trabalhar realizando coletas?{' '}
          <Link
            to="/cadastro/catador"
            className="font-semibold text-teal underline decoration-border underline-offset-4 hover:text-forest"
          >
            Cadastrar como catador parceiro
          </Link>
        </div>
      </section>

      <div />
    </main>
  );
}
