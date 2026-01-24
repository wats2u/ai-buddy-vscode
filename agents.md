# Instructions for AI Agents

Welcome, Agent. If you are modifying this codebase, adhere to the following strict guidelines.

## 1. Code Style & Standards

- **Language**: TypeScript is mandatory using `strict: true`.
- **Files**:
    - **Client**: `src/client` (React functional components, Hooks).
    - **Server**: `src/server` (Node.js/Express).
    - **Electron**: `src/electron` (Main process).
- **Imports**: Use relative paths. Avoid circular dependencies.
- **Async/Await**: Prefer async/await over raw Promises.

## 2. Tool Creation Workflow
To add a new capability to the AI Buddy:

1.  **Define Interface**: Create a Tool class implementing `ITool` (in `src/server/core/tools/types.ts`).
2.  **Implement**: Write the logic in `src/server/core/tools/implementations/`.
3.  **Register**: internalize the tool in `src/server/index.ts` and add it to the `ENABLED_TOOLS` list in `agent.ts`.
4.  **UI**: Add the tool definition to `AVAILABLE_TOOLS` config object in `src/client/components/SettingsModal.tsx` so users can toggle it.

## 3. Configuration & State
- **Do NOT hardcode credentials**. All API keys/URLs must come from the `AgentConfig` passed via Socket.IO.
- **State**: The `Agent` class holds conversation history. It is ephemeral (memory-only) and resets on "New Chat" or Server restart.

## 4. Documentation
- Update `README.md` if you add major features.
- Update `design.md` if you change the architecture or data flow.
