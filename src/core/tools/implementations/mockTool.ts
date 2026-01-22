import { ITool } from '../../types';

export class MockTool implements ITool {
    name = 'mock_tool';
    description = 'A mock tool to verify the tool execution flow. It returns a greeting.';
    parameters = {
        type: 'object',
        properties: {
            name: {
                type: 'string',
                description: 'The name of the person to greet.'
            }
        },
        required: ['name']
    };

    async execute(args: any): Promise<string> {
        console.log('MockTool executed with:', args);
        return `Hello, ${args.name}! The mock tool is working correctly.`;
    }
}
