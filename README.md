# AI Buddy - IT Troubleshooting Assistant

AI Buddy is a local-first, modular AI assistant designed to help IT professionals troubleshoot issues. It connects to various IT systems (Redmine, Active Directory, Greylog) and uses an LLM to orchestrate tools and provide insights.

## Features

- **Chat Interface**: Modern, "Cline-like" UI with Markdown and Code highlighting.
- **Web Search**: Built-in privacy-focused web search and URL scraper.
- **Configuration**: Runtime configuration for LLM endpoints (LiteLM, OpenAI, etc.).
- **Extensible Tools**: Easy-to-add tools for IT systems.
- **Local RAG**: (In Progress) Persistent knowledge base for documentation.

## Architecture

The project is built as an **Electron** desktop application, but developed as a **Client-Server** web app.

- **Server (`src/server`)**: Node.js backend. Handles the Agent logic, Tools, and LLM communication.
- **Client (`src/client`)**: React + Vite frontend. connect to the server via Socket.IO.
- **Electron**: Wraps the Server and Client into a single executable.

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

4.  **Configure LLM**
    - Click the **Gear Icon** in the chat interface.
    - Enter your LiteLM URL (default: `http://localhost:4000`) and API Key.
    - Click "Save & Restart".

## key Commands

- `npm run dev`: Start local dev server (Client + Server).
- `npm run build`: Build both client and server for production.
- `npm run start:server`: Run only the backend.
- `npm run start:client`: Run only the frontend.

## Project Structure

```
src/
├── client/           # React Frontend (Vite)
│   ├── components/   # UI Components
│   └── App.tsx       # Main Entry
├── server/           # Node.js Backend
│   ├── core/         # Business Logic (Agent, Tools)
│   ├── integrations/ # External APIs (Redmine, AD, etc.)
│   └── index.ts      # Server Entry Point
└── electron/         # Electron Main Process (Planned)
```
