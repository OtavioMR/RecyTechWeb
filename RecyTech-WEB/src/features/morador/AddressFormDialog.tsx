import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { moradorService } from '@/features/morador/morador.service';
import { parseApiError } from '@/lib/errors';
import { formatCepInput } from '@/lib/maps';
import { fetchAddressByCep } from '@/lib/viacep';
import type { EnderecoUsuario } from '@/types/api';

const addressSchema = z.object({
  cep: z
    .string()
    .trim()
    .regex(/^\d{5}-?\d{3}$/, 'Informe um CEP válido (ex.: 01001-000).'),
  logradouro: z.string().trim().min(1, 'O logradouro é obrigatório.').max(150),
  numero: z.string().trim().min(1, 'O número é obrigatório.').max(20),
  complemento: z.string().trim().max(100).optional(),
  bairro: z.string().trim().min(1, 'O bairro é obrigatório.').max(100),
  cidade: z.string().trim().min(1, 'A cidade é obrigatória.').max(100),
  estado: z
    .string()
    .trim()
    .length(2, 'Use a sigla UF com 2 letras (ex.: SP).')
    .transform((v) => v.toUpperCase()),
});

type AddressFormValues = z.infer<typeof addressSchema>;

interface AddressFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingAddress?: EnderecoUsuario | null;
  onSuccess: (saved: EnderecoUsuario) => void;
}

/**
 * Modal de criação e edição de endereço do morador com consulta automática ViaCEP.
 */
export function AddressFormDialog({
  open,
  onOpenChange,
  editingAddress,
  onSuccess,
}: AddressFormDialogProps) {
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editingAddress) {
      reset({
        cep: editingAddress.cep,
        logradouro: editingAddress.logradouro,
        numero: editingAddress.numero,
        complemento: editingAddress.complemento ?? '',
        bairro: editingAddress.bairro,
        cidade: editingAddress.cidade,
        estado: editingAddress.estado,
      });
    } else {
      reset({
        cep: '',
        logradouro: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: '',
        estado: '',
      });
    }
  }, [open, editingAddress, reset]);

  const handleCepLookup = async (rawCep: string) => {
    const digits = rawCep.replace(/\D/g, '');
    if (digits.length !== 8) return;

    setLookingUpCep(true);
    try {
      const result = await fetchAddressByCep(digits);
      if (result) {
        if (result.logradouro) setValue('logradouro', result.logradouro, { shouldValidate: true });
        if (result.bairro) setValue('bairro', result.bairro, { shouldValidate: true });
        if (result.cidade) setValue('cidade', result.cidade, { shouldValidate: true });
        if (result.estado) setValue('estado', result.estado, { shouldValidate: true });
        setFocus('numero');
      }
    } catch (error) {
      toast.info(
        error instanceof Error
          ? `${error.message} Você pode preencher o endereço manualmente.`
          : 'CEP não localizado. Preencha os campos manualmente.',
      );
    } finally {
      setLookingUpCep(false);
    }
  };

  const onSubmit = async (values: AddressFormValues) => {
    setServerError(null);
    const payload = {
      cep: values.cep,
      logradouro: values.logradouro,
      numero: values.numero,
      complemento: values.complemento?.trim() || undefined,
      bairro: values.bairro,
      cidade: values.cidade,
      estado: values.estado.toUpperCase(),
    };

    try {
      const saved = editingAddress
        ? await moradorService.updateEndereco(editingAddress.id, payload)
        : await moradorService.createEndereco(payload);

      toast.success(editingAddress ? 'Endereço atualizado.' : 'Endereço cadastrado.');
      onSuccess(saved);
      onOpenChange(false);
    } catch (error) {
      setServerError(parseApiError(error).message);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingAddress ? 'Editar endereço' : 'Novo endereço de coleta'}
      description="Informe o CEP para preencher rua, bairro e cidade automaticamente."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="relative">
            <Input
              label="CEP"
              placeholder="01001-000"
              className="tabular-nums"
              error={errors.cep?.message}
              {...register('cep', {
                onChange: (e) => {
                  const formatted = formatCepInput(e.target.value);
                  e.target.value = formatted;
                  if (formatted.replace(/\D/g, '').length === 8) {
                    void handleCepLookup(formatted);
                  }
                },
              })}
            />
            {lookingUpCep && (
              <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-emerald">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Buscando CEP...
              </span>
            )}
          </div>

          <Input
            label="Estado (UF)"
            placeholder="SP"
            maxLength={2}
            className="uppercase"
            error={errors.estado?.message}
            {...register('estado')}
          />
        </div>

        <Input
          label="Logradouro"
          placeholder="Rua, avenida ou travessa"
          error={errors.logradouro?.message}
          {...register('logradouro')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Número"
            placeholder="123"
            className="tabular-nums"
            error={errors.numero?.message}
            {...register('numero')}
          />
          <Input
            label="Complemento (opcional)"
            placeholder="Apto 42, Bloco B"
            error={errors.complemento?.message}
            {...register('complemento')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Bairro"
            placeholder="Centro"
            error={errors.bairro?.message}
            {...register('bairro')}
          />
          <Input
            label="Cidade"
            placeholder="São Paulo"
            error={errors.cidade?.message}
            {...register('cidade')}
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

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            {editingAddress ? 'Salvar endereço' : 'Cadastrar endereço'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
