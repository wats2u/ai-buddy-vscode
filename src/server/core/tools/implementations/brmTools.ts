import { ITool } from '../../types';
import { BrmClient } from '../../../integrations/brm';

export class GetBrmDeviceTool implements ITool {
    name = 'get_brm_device';
    description = 'Get device details from BRM by Name or Serial Number.';
    parameters = {
        type: 'object',
        properties: {
            identifier: { type: 'string', description: 'Device Name or Serial Number' },
            type: { type: 'string', enum: ['name', 'serial'], description: 'Type of identifier provided' }
        },
        required: ['identifier', 'type']
    };

    constructor(private client: BrmClient) { }

    async execute(args: any): Promise<string> {
        try {
            let device;
            if (args.type === 'serial') {
                device = await this.client.getDeviceBySerialNumber(args.identifier);
            } else {
                device = await this.client.getDeviceByName(args.identifier);
            }

            if (!device) return `Device '${args.identifier}' not found in BRM.`;

            return this.formatDevice(device);
        } catch (err: any) {
            return `Error querying BRM: ${err.message}`;
        }
    }

    private formatDevice(d: any): string {
        return `Device: ${d.name}
Model: ${d.model} (${d.manufacturer})
Serial: ${d.serialNumber}
OS: ${d.osName} ${d.osVersion}
User: ${d.personName || 'Unassigned'}
Location: ${d.buildingName} ${d.roomName || ''}
Status: ${d.statusDisplay || d.active ? 'Active' : 'Inactive'}`;
    }
}

export class SearchBrmDevicesTool implements ITool {
    name = 'search_brm_devices';
    description = 'Search for devices in BRM using a keyword filter.';
    parameters = {
        type: 'object',
        properties: {
            filter: { type: 'string', description: 'Search keyword (e.g. user name, model, partial name)' }
        },
        required: ['filter']
    };

    constructor(private client: BrmClient) { }

    async execute(args: any): Promise<string> {
        try {
            const result = await this.client.searchDevices(args.filter);

            // Handle different API response structures (rows vs devices)
            const devices = result.devices || result.rows || [];

            if (devices.length === 0) return "No devices found matching filter.";

            let output = `Found ${result.totalResults || result.totalCount || devices.length} devices (showing top ${devices.length}):\n\n`;

            devices.forEach((d: any) => {
                output += `- ${d.name} (${d.model}): Assigned to ${d.personName || 'None'}\n`;
            });

            return output;
        } catch (err: any) {
            return `Error searching BRM: ${err.message}`;
        }
    }
}

export class GetBrmUserTool implements ITool {
    name = 'get_brm_user';
    description = 'Get user account details from BRM.';
    parameters = {
        type: 'object',
        properties: {
            username: { type: 'string', description: 'Account Name (e.g. jdoe)' }
        },
        required: ['username']
    };

    constructor(private client: BrmClient) { }

    async execute(args: any): Promise<string> {
        try {
            const user = await this.client.getUserAccount(args.username);
            if (!user) return `User '${args.username}' not found in BRM.`;

            return `User: ${user.displayName} (${user.accountName})
Email: ${user.email}
Dept: ${user.department}`;
        } catch (err: any) {
            return `Error querying BRM User: ${err.message}`;
        }
    }
}
