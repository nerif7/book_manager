/** Logo rak buku di header. Warnanya ikut tema (token Tailwind), bukan warna tetap. */
export function Logo({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="2" y="27" width="28" height="2" rx="1" className="fill-muted" />
      <rect x="4" y="6" width="5.5" height="21" rx="1" className="fill-accent" />
      <rect x="10.5" y="10" width="5" height="17" rx="1" className="fill-line-strong" />
      <rect x="16.5" y="8" width="5" height="19" rx="1" className="fill-accent-hover" />
      <rect x="23" y="11" width="4.5" height="16" rx="1" className="fill-muted" transform="rotate(-18 23 27)" />
    </svg>
  );
}
