import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, FileText, Code2, History, Bell, Settings,
  LogOut, Shield, ChevronRight, Sparkles
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { authApi } from '../../api/auth.api'
import { useQuery } from '@tanstack/react-query'
import { notificationApi } from '../../api'
import { toast } from 'sonner'
import clsx from 'clsx'

const NAV_LINKS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/resume/new', icon: FileText, label: 'Build Resume' },
  { to: '/analyze', icon: Code2, label: 'Analyze Code' },
  { to: '/history', icon: History, label: 'Review History' },
  { to: '/notifications', icon: Bell, label: 'Notifications', badge: true },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Sidebar() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const { data: notifData } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: () => notificationApi.list({ limit: '1' }),
    refetchInterval: 30000,
  })

  const unreadCount = (notifData as any)?.total || 0

  async function handleLogout() {
    try {
      await authApi.logout()
    } catch {}
    logout()
    navigate('/login')
    toast.success('Signed out')
  }

  return (
    <aside className="w-60 flex-shrink-0 flex flex-col h-screen bg-zinc-950 border-r border-zinc-800/60 sticky top-0">
      {/* Logo */}
      <div className="px-5 py-6 border-b border-zinc-800/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center shadow-glow-sm">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-display text-xl font-bold text-zinc-100">Aura</span>
        </div>
      </div>

      {/* User info */}
      <div className="px-4 py-4 border-b border-zinc-800/60">
        <div className="flex items-center gap-3">
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name} className="w-9 h-9 rounded-full object-cover ring-2 ring-violet-500/30" />
          ) : (
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center text-sm font-bold text-white">
              {user?.name?.[0]?.toUpperCase() || 'A'}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-zinc-100 truncate">{user?.name}</p>
            <p className="text-xs text-zinc-500 truncate">{user?.email}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {NAV_LINKS.map(({ to, icon: Icon, label, badge }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              clsx('sidebar-link', isActive && 'sidebar-link-active')
            }
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1">{label}</span>
            {badge && unreadCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-violet-600 text-white text-xs font-bold flex items-center justify-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </NavLink>
        ))}

        {user?.role === 'ADMIN' && (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              clsx('sidebar-link mt-1', isActive && 'sidebar-link-active')
            }
          >
            <Shield className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1">Admin</span>
            <ChevronRight className="w-3 h-3 opacity-50" />
          </NavLink>
        )}
      </nav>

      {/* Sign out */}
      <div className="px-3 py-4 border-t border-zinc-800/60">
        <button
          onClick={handleLogout}
          className="sidebar-link w-full text-red-400 hover:text-red-300 hover:bg-red-500/10"
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          Sign out
        </button>
      </div>
    </aside>
  )
}
