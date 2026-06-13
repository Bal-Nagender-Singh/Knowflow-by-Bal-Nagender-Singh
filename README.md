# KnowFlow AI – Intelligent Slack Knowledge Base

KnowFlow AI is an agentic workspace knowledge platform that indexes local files (PDF, DOCX, TXT), scrapable URLs, and Slack thread transcripts into a structured, semantic RAG pipeline. It utilizes **Qdrant Cloud** for vector similarity search, **HuggingFace Inference API** for lightning-fast embeddings, and **Groq Cloud** for high-speed multi-turn agent conversations.

---

## 🚀 Key Features

*   **Multi-Turn RAG Chat:** Fully conversational interface with memory history.
*   **Scoped Access Control:** Toggle search context between **Personal**, **Team**, and **Organization** scopes.
*   **Citation & Match Inspector:** View matched source document titles, similarity percentages, and raw text excerpts.
*   **Decision Memory Agent:** Extracts organizational decisions, commitments, and action items from pasted Slack transcripts.
*   **Knowledge Gap Tracker:** Captures low-confidence searches (<50% match score) and lists them as resolved/unresolved knowledge gaps for workspace admins.
*   **Domain Expert Ranks:** Credits uploading users with expertise scores based on the topic tags generated for each document.
*   **Slack Integration:** Full interactive commands (`/ask`, `/summarize`, `/find-expert`) and app mention listeners.

---

## 🛠️ Architecture Flow

```text
Upload File / URL / Slack
  ↓
Ingestion Agent (pdf-parse / mammoth / cheerio)
  ↓
Text chunker & Semantic Overlaps
  ↓
HuggingFace (BAAI/bge-small-en-v1.5)
  ↓
Qdrant Cloud (384-dimensional Cosine metrics) + PostgreSQL (Prisma metadata)
  ↓
Post-Ingestion Agents (Summary, Tagging, FAQ Generator, Expert Crediter)
  ↓
Retrieval Agent (Multi-turn conversational RAG using Groq)
```

---

## 📁 Repository Structure

```text
knowflow/
├── backend/
│   ├── prisma/             # Schema definitions & migrations
│   ├── src/
│   │   ├── agents/         # Ingestion, Retrieval, Decision, Gap, Expert, Tagging, and Summary agents
│   │   ├── controllers/    # API Request handlers
│   │   ├── routes/         # Express API routers
│   │   ├── services/       # Qdrant, Groq, HF Embeddings, Prisma, and Slack Bolt services
│   │   └── app.ts          # Server entry point
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/     # App layouts (Sidebar navigation)
    │   ├── pages/          # Dashboard, Chat, Upload, Explorer, Experts, Analytics, decisions
    │   ├── services/       # Axios API integration
    │   ├── main.tsx
    │   └── index.css       # Tailwind + glassmorphism stylesheet
    ├── vite.config.ts
    └── package.json
```

---

## 💻 Local Setup & Running

### Prerequisites
*   Node.js v20+ / NPM
*   A running PostgreSQL instance (or Neon / Supabase cloud DB connection)
*   Qdrant Cloud cluster (Free tier is fine)
*   Groq API Key
*   HuggingFace API Token

### 1. Backend Setup
1.  Navigate to the backend directory:
    ```bash
    cd backend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Configure your environmental secrets. Copy `.env.example` to `.env` and fill out the details:
    ```bash
    cp .env.example .env
    ```
4.  Generate Prisma client and migrate schema:
    ```bash
    npx prisma generate
    npx prisma db push
    ```
5.  Start backend server in development mode:
    ```bash
    npm run dev
    ```

### 2. Frontend Setup
1.  Navigate to the frontend directory:
    ```bash
    cd ../frontend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Start Vite development server:
    ```bash
    npm run dev
    ```
4.  Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🔌 Slack Integration Manifest

To wire the application up to your Slack workspace, create a new Slack App under **From an app manifest** at [api.slack.com/apps](https://api.slack.com/apps) and copy the following config. Replace `<your_backend_domain>` with your ngrok HTTPS forward URL:

```json
{
    "display_information": {
        "name": "KnowFlow AI",
        "description": "Agentic Knowledge Base & RAG assistant",
        "background_color": "#1e1b4b"
    },
    "features": {
        "bot_user": {
            "display_name": "KnowFlow AI",
            "always_online": true
        },
        "slash_commands": [
            {
                "command": "/ask",
                "url": "https://<your_backend_domain>/slack/events",
                "description": "Ask KnowFlow AI a question",
                "usage_hint": "<your question>",
                "should_escape": false
            },
            {
                "command": "/summarize",
                "url": "https://<your_backend_domain>/slack/events",
                "description": "Get summary & action items for an indexed document",
                "usage_hint": "<document title>",
                "should_escape": false
            },
            {
                "command": "/find-expert",
                "url": "https://<your_backend_domain>/slack/events",
                "description": "Find domain experts within your organization",
                "usage_hint": "<topic name>",
                "should_escape": false
            }
        ]
    },
    "oauth_config": {
        "scopes": {
            "bot": [
                "commands",
                "app_mentions:read",
                "chat:write",
                "channels:history",
                "reactions:write"
            ]
        }
    },
    "settings": {
        "event_subscriptions": {
            "request_url": "https://<your_backend_domain>/slack/events",
            "bot_events": [
                "app_mention",
                "message.channels"
            ]
        },
        "org_deploy_enabled": false,
        "socket_mode_enabled": false,
        "token_rotation_enabled": false
    }
}
```
