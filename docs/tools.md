# How to Create and Register New Tools

Adding a new tool to the AI Buddy requires updates in four distinct locations. Follow this guide to ensure your tool is fully integrated and visible.

## 1. Implementation
Create your tool class implementing the `ITool` interface in `src/server/core/tools/implementations/`.

```typescript
// src/server/core/tools/implementations/myNewTool.ts
import { ITool } from '../../types';

export class MyNewTool implements ITool {
    name = 'my_new_tool'; // Unique ID
    description = 'Description of what this tool does.';
    parameters = {
        type: 'object',
        properties: {
            arg1: { type: 'string', description: 'Argument description' }
        },
        required: ['arg1']
    };

    async execute(args: any): Promise<string> {
        // Implementation logic
        return "Result";
    }
}
```

## 2. Server Registration
Register the tool instance with the agent in `src/server/index.ts`.

```typescript
// src/server/index.ts
import { MyNewTool } from './core/tools/implementations/myNewTool';

// ... inside the registration block ...
agent.getRegistry().registerTool(new MyNewTool());
```

## 3. Agent Whitelist
You **MUST** add the tool's `name` to the `ENABLED_TOOLS` whitelist in `src/server/core/agent/agent.ts`. This controls security and default visibility.

```typescript
// src/server/core/agent/agent.ts
class Agent {
    // ...
    private readonly ENABLED_TOOLS = [
        // ... existing tools ...
        'my_new_tool' // <--- Add your tool name here
    ];
}
```

## 4. Settings UI
To allow users to toggle the tool on/off, add it to the `AVAILABLE_TOOLS` constant in the settings component.

```typescript
// src/client/components/SettingsModal.tsx
const AVAILABLE_TOOLS = {
    // ...
    general: [
        // ...
        { id: 'my_new_tool', name: 'My New Tool Display Name' }
    ]
};
```

> [!IMPORTANT]
> If you skip Step 3, the agent will silently ignore the tool even if it is registered.
> If you skip Step 4, users cannot enable/disable it, but it will work if enabled by default in step 3.

## 5. Human in the Loop (HITL) Approval
For sensitive tools (e.g., those that modify data), you can enforce manual user approval before execution.

### Implementation
Add the `requiresApproval` flag to your tool class:

```typescript
export class MySensitiveTool implements ITool {
    name = 'delete_database';
    description = 'Deletes the production database.';
    requiresApproval = true; // <--- Enable HITL
    parameters = {
        type: 'object',
        properties: {
             // ...
             confirm: { type: 'boolean', description: 'Set to true to confirm execution after approval' }
        }
    };

    async execute(args: any): Promise<string> {
        if (!args.confirm) {
            return "Please confirm this action.";
        }
        // ... execute logic ...
    }
}
```

When the user approves, the agent will be re-invoked with `confirm: true`.

## 6. Available Tools Reference

As of the latest update, the following tools are available:

### General
- `web_search`: DuckDuckGo search (HTML scraper).
- `brave_web_search`: Brave Search API (requires API key).
- `get_current_datetime`: Returns the current date and time.
- `read_url`: Fetches and extracts text from a URL.
- `powershell_command`: Executes PowerShell scripts (HITL protected).

### Integrations
- **Redmine**: `search_redmine_issues`, `get_redmine_issue`, `get_my_issues`, `get_project_issues`, `update_redmine_ticket`.
- **Active Directory (AD)**: `get_ad_user`, `get_ad_group`, `get_ad_computer`, `search_ad`.
- **Greylog**: `search_logs`.
- **BRM**: `get_brm_device`, `search_brm_devices`, `get_brm_user`.

### RAG / Knowledge Base
- `ingest_url`, `ingest_text`, `query_knowledge`, `reset_knowledge`.
