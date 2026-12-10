import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { catadorService } from '@/features/catador/catador.service';
import { parseApiError } from '@/lib/errors';
import { formatPlateInput } from '@/lib/maps';
import type { PorteVeiculo, VeiculoCatador } from '@/types/api';

const vehicleSchema = z.object({
  modelo: z.string().trim().min(2, 'Informe o modelo do veículo.').max(80),
  placa: z
    .string()
    .trim()
    .min(7, 'A placa deve ter pelo menos 7 caracteres.')
    .max(10, 'Máximo de 10 caracteres.'),
});

type VehicleFormValues = z.infer<typeof vehicleSchema>;

interface VehicleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingVehicle?: VeiculoCatador | null;
  onSuccess: (saved: VeiculoCatador) => void;
}

/**
 * Modal de cadastro e edição de veículo do Catador (`/veiculos`).
 */
export function VehicleFormDialog({
  open,
  onOpenChange,
  editingVehicle,
  onSuccess,
}: VehicleFormDialogProps) {
  const [porte, setPorte] = useState<PorteVeiculo>('medio');
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editingVehicle) {
      reset({
        modelo: editingVehicle.modelo,
        placa: editingVehicle.placa,
      });
      const normalizedPorte = editingVehicle.porte.toLowerCase();
      if (
        normalizedPorte === 'pequeno' ||
        normalizedPorte === 'medio' ||
        normalizedPorte === 'grande'
      ) {
        setPorte(normalizedPorte);
      } else {
        setPorte('medio');
      }
    } else {
      reset({ modelo: '', placa: '' });
      setPorte('medio');
    }
  }, [open, editingVehicle, reset]);

  const onSubmit = async (values: VehicleFormValues) => {
    setServerError(null);
    const payload = {
      modelo: values.modelo,
      placa: values.placa.toUpperCase(),
      porte,
    };

    try {
      const saved = editingVehicle
        ? await catadorService.updateVeiculo(editingVehicle.id, payload)
        : await catadorService.createVeiculo(payload);

      toast.success(editingVehicle ? 'Veículo atualizado.' : 'Veículo cadastrado.');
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
      title={editingVehicle ? 'Editar veículo' : 'Cadastrar veículo'}
      description="Informe placa, modelo e porte para habilitar ou atualizar sua frota."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Modelo do veículo"
          placeholder="Ex.: Fiorino Furgão, Saveiro, Carrinho Elétrico"
          error={errors.modelo?.message}
          {...register('modelo')}
        />

        <Input
          label="Placa"
          placeholder="ABC1D23"
          className="uppercase tabular-nums"
          error={errors.placa?.message}
          {...register('placa', {
            onChange: (e) => {
              e.target.value = formatPlateInput(e.target.value);
            },
          })}
        />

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

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" variant="teal" isLoading={isSubmitting}>
            {editingVehicle ? 'Salvar veículo' : 'Cadastrar veículo'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
