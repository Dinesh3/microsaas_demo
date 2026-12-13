import { ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`surface-card p-5 ${className}`}>
      {children}
    </div>
  )
}

export function StatCard({
  label,
  value,
  sub,
}: {
  label: string
  value: string
  sub?: string
}) {
  return (
    <Card className="stat-card">
      <div className="relative z-10 mb-5 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-400">{label}</p>
        <span className="stat-icon" aria-hidden="true">
          <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5">
            <path d="M4 13.5 8 9.5l2.8 2.8L16 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12.5 7H16v3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      <p className="relative z-10 font-display text-3xl font-extrabold tracking-tight text-ink">{value}</p>
      {sub && <p className="text-xs text-ink-400 mt-1">{sub}</p>}
    </Card>
  )
}
