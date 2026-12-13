import { FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { Button } from '../components/ui/Button'
import { Input, Label } from '../components/ui/Input'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate('/')
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? 'Login failed. Check your email and password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-shell min-h-screen md:grid md:grid-cols-[1.05fr_.95fr]">
      <section className="login-visual flex min-h-[280px] flex-col justify-between px-6 py-7 sm:px-10 sm:py-9 lg:min-h-screen lg:px-14 lg:py-12">
        <div className="relative z-10 flex items-center gap-3">
          <div className="brand-mark flex h-11 w-11 items-center justify-center rounded-2xl text-sm font-extrabold text-ink">SL</div>
          <div>
            <p className="font-display text-lg font-extrabold tracking-tight text-white">Site Ledger</p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">Business operations</p>
          </div>
        </div>
        <div className="relative z-10 max-w-xl py-10 lg:py-0">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-blue-200">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-300" />
            Made for teams that build
          </p>
          <h2 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
            A little more focus.<br />
            <span className="text-blue-200">A lot less chasing.</span>
          </h2>
          <p className="mt-6 max-w-lg text-sm leading-7 text-white/65 sm:text-base">
            Enquiries, site visits, quotations, follow-ups and payments — one calm workspace for everything your business has in motion.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {['Customers', 'Quotations', 'Payments'].map((feature) => (
              <span key={feature} className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white/75">
                {feature}
              </span>
            ))}
          </div>
        </div>
        <p className="relative z-10 hidden text-xs font-medium tracking-wide text-white/40 lg:block">
          Built for interior design &amp; UPVC contracting teams
        </p>
      </section>
      <section className="login-form-panel flex items-center justify-center px-5 py-10 sm:px-8 lg:px-14">
        <form onSubmit={handleSubmit} className="w-full max-w-md rounded-3xl border border-white/80 bg-white/85 p-6 shadow-elevated backdrop-blur-sm sm:p-9">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-ink-400">Welcome back</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">Sign in to your space</h1>
          <p className="mb-7 mt-2 text-sm leading-6 text-ink-400">Pick up where your team left off.</p>

          {error && (
            <div className="mb-4 rounded-xl border border-rust/10 bg-rust/10 px-3 py-2.5 text-sm text-rust">{error}</div>
          )}

          <div className="mb-4">
            <Label>Email</Label>
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.com" autoComplete="email" />
          </div>
          <div className="mb-6">
            <Label>Password</Label>
            <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>

          <div className="mt-7 border-t border-ink-100 pt-5 text-xs leading-5 text-ink-400">
            First run? Default admin login is set in <code className="bg-ink-50 px-1 rounded">backend/.env</code>{' '}
            (<code className="bg-ink-50 px-1 rounded">FIRST_ADMIN_EMAIL</code> /{' '}
            <code className="bg-ink-50 px-1 rounded">FIRST_ADMIN_PASSWORD</code>).
          </div>
        </form>
      </section>
    </div>
  )
}
