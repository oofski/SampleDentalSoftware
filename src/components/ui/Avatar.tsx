interface AvatarProps {
  initials: string;
  color: string;
  size?: 'sm' | 'md' | 'lg';
  title?: string;
}

export function Avatar({ initials, color, size = 'md', title }: AvatarProps) {
  return (
    <span className={`avatar avatar-${size}`} style={{ background: color }} title={title}>
      {initials}
    </span>
  );
}
