import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { parseApiError } from '@/lib/errors';

const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Informe um e-mail administrativo válido.'),
  senha: z.string().min(1, 'A senha é obrigatória.'),
});

type AdminLoginValues = z.infer<typeof adminLoginSchema>;

/**
 * Portal de autenticação exclusivo para Administradores e Super Administradores.
 * Mantém sessão completamente isolada de Moradores e Catadores (`/entrar`).
 */
export function AdminLoginPage() {
  const { admin, isLoading, loginAdmin } = useAdminAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdminLoginValues>({
    resolver: zodResolver(adminLoginSchema),
  });

  if (!isLoading && admin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const onSubmit = async (values: AdminLoginValues) => {
    setServerError(null);
    try {
      await loginAdmin({
        email: values.email.toLowerCase(),
        senha: values.senha,
      });
      toast.success('Sessão administrativa iniciada.');
      navigate('/admin/dashboard', { replace: true });
    } catch (error) {
      setServerError(parseApiError(error).message);
    }
  };

  return (
    <main className="grid min-h-dvh bg-canvas lg:grid-cols-12">
      <aside className="hidden flex-col justify-between bg-brand-deep p-10 text-white lg:col-span-5 lg:flex">
        <BrandMark size="sm" tone="light" subtitle="Governança e Operação" />

        <div className="max-w-md space-y-4">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="font-display text-3xl font-bold leading-tight text-white">
            Central administrativa RecyTech
          </h1>
          <p className="text-base leading-relaxed text-white/80">
            Monitore coletas em tempo real, gerencie moradores, catadores, categorias de materiais
            e controle permissões granulares da equipe.
          </p>
        </div>

        <p className="text-sm text-white/65">
          Contas de Super Administrador são provisionadas exclusivamente no banco de dados.
        </p>
      </aside>

      <section className="flex flex-col justify-between px-4 py-8 sm:px-8 lg:col-span-7">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3">
          <div className="lg:hidden">
            <BrandMark size="sm" subtitle="Painel Admin" />
          </div>
          <div className="flex items-center gap-3 lg:ml-auto">
            <ThemeToggle variant="compact" />
            <Link to="/" className="text-sm font-medium text-muted hover:text-forest">
              Voltar ao site público
            </Link>
          </div>
        </div>

        <div className="mx-auto my-8 w-full max-w-md rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-forest">Acesso administrativo</h2>
          <p className="mt-1.5 text-base text-muted">
            Entre com suas credenciais de administrador ou super administrador.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <Input
              label="E-mail administrativo"
              type="email"
              autoComplete="email"
              placeholder="admin@recytech.com"
              error={errors.email?.message}
              {...register('email')}
            />

            <Input
              label="Senha"
              type="password"
              autoComplete="current-password"
              placeholder="Sua senha administrativa"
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

            <Button type="submit" variant="secondary" size="lg" fullWidth isLoading={isSubmitting}>
              Entrar no painel
            </Button>
          </form>

          <p className="mt-6 border-t border-border pt-4 text-sm text-muted">
            Acesso restrito a membros autorizados da operação.
          </p>
        </div>

        <div />
      </section>
    </main>
  );
}
