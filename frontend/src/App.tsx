import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import UploadCenter from './pages/UploadCenter'
import ChatPage from './pages/ChatPage'
import KnowledgeExplorer from './pages/KnowledgeExplorer'
import ExpertFinder from './pages/ExpertFinder'
import Analytics from './pages/Analytics'
import DecisionMemory from './pages/DecisionMemory'
import SlackImport from './pages/SlackImport'

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto px-8 py-8">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/upload" element={<UploadCenter />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/knowledge" element={<KnowledgeExplorer />} />
              <Route path="/experts" element={<ExpertFinder />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/decisions" element={<DecisionMemory />} />
              <Route path="/slack" element={<SlackImport />} />
            </Routes>
          </div>
        </main>
      </div>
    </BrowserRouter>
  )
}
