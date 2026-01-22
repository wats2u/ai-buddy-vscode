# AI Buddy - VS Code Extension

An AI-powered assistant for IT troubleshooting, built with TypeScript, React, and LiteLM.

## Prerequisites
- Node.js (v16+)
- VS Code

## Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Build**
   ```bash
   npm run build
   ```
   
   To watch for changes:
   ```bash
   npm run watch
   ```

## Running & Debugging

1. Open the project in VS Code.
2. Press `F5` (or go to Run & Debug -> "Run Extension").
3. A new "Extension Development Host" window will open.
4. In the new window, run the command `Start AI Buddy` (`Ctrl+Shift+P` -> Type "AI Buddy").

## Configuration

Go to VS Code Settings and search for `AI Buddy` to configure:
- **LiteLm Url**: URL for your LLM provider (default: `http://localhost:4000`).
- **Api Key**: API Key for the LLM.
- **Model**: Model name (e.g., `gpt-3.5-turbo`, `llama-2`).

## Architecture
- `src/core`: Business logic (Agent, LLM Client).
- `src/webview`: React application for the Chat Interface.
- `src/extension`: VS Code extension entry point.
