import type { ReactNode } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  value: T | null;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  ariaLabel: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
}

/**
 * Controle segmentado conectado (substitui grupos de botões soltos),
 * acessível por teclado via `role="radiogroup"`.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  size = 'md',
  fullWidth = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={[
        'inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-surface-subtle p-1',
        fullWidth ? 'w-full' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={[
              'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium',
              'transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40',
              size === 'sm' ? 'h-8 px-3 text-sm' : 'h-9 px-4 text-sm',
              fullWidth ? 'flex-1' : '',
              selected
                ? 'bg-surface text-forest shadow-xs'
                : 'text-muted hover:text-ink',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
