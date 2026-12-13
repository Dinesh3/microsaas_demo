import { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
}

export function Button({ variant = 'primary', className = '', ...props }: Props) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 focus-ring disabled:opacity-50 disabled:cursor-not-allowed active:translate-y-px'
  const variants: Record<string, string> = {
    primary: 'bg-brass text-white shadow-sm hover:bg-brass-400 hover:shadow-md',
    secondary: 'border border-ink-100 bg-white text-ink shadow-sm hover:border-ink-100 hover:bg-ink-50',
    ghost: 'text-ink-600 hover:bg-ink-50 hover:text-ink',
    danger: 'bg-rust text-white shadow-sm hover:brightness-95',
  }
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />
}
