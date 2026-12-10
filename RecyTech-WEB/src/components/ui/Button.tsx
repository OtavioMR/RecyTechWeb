import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'teal'
  | 'outline'
  | 'inverted'
  | 'ghost'
  | 'danger'
  | 'danger-outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-emerald text-white shadow-sm shadow-emerald/25 hover:bg-emerald-hover hover:shadow-md active:shadow-none focus-visible:ring-emerald/40 border border-transparent',
  secondary:
    'bg-brand-deep text-white shadow-sm hover:opacity-95 hover:shadow-md active:shadow-none focus-visible:ring-emerald/40 border border-transparent',
  teal: 'bg-teal text-white shadow-sm shadow-teal/25 hover:bg-teal-hover hover:shadow-md active:shadow-none focus-visible:ring-teal/40 border border-transparent',
  outline:
    'bg-surface text-forest border border-border font-semibold shadow-xs hover:border-emerald/50 hover:bg-surface-subtle hover:shadow-sm active:bg-surface-subtle/90 active:shadow-none focus-visible:ring-emerald/30',
  inverted:
    'bg-white text-[#093326] hover:bg-[#e8f5ef] hover:shadow-sm active:shadow-none focus-visible:ring-white/50 border border-transparent shadow-xs',
  ghost:
    'bg-transparent text-ink hover:bg-surface-subtle active:bg-surface-subtle/80 focus-visible:ring-emerald/30 border border-transparent',
  danger:
    'bg-status-cancel-fg text-white shadow-sm hover:opacity-90 hover:shadow-md active:shadow-none focus-visible:ring-status-cancel-fg/40 border border-transparent',
  'danger-outline':
    'bg-status-cancel-bg/70 text-status-cancel-fg border border-status-cancel-fg/35 font-semibold shadow-xs hover:bg-status-cancel-bg hover:border-status-cancel-fg/55 hover:shadow-sm active:bg-status-cancel-fg/20 active:shadow-none focus-visible:ring-status-cancel-fg/35',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2.5',
};

/**
 * Botão primitivo acessível com suporte a estado de carregamento,
 * foco visível por teclado e transições explícitas de cor.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={[
        'inline-flex items-center justify-center rounded-xl font-medium',
        'transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] active:brightness-95',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:opacity-55 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" /> : leftIcon}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </button>
  );
}
