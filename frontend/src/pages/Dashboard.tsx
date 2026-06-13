import { useQuery } from '@tanstack/react-query'
import { getDashboardMetrics } from '../services/api'
import { FileText, MessageSquare, AlertTriangle, Brain, TrendingUp, Zap, Tag, Clock } from 'lucide-react'

function HealthGauge({ value }: { value: number }) {
  const color = value >= 80 ? 'text-emerald-400' : value >= 60 ? 'text-amber-400' : 'text-rose-400'
  const stroke = value >= 80 ? '#10b981' : value >= 60 ? '#f59e0b' : '#f43f5e'
  const circumference = 2 * Math.PI * 45
  const dashOffset = circumference * (1 - value / 100)

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-28 h-28">
        <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="45" fill="none" stroke="#1e293b" strokeWidth="8" />
          <circle cx="50" cy="50" r="45" fill="none" stroke={stroke} strokeWidth="8"
            strokeDasharray={circumference} strokeDashoffset={dashOffset}
            strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s ease' }} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`text-2xl font-bold ${color}`}>{value}</span>
        </div>
      </div>
      <span className="text-xs text-slate-400 font-medium">Knowledge Health</span>
    </div>
  )
}

function MetricCard({ icon: Icon, label, value, sub, color = 'brand' }: {
  icon: any; label: string; value: string | number; sub?: string; color?: string
}) {
  const colors: Record<string, string> = {
    brand: 'text-brand-400 bg-brand-500/10',
    emerald: 'text-emerald-400 bg-emerald-500/10',
    amber: 'text-amber-400 bg-amber-500/10',
    rose: 'text-rose-400 bg-rose-500/10',
    violet: 'text-violet-400 bg-violet-500/10',
  }
  return (
    <div className="metric-card">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[color]}`}>
          <Icon size={20} />
        </div>
      </div>
      <div className="text-3xl font-bold text-slate-100 mb-1">{value}</div>
      <div className="text-sm font-medium text-slate-300">{label}</div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  )
}

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: () => getDashboardMetrics().then(r => r.data.data),
    refetchInterval: 30000,
  })

  return (
    <div className="animate-fade-in">
      <div className="page-header flex items-start justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Zap size={22} className="text-brand-400" />
            Command Center
          </h1>
          <p className="page-subtitle">Real-time overview of your organization's knowledge health</p>
        </div>
        <div className="badge-green">● Live</div>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {error && (
        <div className="glass-card p-6 border-rose-500/30 text-rose-400">
          ⚠ Backend not connected. Start the backend server and refresh.
        </div>
      )}

      {data && (
        <>
          {/* Hero section */}
          <div className="glass-card p-6 mb-6 flex items-center gap-8">
            <HealthGauge value={data.healthScore ?? 0} />
            <div className="flex-1 divider-y">
              <h2 className="text-lg font-semibold text-slate-100 mb-1">
                Knowledge Health Score
              </h2>
              <p className="text-slate-400 text-sm mb-4">
                Based on answered questions vs. open knowledge gaps.
              </p>
              <div className="flex items-center gap-2 mb-2">
                <div className="flex-1 h-2 rounded-full bg-slate-800">
                  <div className="confidence-bar h-2 rounded-full" style={{ width: `${data.coverageScore}%` }} />
                </div>
                <span className="text-sm text-slate-400 w-12 text-right">{data.coverageScore}%</span>
              </div>
              <p className="text-xs text-slate-500">Knowledge Coverage Score</p>
            </div>
          </div>

          {/* Metric cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <MetricCard icon={FileText} label="Documents Indexed" value={data.documentCount} sub="Across all scopes" color="brand" />
            <MetricCard icon={MessageSquare} label="Questions Answered" value={data.questionsAnswered} sub="By AI agents" color="emerald" />
            <MetricCard icon={AlertTriangle} label="Knowledge Gaps" value={data.openGaps} sub="Awaiting resolution" color="amber" />
            <MetricCard icon={Brain} label="Decisions Logged" value={data.decisionsLogged} sub="From Slack threads" color="violet" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Popular tags */}
            <div className="glass-card p-6">
              <div className="flex items-center gap-2 mb-4">
                <Tag size={16} className="text-brand-400" />
                <h3 className="text-sm font-semibold text-slate-300">Popular Topics</h3>
              </div>
              {data.popularTags?.length === 0 && (
                <p className="text-slate-500 text-sm">No tags yet. Upload documents to generate topics.</p>
              )}
              <div className="space-y-2">
                {data.popularTags?.map((tag: { name: string; count: number }) => (
                  <div key={tag.name} className="flex items-center gap-3">
                    <span className="tag-pill">{tag.name}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-slate-800">
                      <div className="h-1.5 rounded-full bg-brand-500/60"
                        style={{ width: `${Math.min((tag.count / (data.documentCount || 1)) * 100, 100)}%` }} />
                    </div>
                    <span className="text-xs text-slate-500 w-6 text-right">{tag.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent documents */}
            <div className="glass-card p-6">
              <div className="flex items-center gap-2 mb-4">
                <Clock size={16} className="text-brand-400" />
                <h3 className="text-sm font-semibold text-slate-300">Recently Indexed</h3>
              </div>
              {data.recentDocuments?.length === 0 && (
                <p className="text-slate-500 text-sm">No documents yet. Go to Upload Center to add your first document.</p>
              )}
              <div className="space-y-3">
                {data.recentDocuments?.map((doc: any) => (
                  <div key={doc.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-800/40 transition-colors">
                    <div className="w-8 h-8 rounded-lg bg-brand-500/15 flex items-center justify-center">
                      <FileText size={14} className="text-brand-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate">{doc.title}</p>
                      <p className="text-xs text-slate-500">{doc.fileType} · {new Date(doc.createdAt).toLocaleDateString()}</p>
                    </div>
                    <span className={`badge ${doc.scope === 'ORGANIZATION' ? 'badge-blue' : doc.scope === 'TEAM' ? 'badge-green' : 'badge-gray'}`}>
                      {doc.scope.toLowerCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Stats row */}
          <div className="mt-6 glass-card p-4 flex items-center gap-6">
            <TrendingUp size={16} className="text-emerald-400 shrink-0" />
            <span className="text-sm text-slate-400">
              <span className="text-slate-200 font-medium">{data.expertsCount}</span> domain experts identified ·{' '}
              <span className="text-slate-200 font-medium">{data.totalGaps}</span> total gaps tracked ·{' '}
              <span className="text-slate-200 font-medium">{data.questionsAnswered}</span> AI answers generated
            </span>
          </div>
        </>
      )}
    </div>
  )
}
