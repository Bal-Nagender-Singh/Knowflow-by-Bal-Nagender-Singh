import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { findExperts } from '../services/api'
import { Users, Search, Award, Mail, BookOpen } from 'lucide-react'

export default function ExpertFinder() {
  const [topic, setTopic] = useState('')

  const { data: experts, isLoading, refetch } = useQuery({
    queryKey: ['experts', topic],
    queryFn: () => findExperts(topic).then(r => r.data.data),
  })

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    refetch()
  }

  return (
    <div className="animate-fade-in max-w-4xl mx-auto space-y-6">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <Users size={22} className="text-brand-400" />
          Domain Expert Finder
        </h1>
        <p className="page-subtitle">Locate colleagues who have uploaded or authored documents on specific domains.</p>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="glass-card p-4 flex gap-3">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-3.5 top-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Type a topic (e.g. React, AWS, HR, Compliance, Kubernetes)..."
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="input pl-10"
          />
        </div>
        <button type="submit" className="btn-primary">
          Search Experts
        </button>
      </form>

      {/* Grid listing */}
      {isLoading ? (
        <div className="flex justify-center p-12">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : !experts || experts.length === 0 ? (
        <div className="glass-card p-8 text-center text-slate-500 text-sm">
          No experts matched your search topic. Ingest more documents to credit expertise.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {experts.map((exp: any, i: number) => {
            // Check if backend returns grouped format or flat query format
            const isGrouped = !!exp.user && Array.isArray(exp.topics)
            const user = isGrouped ? exp.user : exp.user
            const score = isGrouped ? exp.topics.reduce((sum: number, t: any) => sum + t.score, 0) : exp.score
            const topicsList = isGrouped ? exp.topics : [{ topic: exp.topic, score: exp.score }]

            return (
              <div key={i} className="glass-card p-6 flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center text-white font-bold text-sm shrink-0">
                  {user.name.split(' ').map((n: string) => n[0]).join('')}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-200 truncate">{user.name}</h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <Mail size={11} />
                    {user.email}
                  </p>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                      <span>Credited Topics</span>
                      <span className="flex items-center gap-1 text-brand-400">
                        <Award size={12} />
                        {score} pts total
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {topicsList.map((t: any, idx: number) => (
                        <span key={idx} className="tag-pill">
                          {t.topic} ({t.score})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
