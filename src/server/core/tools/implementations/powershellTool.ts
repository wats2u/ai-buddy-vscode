import { ITool } from '../../types';
import { PowerShellClient } from '../../../utils/powershell';

export class PowerShellTool implements ITool {
    name = 'powershell_command';
    description = 'Executes a PowerShell command on the host system. Use this to perform system administration tasks, file operations, or retrieve system information. The output will be returned as a string (or JSON if applicable).';
    requiresApproval = true;
    parameters = {
        type: 'object',
        properties: {
            command: {
                type: 'string',
                description: 'The PowerShell command to execute.'
            }
        },
        required: ['command']
    };

    private psClient: PowerShellClient;

    constructor() {
        this.psClient = new PowerShellClient();
    }

    async execute(args: any): Promise<string> {
        if (!args.command) {
            throw new Error('Command argument is required');
        }

        try {
            console.log(`Executing PowerShell command: ${args.command}`);
            const result = await this.psClient.executeCommand(args.command);

            if (typeof result === 'object') {
                return JSON.stringify(result, null, 2);
            }
            return String(result);
        } catch (error: any) {
            return `Error executing PowerShell command: ${error.message}`;
        }
    }
}
