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
        const parts = [];
        parts.push(`Device Information:`);
        parts.push(`==================`);
        if (d.name) parts.push(`Name: ${d.name}`);
        if (d.serialNumber) parts.push(`Serial Number: ${d.serialNumber}`);
        if (d.model) parts.push(`Model: ${d.model}`);
        if (d.manufacturer) parts.push(`Manufacturer: ${d.manufacturer}`);
        if (d.deviceTypeName) parts.push(`Device Type: ${d.deviceTypeName}`);
        if (d.category) parts.push(`Category: ${d.category}`);

        parts.push(``);
        parts.push(`Hardware Specifications:`);
        parts.push(`----------------------`);
        if (d.cpuName) parts.push(`Processor: ${d.cpuName}`);
        if (d.cpuSpeed) parts.push(`CPU Speed: ${d.cpuSpeed} MHz`);
        if (d.installedRam) {
            // RAM is in KB, convert to GB
            const ramGB = (d.installedRam / (1024 * 1024)).toFixed(2);
            parts.push(`Memory: ${ramGB} GB`);
        }

        if (d.videocard && Array.isArray(d.videocard) && d.videocard.length > 0) {
            parts.push(`Video Card(s):`);
            d.videocard.forEach((vc: any) => {
                let info = `  - ${vc.description}`;
                if (vc.ram) {
                    // Assuming VRAM is in Bytes or KB? 
                    // Example had 2097148. 2097148 / 1024 / 1024 = 2GB. So it is KB.
                    const vramGB = (vc.ram / (1024 * 1024)).toFixed(2);
                    info += ` (${vramGB} GB)`;
                }
                parts.push(info);
            });
        }

        if (d.physicalDrive && Array.isArray(d.physicalDrive) && d.physicalDrive.length > 0) {
            parts.push(`Storage:`);
            d.physicalDrive.forEach((dr: any) => {
                let info = `  - ${dr.model}`;
                if (dr.size) {
                    // Example 244191 = 238GB. So it is MB.
                    const sizeGB = (dr.size / 1024).toFixed(2);
                    info += ` (${sizeGB} GB)`;
                }
                if (dr.driveMediaType) info += ` [${dr.driveMediaType}]`;
                parts.push(info);
            });
        }

        if (d.biosVersion) parts.push(`BIOS Version: ${d.biosVersion}`);
        if (d.osName) parts.push(`Operating System: ${d.osName}`);
        if (d.osVersion) parts.push(`OS Version: ${d.osVersion}`);

        if (d.adGroups && Array.isArray(d.adGroups) && d.adGroups.length > 0) {
            parts.push(``);
            parts.push(`AD Groups:`);
            parts.push(`---------`);
            d.adGroups.forEach((g: string) => parts.push(`- ${g}`));
        }

        if (d.personName) {
            parts.push(``);
            parts.push(`User Assignment:`);
            parts.push(`---------------`);
            parts.push(`Assigned To: ${d.personName}`);
            if (d.accountName) parts.push(`Account: ${d.accountName}`);
        }

        parts.push(``);
        parts.push(`Location Information:`);
        parts.push(`--------------------`);
        if (d.branchName) parts.push(`Branch: ${d.branchName}`);
        if (d.siteName) parts.push(`Site: ${d.siteName}`);
        if (d.buildingName) parts.push(`Building: ${d.buildingName}`);
        if (d.floorName) parts.push(`Floor: ${d.floorName}`);
        if (d.officeName) parts.push(`Office: ${d.officeName}`);

        if (d.domain) {
            parts.push(``);
            parts.push(`Network Information:`);
            parts.push(`-------------------`);
            parts.push(`Domain: ${d.domain}`);
            if (d.lastLogonUser) parts.push(`Last Logon User: ${d.lastLogonUser}`);
            if (d.lastHeartbeat) parts.push(`Last Heartbeat: ${d.lastHeartbeat}`);
        }

        parts.push(``);
        parts.push(`Status Information:`);
        parts.push(`------------------`);
        if (d.active !== undefined) parts.push(`Active: ${d.active}`);
        if (d.isConnected !== undefined) parts.push(`Connected: ${d.isConnected}`);
        if (d.statusDisplay) parts.push(`Status: ${d.statusDisplay}`);
        if (d.purchaseDate) parts.push(`Purchase Date: ${d.purchaseDate}`);

        return parts.join('\n');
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
                let info = `- ${d.name}`;
                if (d.model) info += ` (${d.model})`;
                if (d.personName) info += `: Assigned to ${d.personName}`;
                if (d.branchName) info += ` @ ${d.branchName}`;
                if (d.statusDisplay) info += ` [${d.statusDisplay}]`;
                output += info + '\n';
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

            const parts = [];
            parts.push(`User Account Information:`);
            parts.push(`=======================`);
            if (user.accountName) parts.push(`Account Name: ${user.accountName}`);
            if (user.domain) parts.push(`Domain: ${user.domain}`);
            if (user.displayName) parts.push(`Display Name: ${user.displayName}`);
            if (user.emailAddress || user.email) parts.push(`Email: ${user.emailAddress || user.email}`);
            if (user.internetEmail !== undefined) parts.push(`Internet Email: ${user.internetEmail}`);
            if (user.employeeId) parts.push(`Employee ID: ${user.employeeId}`);

            if (user.extensionAttribute1) parts.push(`Extension Attribute 1: ${user.extensionAttribute1}`);
            if (user.homePostalAddress) parts.push(`Home Postal Address: ${user.homePostalAddress}`);


            if (user.department || user.title || user.office) {
                parts.push(``);
                parts.push(`Organizational Information:`);
                parts.push(`--------------------------`);
                if (user.department) parts.push(`Department: ${user.department}`);
                if (user.title) parts.push(`Title: ${user.title}`);
                if (user.office) parts.push(`Office: ${user.office}`);
            }

            parts.push(``);
            parts.push(`Account Status:`);
            parts.push(`--------------`);
            if (user.enabled !== undefined) parts.push(`Enabled: ${user.enabled}`);
            if (user.isAccountLockedOut !== undefined) parts.push(`Locked Out: ${user.isAccountLockedOut}`);
            if (user.accountLockoutTime) parts.push(`Lockout Time: ${user.accountLockoutTime}`);
            if (user.lastLogon) parts.push(`Last Logon: ${user.lastLogon}`);
            if (user.lastPasswordSet) parts.push(`Last Password Set: ${user.lastPasswordSet}`);
            if (user.badLogonCount !== undefined) parts.push(`Bad Logon Count: ${user.badLogonCount}`);

            if (user.memberOfDisplay && Array.isArray(user.memberOfDisplay) && user.memberOfDisplay.length > 0) {
                parts.push(``);
                parts.push(`Group Memberships:`);
                parts.push(`-----------------`);
                user.memberOfDisplay.forEach((g: string) => parts.push(`- ${g}`));
            }

            return parts.join('\n');
        } catch (err: any) {
            return `Error querying BRM User: ${err.message}`;
        }
    }
}
