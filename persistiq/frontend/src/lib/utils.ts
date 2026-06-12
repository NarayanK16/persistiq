import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getRiskColor(level: string) {
  switch (level) {
    case 'High':   return 'text-red-600 dark:text-red-400'
    case 'Medium': return 'text-amber-600 dark:text-amber-400'
    case 'Low':    return 'text-emerald-600 dark:text-emerald-400'
    default:       return 'text-slate-500'
  }
}

export function getRiskBg(level: string) {
  switch (level) {
    case 'High':   return 'bg-red-50 dark:bg-red-900/20'
    case 'Medium': return 'bg-amber-50 dark:bg-amber-900/20'
    case 'Low':    return 'bg-emerald-50 dark:bg-emerald-900/20'
    default:       return 'bg-slate-50'
  }
}

export function getRiskBadgeClass(level: string) {
  switch (level) {
    case 'High':   return 'badge-high'
    case 'Medium': return 'badge-medium'
    case 'Low':    return 'badge-low'
    default:       return ''
  }
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso))
}

export function formatPercent(n: number, decimals = 1) {
  return `${n.toFixed(decimals)}%`
}

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function getEngagementLabel(score: number) {
  if (score >= 75) return { label: 'Excellent', color: 'text-emerald-600' }
  if (score >= 55) return { label: 'Good', color: 'text-blue-600' }
  if (score >= 40) return { label: 'Moderate', color: 'text-amber-600' }
  return { label: 'Poor', color: 'text-red-600' }
}
