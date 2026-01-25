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
