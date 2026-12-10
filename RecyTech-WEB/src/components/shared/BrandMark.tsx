interface BrandMarkProps {
  tone?: 'dark' | 'light';
  subtitle?: string;
}

/**
 * Marca vetorial da RecyTech inspirada no logotipo oficial (circuito + coleta urbana),
 * garantindo nitidez em qualquer resolução.
 */
export function BrandMark({ tone = 'dark', subtitle }: BrandMarkProps) {
  const isLight = tone === 'light';
  const primaryColor = isLight ? '#FFFFFF' : '#093326';
  const accentColor = isLight ? '#8BE0C4' : '#0B6578';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M11.2 7.2L15.4 3.5C16.9 2.2 19.1 2.2 20.6 3.5L24.8 7.2"
          stroke={primaryColor}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M28.5 13.5L31.2 18.4C32.2 20.2 31.3 22.5 29.4 23.2L24.2 25.1"
          stroke={accentColor}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.2 28.8L6.6 25.1C4.8 23.9 4.3 21.5 5.4 19.6L8.2 14.8"
          stroke={primaryColor}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18 11V21M18 15L13.5 19.5M18 17L22.5 13.5"
          stroke={accentColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="10" r="1.8" fill={primaryColor} />
        <circle cx="13" cy="20" r="1.6" fill={accentColor} />
        <circle cx="23" cy="13" r="1.6" fill={accentColor} />
      </svg>

      <div className="flex flex-col leading-none">
        <span
          className={`font-display text-lg font-extrabold tracking-tight ${
            isLight ? 'text-white' : 'text-forest'
          }`}
        >
          RecyTech
        </span>
        {subtitle && (
          <span
            className={`mt-0.5 text-xs font-medium ${
              isLight ? 'text-white/75' : 'text-muted'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
