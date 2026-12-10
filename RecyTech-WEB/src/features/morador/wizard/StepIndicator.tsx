import { ArrowLeft, Check } from 'lucide-react';

const WIZARD_STEPS = [
  { step: 1, label: 'Local' },
  { step: 2, label: 'Materiais' },
  { step: 3, label: 'Quantidade' },
  { step: 4, label: 'Confirmar' },
] as const;

interface StepIndicatorProps {
  step: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  asMainHeading?: boolean;
  onBack?: () => void;
}

/**
 * Cabeçalho de progresso do fluxo de solicitação de coleta em 4 etapas.
 */
export function StepIndicator({
  step,
  title,
  subtitle,
  asMainHeading = false,
  onBack,
}: StepIndicatorProps) {
  const HeadingTag = asMainHeading ? 'h1' : 'h2';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Voltar para a etapa anterior"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-forest transition-colors duration-200 hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0">
            <HeadingTag className="truncate font-display text-lg font-bold text-forest">
              {title}
            </HeadingTag>
            {subtitle && (
              <p className="truncate text-xs text-muted">{subtitle}</p>
            )}
          </div>
        </div>

        <ol
          aria-label="Etapas da solicitação de coleta"
          className="hidden shrink-0 items-center gap-2 sm:flex"
        >
          {WIZARD_STEPS.map((item, idx) => {
            const isCompleted = item.step < step;
            const isCurrent = item.step === step;

            return (
              <li key={item.step} className="flex items-center gap-1.5">
                {idx > 0 && <span className="text-xs text-border">·</span>}
                <span
                  aria-hidden="true"
                  className={[
                    'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums',
                    isCompleted
                      ? 'bg-emerald text-white'
                      : isCurrent
                        ? 'border border-emerald text-emerald'
                        : 'border border-border text-muted',
                  ].join(' ')}
                >
                  {isCompleted ? <Check className="h-2.5 w-2.5" /> : item.step}
                </span>
                <span
                  className={[
                    'text-xs font-medium',
                    isCurrent
                      ? 'font-semibold text-forest'
                      : isCompleted
                        ? 'text-emerald'
                        : 'text-muted',
                  ].join(' ')}
                >
                  {item.label}
                </span>
              </li>
            );
          })}
        </ol>

        <span className="shrink-0 text-xs font-semibold text-muted tabular-nums sm:hidden">
          Passo {step}/4
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1">
        {WIZARD_STEPS.map((item) => {
          const active = item.step <= step;
          return (
            <div
              key={item.step}
              className={[
                'h-0.5 rounded-full transition-colors duration-200',
                active ? 'bg-emerald' : 'bg-border',
              ].join(' ')}
            />
          );
        })}
      </div>
    </div>
  );
}
