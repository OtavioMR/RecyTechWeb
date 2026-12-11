import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Phone,
  Radar,
  Truck,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { PedidoCardSkeleton } from '@/components/ui/Skeletons';
import { Input } from '@/components/ui/Input';
import { ActivePickupPanel } from '@/features/catador/ActivePickupPanel';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { VehicleFormDialog } from '@/features/catador/VehicleFormDialog';
import { catadorService } from '@/features/catador/catador.service';
import { useRealtime } from '@/features/realtime/RealtimeContext';
import { parseApiError, showApiErrorToast } from '@/lib/errors';
import { formatAddressLine, formatPhoneInput, formatRelativeWait } from '@/lib/maps';
import { LIVE_POLLING_MS } from '@/lib/queryClient';
import { getVolumeMeta } from '@/lib/volume';
import { StatusPedido } from '@/types/api';

const ACTIVE_STATUSES = new Set<StatusPedido>([
  StatusPedido.ACEITO,
  StatusPedido.A_CAMINHO,
  StatusPedido.EM_COLETA,
]);

/**
 * Radar ao vivo do Catador:
 * - Valida prontidão obrigatória (telefone + ao menos 1 veículo);
 * - Destaca corrida ativa no topo caso exista;
 * - Lista pedidos `pendente` com aceite atômico (`409 Conflict` tratado) e recusa persistida.
 */
export function CatadorRadarPage() {
  const qc = useQueryClient();
  const { isConnected, connectionStatus, locationSource, soundEnabled, toggleSound, retryGps, disponivel, setDisponivel, hasActivePickup } = useRealtime();
  const [phoneInput, setPhoneInput] = useState('');
  const [vehicleDialogOpen, setVehicleDialogOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['catador', 'me'],
    queryFn: catadorService.getMe,
  });

  const disponiveisQuery = useQuery({
    queryKey: ['catador', 'disponiveis'],
    queryFn: catadorService.listDisponiveis,
    refetchInterval: isConnected ? false : LIVE_POLLING_MS,
    refetchIntervalInBackground: false,
  });

  const minhasQuery = useQuery({
    queryKey: ['catador', 'coletas'],
    queryFn: () => catadorService.listMinhasColetas(),
    refetchInterval: (query) => {
      if (isConnected) return false;
      const hasActive = query.state.data?.some((p) => ACTIVE_STATUSES.has(p.status));
      return hasActive ? LIVE_POLLING_MS : false;
    },
    refetchIntervalInBackground: false,
  });

  const activePickup = useMemo(
    () => minhasQuery.data?.find((p) => ACTIVE_STATUSES.has(p.status)) ?? null,
    [minhasQuery.data],
  );

  const hasPhone = Boolean(meQuery.data?.dadosCatador?.telefone?.trim());
  const hasVehicle = (meQuery.data?.veiculos?.length ?? 0) > 0;
  const isReady = hasPhone && hasVehicle;

  const savePhoneMutation = useMutation({
    mutationFn: (telefone: string) => catadorService.updateDadosContato({ telefone }),
    onSuccess: () => {
      toast.success('Telefone cadastrado.');
      setPhoneInput('');
      void qc.invalidateQueries({ queryKey: ['catador', 'me'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível salvar o telefone.');
    },
  });

  const aceitarMutation = useMutation({
    mutationFn: catadorService.aceitarPedido,
    onSuccess: (accepted) => {
      toast.success(`Coleta #${accepted.id} aceita! Siga para o endereço.`);
      void qc.invalidateQueries({ queryKey: ['catador'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.status === 409) {
        toast.info('Outro catador acabou de aceitar esta coleta.');
        void qc.invalidateQueries({ queryKey: ['catador', 'disponiveis'] });
        return;
      }
      showApiErrorToast(err, 'Não foi possível aceitar esta coleta.');
    },
  });

  const recusarMutation = useMutation({
    mutationFn: catadorService.recusarPedido,
    onSuccess: () => {
      toast.info('Pedido ocultado da sua fila.');
      void qc.invalidateQueries({ queryKey: ['catador', 'disponiveis'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível recusar o pedido.');
    },
  });

  const handleQuickPhoneSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = phoneInput.trim();
    if (trimmed.length < 8) {
      toast.error('Informe um telefone válido com DDD (mínimo 8 caracteres).');
      return;
    }
    savePhoneMutation.mutate(trimmed);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest">Radar de coletas</h1>
          <p className="mt-1 text-base text-muted">
            {isConnected
              ? 'Conectado em tempo real — novas coletas na sua região aparecem instantaneamente.'
              : 'Sincronização de reserva ativa enquanto reconecta ao servidor em tempo real.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={[
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
              isConnected
                ? 'border-emerald/35 bg-status-progress-bg text-emerald'
                : 'border-border bg-surface-subtle text-muted',
            ].join(' ')}
          >
            <span
              className={[
                'h-2 w-2 rounded-full',
                isConnected ? 'bg-emerald animate-pulse' : 'bg-muted',
              ].join(' ')}
            />
            {isConnected ? 'Ao vivo' : connectionStatus === 'offline' ? 'Offline' : 'Reconectando'}
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={disponivel}
            onClick={() => setDisponivel(!disponivel)}
            className={[
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-90',
              disponivel
                ? 'border-emerald/35 bg-status-progress-bg text-emerald'
                : 'border-border bg-surface-subtle text-muted',
            ].join(' ')}
            title={
              hasActivePickup
                ? 'Localizacao compartilhada enquanto houver coleta ativa'
                : 'Compartilhar localizacao para receber coletas proximas'
            }
          >
            <span
              className={['h-2 w-2 rounded-full', disponivel ? 'bg-emerald' : 'bg-muted'].join(' ')}
            />
            {disponivel ? 'Disponivel' : 'Indisponivel'}
          </button>

          {locationSource === 'gps' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/30 bg-status-active-bg px-3 py-1 text-xs font-semibold text-teal">
              <MapPin className="h-3.5 w-3.5" />
              GPS ativo
            </span>
          ) : locationSource === 'ip' ? (
            <button
              type="button"
              onClick={retryGps}
              className="inline-flex items-center gap-1.5 rounded-full border border-status-pending-fg/35 bg-status-pending-bg px-3 py-1 text-xs font-semibold text-status-pending-fg transition hover:opacity-90"
              title="Clique para tentar ativar a localização precisa por GPS"
            >
              <MapPin className="h-3.5 w-3.5" />
              Localização aproximada (IP) — ativar GPS
            </button>
          ) : (
            <button
              type="button"
              onClick={retryGps}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-semibold text-muted transition hover:text-forest"
            >
              <MapPin className="h-3.5 w-3.5" />
              Ativar localização
            </button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleSound}
            leftIcon={
              soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-teal" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-muted" />
              )
            }
            title={soundEnabled ? 'Silenciar alerta sonoro' : 'Ativar alerta sonoro'}
          >
            {soundEnabled ? 'Som ativo' : 'Silenciado'}
          </Button>
        </div>
      </div>

      {connectionStatus === 'offline' && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-status-pending-fg/30 bg-status-pending-bg/60 px-4 py-2.5 text-sm font-medium text-status-pending-fg"
        >
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Você está offline: novas coletas em tempo real não chegam. Tentando reconectar e
            sincronizando periodicamente.
          </span>
        </div>
      )}

      {/* Checklist de prontidão quando falta telefone ou veículo */}
      {!meQuery.isLoading && meQuery.data && !isReady && (
        <section className="rounded-2xl border border-status-pending-fg/30 bg-status-pending-bg/60 p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-status-pending-fg" />
            <div className="flex-1">
              <h2 className="font-display text-base font-bold text-forest">
                Complete seu perfil para aceitar coletas
              </h2>
              <p className="mt-1 text-sm text-ink">
                Para garantir segurança ao morador, a plataforma exige telefone de contato e pelo
                menos 1 veículo cadastrado antes do primeiro aceite.
              </p>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-forest">
                      <Phone className="h-4 w-4 text-teal" />
                      Telefone de contato
                    </span>
                    {hasPhone && <CheckCircle2 className="h-4 w-4 text-emerald" />}
                  </div>

                  {hasPhone ? (
                    <p className="mt-2 text-sm text-muted">
                      Cadastrado: {meQuery.data.dadosCatador?.telefone}
                    </p>
                  ) : (
                    <form onSubmit={handleQuickPhoneSave} className="mt-3 flex flex-col gap-2">
                      <Input
                        label="DDD + Número"
                        type="tel"
                        placeholder="(11) 99999-8888"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(formatPhoneInput(e.target.value))}
                      />
                      <Button
                        type="submit"
                        variant="teal"
                        size="sm"
                        isLoading={savePhoneMutation.isPending}
                      >
                        Salvar telefone
                      </Button>
                    </form>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-forest">
                      <Truck className="h-4 w-4 text-teal" />
                      Veículo de coleta
                    </span>
                    {hasVehicle && <CheckCircle2 className="h-4 w-4 text-emerald" />}
                  </div>

                  {hasVehicle ? (
                    <p className="mt-2 text-sm text-muted">
                      {meQuery.data.veiculos?.length} veículo(s) cadastrado(s).
                    </p>
                  ) : (
                    <div className="mt-3">
                      <p className="text-sm text-muted">Nenhum veículo registrado ainda.</p>
                      <Button
                        type="button"
                        variant="teal"
                        size="sm"
                        className="mt-3"
                        onClick={() => setVehicleDialogOpen(true)}
                      >
                        Cadastrar 1º veículo
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Coleta em andamento */}
      {activePickup && <ActivePickupPanel pedido={activePickup} />}

      {/* Feed de coletas disponíveis */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-forest">
            Disponíveis agora (
            {disponiveisQuery.isLoading ? (
              <Skeleton className="inline-block h-5 w-8 align-middle rounded-md" />
            ) : (
              disponiveisQuery.data?.length ?? 0
            )}
            )
          </h2>
        </div>

        {disponiveisQuery.isLoading ? (
          <PedidoCardSkeleton count={3} variant="catador-radar" />
        ) : disponiveisQuery.isError ? (
          <ErrorState
            message={parseApiError(disponiveisQuery.error).message}
            onRetry={() => void disponiveisQuery.refetch()}
          />
        ) : (disponiveisQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={<Radar className="h-5 w-5" />}
            title="Nenhuma coleta pendente no momento"
            description="Assim que um morador solicitar uma nova retirada, ela aparecerá aqui automaticamente."
          />
        ) : (
          <div className="space-y-3">
            {(disponiveisQuery.data ?? []).map((pedido) => {
              const isAcceptingThis =
                aceitarMutation.isPending && aceitarMutation.variables === pedido.id;
              const isRefusingThis =
                recusarMutation.isPending && recusarMutation.variables === pedido.id;

              return (
                <article
                  key={pedido.id}
                  className="rounded-2xl border border-border bg-surface p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-forest">
                          {pedido.endereco.bairro}, {pedido.endereco.cidade}/{pedido.endereco.estado}
                        </h3>
                        {pedido.distanciaKm != null && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-status-active-bg px-2.5 py-0.5 text-xs font-semibold text-teal tabular-nums">
                            <MapPin className="h-3 w-3" />
                            {pedido.distanciaKm.toFixed(1).replace('.', ',')} km de você
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-sm text-muted tabular-nums">
                        <UserAvatar
                          name={pedido.usuario?.nomeCompleto}
                          avatarUrl={pedido.usuario?.avatarUrl}
                          size="sm"
                        />
                        <span>
                          Pedido #{pedido.id} • {pedido.usuario?.nomeCompleto ?? 'Morador'} •{' '}
                          {formatRelativeWait(pedido.criadoEm)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={isRefusingThis}
                        disabled={aceitarMutation.isPending || recusarMutation.isPending}
                        onClick={() => recusarMutation.mutate(pedido.id)}
                      >
                        Recusar
                      </Button>
                      <Button
                        variant="teal"
                        size="sm"
                        isLoading={isAcceptingThis}
                        disabled={
                          !isReady ||
                          Boolean(activePickup) ||
                          aceitarMutation.isPending ||
                          recusarMutation.isPending
                        }
                        title={
                          !isReady
                            ? 'Cadastre seu telefone e um veículo acima para aceitar coletas'
                            : activePickup
                              ? 'Conclua ou finalize sua coleta ativa antes de aceitar outra'
                              : undefined
                        }
                        onClick={() => aceitarMutation.mutate(pedido.id)}
                      >
                        {activePickup ? 'Finalize a coleta ativa' : 'Aceitar coleta'}
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {pedido.itens.map((item) => (
                      <span
                        key={item.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-surface-subtle px-2.5 py-1 text-sm text-forest"
                      >
                        <span className="font-medium">{item.tipoLixo.nome}</span>
                        <span className="text-muted">({getVolumeMeta(item.quantidade).shortLabel})</span>
                      </span>
                    ))}
                  </div>

                  <p className="mt-3 border-t border-border pt-3 text-sm text-muted">
                    {pedido.endereco.logradouro
                      ? formatAddressLine(pedido.endereco)
                      : 'Endereço completo liberado após o aceite.'}
                  </p>

                  {pedido.observacao && (
                    <p className="mt-3 border-t border-border pt-3 text-sm text-muted">
                      Observação: {pedido.observacao}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <VehicleFormDialog
        open={vehicleDialogOpen}
        onOpenChange={setVehicleDialogOpen}
        onSuccess={() => void qc.invalidateQueries({ queryKey: ['catador', 'me'] })}
      />
    </div>
  );
}
