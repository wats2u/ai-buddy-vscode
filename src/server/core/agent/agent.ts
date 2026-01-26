import { LiteLMClient } from '../llm/liteLmClient';
import { IMessage } from '../types';
import { ToolRegistry } from '../tools/registry';

export class Agent {
    private llmClient: LiteLMClient;
    private registry: ToolRegistry;
    private history: IMessage[] = [];

    private overriddenSystemPrompt: string | null = null;
    private disabledTools: string[] = [];

    private readonly SYSTEM_PROMPT = "You are an IT troubleshooting assistant. You can execute tools to diagnose issues and provide solutions.Do not make more than 6 tool calls in a row without reporting back to the user.";
    private readonly ENABLED_TOOLS = ['web_search', 'brave_web_search', 'get_current_datetime', 'read_url', 'ingest_url', 'ingest_text', 'reset_knowledge', 'query_knowledge', 'search_redmine_issues', 'get_redmine_issue', 'get_my_issues', 'get_project_issues', 'update_redmine_ticket', 'get_ad_user', 'get_ad_group', 'get_ad_computer', 'search_ad', 'search_logs', 'get_brm_device', 'search_brm_devices', 'get_brm_user', 'powershell_command'];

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

    public async processMessage(userContent: string, onChunk?: (token: string) => void, onUpdate?: (history: IMessage[]) => void): Promise<string> {
        // Add user message via a helper to ensure it's not mutated during retries
        const newHistory = [...this.history, { role: 'user', content: userContent } as IMessage];
        this.history = newHistory;

        if (onUpdate) onUpdate(this.history);

        return this.runExecutionLoop(onChunk, onUpdate);
    }

    private async runExecutionLoop(onChunk?: (token: string) => void, onUpdate?: (history: IMessage[]) => void): Promise<string> {
        const MAX_TURNS = 20;
        let turn = 0;

        while (turn < MAX_TURNS) {
            turn++;

            // Filter tools not disabled by user
            const allowedTools = this.ENABLED_TOOLS.filter(t => !this.disabledTools.includes(t));
            const enabledTools = this.registry.getTools(allowedTools);

            const toolDefinitions = enabledTools.map(t => ({
                type: 'function',
                function: {
                    name: t.name,
                    description: t.description,
                    parameters: t.parameters
                }
            }));

            // Use overridden system prompt if available, otherwise default
            const systemPrompt = this.overriddenSystemPrompt || this.SYSTEM_PROMPT;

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
                if (onUpdate) onUpdate(this.history);
                return content;
            }

            // If there are tool calls, execute them
            this.history.push(responseMessage); // Add the "assistant" message with tool_calls
            if (onUpdate) onUpdate(this.history);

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
                    // Security Check: Ensure tool is not disabled
                    if (this.disabledTools.includes(fnName)) {
                        this.history.push({
                            role: 'tool',
                            content: `Error: Tool ${fnName} is currently disabled by configuration.`,
                            tool_call_id: toolCall.id,
                            name: fnName // custom prop for UI
                        } as any);
                        continue;
                    }

                    try {
                        console.log(`Executing tool: ${fnName}`);

                        // Approval Check
                        if (tool.requiresApproval) {
                            return `[APPROVAL_REQUIRED] {"tool": "${fnName}", "tool_call_id": "${toolCall.id}", "args": ${JSON.stringify(fnArgs)}}`;
                        }

                        const result = await tool.execute(fnArgs);
                        this.history.push({
                            role: 'tool',
                            content: result,
                            tool_call_id: toolCall.id,
                            name: fnName
                        } as any);
                        if (onUpdate) onUpdate(this.history);
                    } catch (err: any) {
                        this.history.push({
                            role: 'tool',
                            content: `Error executing ${fnName}: ${err.message}`,
                            tool_call_id: toolCall.id,
                            name: fnName
                        } as any);
                        if (onUpdate) onUpdate(this.history);
                    }
                } else {
                    this.history.push({
                        role: 'tool',
                        content: `Error: Tool ${fnName} not found.`,
                        tool_call_id: toolCall.id
                    } as any);
                    if (onUpdate) onUpdate(this.history);
                }
            }
            // Loop continues to let LLM process tool results
        }

        return "Error: Maximum execution loops reached.";
    }

    public clearHistory() {
        this.history = [];
    }

    public async approveToolCall(toolCallId: string, onUpdate?: (history: IMessage[]) => void): Promise<string> {
        if (this.history.length === 0) return "Error: No history found.";
        const lastMsg = this.history[this.history.length - 1];
        // We expect the last message to be from assistant with tool calls, OR a tool response from a sibling tool
        // But simpler check: find the tool call in the recent history
        let toolCall: any = null;
        let args: any = {};

        // Search backwards for the tool call
        for (let i = this.history.length - 1; i >= 0; i--) {
            if (this.history[i].tool_calls) {
                toolCall = this.history[i].tool_calls!.find((tc: any) => tc.id === toolCallId);
                if (toolCall) break;
            }
        }

        if (!toolCall) return "Error: Tool call ID not found in history.";

        const fnName = toolCall.function.name;
        const tool = this.registry.getTool(fnName);
        if (!tool) return "Error: Tool not found.";

        try {
            console.log(`Executing approved tool: ${fnName}`);

            let fnArgs = {};
            try {
                fnArgs = JSON.parse(toolCall.function.arguments);
            } catch (e) { }

            const result = await tool.execute(fnArgs);
            this.history.push({
                role: 'tool',
                content: result,
                tool_call_id: toolCallId,
                name: fnName
            } as any);

            if (onUpdate) onUpdate(this.history);

            // Resume the loop to let the LLM process the result
            return this.runExecutionLoop(undefined, onUpdate);

        } catch (err: any) {
            this.history.push({
                role: 'tool',
                content: `Error executing ${fnName}: ${err.message}`,
                tool_call_id: toolCallId,
                name: fnName
            } as any);
            if (onUpdate) onUpdate(this.history);
            return this.runExecutionLoop(undefined, onUpdate);
        }
    }

    public async rejectToolCall(toolCallId: string, onUpdate?: (history: IMessage[]) => void): Promise<string> {
        if (this.history.length === 0) return "Error: No history found.";

        let toolCall: any = null;
        for (let i = this.history.length - 1; i >= 0; i--) {
            if (this.history[i].tool_calls) {
                toolCall = this.history[i].tool_calls!.find((tc: any) => tc.id === toolCallId);
                if (toolCall) break;
            }
        }

        if (!toolCall) return "Error: Tool call ID not found in history.";

        const fnName = toolCall.function.name;
        console.log(`Tool rejected by user: ${fnName}`);

        this.history.push({
            role: 'tool',
            content: "User rejected the tool execution request.",
            tool_call_id: toolCallId,
            name: fnName
        } as any);

        if (onUpdate) onUpdate(this.history);

        return this.runExecutionLoop(undefined, onUpdate);
    }

    public getHistory(): IMessage[] {
        return [...this.history];
    }
}
