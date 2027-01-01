export function BrandMark({ className = "w-[26px] h-[26px]" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="7" fill="var(--text-primary)" />
      <rect x="7" y="7" width="10" height="10" rx="2" fill="var(--bg-canvas)" />
      <rect x="7" y="20" width="18" height="5" rx="2" fill="var(--bg-canvas)" />
      <rect x="20" y="7" width="5" height="10" rx="2" fill="var(--brand-accent)" />
    </svg>
  );
}
