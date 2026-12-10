import { useTheme } from '@/features/theme/ThemeContext';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  tone?: 'auto' | 'light';
  subtitle?: string;
}

const SIZE_CLASSES = {
  sm: 'h-10',
  md: 'h-12',
  lg: 'h-16',
  hero: 'h-32 sm:h-40',
};

/**
 * Logo oficial da RecyTech em SVG vetorial transparente e adaptável ao tema:
 * - Triângulo de reciclagem com 3 setas e trilhas de circuito integradas;
 * - Silhueta do veículo de coleta à direita;
 * - Tipografia "RecyTech" com cores dinâmicas para tema claro, escuro e fundos escuros.
 */
export function BrandMark({ size = 'md', tone = 'auto', subtitle }: BrandMarkProps) {
  const { resolvedTheme } = useTheme();
  const isLightContext = tone === 'light';

  const recyGreen = isLightContext
    ? '#4ADE80'
    : resolvedTheme === 'dark'
      ? '#34D399'
      : '#0B6A44';

  const techTeal = isLightContext
    ? '#38BDF8'
    : resolvedTheme === 'dark'
      ? '#22D3EE'
      : '#0B6578';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 260 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Logo RecyTech"
        className={`${SIZE_CLASSES[size]} w-auto shrink-0`}
      >
        {/* Veículo de coleta à direita, separado do triângulo por espaço transparente */}
        <g fill={techTeal}>
          {/* Carroceria / cabine com para-brisa inclinado, capô, para-choque e recorte de roda */}
          <path d="M138 38 H160 C168 38 175 43 179 51 L191 74 C194 79 200 83 206 85 L212 87 C216 88 219 92 219 96 V105 C219 109 216 112 212 112 H200 A20 20 0 0 0 162 112 H147 C150 100 148 84 139 71 C143 61 143 49 138 38 Z" />
          {/* Roda circular */}
          <circle cx="181" cy="112" r="14" />
        </g>

        {/* Triângulo de reciclagem com 3 setas */}
        <g fill={recyGreen}>
          {/* Seta superior (apontando para baixo-direita) */}
          <path d="M52 50 L68 22 C72 15 79 12 87 12 H112 C120 12 127 16 131 23 L139 37 L146 33 C149 31 152 33 151 37 L144 63 C143 66 140 67 137 66 L112 58 C108 57 108 52 111 50 L118 46 L110 33 C108 30 105 29 101 29 H87 C84 29 81 31 79 34 L67 55 Z" />

          {/* Seta inferior-direita (apontando para baixo-esquerda) */}
          <path d="M144 68 L158 93 C162 100 161 108 156 114 L145 128 C142 132 137 134 131 134 H116 L116 142 C116 146 112 148 109 145 L88 127 C86 125 86 121 88 119 L109 101 C112 98 116 100 116 104 L116 112 H129 C133 112 136 110 137 107 L143 97 L131 76 Z" />

          {/* Seta esquerda (apontando para cima-direita) */}
          <path d="M77 134 H48 C40 134 33 129 30 122 L23 107 C20 101 21 94 25 88 L35 72 L28 68 C25 66 26 61 30 60 L57 54 C60 53 63 55 64 58 L71 85 C72 89 67 91 64 89 L57 85 L47 101 C45 104 45 108 47 111 L52 118 H77 Z" />
        </g>

        {/* 4 trilhas de circuito PCB internas com nós circulares vazados */}
        <g
          stroke={techTeal}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          {/* Trilha 1: superior vertical */}
          <path d="M84 118 V48" />
          <circle cx="84" cy="41" r="6" />

          {/* Trilha 2: esquerda inclinada */}
          <path d="M76 118 V86 L68 74" />
          <circle cx="64" cy="68" r="5.5" />

          {/* Trilha 3: direita superior */}
          <path d="M88 118 L113 84" />
          <circle cx="118" cy="78" r="6" />

          {/* Trilha 4: direita inferior */}
          <path d="M98 118 L112 103 H124" />
          <circle cx="131" cy="103" r="5.5" />
        </g>

        {/* Tipografia RecyTech */}
        <text
          x="130"
          y="177"
          textAnchor="middle"
          fontFamily='"Plus Jakarta Sans", Inter, system-ui, sans-serif'
          fontSize="44"
          fontWeight="800"
          letterSpacing="-1.2"
        >
          <tspan fill={recyGreen}>Recy</tspan>
          <tspan fill={techTeal}>Tech</tspan>
        </text>
      </svg>

      {subtitle && (
        <span
          className={`hidden text-xs font-medium sm:inline ${
            isLightContext ? 'text-white/80' : 'text-muted'
          }`}
        >
          {subtitle}
        </span>
      )}
    </div>
  );
}
