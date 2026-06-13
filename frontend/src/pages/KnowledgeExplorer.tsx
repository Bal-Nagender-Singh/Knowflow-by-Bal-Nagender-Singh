import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { listDocuments, deleteDocument, runPipeline } from '../services/api'
import { FileText, Trash2, Search, Filter, HelpCircle, AlertCircle, RefreshCw, AlertTriangle, Shield, CheckCircle } from 'lucide-react'

export default function KnowledgeExplorer() {
  const queryClient = useQueryClient()
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null)
  const [scopeFilter, setScopeFilter] = useState<string>('ALL')

  // List Documents
  const { data: documents, isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: () => listDocuments().then(r => r.data.data),
  })

  // Selected Document details (found from documents list cache)
  const selectedDoc = documents?.find((d: any) => d.id === selectedDocId)

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteDocument(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      if (selectedDocId === selectedDocId) setSelectedDocId(null)
    },
  })

  // Run/Re-run Pipeline Mutation
  const pipelineMutation = useMutation({
    mutationFn: (id: string) => runPipeline(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })

  // Filter documents
  const filteredDocs = documents?.filter((d: any) => {
    const matchesSearch = d.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.content.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesScope = scopeFilter === 'ALL' || d.scope === scopeFilter
    return matchesSearch && matchesScope
  })

  const getScopeBadge = (scope: string) => {
    switch (scope) {
      case 'PERSONAL': return 'badge-gray'
      case 'TEAM': return 'badge-green'
      case 'ORGANIZATION': return 'badge-blue'
      default: return 'badge-gray'
    }
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="page-header flex justify-between items-start">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <FileText size={22} className="text-brand-400" />
            Knowledge Explorer
          </h1>
          <p className="page-subtitle">Browse, edit, and explore summaries and auto-generated FAQs for ingested items.</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="glass-card p-4 flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-3.5 top-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search document title or body text..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-500 shrink-0" />
          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            <option value="ALL">All Scopes</option>
            <option value="ORGANIZATION">Organization</option>
            <option value="TEAM">Team</option>
            <option value="PERSONAL">Personal</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Document List */}
        <div className="lg:col-span-1 space-y-3">
          <h3 className="section-title">Documents ({filteredDocs?.length || 0})</h3>
          {isLoading ? (
            <div className="flex justify-center p-8">
              <RefreshCw className="animate-spin text-brand-500" />
            </div>
          ) : filteredDocs?.length === 0 ? (
            <div className="glass-card p-6 text-center text-slate-500 text-sm">
              No matching documents found.
            </div>
          ) : (
            filteredDocs?.map((d: any) => (
              <div
                key={d.id}
                onClick={() => setSelectedDocId(d.id)}
                className={`p-4 rounded-xl cursor-pointer border transition-all ${
                  selectedDocId === d.id
                    ? 'bg-brand-600/15 border-brand-500/40 shadow-md shadow-brand-600/5'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex justify-between items-start gap-2 mb-2">
                  <h4 className="text-sm font-semibold text-slate-200 truncate flex-1">{d.title}</h4>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteMutation.mutate(d.id)
                    }}
                    className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 rounded transition"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                  <span>{d.fileType}</span>
                  <span className={getScopeBadge(d.scope)}>{d.scope.toLowerCase()}</span>
                </div>
                {d.tags && d.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2.5">
                    {d.tags.slice(0, 3).map((t: any) => (
                      <span key={t.id} className="text-[10px] bg-slate-800 border border-slate-700 text-slate-400 px-1.5 py-0.5 rounded">
                        {t.name}
                      </span>
                    ))}
                    {d.tags.length > 3 && (
                      <span className="text-[10px] text-slate-500 font-semibold px-1">+ {d.tags.length - 3}</span>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Document Inspection Panel */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="section-title">AI Knowledge Analysis</h3>
          {selectedDoc ? (
            <div className="glass-card p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-100">{selectedDoc.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Indexed on {new Date(selectedDoc.createdAt).toLocaleString()} · Type: {selectedDoc.fileType}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => pipelineMutation.mutate(selectedDoc.id)}
                    disabled={pipelineMutation.isPending}
                    className="btn-secondary text-xs"
                  >
                    <RefreshCw className={pipelineMutation.isPending ? 'animate-spin' : ''} size={13} />
                    Run AI Analysis
                  </button>
                </div>
              </div>

              {/* Tags */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Assigned Topics</h4>
                {selectedDoc.tags && selectedDoc.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedDoc.tags.map((t: any) => (
                      <span key={t.id} className="tag-pill">{t.name}</span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No topic tags assigned yet. Run AI Analysis to generate.</p>
                )}
              </div>

              {/* Summary */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">AI Summary</h4>
                {selectedDoc.summary ? (
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-300 leading-relaxed">
                    {selectedDoc.summary}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No summary generated. Run AI Analysis.</p>
                )}
              </div>

              {/* Action items & Risks */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
                    <CheckCircle size={13} className="text-emerald-400" />
                    Key Action Items
                  </h4>
                  {selectedDoc.actionItems && JSON.parse(selectedDoc.actionItems).length > 0 ? (
                    <ul className="list-disc list-inside space-y-1 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300">
                      {JSON.parse(selectedDoc.actionItems).map((act: string, idx: number) => (
                        <li key={idx} className="leading-relaxed">{act}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500 italic p-3 border border-slate-850 rounded-xl">No action items found.</p>
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
                    <AlertTriangle size={13} className="text-amber-400" />
                    Potential Risks
                  </h4>
                  {selectedDoc.risks && JSON.parse(selectedDoc.risks).length > 0 ? (
                    <ul className="list-disc list-inside space-y-1 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300">
                      {JSON.parse(selectedDoc.risks).map((risk: string, idx: number) => (
                        <li key={idx} className="leading-relaxed">{risk}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500 italic p-3 border border-slate-850 rounded-xl">No risks flagged.</p>
                  )}
                </div>
              </div>

              {/* Generated FAQs */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1">
                  <HelpCircle size={14} className="text-brand-400" />
                  Auto-Generated FAQ
                </h4>
                {selectedDoc.faqs ? (
                  <div className="space-y-3">
                    {JSON.parse(selectedDoc.faqs).map((faq: { question: string; answer: string }, idx: number) => (
                      <details key={idx} className="group border border-slate-800 rounded-xl bg-slate-950">
                        <summary className="flex justify-between items-center p-3 cursor-pointer text-xs font-semibold text-slate-300 select-none">
                          <span>{faq.question}</span>
                          <span className="text-slate-500 group-open:rotate-180 transition-transform">▼</span>
                        </summary>
                        <p className="p-3 pt-0 text-xs text-slate-400 leading-relaxed border-t border-slate-850/80">
                          {faq.answer}
                        </p>
                      </details>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No FAQs generated yet. Run AI Analysis to generate.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="glass-card p-12 text-center text-slate-500 text-sm">
              Select a document from the left list to inspect AI summaries, action items, tags, and generated FAQs.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
