// @ts-nocheck
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, BrainCircuit, BarChart3, ShieldCheck,
  GraduationCap, ChevronLeft, ChevronRight, LogOut, Settings,
  Bell, Lightbulb, GitBranch, TrendingUp, ClipboardList,
  Shield, PieChart, Sliders, FileText, CheckSquare,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuthStore, useUIStore, useAlertsStore } from '../../store'
import toast from 'react-hot-toast'
import { signOut } from '../../lib/supabase'


const NAV_GROUPS = [
  {
    label: 'Core',
    items: [
      { id:'dashboard',  label:'Dashboard',        icon:LayoutDashboard },
      { id:'students',   label:'Students',          icon:Users,       roles:['teacher','admin'] },
      { id:'bulk',       label:'Bulk Upload',       icon:FileText,    roles:['teacher','admin'] },
      { id:'predict',    label:'Risk Predictor',    icon:BrainCircuit },
      { id:'alerts',     label:'Alerts',            icon:Bell,        badge:true },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { id:'ai',         label:'AI Advisor',        icon:Lightbulb },
    ],
  },
  {
    label: 'Analytics',
    items: [
      { id:'cohort',      label:'Cohort Analysis',  icon:GitBranch,   roles:['teacher','admin'] },
      { id:'forecast',    label:'Forecasting',      icon:TrendingUp },
    ],
  },
  {
    label: 'Management',
    items: [
      { id:'interventions',  label:'Interventions',    icon:ClipboardList },
      { id:'whatif',         label:'Data Validator',   icon:CheckSquare,  roles:['admin'] },
      { id:'audit',          label:'Audit Log',        icon:FileText,     roles:['teacher','admin'] },
      { id:'reports',        label:'Reports',          icon:FileText,     roles:['teacher','admin'] },
    ],
  },
  {
    label: 'System',
    items: [
      { id:'admin',    label:'Admin Panel',         icon:ShieldCheck, roles:['admin'] },
      { id:'settings', label:'Settings',            icon:Settings },
    ],
  },
]

export default function Sidebar({ activeTab, onTabChange }) {
  const { sidebarCollapsed, toggleSidebar } = useUIStore()
  const user     = useAuthStore(s => s.user)
  const logout   = useAuthStore(s => s.logout)
  const { unreadCount } = useAlertsStore()
  const navigate = useNavigate()

  async function handleLogout() {
    try { await signOut() } catch {}
    logout(); navigate('/login')
    toast.success('Signed out successfully.')
  }

  const allItems = NAV_GROUPS.flatMap(g => g.items)
  const isVisible = item => !item.roles || (user?.role && item.roles.includes(user.role))

  return (
    <aside className={cn(
      'fixed left-0 top-0 h-full z-30 flex flex-col',
      'border-r border-slate-200 dark:border-slate-700',
      'bg-white dark:bg-slate-800 transition-all duration-300 ease-in-out',
      sidebarCollapsed ? 'w-[60px]' : 'w-56',
    )}>
      {/* Logo */}
      <div className={cn('flex items-center h-14 px-3 border-b border-slate-100 dark:border-slate-700', sidebarCollapsed ? 'justify-center' : 'gap-2.5')}>
        <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
          <GraduationCap className="w-4 h-4 text-white" />
        </div>
        {!sidebarCollapsed && (
          <div className="animate-fade-in min-w-0">
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white leading-tight truncate">PersistIQ</p>
            <p className="text-[9px] uppercase tracking-widest text-slate-400 font-medium">v2.0 · 20 Features</p>
          </div>
        )}
      </div>

      {/* Collapse toggle */}
      <button onClick={toggleSidebar} className={cn(
        'absolute -right-3 top-14 mt-3 w-6 h-6 rounded-full border border-slate-200 dark:border-slate-600',
        'bg-white dark:bg-slate-700 shadow-sm flex items-center justify-center',
        'hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors z-10',
      )}>
        {sidebarCollapsed ? <ChevronRight className="w-3 h-3 text-slate-500" /> : <ChevronLeft className="w-3 h-3 text-slate-500" />}
      </button>

      {/* Nav */}
      <nav className="flex-1 py-2 overflow-y-auto overflow-x-hidden">
        {NAV_GROUPS.map(group => {
          const visibleItems = group.items.filter(isVisible)
          if (!visibleItems.length) return null
          return (
            <div key={group.label} className="mb-1">
              {!sidebarCollapsed && (
                <p className="text-[9px] uppercase tracking-widest font-semibold text-slate-400 px-3 pt-3 pb-1">{group.label}</p>
              )}
              {visibleItems.map(item => {
                const Icon     = item.icon
                const isActive = activeTab === item.id
                const showBadge = item.badge && unreadCount > 0
                return (
                  <button key={item.id} onClick={() => onTabChange(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={cn(
                      'flex items-center gap-2.5 w-full rounded-lg mx-1 transition-all duration-150 cursor-pointer select-none',
                      sidebarCollapsed ? 'justify-center px-0 py-2.5 mx-1 w-[calc(100%-8px)]' : 'px-2.5 py-2 mx-1 w-[calc(100%-8px)]',
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60',
                    )}>
                    <div className="relative flex-shrink-0">
                      <Icon style={{ width:15, height:15 }} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'} />
                      {showBadge && <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full flex items-center justify-center text-[8px] text-white font-bold">{Math.min(unreadCount, 9)}</span>}
                    </div>
                    {!sidebarCollapsed && (
                      <span className="text-xs truncate animate-fade-in font-medium">{item.label}</span>
                    )}
                    {!sidebarCollapsed && isActive && (
                      <div className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 flex-shrink-0" />
                    )}
                  </button>
                )
              })}
            </div>
          )
        })}
      </nav>

      {/* User footer */}
      <div className={cn('p-2 border-t border-slate-100 dark:border-slate-700', sidebarCollapsed && 'flex justify-center')}>
        {!sidebarCollapsed ? (
          <div className="flex items-center gap-2 px-1">
            <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-blue-700 dark:text-blue-300">{user?.full_name?.charAt(0).toUpperCase() ?? 'U'}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{user?.full_name ?? 'User'}</p>
              <p className="text-[10px] text-slate-400 capitalize">{user?.role ?? 'student'}</p>
            </div>
            <button onClick={handleLogout} className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-colors">
              <LogOut style={{ width:13, height:13 }} />
            </button>
          </div>
        ) : (
          <button onClick={handleLogout} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-colors">
            <LogOut style={{ width:14, height:14 }} />
          </button>
        )}
      </div>
    </aside>
  )
}
