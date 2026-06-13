# 🧠 KnowFlow AI

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-39827B?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Qdrant](https://img.shields.io/badge/Qdrant-Red?style=for-the-badge&logo=qdrant&logoColor=white)](https://qdrant.tech/)
[![Groq](https://img.shields.io/badge/Groq-Orange?style=for-the-badge&logo=groq&logoColor=white)](https://groq.com/)

**KnowFlow AI** is a state-of-the-art, agentic knowledge workspace and semantic RAG (Retrieval-Augmented Generation) pipeline. It aggregates information from local files (PDFs, DOCXs, TXT files), web URLs, and Slack conversation history, translating them into highly queryable semantic vectors. Using an agentic framework, KnowFlow answers team questions, extracts action-oriented decision logs, alerts admins about knowledge gaps, and ranks domain experts.

---

## 🚀 Key Features

*   💬 **Multi-Turn Conversational RAG**: Engage in natural conversations with full chat history memory, powered by **Groq** (`llama-3.3-70b-versatile`) with automated fallback routing.
*   🔒 **Scoped Search Space**: Access and filter knowledge seamlessly across **Personal**, **Team**, and **Organization** visibility scopes.
*   ⚡ **Local Semantic Embeddings**: Generates 384-dimensional text vectors directly on the server host using `@xenova/transformers` with the optimized `bge-small-en-v1.5` model.
*   🔍 **Citation & Match Inspector**: Inspect matches in real-time, showing document titles, cosine similarity scores, and text highlights.
*   📋 **Decision Memory Agent**: Automatically extracts executive decisions, ownership assignments, and action items from uploaded Slack transcripts.
*   🎯 **Knowledge Gap Tracker**: Automatically logs queries that receive low-confidence answers (match score <50%) as "unresolved knowledge gaps" for admin review.
*   🏆 **Domain Expert Ranking**: Tracks contributor expertise in specific domains based on document ingestion volume and automated topic tagging.
*   🔌 **Slack Bot Command Suite**: Interact directly from Slack with Bolt-powered commands (`/ask`, `/summarize`, `/find-expert`).

---

## 🏗️ System Architecture

```mermaid
graph TD
    %% Inputs
    InputFiles[📄 PDF / Word / TXT] --> IngestionAgent[🤖 Ingestion Agent]
    InputURLs[🔗 Web URLs] --> IngestionAgent
    InputSlack[💬 Slack Thread Exports] --> IngestionAgent

    %% Ingestion
    IngestionAgent --> Chunker[✂️ Chunking & Paragraph Overlap]
    Chunker --> Embedder[⚡ Local Embeddings: Xenova/bge-small-en-v1.5]
    
    %% Storage
    Embedder --> Qdrant[🔴 Qdrant Vector Cloud]
    IngestionAgent --> Prisma[💎 Prisma PostgreSQL Metadata]

    %% Post-Ingestion Orchestration
    Prisma --> PostAgents[🤖 Post-Ingestion Pipeline]
    PostAgents --> SummaryAgent[📝 Summary Agent]
    PostAgents --> TaggingAgent[🏷️ Tagging & Expertise Agent]

    %% Retrieval & RAG
    UserQuery[👤 User Query / Slack command] --> RetrievalAgent[🤖 Retrieval Agent]
    RetrievalAgent --> MatchSearch[🔍 Semantic Vector Search]
    Qdrant --> MatchSearch
    MatchSearch --> LLMCall[🧠 Groq LLM: Llama 3.3 70B]
    LLMCall --> FinalAnswer[🎯 Contextual Answer + Citations]
    LLMCall --> GapCheck{Score < 50%?}
    GapCheck -- Yes --> GapAgent[⚠️ Knowledge Gap Logger]
```

---

## 📁 Repository Directory Structure

```text
knowflow/
├── backend/
│   ├── prisma/             # Schema definitions & migrations
│   ├── src/
│   │   ├── agents/         # AI Agents (Ingestion, Retrieval, Decision, Gap, Expert, Tagging, Summary)
│   │   ├── controllers/    # API endpoint request controllers
│   │   ├── routes/         # Express API routing tables
│   │   ├── services/       # Integrations (Qdrant, Groq, local Embeddings, Prisma, Slack Bolt)
│   │   └── app.ts          # Server application entry point
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/     # Reusable layout and navigation components
    │   ├── pages/          # Dashboard, Chat, Upload Center, Explorer, Experts, Analytics
    │   ├── services/       # Front-to-back API communication layers
    │   ├── main.tsx
    │   └── index.css       # Style sheets (Glassmorphic dark design system)
    ├── vite.config.ts
    └── package.json
```

---

## 🛠️ Installation & Setup

### Prerequisites
Ensure you have the following installed on your machine:
*   [Node.js](https://nodejs.org/) v20 or higher
*   A running [PostgreSQL](https://www.postgresql.org/) database (Neon DB is recommended)
*   A [Qdrant Cloud](https://qdrant.tech/) account & cluster instance
*   API keys for **Groq Cloud**

---

### 1. Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure your environments. Duplicate `.env.example` as `.env` and populate your secrets:
   ```bash
   cp .env.example .env
   ```

4. Verify your database and push the database schema:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

5. Launch the backend server in development mode:
   ```bash
   npm run dev
   ```
   *The API server will launch by default on `http://localhost:5002`.*

---

### 2. Frontend Setup

1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the local Vite development server:
   ```bash
   npm run dev
   ```

4. Visit the dashboard interface in your web browser:
   * **URL**: [http://localhost:5173](http://localhost:5173)

---

## 🔒 Environment Variable Reference (`.env`)

Create a `.env` file inside the `backend/` directory referencing these keys:

| Environment Variable | Description |
| :--- | :--- |
| `PORT` | Local port of the Node.js server (e.g., `5002`) |
| `DATABASE_URL` | Neon/PostgreSQL database connection string |
| `GROQ_API_KEY` | Groq platform authorization key |
| `HF_API_KEY` | (Optional) Hugging Face API key |
| `QDRANT_URL` | Qdrant Cloud cluster endpoint URI |
| `QDRANT_API_KEY` | Qdrant workspace authorization token |
| `SLACK_BOT_TOKEN` | Slack application bot authorization token |
| `SLACK_SIGNING_SECRET`| Slack verification signature secret |

---

## 🔌 Slack Application Setup Manifest

To link KnowFlow with your Slack workspace, go to the [Slack App Directory](https://api.slack.com/apps), choose **Create New App** -> **From an App Manifest**, and paste the configuration below. 

> [!NOTE]
> Make sure to replace `<your_backend_domain>` with your public forwarding URL (e.g., via `ngrok` running on port 5002).

```json
{
    "display_information": {
        "name": "KnowFlow AI",
        "description": "Agentic Knowledge Base & RAG Assistant",
        "background_color": "#0f172a"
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
                "description": "Query the KnowFlow knowledge base",
                "usage_hint": "<question or query>",
                "should_escape": false
            },
            {
                "command": "/summarize",
                "url": "https://<your_backend_domain>/slack/events",
                "description": "Get a metadata summary & actions list for a document",
                "usage_hint": "<exact document title>",
                "should_escape": false
            },
            {
                "command": "/find-expert",
                "url": "https://<your_backend_domain>/slack/events",
                "description": "Find domain experts across the organization",
                "usage_hint": "<domain area>",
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
