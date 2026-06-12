// @ts-nocheck
import { useState, useEffect } from 'react'
import { Activity, ArrowRight, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '../../lib/utils'

interface SimulatorProps {
  initialRisk: number;
  initialAttendance: number;
  initialGrade: number;
  studentName: string;
}

export default function RiskSimulator({ initialRisk, initialAttendance, initialGrade, studentName }: SimulatorProps) {
  const [attendance, setAttendance] = useState(initialAttendance || 65)
  const [grade, setGrade] = useState(initialGrade || 60)
  const [simulatedRisk, setSimulatedRisk] = useState(initialRisk)

  // A basic client-side simulation algorithm to show instant ML feedback
  useEffect(() => {
    let newRisk = initialRisk;
    
    // Calculate the difference from their starting point
    const attendanceDiff = attendance - initialAttendance;
    const gradeDiff = grade - initialGrade;

    // Simulate weight: Attendance fixes reduce risk heavily, grade fixes reduce it moderately
    newRisk -= (attendanceDiff * 0.4);
    newRisk -= (gradeDiff * 0.2);

    // Keep it between 5% and 95% for realism
    setSimulatedRisk(Math.max(5, Math.min(95, newRisk)));
  }, [attendance, grade, initialRisk, initialAttendance, initialGrade])

  const riskDiff = simulatedRisk - initialRisk;

  return (
    <div className="card p-6 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/20 dark:to-slate-900 border-indigo-100 dark:border-indigo-900/50">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-indigo-100 dark:bg-indigo-900/50 rounded-lg text-indigo-600 dark:text-indigo-400">
          <Activity className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-display font-semibold text-slate-900 dark:text-white">Intervention Simulator</h3>
          <p className="text-xs text-slate-500">Test how improvements affect {studentName}'s dropout risk.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Controls */}
        <div className="space-y-6">
          <div>
            <div className="flex justify-between mb-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Target Attendance</label>
              <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{attendance}%</span>
            </div>
            <input 
              type="range" min="0" max="100" value={attendance} 
              onChange={(e) => setAttendance(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div>
            <div className="flex justify-between mb-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Target Exam Score</label>
              <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{grade}/100</span>
            </div>
            <input 
              type="range" min="0" max="100" value={grade} 
              onChange={(e) => setGrade(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>
        </div>

        {/* Results */}
        <div className="flex flex-col justify-center items-center p-6 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
          <p className="text-sm text-slate-500 mb-2">Simulated Dropout Risk</p>
          <div className="flex items-end gap-3">
            <span className={cn(
              "text-5xl font-display font-bold transition-all duration-500",
              simulatedRisk > 60 ? "text-red-500" : simulatedRisk > 30 ? "text-amber-500" : "text-emerald-500"
            )}>
              {simulatedRisk.toFixed(1)}%
            </span>
          </div>
          
          {riskDiff !== 0 && (
            <div className={cn(
              "mt-4 flex items-center gap-1 text-sm font-medium px-3 py-1 rounded-full",
              riskDiff < 0 ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20" : "bg-red-50 text-red-600 dark:bg-red-900/20"
            )}>
              {riskDiff < 0 ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
              {Math.abs(riskDiff).toFixed(1)}% {riskDiff < 0 ? 'Reduction' : 'Increase'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}