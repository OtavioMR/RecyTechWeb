import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { VehicleFormDialog } from '@/features/catador/VehicleFormDialog';
import { catadorService } from '@/features/catador/catador.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import type { VeiculoCatador } from '@/types/api';

const PORTE_LABELS: Record<string, string> = {
  pequeno: 'Porte pequeno',
  medio: 'Porte médio',
  grande: 'Porte grande',
};

/**
 * Gestão completa de veículos do Catador (`/veiculos`).
 */
export function CatadorVeiculosPage() {
  const qc = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VeiculoCatador | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VeiculoCatador | null>(null);

  const veiculosQuery = useQuery({
    queryKey: ['catador', 'veiculos'],
    queryFn: catadorService.listVeiculos,
  });

  const deleteMutation = useMutation({
    mutationFn: catadorService.deleteVeiculo,
    onSuccess: () => {
      toast.success('Veículo removido.');
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['catador'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível remover este veículo.');
      setDeleteTarget(null);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (veiculo: VeiculoCatador) => {
    setEditing(veiculo);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Meus veículos</h1>
          <p className="mt-1 text-base text-muted">
            Mantenha pelo menos um veículo cadastrado para poder aceitar coletas no radar.
          </p>
        </div>

        <Button variant="teal" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
          Novo veículo
        </Button>
      </div>

      {veiculosQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : veiculosQuery.isError ? (
        <ErrorState
          message={parseApiError(veiculosQuery.error).message}
          onRetry={() => void veiculosQuery.refetch()}
        />
      ) : (veiculosQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Truck className="h-5 w-5" />}
          title="Nenhum veículo cadastrado"
          description="Cadastre seu carro, utilitário, moto ou carrinho adaptado para começar a coletar."
          action={
            <Button variant="teal" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Cadastrar primeiro veículo
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {(veiculosQuery.data ?? []).map((veiculo) => (
            <article
              key={veiculo.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-forest">{veiculo.modelo}</h2>
                <p className="mt-1 text-base font-semibold text-teal tabular-nums">
                  Placa {veiculo.placa}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {PORTE_LABELS[veiculo.porte.toLowerCase()] ?? `Porte: ${veiculo.porte}`}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openEdit(veiculo)}
                >
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-status-cancel-fg hover:bg-status-cancel-bg"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => setDeleteTarget(veiculo)}
                >
                  Remover
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <VehicleFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingVehicle={editing}
        onSuccess={() => void qc.invalidateQueries({ queryKey: ['catador'] })}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remover veículo"
        description={
          deleteTarget
            ? `Tem certeza que deseja remover o veículo "${deleteTarget.modelo}" (${deleteTarget.placa})?`
            : ''
        }
        confirmLabel="Remover veículo"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget.id);
          }
        }}
      />
    </div>
  );
}
