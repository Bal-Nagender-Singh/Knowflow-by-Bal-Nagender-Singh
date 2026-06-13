import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ingestSlackThread } from '../services/api'
import { GitBranch, MessageSquare, Plus, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react'

export default function SlackImport() {
  const queryClient = useQueryClient()
  const [channel, setChannel] = useState('#engineering-architecture')
  const [threadText, setThreadText] = useState('')
  const [scope, setScope] = useState<'PERSONAL' | 'TEAM' | 'ORGANIZATION'>('ORGANIZATION')
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const ingestMutation = useMutation({
    mutationFn: () => ingestSlackThread(channel, threadText, scope),
    onSuccess: (res) => {
      setSuccessMsg(`Slack thread parsed! Vector database created ${res.data.data.chunkCount} vector chunks. Decision Agent triggered.`)
      setThreadText('')
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] })
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.error || 'Failed to ingest Slack thread.')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!threadText || !channel) return
    setSuccessMsg(null)
    setErrorMsg(null)
    ingestMutation.mutate()
  }

  // Quick templates
  const applyTemplate = (type: 'db' | 'hr' | 'policy') => {
    if (type === 'db') {
      setChannel('#devops-cloud')
      setThreadText(
        `[9:00 AM] David: Our RDS MySQL instance is bottlenecking. Should we scale up or look at read replicas?\n` +
        `[9:02 AM] Alex: Let's launch 2 read replicas today. I will configure the application settings.\n` +
        `[9:05 AM] David: Sounds good, I will apply the AWS infrastructure changes by 2 PM.`
      )
    } else if (type === 'hr') {
      setChannel('#hr-onboarding')
      setThreadText(
        `[10:15 AM] Sarah: Where is the standard NDA template for contractors?\n` +
        `[10:17 AM] Lisa: Under organizational policies → Legal folder. Here is the shared link: https://knowflow.ai/policies/nda-contractor.pdf\n` +
        `[10:20 AM] Sarah: Found it, thank you!`
      )
    } else if (type === 'policy') {
      setChannel('#company-announcements')
      setThreadText(
        `[11:00 AM] CEO: Starting July 1st, we are moving to a hybrid mode: Tuesday and Thursday core in-office days. Monday, Wednesday, Friday are optional remote days.\n` +
        `[11:05 AM] Mark: Got it, will update team calendar schedules.`
      )
    }
  }

  return (
    <div className="animate-fade-in max-w-3xl mx-auto space-y-6">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <GitBranch size={22} className="text-brand-400" />
          Slack Thread Ingestion
        </h1>
        <p className="page-subtitle">Index unstructured conversations, answers, links, and documents straight from Slack channels.</p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 flex items-start gap-3">
          <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
          <span className="text-sm font-medium">{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 text-rose-300 border border-rose-500/20 flex items-start gap-3">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <span className="text-sm font-medium">{errorMsg}</span>
        </div>
      )}

      <div className="glass-card p-6">
        <h3 className="text-sm font-bold text-slate-300 mb-3">Load Conversation Template</h3>
        <div className="flex gap-2">
          <button
            onClick={() => applyTemplate('db')}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            Database Replicas Discussion
          </button>
          <button
            onClick={() => applyTemplate('hr')}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            HR Contractor NDA Link
          </button>
          <button
            onClick={() => applyTemplate('policy')}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            Hybrid Work Policy
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Slack Channel
            </label>
            <input
              type="text"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="input text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Knowledge Scope
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as any)}
              className="bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-xs w-full text-slate-200 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="ORGANIZATION">Organization</option>
              <option value="TEAM">Team</option>
              <option value="PERSONAL">Personal</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Slack Thread Messages (Copy & Paste)
          </label>
          <textarea
            rows={10}
            value={threadText}
            onChange={(e) => setThreadText(e.target.value)}
            placeholder="[User A]: Hello! Is there documentation on setting up the Kubernetes clusters?&#10;[User B]: Yes, check out the wiki at: https://kubernetes-doc.org/setup"
            className="input text-xs font-mono"
            required
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!threadText || ingestMutation.isPending}
            className="btn-primary"
          >
            {ingestMutation.isPending ? (
              <>
                <RefreshCw className="animate-spin" size={16} />
                Parsing & Ingesting Slack Thread...
              </>
            ) : (
              'Ingest Slack Thread'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
