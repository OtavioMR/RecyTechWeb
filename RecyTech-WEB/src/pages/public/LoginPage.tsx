import { zodResolver } from '@hookform/resolvers/zod';
import { Home, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/features/auth/AuthContext';
import { parseApiError } from '@/lib/errors';
import { Role } from '@/types/api';

type LoginPerfil = 'morador' | 'catador';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Informe um e-mail válido.'),
  senha: z.string().min(1, 'A senha é obrigatória.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

/**
 * Tela unificada de autenticação com separação explícita entre
 * Morador (`POST /auth/login/usuario`) e Catador (`POST /auth/login/catador`).
 */
export function LoginPage() {
  const { user, isLoading, loginUsuario, loginCatador } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialPerfil: LoginPerfil =
    searchParams.get('perfil') === 'catador' ? 'catador' : 'morador';
  const [perfil, setPerfil] = useState<LoginPerfil>(initialPerfil);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const param = searchParams.get('perfil');
    if (param === 'catador' || param === 'morador') {
      setPerfil(param);
    }
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  if (!isLoading && user) {
    return <Navigate to={user.role === Role.CATADOR ? '/catador' : '/morador'} replace />;
  }

  const handlePerfilChange = (next: LoginPerfil) => {
    setPerfil(next);
    setServerError(null);
    setSearchParams({ perfil: next }, { replace: true });
  };

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      if (perfil === 'catador') {
        await loginCatador(values);
        toast.success('Bem-vindo de volta à Central do Catador.');
        navigate('/catador', { replace: true });
      } else {
        await loginUsuario(values);
        toast.success('Login realizado com sucesso.');
        navigate('/morador', { replace: true });
      }
    } catch (error) {
      const parsed = parseApiError(error);
      if (parsed.status === 401) {
        setServerError(
          'Credenciais inválidas. Verifique e-mail, senha e se o perfil selecionado (Morador ou Catador) está correto.',
        );
      } else {
        setServerError(parsed.message);
      }
    }
  };

  return (
    <main className="flex min-h-dvh flex-col justify-between bg-canvas px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3">
        <Link to="/" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40">
          <BrandMark size="sm" />
        </Link>
        <div className="flex items-center gap-3">
          <ThemeToggle variant="compact" />
          <Link to="/" className="text-sm font-medium text-muted hover:text-forest">
            Voltar ao site
          </Link>
        </div>
      </div>

      <section className="mx-auto my-8 w-full max-w-md rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-forest">Entrar na RecyTech</h1>
        <p className="mt-1.5 text-base text-muted">
          Selecione seu tipo de conta para acessar o painel correto.
        </p>

        <div className="mt-6">
          <SegmentedControl<LoginPerfil>
            ariaLabel="Tipo de conta para login"
            value={perfil}
            onChange={handlePerfilChange}
            fullWidth
            options={[
              { value: 'morador', label: 'Morador', icon: <Home className="h-4 w-4" /> },
              { value: 'catador', label: 'Catador', icon: <Truck className="h-4 w-4" /> },
            ]}
          />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            label="E-mail"
            type="email"
            autoComplete="email"
            placeholder={perfil === 'catador' ? 'catador@recytech.com' : 'morador@recytech.com'}
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Senha"
            type="password"
            autoComplete="current-password"
            placeholder="Sua senha de acesso"
            error={errors.senha?.message}
            {...register('senha')}
          />

          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-status-cancel-fg/25 bg-status-cancel-bg px-4 py-3 text-sm text-status-cancel-fg"
            >
              {serverError}
            </div>
          )}

          <Button
            type="submit"
            variant={perfil === 'catador' ? 'teal' : 'primary'}
            size="lg"
            fullWidth
            isLoading={isSubmitting}
          >
            {perfil === 'catador' ? 'Entrar como catador' : 'Entrar como morador'}
          </Button>
        </form>

        <div className="mt-6 border-t border-border pt-5 text-sm text-muted">
          <p>
            Ainda não tem conta?{' '}
            <Link
              to={perfil === 'catador' ? '/cadastro/catador' : '/cadastro/morador'}
              className="font-semibold text-forest underline decoration-border underline-offset-4 hover:text-emerald"
            >
              {perfil === 'catador' ? 'Cadastrar como catador' : 'Cadastrar como morador'}
            </Link>
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-md text-center text-sm text-muted">
        <Link to="/admin/login" className="hover:text-forest">
          Acesso administrativo
        </Link>
      </div>
    </main>
  );
}
