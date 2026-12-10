import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useAuth } from '@/features/auth/AuthContext';
import { authService } from '@/features/auth/auth.service';
import { catadorService } from '@/features/catador/catador.service';
import { parseApiError } from '@/lib/errors';
import { formatPhoneInput, formatPlateInput } from '@/lib/maps';
import { Role, type PorteVeiculo } from '@/types/api';

const step1Schema = z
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

const step2Schema = z.object({
  telefone: z
    .string()
    .trim()
    .min(8, 'Informe um telefone válido com DDD.')
    .max(20, 'Máximo de 20 caracteres.'),
  modelo: z.string().trim().min(2, 'Informe o modelo do veículo.').max(80),
  placa: z
    .string()
    .trim()
    .min(7, 'A placa deve ter pelo menos 7 caracteres.')
    .max(10, 'Máximo de 10 caracteres.'),
});

type Step1Values = z.infer<typeof step1Schema>;
type Step2Values = z.infer<typeof step2Schema>;

/**
 * Wizard de cadastro em 2 passos para Catadores:
 * 1. Criação da conta (`POST /catadores`) + autenticação automática (`POST /auth/login/catador`);
 * 2. Prontidão operacional (telefone + 1º veículo obrigatórios para aceitar coletas).
 */
export function RegisterCatadorPage() {
  const { user, isLoading, loginCatador } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [porte, setPorte] = useState<PorteVeiculo>('medio');
  const [serverError, setServerError] = useState<string | null>(null);

  const form1 = useForm<Step1Values>({
    resolver: zodResolver(step1Schema),
  });

  const form2 = useForm<Step2Values>({
    resolver: zodResolver(step2Schema),
  });

  if (!isLoading && user && step === 1) {
    return <Navigate to={user.role === Role.CATADOR ? '/catador' : '/morador'} replace />;
  }

  const handleStep1Submit = async (values: Step1Values) => {
    setServerError(null);
    try {
      await authService.registerCatador({
        nomeCompleto: values.nomeCompleto,
        nomeUsuario: values.nomeUsuario,
        email: values.email.toLowerCase(),
        senha: values.senha,
      });

      await loginCatador({
        email: values.email.toLowerCase(),
        senha: values.senha,
      });

      toast.success('Conta criada. Agora informe seu telefone e veículo para aceitar coletas.');
      setStep(2);
    } catch (error) {
      setServerError(parseApiError(error).message);
    }
  };

  const handleStep2Submit = async (values: Step2Values) => {
    setServerError(null);
    try {
      await catadorService.updateDadosContato({ telefone: values.telefone });
      await catadorService.createVeiculo({
        modelo: values.modelo,
        placa: values.placa.toUpperCase(),
        porte,
      });

      toast.success('Cadastro completo! Você já pode aceitar coletas no radar.');
      navigate('/catador', { replace: true });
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
        {step === 1 && (
          <Link to="/entrar?perfil=catador" className="text-sm font-medium text-teal hover:text-forest">
            Já tenho conta
          </Link>
        )}
      </div>

      <section className="mx-auto my-8 w-full max-w-lg rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-forest">
              {step === 1 ? 'Cadastro de catador parceiro' : 'Habilitar coleta no radar'}
            </h1>
            <p className="mt-1 text-base text-muted">
              {step === 1
                ? 'Passo 1 de 2: dados de acesso da sua conta.'
                : 'Passo 2 de 2: telefone de contato e primeiro veículo.'}
            </p>
          </div>
          <span className="font-display text-sm font-semibold text-teal tabular-nums">
            {step}/2
          </span>
        </div>

        {step === 1 ? (
          <form
            key="catador-step-1"
            onSubmit={form1.handleSubmit(handleStep1Submit)}
            className="mt-6 space-y-4"
            noValidate
          >
            <Input
              label="Nome completo"
              placeholder="Ex.: Carlos Eduardo"
              error={form1.formState.errors.nomeCompleto?.message}
              {...form1.register('nomeCompleto')}
            />

            <Input
              label="Nome de usuário"
              placeholder="Ex.: carlos.catador"
              hint="Identificador único sem espaços."
              error={form1.formState.errors.nomeUsuario?.message}
              {...form1.register('nomeUsuario')}
            />

            <Input
              label="E-mail"
              type="email"
              autoComplete="email"
              placeholder="carlos@exemplo.com"
              error={form1.formState.errors.email?.message}
              {...form1.register('email')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Senha"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo 6 caracteres"
                error={form1.formState.errors.senha?.message}
                {...form1.register('senha')}
              />
              <Input
                label="Confirmar senha"
                type="password"
                autoComplete="new-password"
                placeholder="Repita a senha"
                error={form1.formState.errors.confirmarSenha?.message}
                {...form1.register('confirmarSenha')}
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

            <Button
              type="submit"
              variant="teal"
              size="lg"
              fullWidth
              isLoading={form1.formState.isSubmitting}
            >
              Continuar para veículo e contato
            </Button>
          </form>
        ) : (
          <form
            key="catador-step-2"
            onSubmit={form2.handleSubmit(handleStep2Submit)}
            className="mt-6 space-y-4"
            noValidate
          >
            <Input
              label="Telefone para contato"
              type="tel"
              placeholder="(11) 99999-8888"
              error={form2.formState.errors.telefone?.message}
              {...form2.register('telefone', {
                onChange: (e) => {
                  e.target.value = formatPhoneInput(e.target.value);
                },
              })}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Modelo do veículo"
                placeholder="Ex.: Fiorino Furgão"
                error={form2.formState.errors.modelo?.message}
                {...form2.register('modelo')}
              />
              <Input
                label="Placa"
                placeholder="Ex.: ABC1D23"
                className="uppercase tabular-nums"
                error={form2.formState.errors.placa?.message}
                {...form2.register('placa', {
                  onChange: (e) => {
                    e.target.value = formatPlateInput(e.target.value);
                  },
                })}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">Porte do veículo</span>
              <SegmentedControl<PorteVeiculo>
                ariaLabel="Porte do veículo"
                value={porte}
                onChange={setPorte}
                fullWidth
                options={[
                  { value: 'pequeno', label: 'Pequeno' },
                  { value: 'medio', label: 'Médio' },
                  { value: 'grande', label: 'Grande' },
                ]}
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

            <Button
              type="submit"
              variant="teal"
              size="lg"
              fullWidth
              isLoading={form2.formState.isSubmitting}
            >
              Concluir e abrir radar
            </Button>

            <Button
              type="button"
              variant="ghost"
              fullWidth
              onClick={() => navigate('/catador', { replace: true })}
            >
              Fazer depois
            </Button>
          </form>
        )}

        {step === 1 && (
          <div className="mt-6 border-t border-border pt-5 text-sm text-muted">
            Quer apenas solicitar coleta na sua casa?{' '}
            <Link
              to="/cadastro/morador"
              className="font-semibold text-forest underline decoration-border underline-offset-4 hover:text-emerald"
            >
              Cadastrar como morador
            </Link>
          </div>
        )}
      </section>

      <div />
    </main>
  );
}
