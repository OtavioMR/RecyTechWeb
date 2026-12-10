import { Eye, EyeOff } from 'lucide-react';
import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

interface BaseFieldProps {
  label: string;
  error?: string;
  hint?: string;
}

type InputProps = BaseFieldProps & InputHTMLAttributes<HTMLInputElement>;

/**
 * Campo de entrada acessível com rótulo explícito, dica opcional,
 * alternância de visibilidade para senhas e exibição clara de erros.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, id, type = 'text', className = '', ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === 'password';
  const resolvedType = isPassword && showPassword ? 'text' : type;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium text-ink">
        {label}
      </label>

      <div className="relative">
        <input
          ref={ref}
          id={fieldId}
          type={resolvedType}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={[
            'h-11 w-full rounded-xl border bg-surface px-3.5 text-base text-ink placeholder:text-muted/70',
            'transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
            'focus:outline-none focus:ring-2',
            'disabled:bg-surface-subtle disabled:text-muted disabled:cursor-not-allowed',
            error
              ? 'border-status-cancel-fg focus:border-status-cancel-fg focus:ring-status-cancel-fg/25'
              : 'border-border focus:border-emerald focus:ring-emerald/25',
            isPassword ? 'pr-11' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            className="absolute inset-y-0 right-1 flex w-9 items-center justify-center rounded-lg text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-sm text-status-cancel-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

type TextareaProps = BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>;

/**
 * Campo de texto multilinha acessível com suporte a validação e dicas.
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, id, className = '', rows = 3, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium text-ink">
        {label}
      </label>

      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={[
          'w-full rounded-xl border bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-muted/70',
          'transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
          'focus:outline-none focus:ring-2',
          error
            ? 'border-status-cancel-fg focus:border-status-cancel-fg focus:ring-status-cancel-fg/25'
            : 'border-border focus:border-emerald focus:ring-emerald/25',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />

      {error ? (
        <p id={errorId} role="alert" className="text-sm text-status-cancel-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends BaseFieldProps, SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  placeholderOption?: string;
}

/**
 * Select nativo estilizado e acessível para formulários e filtros.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, options, placeholderOption, id, className = '', ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium text-ink">
        {label}
      </label>

      <select
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={[
          'h-11 w-full rounded-xl border bg-surface px-3.5 text-base text-ink',
          'transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
          'focus:outline-none focus:ring-2',
          error
            ? 'border-status-cancel-fg focus:border-status-cancel-fg focus:ring-status-cancel-fg/25'
            : 'border-border focus:border-emerald focus:ring-emerald/25',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {placeholderOption && (
          <option value="">{placeholderOption}</option>
        )}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {error ? (
        <p id={errorId} role="alert" className="text-sm text-status-cancel-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
