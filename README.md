# Agentbase

**Agentbase** is a powerful, full-stack AI Agent platform designed to build, deploy, and manage knowledge-grounded AI assistants. It combines a modern Next.js frontend with a robust FastAPI backend, leveraging the Agno framework, LanceDB for vector storage, and Ollama for local LLM inference.

<img width="1356" height="1154" alt="Screenshot at Jan 22 18-47-46" src="https://github.com/user-attachments/assets/023933ac-e23a-4491-be5a-0e8bf120bfa4" />
<img width="1357" height="1368" alt="screencapture-localhost-3000-agent-525a13eb-c77f-4aa6-a843-e22e97350b40-2026-01-22-18_48_06" src="https://github.com/user-attachments/assets/4a13ecba-22cb-427e-b5bb-9f6f0b596f5c" />
<img width="1357" height="1368" alt="screencapture-localhost-3000-agent-525a13eb-c77f-4aa6-a843-e22e97350b40-2026-01-22-18_48_23" src="https://github.com/user-attachments/assets/85832afd-9cdd-4ba8-9cf9-a5562874ed91" />
<img width="1357" height="1368" alt="screencapture-localhost-3000-agent-525a13eb-c77f-4aa6-a843-e22e97350b40-2026-01-22-18_48_35" src="https://github.com/user-attachments/assets/b37b3453-74fb-47f1-b0b5-ea8d1e6ea816" />
<img width="1329" height="895" alt="Screenshot at Jan 22 18-48-57" src="https://github.com/user-attachments/assets/a34cce71-494a-44d3-a7c1-4fccacd29afa" />
<img width="1320" height="730" alt="Screenshot at Jan 22 18-49-06" src="https://github.com/user-attachments/assets/933512c3-2cfa-4bc5-aebf-7951971c8891" />


## 🚀 Features

*   **Custom AI Agents**: Create and configure agents with specific names, descriptions, and system prompts.
*   **Knowledge Base**: Upload PDF, TXT, and Markdown files. Agents automatically ingest and "learn" from these documents using RAG (Retrieval-Augmented Generation).
*   **Local & Cloud Models**: Built-in support for local Ollama models (Llama 3, Mistral, Gemma 3) and cloud providers (OpenAI, Anthropic) via BYOK (Bring Your Own Key).
*   **Real-time Streaming**: Chat interface with typewriter-style streaming responses.
*   **Vector Search**: Uses LanceDB for high-performance, embedded vector search without needing external services like Pinecone.
*   **Public Deployment**: One-click "Public" toggle to share your agent via a unique URL (e.g., `/a/my-agent-slug`).

## 🛠 Tech Stack

*   **Frontend**: Next.js 14, Tailwind CSS, Lucide React, Supabase Auth Helpers.
*   **Backend**: Python 3.12, FastAPI, Agno (Agent Framework), LanceDB (Vector DB), Pydantic.
*   **Database**: Supabase (PostgreSQL) for metadata, LanceDB (Local) for vectors.
*   **Storage**: Supabase Storage for file uploads.
*   **AI/ML**: Ollama (Local LLMs), OpenAI/Anthropic (Optional).

## ⚡️ Quick Start

### 1. Prerequisites

*   **Node.js** (v18+)
*   **Python** (v3.10+)
*   **Ollama**: Installed and running (`ollama serve`). Pull a model: `ollama pull llama3`.
*   **Supabase Project**: Create a free project at [supabase.com](https://supabase.com).

### 2. Clone the Repository

```bash
git clone https://github.com/your-username/agentbase.git
cd agentbase
```

### 3. Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate.bat
pip install -r requirements.txt

# Create .env file
cp .env.example .env
# Edit .env and add your SUPABASE_URL and SUPABASE_KEY
```

Run the server:

```bash
uvicorn app.main:app --reload
```

### 4. Frontend Setup

```bash
cd frontend
npm install

# Create .env.local file
cp .env.local.example .env.local
# Edit .env.local and add your Supabase credentials
```

Run the development server:
```bash
npm run dev
```

Visit `http://localhost:3000` to start building agents!

## 📖 Architecture

*   **/backend**: FastAPI application.
    *   `app/services/agent_runner.py`: Core logic for initializing Agno agents and RAG pipelines.
    *   `app/api/endpoints`: REST endpoints for Agents, Knowledge, Chat, and Models.
*   **/frontend**: Next.js App Router application.
    *   `app/dashboard`: Main user interface for managing agents.
    *   `app/agent/[id]`: Agent editor and chat interface.
    *   `app/a/[slug]`: Public-facing chat interface.

## License

MITNC-1.1: MIT-style terms plus a No Capture clause.

Use, copy, modify, merge, publish, distribute and sell this freely, commercial use included.

It is not OSI open source. A lab that trains on public knowledge and then restricts public
research, or VIP-gates frontier models to a hand-picked few, is excluded from the license
until that conduct has been cured publicly for 30 consecutive days.

See [LICENSE](LICENSE) for the full text.
