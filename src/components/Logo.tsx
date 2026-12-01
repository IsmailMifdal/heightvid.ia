export function Logo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb199" />
          <stop offset="0.5" stopColor="#ff6b4a" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      <path d="M16 3 29 27H3Z" fill="url(#logo-g)" />
      <path d="M16 3 20.5 27H11.5Z" fill="#0f1113" opacity="0.35" />
      <path d="M9 18h14" stroke="#0f1113" strokeWidth="1.6" opacity="0.5" />
    </svg>
  )
}
