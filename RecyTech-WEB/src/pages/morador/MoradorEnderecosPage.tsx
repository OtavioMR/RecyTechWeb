import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState } from '@/components/ui/FeedbackStates';
import { AddressCardSkeleton } from '@/components/ui/Skeletons';
import { AddressFormDialog } from '@/features/morador/AddressFormDialog';
import { moradorService } from '@/features/morador/morador.service';
import { parseApiError } from '@/lib/errors';
import type { EnderecoUsuario } from '@/types/api';

/**
 * Gerenciamento completo de endereços do Morador (`/enderecos` + ViaCEP + GPS + Favoritos).
 */
export function MoradorEnderecosPage() {
  const qc = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EnderecoUsuario | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnderecoUsuario | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const enderecosQuery = useQuery({
    queryKey: ['morador', 'enderecos'],
    queryFn: moradorService.listEnderecos,
  });

  const deleteMutation = useMutation({
    mutationFn: moradorService.deleteEndereco,
    onSuccess: () => {
      setActionError(null);
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['morador', 'enderecos'] });
    },
    onError: (err) => {
      setActionError(parseApiError(err).message || 'Não foi possível remover este endereço.');
      setDeleteTarget(null);
    },
  });

  const handleToggleFavorite = async (endereco: EnderecoUsuario) => {
    setTogglingId(endereco.id);
    setActionError(null);
    try {
      await moradorService.updateEndereco(endereco.id, { favorito: !endereco.favorito });
      await qc.invalidateQueries({ queryKey: ['morador', 'enderecos'] });
    } catch (err) {
      setActionError(parseApiError(err).message || 'Não foi possível atualizar o favorito.');
    } finally {
      setTogglingId(null);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (endereco: EnderecoUsuario) => {
    setEditing(endereco);
    setFormOpen(true);
  };

  const enderecos = enderecosQuery.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-xl font-bold text-forest">Meus endereços</h1>
          <p className="mt-0.5 text-sm text-muted">
            Cadastre locais buscando pelo nome (ex.: USP), CEP ou GPS e marque os favoritos para
            pedir coleta mais rápido.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={openCreate}
        >
          Novo endereço
        </Button>
      </div>

      {actionError && (
        <p
          role="alert"
          className="rounded-xl border border-status-cancel-fg/30 bg-status-cancel-bg px-4 py-2.5 text-xs font-medium text-status-cancel-fg"
        >
          {actionError}
        </p>
      )}

      {enderecosQuery.isLoading ? (
        <AddressCardSkeleton count={4} />
      ) : enderecosQuery.isError ? (
        <ErrorState
          message={parseApiError(enderecosQuery.error).message}
          onRetry={() => void enderecosQuery.refetch()}
        />
      ) : enderecos.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-5 w-5" />}
          title="Nenhum endereço cadastrado"
          description="Adicione seu primeiro endereço buscando pelo nome do local, CEP ou localização GPS."
          action={
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Cadastrar endereço
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {enderecos.map((end) => (
            <article
              key={end.id}
              className={[
                'flex flex-col justify-between rounded-2xl border bg-surface p-4 shadow-sm transition-colors',
                end.favorito ? 'border-emerald/45' : 'border-border',
              ].join(' ')}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    {end.apelido && (
                      <span className="mb-0.5 inline-block text-xs font-bold uppercase tracking-wide text-emerald">
                        {end.apelido}
                      </span>
                    )}
                    <h2 className="font-display text-sm font-bold text-forest">
                      {end.logradouro}, {end.numero}
                    </h2>
                  </div>

                  <button
                    type="button"
                    disabled={togglingId === end.id}
                    onClick={() => void handleToggleFavorite(end)}
                    aria-label={end.favorito ? 'Remover dos favoritos' : 'Marcar como favorito'}
                    title={end.favorito ? 'Remover dos favoritos' : 'Marcar como favorito'}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-subtle/60 transition-colors duration-200 hover:bg-surface-subtle"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        end.favorito ? 'fill-amber-400 text-amber-500' : 'text-muted'
                      }`}
                    />
                  </button>
                </div>

                {end.complemento && <p className="mt-1 text-xs text-muted">{end.complemento}</p>}
                <p className="mt-1 text-sm text-ink">
                  {end.bairro} - {end.cidade}/{end.estado}
                </p>
                <p className="mt-0.5 text-xs text-muted tabular-nums">CEP {end.cep}</p>
              </div>

              <div className="mt-3 flex items-center gap-2 border-t border-border pt-2.5">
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
        defaultFavorito={enderecos.length === 0}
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
