export interface IMessage {
    role: 'user' | 'assistant' | 'system' | 'tool';
    content: string | null;
    tool_calls?: any[];
    tool_call_id?: string;
    name?: string;
}

export interface ITool {
    name: string;
    description: string;
    parameters: any; // JSON Schema for arguments
    requiresApproval?: boolean;
    execute(args: any): Promise<string>;
}

export type AgentMode = 'research' | 'action';

export interface IConfig {
    liteLmUrl: string;
    apiKey: string;
    model: string;
    modes: {
        [key in AgentMode]: {
            systemPrompt: string;
            tools: string[];
        }
    };
}
