import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getGaps, resolveGap } from '../services/api'
import { AlertCircle, HelpCircle, CheckCircle2, ChevronRight, BarChart3, TrendingUp, RefreshCw } from 'lucide-react'

export default function Analytics() {
  const queryClient = useQueryClient()

  // Get gaps
  const { data: gapData, isLoading } = useQuery({
    queryKey: ['gaps'],
    queryFn: () => getGaps().then(r => r.data.data),
  })

  // Resolve Mutation
  const resolveMutation = useMutation({
    mutationFn: (id: string) => resolveGap(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gaps'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] })
    },
  })

  return (
    <div className="animate-fade-in max-w-4xl mx-auto space-y-6">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <BarChart3 size={22} className="text-brand-400" />
          Analytics & Knowledge Gaps
        </h1>
        <p className="page-subtitle">Track unanswered questions and low-confidence vector matches to guide your ingestion roadmap.</p>
      </div>

      {gapData && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-card p-6">
            <div className="text-2xl font-bold text-slate-100 mb-1">{gapData.total || 0}</div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Tracked Questions</div>
          </div>
          <div className="glass-card p-6">
            <div className="text-2xl font-bold text-amber-400 mb-1">{gapData.open || 0}</div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Open Gaps</div>
          </div>
          <div className="glass-card p-6">
            <div className="text-2xl font-bold text-emerald-400 mb-1">{gapData.resolved || 0}</div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Resolved Gaps</div>
          </div>
        </div>
      )}

      {/* Gaps List */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4 mb-4">
          <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
            <AlertCircle size={16} className="text-amber-400" />
            Unresolved Knowledge Gaps
          </h3>
          <span className="text-xs text-slate-500">Auto-detected by Retrieval Agent</span>
        </div>

        {isLoading ? (
          <div className="flex justify-center p-8">
            <RefreshCw className="animate-spin text-brand-500" />
          </div>
        ) : !gapData || gapData.gaps?.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">
            🎉 Great job! No unresolved knowledge gaps found in your workspace database.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {gapData.gaps.map((gap: any) => (
              <div key={gap.id} className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0 mt-0.5 text-amber-400">
                    <HelpCircle size={14} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-200 leading-relaxed italic">
                      "{gap.question}"
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Asked <span className="text-slate-300 font-semibold">{gap.frequency} times</span> · Last updated: {new Date(gap.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => resolveMutation.mutate(gap.id)}
                  disabled={resolveMutation.isPending}
                  className="btn-secondary text-xs flex items-center gap-1.5 py-1.5 px-3 shrink-0"
                >
                  <CheckCircle2 size={12} className="text-emerald-400" />
                  Mark Resolved
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card p-6">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1">
          <TrendingUp size={14} className="text-brand-400" />
          How it works
        </h4>
        <p className="text-xs text-slate-400 leading-relaxed">
          When users query the RAG interface, our <strong>Retrieval Agent</strong> checks vector embeddings similarities. 
          If the average match score is below 50% or if zero vectors return, the question is logged here. 
          Admins can upload corresponding files to close the gap, then click "Mark Resolved" to clean the queue.
        </p>
      </div>
    </div>
  )
}
