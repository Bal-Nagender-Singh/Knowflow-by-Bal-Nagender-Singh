import React, { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { listConversations, createConversation, getConversation, sendMessage, deleteConversation } from '../services/api'
import {
  MessageSquare, Plus, Trash2, Send, Shield, Zap, Sparkles, BookOpen,
  ChevronRight, RefreshCw, Star, UserCheck
} from 'lucide-react'

interface Citation {
  documentId: string;
  title: string;
  excerpt: string;
  score: number;
}

export default function ChatPage() {
  const queryClient = useQueryClient()
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [scope, setScope] = useState<'PERSONAL' | 'TEAM' | 'ORGANIZATION'>('ORGANIZATION')
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null)
  const [followUps, setFollowUps] = useState<string[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // 1. Conversations List Query
  const { data: conversations, isLoading: loadingConvs } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => listConversations().then(r => r.data.data),
  })

  // 2. Active Conversation Messages Query
  const { data: activeConv, isLoading: loadingMessages } = useQuery({
    queryKey: ['conversation', activeConvId],
    queryFn: () => getConversation(activeConvId!).then(r => r.data.data),
    enabled: !!activeConvId,
  })

  // Set first conversation active if none chosen
  useEffect(() => {
    if (conversations && conversations.length > 0 && !activeConvId) {
      setActiveConvId(conversations[0].id)
    }
  }, [conversations, activeConvId])

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConv?.messages])

  // 3. Create Conversation Mutation
  const createMutation = useMutation({
    mutationFn: () => createConversation('New Thread'),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      setActiveConvId(res.data.data.id)
      setFollowUps([])
    },
  })

  // 4. Send Message Mutation
  const sendMutation = useMutation({
    mutationFn: (text: string) => sendMessage(activeConvId!, text, scope),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['conversation', activeConvId] })
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      setInput('')
      if (res.data.data.followUpQuestions) {
        setFollowUps(res.data.data.followUpQuestions)
      }
    },
  })

  // 5. Delete Conversation Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteConversation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      setActiveConvId(null)
      setFollowUps([])
    },
  })

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!input.trim() || sendMutation.isPending || !activeConvId) return
    sendMutation.mutate(input.trim())
  }

  const handleFollowUpClick = (question: string) => {
    if (sendMutation.isPending || !activeConvId) return
    sendMutation.mutate(question)
  }

  return (
    <div className="animate-fade-in flex gap-6 h-[calc(100vh-140px)]">
      {/* Sidebar List */}
      <div className="w-80 shrink-0 flex flex-col glass-card overflow-hidden">
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-300">RAG Threads</h2>
          <button
            onClick={() => createMutation.mutate()}
            className="w-8 h-8 rounded-lg bg-brand-600 hover:bg-brand-500 text-white flex items-center justify-center transition"
          >
            <Plus size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingConvs ? (
            <div className="flex justify-center p-4">
              <RefreshCw className="animate-spin text-slate-500" size={16} />
            </div>
          ) : conversations?.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 text-center">No threads yet. Create one.</p>
          ) : (
            conversations?.map((c: any) => (
              <div
                key={c.id}
                onClick={() => {
                  setActiveConvId(c.id)
                  setFollowUps([])
                }}
                className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition ${
                  activeConvId === c.id
                    ? 'bg-brand-600/15 text-brand-300 border border-brand-500/20'
                    : 'hover:bg-slate-800/50 text-slate-400 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MessageSquare size={15} />
                  <span className="text-xs font-semibold truncate max-w-[150px]">{c.title}</span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteMutation.mutate(c.id)
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 hover:bg-rose-500/20 hover:text-rose-400 rounded transition"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Panel */}
      <div className="flex-1 flex flex-col glass-card overflow-hidden relative">
        {activeConvId ? (
          <>
            {/* Header: Scope selection */}
            <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-brand-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Search Scope:</span>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as any)}
                  className="bg-slate-800 text-xs font-semibold text-slate-200 border border-slate-700 rounded-lg py-1 px-2 focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="ORGANIZATION">Organization</option>
                  <option value="TEAM">Team</option>
                  <option value="PERSONAL">Personal</option>
                </select>
              </div>

              {sendMutation.isPending && (
                <div className="flex items-center gap-2 text-xs text-brand-400 animate-pulse font-medium">
                  <RefreshCw className="animate-spin" size={13} />
                  Retrieving details & generating answers...
                </div>
              )}
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {loadingMessages ? (
                <div className="flex items-center justify-center h-full">
                  <RefreshCw className="animate-spin text-brand-500" size={24} />
                </div>
              ) : (
                activeConv?.messages.map((m: any) => {
                  const isUser = m.role === 'USER'
                  const messageCitations: Citation[] = m.citations ? JSON.parse(m.citations) : []

                  return (
                    <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1`}>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 px-1 font-semibold uppercase tracking-wider">
                        {isUser ? 'You' : 'AI Agent'}
                        {!isUser && m.confidence && (
                          <span className="badge-blue text-[9px] py-0.5 px-1.5 flex items-center gap-1">
                            <Sparkles size={8} /> {m.confidence}% confidence
                          </span>
                        )}
                      </div>

                      <div className={isUser ? 'chat-bubble-user' : 'chat-bubble-ai'}>
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.content}</p>

                        {/* Citations Row */}
                        {!isUser && messageCitations.length > 0 && (
                          <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-2">
                            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold mb-2">
                              <BookOpen size={13} />
                              <span>Sources & Excerpts:</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {messageCitations.map((c, i) => (
                                <div
                                  key={i}
                                  onClick={() => setSelectedCitation(c)}
                                  className="citation-card text-left cursor-pointer"
                                >
                                  <div className="flex justify-between items-start mb-1 gap-2">
                                    <span className="text-xs font-semibold text-slate-200 truncate">{c.title}</span>
                                    <span className="text-[10px] bg-slate-700 text-slate-300 font-bold px-1.5 rounded">
                                      {Math.round(c.score * 100)}% Match
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-400 line-clamp-2 italic">
                                    "{c.excerpt}"
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Follow-up / Suggestions */}
            {followUps.length > 0 && !sendMutation.isPending && (
              <div className="px-6 py-2 border-t border-slate-800/80 bg-slate-900/40">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1">
                  <Star size={10} className="text-brand-400" />
                  Suggested follow-ups:
                </p>
                <div className="flex flex-wrap gap-2">
                  {followUps.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => handleFollowUpClick(q)}
                      className="text-xs py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60 transition"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Chat Input */}
            <form onSubmit={handleSend} className="p-4 border-t border-slate-800/80 bg-slate-950 flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about team protocols, AWS setups, onboarding schedules..."
                className="input flex-1"
                disabled={sendMutation.isPending}
              />
              <button
                type="submit"
                disabled={!input.trim() || sendMutation.isPending}
                className="btn-primary shrink-0"
              >
                <Send size={16} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-brand-500/10 flex items-center justify-center mb-4 text-brand-400 glow">
              <MessageSquare size={32} />
            </div>
            <h3 className="text-lg font-bold text-slate-200">Start a Thread</h3>
            <p className="text-sm text-slate-500 max-w-sm mt-1">
              Query the vector database across personal, team, or org scopes with full conversational memory.
            </p>
            <button
              onClick={() => createMutation.mutate()}
              className="btn-primary mt-4"
            >
              <Plus size={16} /> New Chat Thread
            </button>
          </div>
        )}
      </div>

      {/* Citation Slide-over Details Drawer */}
      {selectedCitation && (
        <div className="w-96 glass-card overflow-hidden flex flex-col border-l border-slate-700/50">
          <div className="p-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/60">
            <div className="flex items-center gap-2">
              <BookOpen size={16} className="text-brand-400" />
              <h3 className="text-sm font-bold text-slate-300 truncate max-w-[180px]">Citation Details</h3>
            </div>
            <button
              onClick={() => setSelectedCitation(null)}
              className="text-xs font-semibold px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded"
            >
              Close
            </button>
          </div>
          <div className="p-6 overflow-y-auto space-y-4">
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-500">Document Title</p>
              <h4 className="text-sm font-semibold text-slate-200 mt-1">{selectedCitation.title}</h4>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-500">Retrieval Confidence Score</p>
              <div className="flex items-center gap-2 mt-1.5">
                <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-brand-500 rounded-full" style={{ width: `${selectedCitation.score * 100}%` }} />
                </div>
                <span className="text-xs font-bold text-brand-400">{Math.round(selectedCitation.score * 100)}%</span>
              </div>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-500 mb-2">Exact Chunk Excerpt</p>
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap italic">
                "{selectedCitation.excerpt}"
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
