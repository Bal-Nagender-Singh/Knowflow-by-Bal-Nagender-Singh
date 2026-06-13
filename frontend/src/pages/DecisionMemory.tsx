import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { searchDecisions, extractDecisions } from '../services/api'
import { Brain, Search, Plus, Calendar, Bookmark, RefreshCw, CheckCircle2 } from 'lucide-react'

export default function DecisionMemory() {
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const [threadText, setThreadText] = useState('')
  const [source, setSource] = useState('Slack #deployment-alerts')
  const [isImporting, setIsImporting] = useState(false)
  const [importSuccess, setImportSuccess] = useState(false)

  // Get/Search decisions
  const { data: decisions, isLoading } = useQuery({
    queryKey: ['decisions', query],
    queryFn: () => searchDecisions(query).then(r => r.data.data),
  })

  // Extract decisions mutation
  const extractMutation = useMutation({
    mutationFn: () => extractDecisions(threadText, source),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['decisions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] })
      setThreadText('')
      setImportSuccess(true)
      setTimeout(() => setImportSuccess(false), 5000)
    },
  })

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!threadText) return
    setIsImporting(true)
    try {
      await extractMutation.mutateAsync()
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="animate-fade-in max-w-4xl mx-auto space-y-6">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <Brain size={22} className="text-brand-400" />
          Decision Memory
        </h1>
        <p className="page-subtitle">Extract and preserve persistent organizational decisions, deployment timelines, and policy agreements.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column: Import / Extract Panel */}
        <div className="lg:col-span-1 space-y-4">
          <h3 className="section-title font-bold">Import Thread</h3>
          <form onSubmit={handleImport} className="glass-card p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Source Channel/Topic
              </label>
              <input
                type="text"
                placeholder="e.g. Slack #product-releases"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="input text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Paste Slack conversation transcript
              </label>
              <textarea
                rows={6}
                placeholder="[10:15 AM] Alex: Let's ship PostgreSQL migration on Friday 2 PM.&#10;[10:16 AM] Sam: Agreed. Ensure we run a manual snapshot backup beforehand."
                value={threadText}
                onChange={(e) => setThreadText(e.target.value)}
                className="input text-xs font-mono"
                required
              />
            </div>

            <button
              type="submit"
              disabled={!threadText || isImporting}
              className="btn-primary w-full justify-center text-xs"
            >
              {isImporting ? (
                <>
                  <RefreshCw className="animate-spin" size={13} />
                  Analyzing Thread...
                </>
              ) : (
                <>
                  <Plus size={13} />
                  Extract Decisions
                </>
              )}
            </button>

            {importSuccess && (
              <div className="p-3 bg-emerald-500/15 text-emerald-400 rounded-xl text-[11px] flex items-center gap-2">
                <CheckCircle2 size={13} />
                Decisions extracted and indexed.
              </div>
            )}
          </form>
        </div>

        {/* Right Column: Search & Explore decisions */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="section-title font-bold">Explore Decisions Ledger</h3>

          <div className="relative">
            <Search size={18} className="absolute left-3.5 top-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search decision details, channels, policies, dates..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input pl-10 text-xs"
            />
          </div>

          <div className="space-y-3">
            {isLoading ? (
              <div className="flex justify-center p-8">
                <RefreshCw className="animate-spin text-brand-500" />
              </div>
            ) : !decisions || decisions.length === 0 ? (
              <div className="glass-card p-8 text-center text-slate-500 text-xs">
                No decision memories matching your query. Extract decisions from threads.
              </div>
            ) : (
              decisions.map((d: any) => (
                <div key={d.id} className="glass-card p-5 space-y-3 border-l-4 border-l-violet-500">
                  <div className="flex justify-between items-start gap-4">
                    <h4 className="text-sm font-bold text-slate-200">{d.decision}</h4>
                    <span className="badge-purple text-[9px] uppercase tracking-wider font-bold shrink-0">
                      Decision
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 italic bg-slate-950 p-3 rounded-lg border border-slate-900 leading-relaxed">
                    Context: "{d.context}"
                  </p>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 font-semibold">
                    <span className="flex items-center gap-1">
                      <Bookmark size={11} className="text-brand-400" />
                      Source: {d.source}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar size={11} />
                      Logged {new Date(d.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
