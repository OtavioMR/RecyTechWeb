import { CheckCircle2, MapPin, Star } from 'lucide-react';
import { InteractiveMap } from '@/components/shared/InteractiveMap';
import { MaterialIcon } from '@/components/shared/MaterialIcon';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { StepIndicator } from '@/features/morador/wizard/StepIndicator';
import { getVolumeMeta } from '@/lib/volume';
import type { EnderecoUsuario, QuantidadeItem, TipoLixo } from '@/types/api';

interface StepReviewProps {
  endereco: EnderecoUsuario;
  mapCenter: [number, number];
  selectedTipos: TipoLixo[];
  defaultVolume: QuantidadeItem;
  perMaterialVolume: Record<number, QuantidadeItem>;
  observacao: string;
  onChangeObservacao: (value: string) => void;
  isSubmitting: boolean;
  onEditLocation: () => void;
  onEditMaterials: () => void;
  onBack: () => void;
  onConfirm: () => void;
}

/**
 * Etapa 4 do fluxo Uber/99: resumo completo com mini-mapa, materiais,
 * instruções opcionais e confirmação do pedido.
 */
export function StepReview({
  endereco,
  mapCenter,
  selectedTipos,
  defaultVolume,
  perMaterialVolume,
  observacao,
  onChangeObservacao,
  isSubmitting,
  onEditLocation,
  onEditMaterials,
  onBack,
  onConfirm,
}: StepReviewProps) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-5">
      <StepIndicator
        step={4}
        title="Confira e confirme sua coleta"
        subtitle="Revise os dados antes de enviar para os catadores próximos."
        onBack={onBack}
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-subtle/50 p-3.5">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Local de retirada
                  </span>
                  {endereco.favorito && (
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  )}
                </div>
                <p className="mt-0.5 font-display text-sm font-bold text-forest sm:text-base">
                  {endereco.apelido ? `${endereco.apelido} — ` : ''}
                  {endereco.logradouro}, {endereco.numero}
                  {endereco.complemento ? ` (${endereco.complemento})` : ''}
                </p>
                <p className="text-xs text-muted sm:text-sm">
                  {endereco.bairro} • {endereco.cidade}/{endereco.estado} • CEP {endereco.cep}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onEditLocation}
              className="shrink-0 text-xs font-semibold text-emerald hover:underline"
            >
              Alterar
            </button>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle/50 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                Materiais e quantidade estimada
              </span>
              <button
                type="button"
                onClick={onEditMaterials}
                className="text-xs font-semibold text-emerald hover:underline"
              >
                Alterar
              </button>
            </div>

            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {selectedTipos.map((tipo) => {
                const qty = perMaterialVolume[tipo.id] ?? defaultVolume;
                const meta = getVolumeMeta(qty);
                return (
                  <div
                    key={tipo.id}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-2.5 py-2"
                  >
                    <MaterialIcon name={tipo.nome} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-forest">{tipo.nome}</p>
                      <p className="truncate text-xs text-muted">{meta.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Textarea
            label="Instruções para o catador (opcional)"
            placeholder="Ex.: Sacolas separadas na portaria do bloco B, tocar interfone 42."
            rows={2}
            maxLength={300}
            value={observacao}
            onChange={(e) => onChangeObservacao(e.target.value)}
            hint={`${observacao.length}/300 caracteres`}
          />
        </div>

        <div className="lg:col-span-5">
          <InteractiveMap
            center={mapCenter}
            zoom={16}
            markerPosition={mapCenter}
            pulseMarker={false}
            heightClass="h-44 sm:h-52 lg:h-full lg:min-h-[260px]"
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2.5 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" size="md" onClick={onBack} disabled={isSubmitting}>
          Voltar à quantidade
        </Button>
        <Button
          type="button"
          variant="primary"
          size="md"
          isLoading={isSubmitting}
          leftIcon={<CheckCircle2 className="h-4 w-4" />}
          onClick={onConfirm}
        >
          Confirmar e chamar catador
        </Button>
      </div>
    </section>
  );
}
