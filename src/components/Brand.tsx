/** The Mock Dental tooth mark and wordmark. */

export function ToothIcon({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2.2c-1.9 0-3 .9-4.6.9C5.2 3.1 3 3.6 3 7.3c0 2.2.7 3.8 1.2 6 .3 1.4.5 2.8.8 4.2.3 1.5.6 3.1 1.7 3.1.9 0 1.3-1 1.6-2.4.3-1.4.6-3.4 1.1-3.4s.8 2 1.1 3.4c.3 1.4.7 2.4 1.6 2.4 1.1 0 1.4-1.6 1.7-3.1.3-1.4.5-2.8.8-4.2.5-2.2 1.2-3.8 1.2-6 0-3.7-2.2-4.2-4.4-4.2-1.6 0-2.7-.9-4.6-.9z" />
    </svg>
  );
}

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <div className="brand-mark" style={{ width: size, height: size }}>
      <ToothIcon size={size * 0.58} />
    </div>
  );
}
