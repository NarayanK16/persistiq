// @ts-nocheck
// frontend/src/App.tsx  — REPLACE ENTIRE FILE

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useEffect } from 'react'

import AuthPage             from '@/pages/AuthPage'
import DashboardPage        from '@/pages/DashboardPage'
import StudentDashboard     from '@/pages/StudentDashboard'
import ForgotPasswordPage   from '@/pages/ForgotPasswordPage'
import ResetPasswordPage    from '@/pages/ResetPasswordPage'
import { useAuthStore, useThemeStore } from '@/store'

// ── Route guards ──────────────────────────────────────────────────────────────

function ProtectedRoute({ children }) {
  const user = useAuthStore(s => s.user)
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

// Sends authenticated students to /student, teachers/admins to /dashboard
function SmartRedirect() {
  const user = useAuthStore(s => s.user)
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'student') return <Navigate to="/student" replace />
  return <Navigate to="/dashboard" replace />
}

// ── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  const { isDark } = useThemeStore()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
  }, [isDark])

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            fontFamily:   "'DM Sans', sans-serif",
            fontSize:     '13px',
            borderRadius: '10px',
            border:       '1px solid rgba(0,0,0,0.06)',
            boxShadow:    '0 4px 16px rgba(0,0,0,0.08)',
          },
          duration: 3500,
        }}
      />

      <Routes>
        {/* Public */}
        <Route path="/login"           element={<AuthPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password"  element={<ResetPasswordPage />} />

        {/* Teacher / Admin dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        {/* Student-only portal — isolated, no admin/teacher links */}
        <Route
          path="/student"
          element={
            <ProtectedRoute>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />

        {/* Root → smart redirect based on role */}
        <Route path="/"  element={<SmartRedirect />} />
        <Route path="*"  element={<SmartRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
