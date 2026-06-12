import { Users, AlertTriangle, TrendingUp, Brain, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ElementType
  iconBg: string
  iconColor: string
  trend?: { value: number; label: string }
  delay?: number
}

function StatCard({ title, value, subtitle, icon: Icon, iconBg, iconColor, trend, delay = 0 }: StatCardProps) {
  const isPositiveTrend = trend && trend.value > 0
  return (
    <div
      className="stat-card animate-slide-up"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', iconBg)}>
          <Icon className={cn('w-5 h-5', iconColor)} />
        </div>
        {trend && (
          <div className={cn(
            'flex items-center gap-0.5 text-xs font-medium px-2 py-0.5 rounded-full',
            isPositiveTrend
              ? 'text-emerald-700 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-900/20'
              : 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-900/20',
          )}>
            {isPositiveTrend
              ? <ArrowUpRight className="w-3 h-3" />
              : <ArrowDownRight className="w-3 h-3" />}
            {Math.abs(trend.value)}%
          </div>
        )}
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 dark:text-white font-display">{value}</p>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200 mt-0.5">{title}</p>
        {subtitle && (
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{subtitle}</p>
        )}
      </div>
    </div>
  )
}

interface StatsCardsProps {
  totalStudents: number
  highRiskCount: number
  avgEngagement: number
  highRiskPct: number
}

export default function StatsCards({ totalStudents, highRiskCount, avgEngagement, highRiskPct }: StatsCardsProps) {
  const cards = [
    {
      title:     'Total Students',
      value:     totalStudents,
      subtitle:  'Enrolled this term',
      icon:      Users,
      iconBg:    'bg-blue-50 dark:bg-blue-900/30',
      iconColor: 'text-blue-600 dark:text-blue-400',
      trend:     { value: 3.2, label: 'vs last term' },
    },
    {
      title:     'High Risk',
      value:     highRiskCount,
      subtitle:  `${highRiskPct.toFixed(1)}% of total cohort`,
      icon:      AlertTriangle,
      iconBg:    'bg-red-50 dark:bg-red-900/30',
      iconColor: 'text-red-500 dark:text-red-400',
      trend:     { value: -1.8, label: 'vs last month' },
    },
    {
      title:     'Avg Engagement',
      value:     `${avgEngagement.toFixed(1)}`,
      subtitle:  'Composite score / 100',
      icon:      TrendingUp,
      iconBg:    'bg-emerald-50 dark:bg-emerald-900/30',
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      trend:     { value: 2.4, label: 'vs last month' },
    },
    {
      title:     'ML Model',
      value:     'GB Active',
      subtitle:  'Gradient Boosting · AUC 0.94',
      icon:      Brain,
      iconBg:    'bg-violet-50 dark:bg-violet-900/30',
      iconColor: 'text-violet-600 dark:text-violet-400',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 stagger-children">
      {cards.map((card, i) => (
        <StatCard key={card.title} {...card} delay={i * 60} />
      ))}
    </div>
  )
}
