import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { AddressFormDialog } from '@/features/morador/AddressFormDialog';
import { moradorService } from '@/features/morador/morador.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import type { EnderecoUsuario } from '@/types/api';

/**
 * Gerenciamento completo de endereços do Morador (`/enderecos` + ViaCEP).
 */
export function MoradorEnderecosPage() {
  const qc = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EnderecoUsuario | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnderecoUsuario | null>(null);

  const enderecosQuery = useQuery({
    queryKey: ['morador', 'enderecos'],
    queryFn: moradorService.listEnderecos,
  });

  const deleteMutation = useMutation({
    mutationFn: moradorService.deleteEndereco,
    onSuccess: () => {
      toast.success('Endereço removido.');
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['morador', 'enderecos'] });
    },
    onError: (err) => {
      showApiErrorToast(
        err,
        'Não foi possível remover este endereço. Verifique se ele não está vinculado a uma coleta.',
      );
      setDeleteTarget(null);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (endereco: EnderecoUsuario) => {
    setEditing(endereco);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Meus endereços</h1>
          <p className="mt-1 text-base text-muted">
            Cadastre e edite os locais onde os catadores podem retirar seus recicláveis.
          </p>
        </div>

        <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
          Novo endereço
        </Button>
      </div>

      {enderecosQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : enderecosQuery.isError ? (
        <ErrorState
          message={parseApiError(enderecosQuery.error).message}
          onRetry={() => void enderecosQuery.refetch()}
        />
      ) : (enderecosQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<MapPin className="h-5 w-5" />}
          title="Nenhum endereço cadastrado"
          description="Adicione seu primeiro endereço com busca automática por CEP."
          action={
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Cadastrar endereço
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {(enderecosQuery.data ?? []).map((end) => (
            <article
              key={end.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
            >
              <div>
                <h2 className="font-display text-base font-bold text-forest">
                  {end.logradouro}, {end.numero}
                </h2>
                {end.complemento && <p className="mt-1 text-sm text-muted">{end.complemento}</p>}
                <p className="mt-1 text-base text-ink">
                  {end.bairro} - {end.cidade}/{end.estado}
                </p>
                <p className="mt-1 text-sm text-muted tabular-nums">CEP {end.cep}</p>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openEdit(end)}
                >
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-status-cancel-fg hover:bg-status-cancel-bg"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => setDeleteTarget(end)}
                >
                  Remover
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <AddressFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingAddress={editing}
        onSuccess={() => void qc.invalidateQueries({ queryKey: ['morador', 'enderecos'] })}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remover endereço"
        description={
          deleteTarget
            ? `Tem certeza que deseja remover "${deleteTarget.logradouro}, ${deleteTarget.numero}"?`
            : ''
        }
        confirmLabel="Remover endereço"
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
