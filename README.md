# AI Buddy - IT Troubleshooting Assistant

AI Buddy is a local-first, modular AI assistant designed to help IT professionals troubleshoot issues. It connects to various IT systems (Redmine, Active Directory, Greylog) and uses an LLM to orchestrate tools and provide insights.

## Features

- **Chat Interface**: Modern, "Cline-like" UI with Markdown, Code highlighting, and Collapsible Tool/Thought outputs.
- **Session Management**: Easy "New Chat" button to reset context.
- **Local RAG (Knowledge Base)**:
  - Ingest URLs directly via Chat or Manual Settings.
  - Persistent JSON-based vector store (`src/data`).
  - Manual controls to Reset/Wipe knowledge base.
- **Web Search**: Built-in privacy-focused web search and URL scraper.
- **Redmine Integration**: 
  - Search tickets, View details, and List assigned issues.
  - Configurable Endpoint/Auth.
- **Configuration**: Runtime UI for LLM (LiteLM/Ollama), Embeddings, and Integrations.

## Architecture

The project is built as an **Electron** desktop application, but developed as a **Client-Server** web app for speed.

- **Server (`src/server`)**: Node.js backend. Handles the Agent logic, Tools, RAG (VectorStore), and API Integrations.
- **Client (`src/client`)**: React + Vite frontend. Connects to the server via Socket.IO.
- **Electron (`src/electron`)**: Wraps the Server and Client into a native executable (Main Process).
- **Data**: Stores RAG vectors and logs in `src/data/` (Ignored by Git).

## Development

### Prerequisites
- Node.js 18+
- npm

### Quick Start

1.  **Install Dependencies**
    ```bash
    npm install
    ```

2.  **Start Development Server**
    This command starts both the Backend (Port 3001) and Frontend (Port 3000) concurrently.
    ```bash
    npm run dev
    ```

3.  **Open Browser**
    Navigate to [http://localhost:3000](http://localhost:3000).

4.  **Configuration**
    - Click the **Gear Icon** in the top header.
    - **LLM**: Set LiteLM URL (default: `http://localhost:4000`), API Key, Chat Model, and **Embedding Model** (e.g., `text-embedding-ada-002` or local equivalent).
    - **Redmine**: Enter Base URL, API Key, Username, and Default Project ID.
    - Click "Save & Restart".

## Key Commands

- `npm run dev`: Start local dev server (Client + Server + Watchers).
- `npm run build`: Build both client and server for production.
- `npm run start:server`: Run only the backend.
- `npm run start:client`: Run only the frontend.
- `npm run electron:start`: Launch the Electron wrapper (requires built assets).

## Project Structure

```
src/
├── client/           # React Frontend (Vite)
│   ├── components/   # UI Components (ChatPanel, SettingsModal, etc.)
│   └── App.tsx       # Main Entry & Socket Logic
├── server/           # Node.js Backend
│   ├── core/         # Agent Engine, Tool Registry, LLM Client
│   ├── integrations/ # API Clients (Redmine, etc.)
│   ├── rag/          # Vector Store & Embeddings Logic
│   ├── tools/        # Tool Implementations
│   └── index.ts      # Server Entry Point
├── electron/         # Electron Main Process
└── data/             # Local Data Storage (GitIgnored)
```

## Tools Available to Agent

1.  **Web**: `web_search`, `read_url`
2.  **RAG**: `ingest_url`, `query_knowledge`, `reset_knowledge`
3.  **Redmine**: `search_redmine_issues`, `get_redmine_issue`, `get_my_issues`
4.  **System**: `mock_tool` (Testing)

## License
MIT
