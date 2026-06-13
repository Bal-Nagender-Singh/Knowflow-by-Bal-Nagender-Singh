import React, { useState } from 'react'
import { uploadFile, ingestURL, runPipeline } from '../services/api'
import { Upload, Link, FileText, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react'

export default function UploadCenter() {
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState('')
  const [scope, setScope] = useState<'PERSONAL' | 'TEAM' | 'ORGANIZATION'>('ORGANIZATION')
  const [isUploading, setIsUploading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [pipelineDocId, setPipelineDocId] = useState<string | null>(null)
  const [pipelineStatus, setPipelineStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle')

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
    }
  }

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return

    setIsUploading(true)
    setMessage(null)
    setPipelineDocId(null)
    setPipelineStatus('idle')

    const formData = new FormData()
    formData.append('file', file)
    formData.append('scope', scope)

    try {
      const res = await uploadFile(formData)
      const doc = res.data.data
      setMessage({ type: 'success', text: `Document "${doc.title}" uploaded successfully!` })
      setFile(null)
      // Reset input element
      const fileInput = document.getElementById('file-input') as HTMLInputElement
      if (fileInput) fileInput.value = ''

      // Start pipeline automatically
      setPipelineDocId(doc.documentId)
      triggerPipeline(doc.documentId)
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to upload document.' })
    } finally {
      setIsUploading(false)
    }
  }

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url) return

    setIsUploading(true)
    setMessage(null)
    setPipelineDocId(null)
    setPipelineStatus('idle')

    try {
      const res = await ingestURL(url, scope)
      const doc = res.data.data
      setMessage({ type: 'success', text: `URL "${doc.title}" scraped and ingested successfully!` })
      setUrl('')

      // Start pipeline automatically
      setPipelineDocId(doc.documentId)
      triggerPipeline(doc.documentId)
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to ingest URL.' })
    } finally {
      setIsUploading(false)
    }
  }

  const triggerPipeline = async (docId: string) => {
    setPipelineStatus('running')
    try {
      await runPipeline(docId)
      setPipelineStatus('done')
    } catch (err) {
      setPipelineStatus('error')
    }
  }

  return (
    <div className="animate-fade-in max-w-3xl mx-auto">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <Upload size={22} className="text-brand-400" />
          Upload Center
        </h1>
        <p className="page-subtitle">Ingest PDFs, Word files, text documents, or web URLs into the RAG vector engine.</p>
      </div>

      {message && (
        <div className={`p-4 rounded-xl mb-6 flex items-start gap-3 ${
          message.type === 'success' ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
        }`}>
          {message.type === 'success' ? <CheckCircle2 size={18} className="shrink-0 mt-0.5" /> : <AlertCircle size={18} className="shrink-0 mt-0.5" />}
          <span className="text-sm font-medium">{message.text}</span>
        </div>
      )}

      {pipelineStatus !== 'idle' && (
        <div className="glass-card p-6 mb-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
            {pipelineStatus === 'running' && <RefreshCw className="animate-spin text-brand-400" size={16} />}
            {pipelineStatus === 'done' && <CheckCircle2 className="text-emerald-400" size={16} />}
            {pipelineStatus === 'error' && <AlertCircle className="text-rose-400" size={16} />}
            Post-Ingestion AI Agent Pipeline
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Status</span>
              <span className="font-semibold uppercase tracking-wider">
                {pipelineStatus === 'running' && 'Processing summary, tags & FAQ...'}
                {pipelineStatus === 'done' && 'Completed successfully'}
                {pipelineStatus === 'error' && 'Failed to run full pipeline'}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div className={`h-1.5 rounded-full transition-all duration-500 ${
                pipelineStatus === 'running' ? 'bg-brand-500 w-1/2 animate-pulse' : pipelineStatus === 'done' ? 'bg-emerald-500 w-full' : 'bg-rose-500 w-full'
              }`} />
            </div>
            {pipelineStatus === 'done' && (
              <p className="text-xs text-slate-400">
                AI Agent generated a summary, assigned category tags, created FAQs, and credited expertise points.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Scope Selector */}
        <div className="glass-card p-6">
          <label className="block text-sm font-semibold text-slate-300 mb-3">Select Knowledge Scope</label>
          <div className="grid grid-cols-3 gap-3">
            {(['PERSONAL', 'TEAM', 'ORGANIZATION'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScope(s)}
                className={`py-3 px-4 rounded-xl text-xs font-semibold uppercase border transition-all text-center ${
                  scope === s
                    ? 'bg-brand-600/25 border-brand-500 text-brand-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                {s.toLowerCase()}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-3">
            {scope === 'PERSONAL' && 'Only accessible by you.'}
            {scope === 'TEAM' && 'Accessible by your designated product/engineering team.'}
            {scope === 'ORGANIZATION' && 'Open for query matching to anyone in the workspace.'}
          </p>
        </div>

        {/* Local File Ingestion */}
        <form onSubmit={handleFileUpload} className="glass-card p-6">
          <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <FileText size={16} className="text-brand-400" />
            File Ingestion
          </h2>
          <div className="border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer relative transition-all">
            <input
              id="file-input"
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileChange}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            <div className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center mb-3 text-slate-400">
              <Upload size={20} />
            </div>
            <p className="text-sm font-medium text-slate-300">
              {file ? file.name : 'Drag & drop file here or click to browse'}
            </p>
            <p className="text-xs text-slate-500 mt-1">Supports PDF, DOCX, TXT up to 10MB</p>
          </div>
          <div className="flex justify-end mt-4">
            <button
              type="submit"
              disabled={!file || isUploading}
              className="btn-primary"
            >
              {isUploading ? (
                <>
                  <RefreshCw className="animate-spin" size={16} />
                  Ingesting File...
                </>
              ) : (
                'Upload & Index'
              )}
            </button>
          </div>
        </form>

        {/* URL Ingestion */}
        <form onSubmit={handleUrlSubmit} className="glass-card p-6">
          <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <Link size={16} className="text-brand-400" />
            URL Scraper
          </h2>
          <div className="flex gap-3">
            <input
              type="url"
              required
              placeholder="https://docs.aws.amazon.com/... or wiki pages"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="input flex-1"
            />
            <button
              type="submit"
              disabled={!url || isUploading}
              className="btn-primary whitespace-nowrap"
            >
              {isUploading ? (
                <>
                  <RefreshCw className="animate-spin" size={16} />
                  Scraping...
                </>
              ) : (
                'Scrape Webpage'
              )}
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Scrapes raw HTML, extracts content using a cheerio-based ingestion parser, chunks, and indexes it.
          </p>
        </form>
      </div>
    </div>
  )
}
