// @ts-nocheck
import { useState } from 'react'
import { Bell, Sun, Moon, Search, Menu, X, Zap } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuthStore, useThemeStore, useUIStore, useAlertsStore } from '../../store'

const TAB_TITLES = {
  dashboard:'Institutional Dashboard', students:'Students', predict:'Risk Predictor',
  alerts:'Real-Time Alerts', ai:'AI Advisor',
  whatif:'What-If Simulator', cohort:'Cohort Analytics',
  forecast:'Forecasting',
  interventions:'Intervention Tracking', dq:'Data Quality', audit:'Audit Log',
  reports:'Report Generator', admin:'Admin Panel', settings:'Settings',
}

export default function Topbar({ activeTab, onSearch }) {
  const user                    = useAuthStore(s => s.user)
  const { isDark, toggleTheme } = useThemeStore()
  const { toggleSidebar }       = useUIStore()
  const { unreadCount }         = useAlertsStore()
  const isStudent               = user?.role === 'student'
  const [searchOpen, setSearchOpen]   = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  function handleSearch(e) {
    setSearchQuery(e.target.value)
    onSearch?.(e.target.value)
  }

  function clearSearch() {
    setSearchQuery(''); onSearch?.(''); setSearchOpen(false)
  }

  return (
    <header className={cn(
      'fixed top-0 right-0 h-14 z-20 flex items-center gap-3 px-4',
      'border-b border-slate-200 dark:border-slate-700',
      'bg-white/90 dark:bg-slate-800/90 backdrop-blur-md transition-all duration-300',
    )} style={{ left: 'var(--sidebar-offset, 224px)' }}>

      <button onClick={toggleSidebar} className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
        <Menu className="w-4 h-4 text-slate-500" />
      </button>

      <div className={cn('transition-all', searchOpen ? 'hidden sm:block' : 'block')}>
        <h1 className="font-display text-base text-slate-900 dark:text-white">{TAB_TITLES[activeTab] ?? activeTab}</h1>
        <p className="text-[10px] text-slate-400 -mt-0.5 hidden sm:block">PersistIQ v2.0 · AI-powered EWS · 20 Features</p>
      </div>

      <div className="flex-1" />

      {/* Search — staff only */}
      {!isStudent && (
        searchOpen ? (
          <div className="flex items-center gap-2 animate-fade-in">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
              <input autoFocus type="text" value={searchQuery} onChange={handleSearch}
                placeholder="Search students, predictions…"
                className="input pl-7 w-56 h-7 text-xs" />
            </div>
            <button onClick={clearSearch} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button onClick={() => setSearchOpen(true)} title="Search (staff only)"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <Search style={{ width:16, height:16 }} className="text-slate-500" />
          </button>
        )
      )}

      <div className="flex items-center gap-1">
        <button onClick={toggleTheme} title={isDark ? 'Light mode' : 'Dark mode'}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
          {isDark
            ? <Sun  style={{ width:16, height:16 }} className="text-amber-400" />
            : <Moon style={{ width:16, height:16 }} className="text-slate-500" />}
        </button>

        {/* Alert bell with badge */}
        <button className="relative p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
          <Bell style={{ width:16, height:16 }} className="text-slate-500" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-500 flex items-center justify-center text-[9px] text-white font-bold">
              {Math.min(unreadCount, 9)}
            </span>
          )}
        </button>

        {/* AI quick-access */}
        <button className="p-1.5 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors" title="AI features active">
          <Zap style={{ width:16, height:16 }} className="text-violet-500" />
        </button>

        {/* User avatar */}
        <div className="flex items-center gap-2 ml-1 pl-2 border-l border-slate-200 dark:border-slate-700">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center">
            <span className="text-[11px] font-bold text-white">{user?.full_name?.charAt(0).toUpperCase() ?? 'U'}</span>
          </div>
          <div className="hidden sm:block">
            <p className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-tight">{user?.full_name ?? 'User'}</p>
            <p className="text-[9px] text-slate-400 capitalize">{user?.role}</p>
          </div>
        </div>
      </div>
    </header>
  )
}
