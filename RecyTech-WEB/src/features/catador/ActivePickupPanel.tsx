import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { OrderTimeline } from '@/components/shared/OrderTimeline';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { StatusPill } from '@/components/ui/StatusPill';
import { catadorService } from '@/features/catador/catador.service';
import { CancelPedidoDialog } from '@/features/morador/CancelPedidoDialog';
import { showApiErrorToast } from '@/lib/errors';
import {
  buildGoogleMapsUrl,
  buildWazeUrl,
  formatAddressLine,
  formatDateTime,
} from '@/lib/maps';
import { getVolumeMeta } from '@/lib/volume';
import { StatusPedido, type Pedido } from '@/types/api';

/**
 * Painel prioritário da coleta em andamento do Catador.
 * Garante que apenas transições válidas da máquina de estados sejam enviadas.
 */
export function ActivePickupPanel({ pedido }: { pedido: Pedido }) {
  const qc = useQueryClient();
  const [abandonOpen, setAbandonOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const statusMutation = useMutation({
    mutationFn: ({
      status,
      motivoCancelamento,
    }: {
      status: StatusPedido;
      motivoCancelamento?: string;
    }) => catadorService.atualizarStatus(pedido.id, { status, motivoCancelamento }),
    onSuccess: (updated) => {
      setAbandonOpen(false);
      setCancelOpen(false);
      if (updated.status === StatusPedido.PENDENTE) {
        toast.info('Você desistiu da coleta. Ela voltou para a fila de outros catadores.');
      } else if (updated.status === StatusPedido.CONCLUIDO) {
        toast.success('Coleta concluída com sucesso!');
      } else if (updated.status === StatusPedido.CANCELADO) {
        toast.info('Coleta cancelada.');
      } else {
        toast.success('Status da coleta atualizado.');
      }
      void qc.invalidateQueries({ queryKey: ['catador'] });
    },
    onError: (err) => {
      showApiErrorToast(err, 'Não foi possível atualizar o status da coleta.');
    },
  });

  const primaryAction = (() => {
    if (pedido.status === StatusPedido.ACEITO) {
      return { label: 'Iniciar deslocamento', next: StatusPedido.A_CAMINHO };
    }
    if (pedido.status === StatusPedido.A_CAMINHO) {
      return { label: 'Cheguei ao local', next: StatusPedido.EM_COLETA };
    }
    if (pedido.status === StatusPedido.EM_COLETA) {
      return { label: 'Concluir coleta', next: StatusPedido.CONCLUIDO };
    }
    return null;
  })();

  return (
    <section
      aria-label="Coleta em andamento"
      className="rounded-2xl border-2 border-teal/35 bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-bold text-forest tabular-nums">
              Corrida ativa #{pedido.id}
            </h2>
            <StatusPill status={pedido.status} />
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-sm text-muted tabular-nums">
            <UserAvatar
              name={pedido.usuario.nomeCompleto}
              avatarUrl={pedido.usuario.avatarUrl}
              size="sm"
            />
            <span>
              Morador: <strong className="text-ink">{pedido.usuario.nomeCompleto}</strong> •{' '}
              {formatDateTime(pedido.criadoEm)}
            </span>
          </div>
        </div>

        {pedido.status === StatusPedido.A_CAMINHO || pedido.status === StatusPedido.EM_COLETA ? (
          <div className="flex flex-wrap gap-2">
            <a
              href={buildGoogleMapsUrl(pedido.endereco)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button
                variant="outline"
                size="sm"
                leftIcon={<MapPin className="h-4 w-4 text-teal" />}
                rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
              >
                Google Maps
              </Button>
            </a>
            <a href={buildWazeUrl(pedido.endereco)} target="_blank" rel="noopener noreferrer">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Navigation className="h-4 w-4 text-teal" />}
                rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
              >
                Waze
              </Button>
            </a>
          </div>
        ) : pedido.status === StatusPedido.ACEITO ? (
          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-subtle px-3 py-1.5 text-xs font-medium text-muted">
            <Navigation className="h-3.5 w-3.5 text-teal" />
            <span>Inicie o deslocamento para liberar a rota no Google Maps ou Waze.</span>
          </div>
        ) : null}
      </div>

      <div className="mt-5">
        <OrderTimeline
          status={pedido.status}
          cancelReason={pedido.motivoCancelamento}
        />
      </div>

      <div className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-muted">Endereço de retirada</p>
          <p className="mt-1 text-base font-medium text-ink">
            {formatAddressLine(pedido.endereco)}
          </p>
          {pedido.endereco.cep ? (
            <p className="mt-0.5 text-sm text-muted tabular-nums">CEP {pedido.endereco.cep}</p>
          ) : (
            <p className="mt-0.5 text-sm text-muted">Endereço completo liberado após o aceite.</p>
          )}
        </div>

        <div>
          <p className="text-sm font-medium text-muted">Materiais informados</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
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
        </div>
      </div>

      {pedido.observacao && (
        <div className="mt-4 rounded-xl bg-surface-subtle px-4 py-3 text-sm text-ink">
          <span className="font-semibold text-forest">Observação do morador: </span>
          {pedido.observacao}
        </div>
      )}

      <div className="mt-5 flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {pedido.status === StatusPedido.ACEITO && (
            <Button
              variant="ghost"
              size="sm"
              className="text-status-cancel-fg hover:bg-status-cancel-bg"
              onClick={() => setAbandonOpen(true)}
            >
              Desistir da coleta
            </Button>
          )}
          {pedido.status === StatusPedido.A_CAMINHO && (
            <Button
              variant="ghost"
              size="sm"
              className="text-status-cancel-fg hover:bg-status-cancel-bg"
              onClick={() => setCancelOpen(true)}
            >
              Cancelar por imprevisto
            </Button>
          )}
        </div>

        {primaryAction && (
          <Button
            variant="teal"
            size="lg"
            isLoading={statusMutation.isPending}
            onClick={() => statusMutation.mutate({ status: primaryAction.next })}
          >
            {primaryAction.label}
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={abandonOpen}
        onOpenChange={setAbandonOpen}
        title="Desistir desta coleta"
        description="O pedido voltará imediatamente para o radar de outros catadores e será ocultado da sua fila."
        confirmLabel="Confirmar desistência"
        isLoading={statusMutation.isPending}
        onConfirm={() => statusMutation.mutate({ status: StatusPedido.PENDENTE })}
      />

      <CancelPedidoDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancelar coleta por imprevisto"
        description="Informe ao morador o motivo do cancelamento durante o deslocamento."
        confirmLabel="Confirmar cancelamento"
        isLoading={statusMutation.isPending}
        onConfirm={(motivo) =>
          statusMutation.mutate({
            status: StatusPedido.CANCELADO,
            motivoCancelamento: motivo,
          })
        }
      />
    </section>
  );
}
