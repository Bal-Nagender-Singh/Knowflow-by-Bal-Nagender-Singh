import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Upload, MessageSquare, BookOpen,
  Users, BarChart3, Zap, Brain, GitBranch
} from 'lucide-react'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/upload', label: 'Upload Center', icon: Upload },
  { to: '/chat', label: 'RAG Chat', icon: MessageSquare },
  { to: '/knowledge', label: 'Knowledge Explorer', icon: BookOpen },
  { to: '/experts', label: 'Expert Finder', icon: Users },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/decisions', label: 'Decision Memory', icon: Brain },
  { to: '/slack', label: 'Slack Import', icon: GitBranch },
]

export default function Sidebar() {
  return (
    <aside className="w-64 shrink-0 h-screen sticky top-0 flex flex-col border-r border-slate-800/80 bg-slate-950/95 backdrop-blur-sm">
      {/* Brand */}
      <div className="px-6 py-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-brand-600 flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-100">KnowFlow AI</h1>
            <p className="text-xs text-slate-500">Agentic Knowledge Base</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="section-title px-3 mb-3">Navigation</p>
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : ''}`
            }
          >
            <Icon size={17} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center text-xs font-bold text-white">
            AC
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-300 truncate">Alex Chen</p>
            <p className="text-xs text-slate-500 truncate">alex@knowflow.ai</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
