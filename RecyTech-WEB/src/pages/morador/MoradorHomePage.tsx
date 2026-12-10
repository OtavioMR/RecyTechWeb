import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MapPin, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { MaterialIcon } from '@/components/shared/MaterialIcon';
import { OrderTimeline } from '@/components/shared/OrderTimeline';
import { Button } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { Select, Textarea } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StatusPill } from '@/components/ui/StatusPill';
import { authService } from '@/features/auth/auth.service';
import { AddressFormDialog } from '@/features/morador/AddressFormDialog';
import { CancelPedidoDialog } from '@/features/morador/CancelPedidoDialog';
import { moradorService } from '@/features/morador/morador.service';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { formatAddressLine, formatDateTime } from '@/lib/maps';
import { LIVE_POLLING_MS } from '@/lib/queryClient';
import { QuantidadeItem, StatusPedido, type EnderecoUsuario, type Pedido } from '@/types/api';

const ACTIVE_STATUSES = new Set<StatusPedido>([
  StatusPedido.PENDENTE,
  StatusPedido.ACEITO,
  StatusPedido.A_CAMINHO,
  StatusPedido.EM_COLETA,
]);

const VOLUME_LABELS: Record<QuantidadeItem, string> = {
  [QuantidadeItem.POUCO]: 'Pouco',
  [QuantidadeItem.MEDIO]: 'Médio',
  [QuantidadeItem.MUITO]: 'Muito',
};

/**
 * Tela principal do Morador:
 * - Exibe o rastreamento ao vivo caso exista coleta em andamento (polling seguro de 12s);
 * - Apresenta o compositor rápido em tela única para solicitar nova coleta.
 */
export function MoradorHomePage() {
  const qc = useQueryClient();

  const [selectedItems, setSelectedItems] = useState<Record<number, QuantidadeItem>>({});
  const [selectedEnderecoId, setSelectedEnderecoId] = useState<string>('');
  const [observacao, setObservacao] = useState('');
  const [addressDialogOpen, setAddressDialogOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Pedido | null>(null);

  const tiposQuery = useQuery({
    queryKey: ['public', 'tipos-lixo'],
    queryFn: authService.listTiposLixoAtivos,
  });

  const enderecosQuery = useQuery({
    queryKey: ['morador', 'enderecos'],
    queryFn: moradorService.listEnderecos,
  });

  const pedidosQuery = useQuery({
    queryKey: ['morador', 'pedidos'],
    queryFn: () => moradorService.listMeusPedidos(),
    refetchInterval: (query) => {
      const list = query.state.data;
      const hasActive = list?.some((p) => ACTIVE_STATUSES.has(p.status));
      return hasActive ? LIVE_POLLING_MS : false;
    },
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    const first = enderecosQuery.data?.[0];
    if (first && !selectedEnderecoId) {
      setSelectedEnderecoId(String(first.id));
    }
  }, [enderecosQuery.data, selectedEnderecoId]);

  const activePedido = useMemo(
    () => pedidosQuery.data?.find((p) => ACTIVE_STATUSES.has(p.status)) ?? null,
    [pedidosQuery.data],
  );

  const createMutation = useMutation({
    mutationFn: moradorService.createPedido,
    onSuccess: () => {
      toast.success('Coleta solicitada! Um catador da região já pode aceitar seu pedido.');
      setSelectedItems({});
      setObservacao('');
      void qc.invalidateQueries({ queryKey: ['morador', 'pedidos'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível criar sua solicitação.');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo?: string }) =>
      moradorService.cancelarPedido(id, { motivoCancelamento: motivo }),
    onSuccess: () => {
      toast.success('Solicitação cancelada.');
      setCancelTarget(null);
      void qc.invalidateQueries({ queryKey: ['morador', 'pedidos'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível cancelar a coleta.');
    },
  });

  const toggleMaterial = (idTipoLixo: number) => {
    setSelectedItems((prev) => {
      const next = { ...prev };
      if (next[idTipoLixo]) {
        delete next[idTipoLixo];
      } else {
        next[idTipoLixo] = QuantidadeItem.MEDIO;
      }
      return next;
    });
  };

  const updateVolume = (idTipoLixo: number, quantidade: QuantidadeItem) => {
    setSelectedItems((prev) => ({ ...prev, [idTipoLixo]: quantidade }));
  };

  const selectedCount = Object.keys(selectedItems).length;

  const handleCreatePedido = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCount === 0) {
      toast.error('Selecione pelo menos 1 material reciclável.');
      return;
    }

    const idEndereco = Number(selectedEnderecoId);
    if (!idEndereco || Number.isNaN(idEndereco)) {
      toast.error('Cadastre ou selecione um endereço para a retirada.');
      return;
    }

    const trimmedObs = observacao.trim();
    createMutation.mutate({
      idEndereco,
      observacao: trimmedObs.length > 0 ? trimmedObs : undefined,
      itens: Object.entries(selectedItems).map(([id, quantidade]) => ({
        idTipoLixo: Number(id),
        quantidade,
      })),
    });
  };

  const handleAddressCreated = (saved: EnderecoUsuario) => {
    void qc.invalidateQueries({ queryKey: ['morador', 'enderecos'] });
    setSelectedEnderecoId(String(saved.id));
  };

  const canCancelActive =
    activePedido &&
    (activePedido.status === StatusPedido.PENDENTE ||
      activePedido.status === StatusPedido.ACEITO);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest">Solicitar coleta</h1>
        <p className="mt-1 text-base text-muted">
          Escolha os materiais separados, ajuste o volume e confirme o endereço de retirada.
        </p>
      </div>

      {/* Tracker ao vivo caso exista coleta em andamento */}
      {activePedido && (
        <section
          aria-label="Coleta em andamento"
          className="rounded-2xl border border-emerald/30 bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-lg font-bold text-forest">
                  Coleta #{activePedido.id} em andamento
                </h2>
                <StatusPill status={activePedido.status} />
              </div>
              <p className="mt-1 text-sm text-muted tabular-nums">
                Solicitada em {formatDateTime(activePedido.criadoEm)}
              </p>
            </div>

            {canCancelActive && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCancelTarget(activePedido)}
              >
                Cancelar solicitação
              </Button>
            )}
          </div>

          <div className="mt-6">
            <OrderTimeline
              status={activePedido.status}
              cancelReason={activePedido.motivoCancelamento}
            />
          </div>

          <div className="mt-6 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-muted">Endereço de retirada</p>
              <p className="mt-1 text-base text-ink">{formatAddressLine(activePedido.endereco)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted">Catador responsável</p>
              <p className="mt-1 text-base text-ink">
                {activePedido.catador
                  ? activePedido.catador.nomeCompleto
                  : 'Aguardando catador disponível aceitar'}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            {activePedido.itens.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded-lg bg-surface-subtle px-3 py-1.5 text-sm text-forest"
              >
                <span className="font-medium">{item.tipoLixo.nome}</span>
                <span className="text-muted">({VOLUME_LABELS[item.quantidade]})</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Compositor Rápido em Tela Única */}
      <form
        onSubmit={handleCreatePedido}
        className="space-y-6 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-forest">
            1. Quais materiais estão prontos?
          </h2>
          <p className="mt-1 text-sm text-muted">
            Toque para selecionar e ajuste o volume estimado de cada item.
          </p>

          {tiposQuery.isLoading ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : tiposQuery.isError ? (
            <div className="mt-4">
              <ErrorState
                message={parseApiError(tiposQuery.error).message}
                onRetry={() => void tiposQuery.refetch()}
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(tiposQuery.data ?? []).map((tipo) => {
                const selectedQty = selectedItems[tipo.id];
                const isSelected = Boolean(selectedQty);

                return (
                  <div
                    key={tipo.id}
                    className={[
                      'rounded-xl border p-4 transition-colors duration-200',
                      isSelected
                        ? 'border-emerald bg-status-progress-bg/45'
                        : 'border-border bg-surface hover:bg-surface-subtle/60',
                    ].join(' ')}
                  >
                    <button
                      type="button"
                      onClick={() => toggleMaterial(tipo.id)}
                      aria-pressed={isSelected}
                      className="flex w-full items-start justify-between gap-3 text-left focus-visible:outline-none"
                    >
                      <div className="flex items-start gap-3">
                        <MaterialIcon name={tipo.nome} size="sm" />
                        <div>
                          <span className="block font-display text-base font-semibold text-forest">
                            {tipo.nome}
                          </span>
                          {tipo.descricao && (
                            <span className="mt-0.5 block text-sm text-muted">
                              {tipo.descricao}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        className={[
                          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
                          isSelected
                            ? 'border-emerald bg-emerald text-white'
                            : 'border-border bg-surface',
                        ].join(' ')}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>

                    {isSelected && selectedQty && (
                      <div className="mt-3 border-t border-emerald/20 pt-3">
                        <SegmentedControl<QuantidadeItem>
                          ariaLabel={`Volume de ${tipo.nome}`}
                          size="sm"
                          fullWidth
                          value={selectedQty}
                          onChange={(qty) => updateVolume(tipo.id, qty)}
                          options={[
                            { value: QuantidadeItem.POUCO, label: 'Pouco' },
                            { value: QuantidadeItem.MEDIO, label: 'Médio' },
                            { value: QuantidadeItem.MUITO, label: 'Muito' },
                          ]}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-border pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-forest">2. Onde devemos coletar?</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setAddressDialogOpen(true)}
            >
              Novo endereço
            </Button>
          </div>

          {enderecosQuery.isLoading ? (
            <Skeleton className="mt-3 h-11 w-full" />
          ) : enderecosQuery.isError ? (
            <div className="mt-3">
              <ErrorState
                message={parseApiError(enderecosQuery.error).message}
                onRetry={() => void enderecosQuery.refetch()}
              />
            </div>
          ) : (enderecosQuery.data?.length ?? 0) === 0 ? (
            <div className="mt-3 flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-surface-subtle p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <MapPin className="h-5 w-5 text-emerald" />
                <p className="text-base text-ink">
                  Você ainda não possui nenhum endereço salvo.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setAddressDialogOpen(true)}
              >
                Cadastrar endereço
              </Button>
            </div>
          ) : (
            <div className="mt-3">
              <Select
                label="Endereço de retirada"
                value={selectedEnderecoId}
                onChange={(e) => setSelectedEnderecoId(e.target.value)}
                options={(enderecosQuery.data ?? []).map((end) => ({
                  value: String(end.id),
                  label: `${end.logradouro}, ${end.numero} - ${end.bairro}, ${end.cidade}/${end.estado}`,
                }))}
              />
            </div>
          )}
        </div>

        <div className="border-t border-border pt-6">
          <Textarea
            label="Instruções para o catador (opcional)"
            placeholder="Ex.: Sacolas separadas na portaria do bloco B, tocar interfone 42."
            maxLength={300}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            hint={`${observacao.length}/300 caracteres`}
          />
        </div>

        <div className="flex flex-col items-stretch justify-between gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
          <p className="text-sm text-muted tabular-nums">
            {selectedCount === 0
              ? 'Nenhum material selecionado'
              : `${selectedCount} ${selectedCount === 1 ? 'material selecionado' : 'materiais selecionados'}`}
          </p>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={createMutation.isPending}
            disabled={selectedCount === 0 || !selectedEnderecoId}
          >
            Confirmar solicitação de coleta
          </Button>
        </div>
      </form>

      <AddressFormDialog
        open={addressDialogOpen}
        onOpenChange={setAddressDialogOpen}
        onSuccess={handleAddressCreated}
      />

      <CancelPedidoDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        isLoading={cancelMutation.isPending}
        onConfirm={(motivo) => {
          if (cancelTarget) {
            cancelMutation.mutate({ id: cancelTarget.id, motivo });
          }
        }}
      />
    </div>
  );
}
