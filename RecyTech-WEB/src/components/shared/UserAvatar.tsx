interface UserAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-20 w-20 text-xl',
};

const SAFE_AVATAR_PATTERN = /^data:image\/(jpeg|png|webp);base64,/;

function getInitials(name?: string | null): string {
  if (!name) return 'RT';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Avatar de usuário com fallback automático para iniciais sobre gradiente RecyTech.
 */
export function UserAvatar({ name, avatarUrl, size = 'md', className = '' }: UserAvatarProps) {
  const sizeClass = SIZE_CLASSES[size];

  if (avatarUrl && SAFE_AVATAR_PATTERN.test(avatarUrl)) {
    return (
      <img
        src={avatarUrl}
        referrerPolicy="no-referrer"
        alt={name ? `Foto de ${name}` : 'Foto de perfil'}
        className={`${sizeClass} shrink-0 rounded-full border border-border object-cover ring-2 ring-emerald/20 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name ? `Avatar de ${name}` : 'Avatar'}
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald to-teal font-display font-bold text-white ring-2 ring-emerald/20 ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
