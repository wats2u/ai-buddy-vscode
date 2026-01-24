import { LiteLMClient } from '../llm/liteLmClient';
import { IMessage, AgentMode } from '../types';
import { ToolRegistry } from '../tools/registry';

export class Agent {
    private llmClient: LiteLMClient;
    private registry: ToolRegistry;
    private history: IMessage[] = [];
    private currentMode: AgentMode = 'action'; // Default mode

    private modeConfig: { [key in AgentMode]: { systemPrompt: string; tools: string[] } } = {
        'research': {
            systemPrompt: "You are a research assistant. Use the web search tool to find information.",
            tools: ['web_search']
        },
        'action': {
            systemPrompt: "You are an IT troubleshooting assistant. You can execute tools to fix issues.",
            tools: ['web_search', 'read_url', 'ingest_url', 'reset_knowledge', 'query_knowledge', 'search_redmine_issues', 'get_redmine_issue', 'get_my_issues', 'get_ad_user', 'get_ad_group', 'get_ad_computer', 'search_ad', 'search_logs', 'get_brm_device', 'search_brm_devices', 'get_brm_user']
        }
    };

    private overriddenSystemPrompt: string | null = null;
    private disabledTools: string[] = [];

    constructor(llmClient: LiteLMClient) {
        this.llmClient = llmClient;
        this.registry = new ToolRegistry();
    }

    public updateConfig(systemPrompt: string | null, disabledTools: string[]) {
        this.overriddenSystemPrompt = systemPrompt;
        this.disabledTools = disabledTools || [];
        console.log('Agent config updated:', { systemPrompt: !!systemPrompt, disabledTools: this.disabledTools });
    }

    public getRegistry(): ToolRegistry {
        return this.registry;
    }

    public switchMode(mode: AgentMode) {
        this.currentMode = mode;
        console.log(`Switched to mode: ${mode}`);
    }

    public getMode(): AgentMode {
        return this.currentMode;
    }

    public async processMessage(userContent: string, onChunk?: (token: string) => void): Promise<string> {
        // Add user message via a helper to ensure it's not mutated during retries
        const newHistory = [...this.history, { role: 'user', content: userContent } as IMessage];
        this.history = newHistory;

        return this.runExecutionLoop(onChunk);
    }

    private async runExecutionLoop(onChunk?: (token: string) => void): Promise<string> {
        const MAX_TURNS = 5;
        let turn = 0;

        while (turn < MAX_TURNS) {
            turn++;

            // Get Config for current mode
            const config = this.modeConfig[this.currentMode];

            // Filter tools enabled for this mode AND not disabled by user
            const allowedTools = config.tools.filter(t => !this.disabledTools.includes(t));
            const enabledTools = this.registry.getTools(allowedTools);

            const toolDefinitions = enabledTools.map(t => ({
                type: 'function',
                function: {
                    name: t.name,
                    description: t.description,
                    parameters: t.parameters
                }
            }));

            // Prepare Messages
            // Use overridden system prompt if available, otherwise default
            const systemPrompt = this.overriddenSystemPrompt || config.systemPrompt;

            const messages: IMessage[] = [
                { role: 'system', content: systemPrompt },
                ...this.history
            ];

            // Call LLM
            const responseMessage = await this.llmClient.complete(messages, toolDefinitions, onChunk);

            // If it's just text, return it
            if (!responseMessage.tool_calls || responseMessage.tool_calls.length === 0) {
                const content = responseMessage.content || "No content returned.";
                this.history.push({ role: 'assistant', content: content });
                return content;
            }

            // If there are tool calls, execute them
            this.history.push(responseMessage); // Add the "assistant" message with tool_calls

            for (const toolCall of responseMessage.tool_calls) {
                const fnName = toolCall.function.name;

                let fnArgs = {};
                try {
                    fnArgs = JSON.parse(toolCall.function.arguments);
                } catch (e) {
                    console.error("Failed to parse tool arguments", e);
                }

                const tool = this.registry.getTool(fnName);
                if (tool) {
                    try {
                        console.log(`Executing tool: ${fnName}`);
                        const result = await tool.execute(fnArgs);
                        this.history.push({
                            role: 'tool',
                            content: result,
                            tool_call_id: toolCall.id
                        } as any);
                    } catch (err: any) {
                        this.history.push({
                            role: 'tool',
                            content: `Error executing ${fnName}: ${err.message}`,
                            tool_call_id: toolCall.id
                        } as any);
                    }
                } else {
                    this.history.push({
                        role: 'tool',
                        content: `Error: Tool ${fnName} not found.`,
                        tool_call_id: toolCall.id
                    } as any);
                }
            }
            // Loop continues to let LLM process tool results
        }

        return "Error: Maximum execution loops reached.";
    }

    public clearHistory() {
        this.history = [];
    }

    public getHistory(): IMessage[] {
        return [...this.history];
    }
}
