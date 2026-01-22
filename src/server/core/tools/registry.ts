import { ITool } from '../types';

export class ToolRegistry {
    private tools: Map<string, ITool> = new Map();

    public registerTool(tool: ITool) {
        if (this.tools.has(tool.name)) {
            console.warn(`Tool ${tool.name} is already registered. Overwriting.`);
        }
        this.tools.set(tool.name, tool);
    }

    public getTool(name: string): ITool | undefined {
        return this.tools.get(name);
    }

    public getTools(names?: string[]): ITool[] {
        if (!names) {
            return Array.from(this.tools.values());
        }
        return names.map(name => this.tools.get(name)).filter((t): t is ITool => t !== undefined);
    }

    public getAllToolDefinitions(): any[] {
        return Array.from(this.tools.values()).map(tool => ({
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters
        }));
    }
}
