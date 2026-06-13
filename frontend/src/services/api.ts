import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 60000,
})

// ─── Documents ───────────────────────────────────────────────
export const uploadFile = (formData: FormData) =>
  api.post('/documents/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } })

export const ingestURL = (url: string, scope = 'ORGANIZATION') =>
  api.post('/documents/url', { url, scope })

export const ingestSlackThread = (channelName: string, threadText: string, scope = 'ORGANIZATION') =>
  api.post('/documents/slack', { channelName, threadText, scope })

export const listDocuments = () =>
  api.get('/documents')

export const getDocument = (id: string) =>
  api.get(`/documents/${id}`)

export const deleteDocument = (id: string) =>
  api.delete(`/documents/${id}`)

// ─── Chat ─────────────────────────────────────────────────────
export const createConversation = (title?: string) =>
  api.post('/chat', { title })

export const listConversations = () =>
  api.get('/chat')

export const getConversation = (id: string) =>
  api.get(`/chat/${id}`)

export const sendMessage = (conversationId: string, content: string, scope?: string) =>
  api.post(`/chat/${conversationId}/messages`, { content, scope })

export const deleteConversation = (id: string) =>
  api.delete(`/chat/${id}`)

// ─── Agents ───────────────────────────────────────────────────
export const runPipeline = (docId: string) =>
  api.post(`/agents/documents/${docId}/pipeline`)

export const summarizeDocument = (docId: string) =>
  api.post(`/agents/documents/${docId}/summarize`)

export const generateFAQs = (docId: string) =>
  api.post(`/agents/documents/${docId}/faqs`)

export const findExperts = (topic?: string) =>
  api.get('/agents/experts', { params: { topic } })

export const getGaps = () =>
  api.get('/agents/gaps')

export const resolveGap = (id: string) =>
  api.patch(`/agents/gaps/${id}/resolve`)

export const extractDecisions = (threadText: string, source?: string) =>
  api.post('/agents/decisions/extract', { threadText, source })

export const searchDecisions = (q?: string) =>
  api.get('/agents/decisions', { params: { q } })

// ─── Dashboard ────────────────────────────────────────────────
export const getDashboardMetrics = () =>
  api.get('/agents/dashboard/metrics')

export const getDashboardAnalytics = () =>
  api.get('/agents/dashboard/analytics')
