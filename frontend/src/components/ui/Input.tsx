import { InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes } from 'react'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl border border-ink-100 bg-white px-3.5 py-2.5 text-sm text-ink shadow-sm transition-all placeholder:text-ink-400/70 focus:border-moss focus:ring-4 focus:ring-brass/25 focus-ring ${props.className ?? ''}`}
    />
  )
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-xl border border-ink-100 bg-white px-3.5 py-2.5 text-sm text-ink shadow-sm transition-all placeholder:text-ink-400/70 focus:border-moss focus:ring-4 focus:ring-brass/25 focus-ring ${props.className ?? ''}`}
    />
  )
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full rounded-xl border border-ink-100 bg-white px-3.5 py-2.5 text-sm text-ink shadow-sm transition-all focus:border-moss focus:ring-4 focus:ring-brass/25 focus-ring ${props.className ?? ''}`}
    />
  )
}

export function Label({ children }: { children: string }) {
  return <label className="block text-xs font-medium text-ink-400 mb-1">{children}</label>
}
