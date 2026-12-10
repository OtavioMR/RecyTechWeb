import { Monitor, Moon, Sun } from 'lucide-react';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useTheme, type ThemeMode } from '@/features/theme/ThemeContext';

const MODE_LABELS: Record<ThemeMode, string> = {
  system: 'Automático',
  light: 'Claro',
  dark: 'Escuro',
};

interface ThemeToggleProps {
  variant?: 'compact' | 'segmented';
}

/**
 * Seletor de tema (Sistema, Claro, Escuro).
 * `compact`: botão único para cabeçalhos.
 * `segmented`: controle completo para página de conta e preferências.
 */
export function ThemeToggle({ variant = 'compact' }: ThemeToggleProps) {
  const { mode, setMode, cycleMode } = useTheme();

  if (variant === 'segmented') {
    return (
      <SegmentedControl<ThemeMode>
        ariaLabel="Tema de aparência"
        value={mode}
        onChange={setMode}
        fullWidth
        options={[
          { value: 'system', label: 'Automático', icon: <Monitor className="h-4 w-4" /> },
          { value: 'light', label: 'Claro', icon: <Sun className="h-4 w-4" /> },
          { value: 'dark', label: 'Escuro', icon: <Moon className="h-4 w-4" /> },
        ]}
      />
    );
  }

  const Icon = mode === 'dark' ? Moon : mode === 'light' ? Sun : Monitor;

  return (
    <button
      type="button"
      onClick={cycleMode}
      title={`Tema: ${MODE_LABELS[mode]} (clique para alternar)`}
      aria-label={`Tema atual: ${MODE_LABELS[mode]}. Clique para alternar`}
      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-200 hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40"
    >
      <Icon className="h-4 w-4 text-emerald" aria-hidden="true" />
      <span className="hidden sm:inline">{MODE_LABELS[mode]}</span>
    </button>
  );
}
