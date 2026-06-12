// @ts-nocheck
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type UserRole = 'student' | 'teacher' | 'admin'

export interface AuthUser {
  user_id: string; email: string; full_name: string
  role: UserRole; is_approved: boolean; access_token: string
}

export interface Student {
  id: string; name: string; age: number; grade: string; gender: string
  attendance_rate: number; exam_score: number; assignment_completion: number
  participation_score: number; num_absences: number; failed_subjects: number
  socioeconomic_index: number; distance_from_school: number; study_hours_per_week: number
  is_verified?: boolean; created_at: string
}

export interface Prediction {
  student_id: string | null; name: string | null
  risk_level: 'High' | 'Medium' | 'Low'; risk_badge: string
  dropout_probability: number; engagement_score: number
  model_used: string; confidence: string; interventions: string[]
  xai_explanations?: any[]; timestamp: string | null
}

export interface Alert {
  id: string; student_id: string; student_name: string; alert_type: string
  severity: string; message: string; threshold?: string; current_val?: number
  is_read: boolean; escalated: boolean; created_at: string
}

export interface Intervention {
  id: string; student_id: string; student_name?: string; intervention_type: string
  status: string; description: string; assigned_to?: string; started_at?: string
  completed_at?: string; outcome_notes?: string; risk_before?: number; risk_after?: number
  created_at: string
}

export interface AuditLog {
  id: string; action: string; actor_id?: string; actor_email?: string
  actor_role?: string; target_id?: string; target_type?: string
  details?: Record<string, any>; ip_address?: string; created_at: string
}

export interface AnalyticsData {
  risk_distribution: { high: number; medium: number; low: number; total: number }
  performance_trends: { month: string; avg_attendance: number; avg_exam_score: number; avg_engagement: number; dropout_count: number }[]
  total_students: number; avg_engagement_score: number; high_risk_percentage: number
  feature_importances: { feature: string; importance: number }[]
  recent_predictions: Prediction[]
}

// ── Auth Store ─────────────────────────────────────────────────────────────────

interface AuthState {
  user: AuthUser | null
  setUser: (u: AuthUser | null) => void
  logout: () => void
  isAuthenticated: () => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      setUser: (user) => set({ user }),
      logout: () => set({ user: null }),
      isAuthenticated: () => !!get().user,
    }),
    { name: 'persistiq-auth' }
  )
)

// ── Theme Store ────────────────────────────────────────────────────────────────

interface ThemeState { isDark: boolean; toggleTheme: () => void }

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      isDark: false,
      toggleTheme: () => {
        const next = !get().isDark
        set({ isDark: next })
        document.documentElement.classList.toggle('dark', next)
      },
    }),
    { name: 'persistiq-theme' }
  )
)

// ── UI Store ───────────────────────────────────────────────────────────────────

interface UIState {
  sidebarCollapsed: boolean; activeTab: string
  toggleSidebar: () => void; setActiveTab: (t: string) => void
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  activeTab: 'dashboard',
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setActiveTab: (tab) => set({ activeTab: tab }),
}))

// ── Students Store ─────────────────────────────────────────────────────────────

interface StudentsState {
  students: Student[]; predictions: Prediction[]; analytics: AnalyticsData | null
  isLoading: boolean; searchQuery: string; riskFilter: string
  setStudents: (s: Student[]) => void; setPredictions: (p: Prediction[]) => void
  setAnalytics: (a: AnalyticsData) => void; setLoading: (v: boolean) => void
  setSearchQuery: (q: string) => void; setRiskFilter: (f: string) => void
}

export const useStudentsStore = create<StudentsState>((set) => ({
  students: [], predictions: [], analytics: null, isLoading: false,
  searchQuery: '', riskFilter: 'all',
  setStudents: (students) => set({ students }),
  setPredictions: (predictions) => set({ predictions }),
  setAnalytics: (analytics) => set({ analytics }),
  setLoading: (isLoading) => set({ isLoading }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setRiskFilter: (riskFilter) => set({ riskFilter }),
}))

// ── Alerts Store ───────────────────────────────────────────────────────────────

interface AlertsState {
  alerts: Alert[]; unreadCount: number
  setAlerts: (a: Alert[]) => void; markRead: (id: string) => void; markAllRead: () => void
}

export const useAlertsStore = create<AlertsState>((set) => ({
  alerts: [], unreadCount: 0,
  setAlerts: (alerts) => set({ alerts, unreadCount: alerts.filter(a => !a.is_read).length }),
  markRead: (id) => set((s) => {
    const alerts = s.alerts.map(a => a.id === id ? { ...a, is_read: true } : a)
    return { alerts, unreadCount: alerts.filter(a => !a.is_read).length }
  }),
  markAllRead: () => set((s) => ({
    alerts: s.alerts.map(a => ({ ...a, is_read: true })), unreadCount: 0
  })),
}))

// ── Interventions Store ────────────────────────────────────────────────────────

interface InterventionsState {
  interventions: Intervention[]
  setInterventions: (i: Intervention[]) => void
  addIntervention: (i: Intervention) => void
  updateIntervention: (id: string, updates: Partial<Intervention>) => void
  removeIntervention: (id: string) => void
}

export const useInterventionsStore = create<InterventionsState>((set) => ({
  interventions: [],
  setInterventions: (interventions) => set({ interventions }),
  addIntervention: (iv) => set((s) => ({ interventions: [iv, ...s.interventions] })),
  updateIntervention: (id, updates) => set((s) => ({
    interventions: s.interventions.map(i => i.id === id ? { ...i, ...updates } : i)
  })),
  removeIntervention: (id) => set((s) => ({
    interventions: s.interventions.filter(i => i.id !== id)
  })),
}))
