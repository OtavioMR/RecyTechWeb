import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Textarea } from '@/components/ui/Input';

interface CancelPedidoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  confirmLabel?: string;
  isLoading?: boolean;
  onConfirm: (motivo?: string) => void | Promise<void>;
}

/**
 * Modal de cancelamento de coleta com campo opcional de motivo (até 300 caracteres).
 */
export function CancelPedidoDialog({
  open,
  onOpenChange,
  title = 'Cancelar solicitação de coleta',
  description = 'Se desejar, informe rapidamente o motivo do cancelamento.',
  confirmLabel = 'Confirmar cancelamento',
  isLoading = false,
  onConfirm,
}: CancelPedidoDialogProps) {
  const [motivo, setMotivo] = useState('');

  const handleConfirm = async () => {
    const trimmed = motivo.trim();
    await onConfirm(trimmed.length > 0 ? trimmed : undefined);
    setMotivo('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <div className="space-y-4">
        <Textarea
          label="Motivo (opcional)"
          placeholder="Ex.: Precisarei sair de casa, solicitarei novamente mais tarde."
          maxLength={300}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          hint={`${motivo.length}/300 caracteres`}
        />

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Voltar
          </Button>
          <Button
            variant="danger"
            isLoading={isLoading}
            onClick={() => void handleConfirm()}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
