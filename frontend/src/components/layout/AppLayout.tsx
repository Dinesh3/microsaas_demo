import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import ChatWidget from '../ChatWidget'

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: 'overview', end: true },
  { to: '/chat', label: 'AI chat', icon: 'followups' },
  { to: '/dashboard', label: 'Overview', icon: 'overview' },
  { to: '/customers', label: 'Customers', icon: 'customers' },
  { to: '/appointments', label: 'Appointments', icon: 'appointments' },
  { to: '/quotations', label: 'Quotations', icon: 'quotations' },
  { to: '/followups', label: 'Follow-ups', icon: 'followups' },
  { to: '/payments', label: 'Payments', icon: 'payments' },
  { to: '/tasks', label: 'Tasks', icon: 'tasks' },
  { to: '/products', label: 'Price Master', icon: 'products' },
] as const

const NAV_ICONS: Record<(typeof NAV_ITEMS)[number]['icon'], string> = {
  overview: 'M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5M9 20v-6h6v6',
  customers: 'M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H6.4A3.4 3.4 0 0 0 3 18.4V20m11-15.5a3.5 3.5 0 0 1 0 7M8.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  appointments: 'M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Zm3 8h3m-3 3h7',
  quotations: 'M6 3.5h8l4 4V20H6a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Zm7 0v5h5m-8 4h5m-5 3h5',
  followups: 'M20 11.5a8 8 0 0 1-12.8 6.4L4 19l1.1-3.2A8 8 0 1 1 20 11.5Zm-8-4v4l2.5 1.5',
  payments: 'M3 6.5h18v12H3zM3 10h18m-13 5h4',
  tasks: 'm5 12 4 4L19 6M4 3h16v18H4z',
  products: 'M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Zm0 0 8 4.5 8-4.5m-8 4.5V21',
}

function NavIcon({ name }: { name: (typeof NAV_ITEMS)[number]['icon'] }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={NAV_ICONS[name]} />
    </svg>
  )
}

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const home = pathname === '/'
  const chat = pathname === '/chat'

  return (
    <div className={home ? 'min-h-screen' : 'min-h-screen md:flex'}>
      {!home && <aside className="app-sidebar relative z-10 flex w-full flex-col text-ink md:min-h-screen md:w-[248px] md:shrink-0">
        <div className="flex items-center gap-3 border-b border-ink-100 px-5 py-4 md:py-6">
          <div className="brand-mark flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold tracking-tight text-ink">
            SL
          </div>
          <div>
            <p className="font-display text-lg font-extrabold leading-tight tracking-tight">Site Ledger</p>
            <p className="mt-1 text-[11px] font-medium tracking-wide text-ink-400">BUSINESS OPERATIONS</p>
          </div>
        </div>
        <div className="hidden px-5 pb-2 pt-6 md:block">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-400">Workspace</p>
        </div>
        <nav className="flex gap-2 overflow-x-auto px-4 py-3 md:block md:flex-1 md:space-y-1 md:px-3 md:py-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `sidebar-link whitespace-nowrap ${isActive ? 'sidebar-link-active' : ''}`
              }
            >
              <NavIcon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
          {user?.role === 'admin' && (
            <NavLink
              to="/users"
              className={({ isActive }) =>
                `sidebar-link whitespace-nowrap ${isActive ? 'sidebar-link-active' : ''}`
              }
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H6.4A3.4 3.4 0 0 0 3 18.4V20m11-15.5a3.5 3.5 0 0 1 0 7M8.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm10 2v6m-3-3h6" />
              </svg>
              Team Logins
            </NavLink>
          )}
        </nav>
        <div className="hidden border-t border-ink-100 p-4 md:block">
          <div className="flex items-center gap-3 rounded-2xl bg-white p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-violet/10 bg-violet/5 font-display font-bold text-violet">
              {user?.name?.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
              <p className="mt-0.5 text-xs text-ink-400">{user?.role === 'admin' ? 'Administrator' : 'Team member'}</p>
            </div>
          </div>
          <button
            onClick={() => {
              logout()
              navigate('/login')
            }}
            className="focus-ring mt-2 w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-ink-600 transition-colors hover:bg-violet/5 hover:text-violet"
          >
            Sign out <span aria-hidden="true" className="float-right">↗</span>
          </button>
        </div>
      </aside>}
      <main key="workspace" className="min-w-0 flex-1">
        <header className={`workspace-topbar sticky top-0 z-20 flex items-center justify-between px-4 sm:px-7 lg:px-10 ${home ? 'min-h-[68px] flex-wrap gap-3 py-3' : 'h-[68px]'}`}>
          <div className="flex items-center gap-3">
            {home ? <NavLink to="/" className="focus-ring font-display text-xl font-extrabold tracking-tight text-ink">Site Ledger <span className="text-violet">AI</span></NavLink> : <>
              <span className="status-dot" />
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-400">{chat ? 'Your AI workspace' : 'Your workspace'}</span>
            </>}
          </div>
          <div className="flex items-center gap-3">
            {home && <NavLink to="/dashboard" className="focus-ring rounded-full bg-ink-900 px-4 py-2 text-xs font-semibold text-white">Open workspace</NavLink>}
            {!home && <div className="user-avatar">{user?.name?.slice(0, 1).toUpperCase()}</div>}
            <div className={home ? 'hidden lg:block' : 'hidden sm:block'}>
              <p className="text-sm font-semibold leading-tight text-ink">{user?.name}</p>
              <p className="mt-1 text-[11px] font-medium text-ink-400">{user?.role === 'admin' ? 'Administrator' : 'Team member'}</p>
            </div>
            <button
              onClick={() => {
                logout()
                navigate('/login')
              }}
              className={`focus-ring rounded-lg px-2 py-2 text-xs font-semibold text-ink-600 transition-colors hover:bg-white ${home ? '' : 'md:hidden'}`}
            >
              Sign out
            </button>
          </div>
        </header>
        <div className={`mx-auto max-w-[1440px] px-4 py-6 sm:px-7 lg:px-10 ${home ? '' : 'lg:py-9'}`}>
          <div hidden={!home && !chat}>
            <ChatWidget
              userName={user?.name}
              variant={home ? 'landing' : 'conversation'}
              onStartConversation={() => navigate('/chat')}
              onNewChat={() => navigate('/')}
            />
          </div>
          <Outlet />
        </div>
      </main>
      {!home && !chat && <ChatWidget userName={user?.name} />}
    </div>
  )
}
