import { ITool } from '../../types';

export class DateTimeTool implements ITool {
    name = 'get_current_datetime';
    description = 'Returns the current date and time.';
    parameters = {
        type: 'object',
        properties: {},
        required: []
    };

    async execute(args: any): Promise<string> {
        return new Date().toString();
    }
}
