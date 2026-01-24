# Design Document

## 1. Overview
AI Buddy is a hybrid Electron/Web application designed to assist IT 
professionals using a "human-on-the-loop" agentic workflow. It acts 
as a smart interface to existing corporate tools (Redmine, AD, Logs).

## 2. Tech Stack

### Core
- **Runtime**: Node.js (Server/Electron) / Browser (Client)
- **Language**: TypeScript (Strict Mode)
- **Framework**: React 18+ (Frontend) / Express (Backend)
- **Communication**: Socket.IO (Real-time bi-directional events)

### AI & Data
- **LLM Interface**: LiteLM (OpenAI API Compatible)
- **Vector Store**: `flat-cache` (JSON-based local persistence)
- **Embeddings**: Configurable (OpenAI/Local)

### Desktop Packaging
- **Engine**: Electron
- **Builder**: `electron-builder`
- **Signing**: Self-signed certificate (generated via `scripts/generate-cert.ps1`)

## 3. Architecture

### 3.1 Components
1.  **Client (React)**: Handles UI, chat rendering, markdown parsing, and settings management.
2.  **Server (Express/Node)**: Hosts the Intelligence Layer.
    - **Agent**: Manages state, history, and the execution loop.
    - **Tool Registry**: Dynamic loading and execution of tools.
    - **Integrations**: Adapters for third-party APIs (Redmine, AD, etc.).
3.  **Electron Main**: Bootstraps the server and loads the client.

### 3.2 Execution Control (The Agent Loop)
The core logic resides in `src/server/core/agent/agent.ts`.

1.  **User Input**: Message arrives via Socket.IO.
2.  **Context Construction**:
    - `System Prompt`: Default or Overridden (via Settings).
    - `History`: Sliding window of recent messages.
    - `Tools`: Filtered list based on `disabledTools` config.
3.  **LLM Call**: Request sent to LiteLM with `tools` definition.
4.  **Reasoning**: LLM decides to call a tool or reply.
5.  **Execution** (if Tool Call):
    - Tool executed locally.
    - Result added to history.
    - **Loop back to Step 3** (max 5 turns).
6.  **Response**: Final text streamed back to client.

## 4. Configuration Management
Configuration is runtime-dynamic, stored in memory on the server, but persisted by the Client (localStorage/Electron Store).

- **SettingsModal**: Users can toggle individual tools.
- **System Prompt**: Users can override the persona instructions.
- **Credentials**: Sensitive keys (API Keys) are passed from Client to Server on connect/save.
