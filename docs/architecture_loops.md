# System Architecture & Core Loops

This document details the internal operation of the AI Buddy system, focusing on the "loops" that drive behavior. Understanding these loops is critical for debugging issues like agent freezes or unresponsive states.

## High-Level Data Flow

The system operates on a client-server model using WebSockets for real-time communication.

```mermaid
sequenceDiagram
    participant User
    participant UI as Client (React)
    participant Socket as Socket.IO
    participant Server as Server (Node)
    participant Agent as Agent Core
    participant LLM as LLM (LiteLM)
    participant Tool as Tool Registry

    User->>UI: Sends Message
    UI->>Socket: emit('message', text)
    Socket->>Server: Calls agent.processMessage()
    
    rect rgb(240, 248, 255)
    note right of Agent: Main Execution Loop
    loop Max 20 Turns
        Agent->>LLM: Send History + System Prompt
        LLM-->>Agent: Returns Content OR Tool Call
        
        alt Tool Call Received
            Agent->>Server: emit(onUpdate) -> Client shows "Executing [Tool]..."
            Agent->>Tool: Check Permissions/Approval
            
            alt Requires Approval
                Agent-->>Server: Return "[APPROVAL_REQUIRED]" string
                Server-->>Socket: emit('token') -> Client shows Dialog
                User->>UI: Clicks "Approve"
                UI->>Socket: emit('approve-tool')
                Socket->>Server: Calls agent.approveToolCall()
                Server->>Agent: Resumes Loop
            end

            Agent->>Tool: execute(args)
            Tool-->>Agent: Returns Result string
            Agent->>Agent: Append Tool Result to History
            Agent->>Server: emit(onUpdate) -> Client shows Result in Collapsible Box
            note right of Agent: Loop continues (Turn++)
        else Text Content Received
            Agent-->>Server: Returns final text
            Server-->>Socket: emit('token')
            Socket-->>UI: Display Token
            note right of Agent: Loop Ends
        end
    end
    end
```

## 1. The Agent Loop
**File:** `src/server/core/agent/agent.ts`

The core intelligence resides in the `runExecutionLoop` method. This is a `while` loop that runs for a maximum of **20 turns** per user message.

1.  **Construct Prompt**: The agent bundles the System Prompt and the entire conversation history.
2.  **LLM Call**: It sends this bundle to the LLM.
3.  **Decision**:
    *   **Text Response**: If the LLM returns text, the loop ends, and the text is returned to the user.
    *   **Tool Call**: If the LLM requests a tool execution, the loop continues.
4.  **Feedback**: The agent immediately fires an `onUpdate` callback to let the UI know a tool is being called.
5.  **Execution**: The agent finds the tool, executes it, and appends the *result* to the history as a `tool` role message.
6.  **Recursion**: The loop repeats, sending the new history (with the tool result) back to the LLM so it can interpret the data.

### Why it might freeze
*   **Max Turns**: If the agent gets stuck in a loop (e.g., repeatedly searching the same thing), it hits the **20-turn limit** and stops.
*   **Long Tool Execution**: Core tools like `search_logs` or `ingest_url` might take a long time. The node process is single-threaded; purely CPU-bound tasks could block the event loop, though most tools are async I/O.
*   **Waiting for Approval**: The agent completely pauses execution when waiting for user approval. It will *not* proceed until the `approve-tool` event is received.

## 2. The Tool Execution Loop
**File:** `src/server/core/tools/registry.ts` & `agent.ts`

When a tool is called:
1.  **Lookup**: The registry finds the tool instance by name.
2.  **Validation**:
    *   Is the tool in the `disabledTools` list?
    *   Does the tool require Human-In-The-Loop (HITL) approval?
3.  **Execution**: The tool's `execute(args)` method is awaited.
4.  **Error Handling**: If a tool throws an error, the agent catches it and feeds the error message back to the LLM (so the LLM can try to correct its mistake).

## 3. The User Interaction Loop (Socket)
**File:** `src/server/index.ts`

The server acts as the bridge:
*   **Input**: Listens for `socket.on('message')`.
*   **Streaming**: The `agent.processMessage` function accepts an `onChunk` callback. As the LLM generates text, chunks are emitted immediately to the client via `socket.emit('token')`.
*   **State Sync**: The agent now accepts an `onUpdate` callback. The server uses this to emit `history` events *during* the execution loop, ensuring the client sees tool calls and results as they happen, rather than waiting for the final response.

## 4. The UI Update Loop
**File:** `src/client/App.tsx` & `MessageBubble.tsx`

The React frontend handles the visual state:
*   **Token Accumulation**: It listens for `token` events and appends them to the last "assistant" message in real-time.
*   **History Sync**: It listens for `history` events to update the entire chat state (including intermediate tool calls).
*   **Visual Enhancements**: 
    *   **Tool Calls**: Rendered as blue "Executing: [Name]" blocks.
    *   **Tool Results**: Rendered as collapsible "Tool Output" blocks.
    *   **Approval**: Triggers a modal for HITL actions.

## Troubleshooting Freezes

If the agent appears frozen:
1.  **Check Terminal**: Look at the terminal running `npm run dev`. It logs every tool execution start and finish. structure: `Executing tool: <name>`.
2.  **Check Approval**: Is there a modal hidden or did the approval request fail to parse? The agent waits indefinitely for approval.
3.  **Recursion Limit**: If the agent did 20 things and stopped, it hit the hard limit designed to prevent infinite loops and cost overruns.
