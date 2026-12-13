import { ReactNode } from 'react'

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/55 p-4 backdrop-blur-sm">
      <div className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto rounded-3xl border border-white/70 bg-white shadow-modal`}>
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4 sm:px-6">
          <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
          <button onClick={onClose} className="focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-ink-50 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink" aria-label="Close">
            &times;
          </button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>
  )
}
