import {
  Cpu,
  Droplets,
  FileText,
  Milk,
  Package,
  Recycle,
  Wrench,
} from 'lucide-react';

interface MaterialMeta {
  icon: typeof Recycle;
  bgClass: string;
  fgClass: string;
}

const MATERIAL_PATTERNS: Array<{ match: RegExp; meta: MaterialMeta }> = [
  {
    match: /pl[aá]stico/i,
    meta: { icon: Package, bgClass: 'bg-[#E6F4F7]', fgClass: 'text-[#0B6578]' },
  },
  {
    match: /papel/i,
    meta: { icon: FileText, bgClass: 'bg-[#F4EFE4]', fgClass: 'text-[#875810]' },
  },
  {
    match: /vidro/i,
    meta: { icon: Milk, bgClass: 'bg-[#E4F5EE]', fgClass: 'text-[#086041]' },
  },
  {
    match: /metal|alum[ií]nio/i,
    meta: { icon: Wrench, bgClass: 'bg-[#ECEFF2]', fgClass: 'text-[#2D4356]' },
  },
  {
    match: /eletr[oô]nico|bateria|pilha/i,
    meta: { icon: Cpu, bgClass: 'bg-[#EEEAF8]', fgClass: 'text-[#4C3585]' },
  },
  {
    match: /[oó]leo/i,
    meta: { icon: Droplets, bgClass: 'bg-[#FEF5E4]', fgClass: 'text-[#9A5B00]' },
  },
];

/**
 * Ícone semântico calibrado para categorias de materiais recicláveis,
 * substituindo cards saturados ilegíveis por acento suave sobre fundo claro.
 */
export function MaterialIcon({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md';
}) {
  const matched = MATERIAL_PATTERNS.find((entry) => entry.match.test(name))?.meta ?? {
    icon: Recycle,
    bgClass: 'bg-surface-subtle',
    fgClass: 'text-forest',
  };

  const IconComponent = matched.icon;
  const containerSize = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center ${containerSize} ${matched.bgClass} ${matched.fgClass}`}
    >
      <IconComponent className={iconSize} />
    </div>
  );
}
