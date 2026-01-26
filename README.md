# AI Buddy - IT Troubleshooting Assistant

AI Buddy is a local-first, modular AI assistant designed to help IT professionals troubleshoot issues. It connects to various IT systems (Redmine, Active Directory, Greylog) and uses an LLM to orchestrate tools and provide insights.

## Features

- **Chat Interface**: Modern, "Cline-like" UI with Markdown, Code highlighting, and Collapsible Tool/Thought outputs.
- **Session Management**: Easy "New Chat" button to reset context.
- **Local RAG (Knowledge Base)**:
  - Ingest URLs directly via Chat or Manual Settings.
  - Persistent JSON-based vector store (`src/data`).
  - Manual controls to Reset/Wipe knowledge base.
- **Web Search**: Built-in privacy-focused web search (DuckDuckGo & Brave Search) and URL scraper.
- **Utilities**:
  - **Date & Time**: Get current local date and time.
- **Integrations**: 
  - **Redmine**: Search tickets, View details, and List assigned issues.
  - **Active Directory**: Search users, groups, computers.
  - **Greylog**: Search logs.
  - **BRM**: Manage devices and users.
- **PowerShell**: Execute arbitrary PowerShell commands on the host (with approval).
- **Human-in-the-Loop (HITL)**: Security mechanism ensuring sensitive actions (like PowerShell or Ticket Updates) require explicit user approval.
- **Configuration**: Runtime UI for LLM (LiteLM/Ollama), Embeddings, and Integrations. Custom system prompts and tool toggles.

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
    - **Integrations**: Configure Redmine, AD, Greylog, BRM URLs.
    - Click "Save & Restart".

## Build Process

To create a production build (Electron executable):

```bash
npm run dist
```

This command will:
1. Build the React Client (`vite build`).
2. Build the Server (`tsc`) and copy necessary PowerShell scripts.
3. Build the Electron Main process.
4. Package the application using `electron-builder`.

> [!NOTE]
> **Signing Certificate**: The `package.json` contains a reference to `cscKeyPassword: "password"`. This is required for the code signing certificate used during the build process. Do not remove this unless you are changing the signing strategy.

## Troubleshooting

### Logs

The application logs server activity (including tool execution and errors) to a file in the user data directory.

- **Windows**: `%APPDATA%\ai-buddy-vscode\server.log`
- **macOS**: `~/Library/Application Support/ai-buddy-vscode/server.log`
- **Linux**: `~/.config/ai-buddy-vscode/server.log`

Use this file to debug issues with integrations or tool execution in the packaged application.

## Project Structure

```
src/
├── client/           # React Frontend (Vite)
│   ├── components/   # UI Components (ChatPanel, SettingsModal, etc.)
│   └── App.tsx       # Main Entry & Socket Logic
├── server/           # Node.js Backend
│   ├── core/         # Agent Engine, Tool Registry, LLM Client
│   ├── integrations/ # API Clients (Redmine, AD, Greylog, BRM)
│   ├── rag/          # Vector Store & Embeddings Logic
│   ├── tools/        # Tool Implementations
│   └── index.ts      # Server Entry Point
├── electron/         # Electron Main Process
└── data/             # Local Data Storage (GitIgnored)
```

## License
MIT
