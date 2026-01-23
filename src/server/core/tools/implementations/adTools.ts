import { ITool } from '../../types';
import { AdClient } from '../../../integrations/ad';

export class GetAdUserTool implements ITool {
    name = 'get_ad_user';
    description = 'Get user details from Active Directory (email, department, groups).';
    parameters = {
        type: 'object',
        properties: {
            username: { type: 'string', description: 'sAMAccountName (e.g. jdoe)' }
        },
        required: ['username']
    };

    constructor(private adClient: AdClient) { }

    async execute(args: any): Promise<string> {
        try {
            if (!args.username) return "Error: Username is required.";

            const user = await this.adClient.getUser(args.username);

            if (typeof user === 'string') return user;

            if (!user) return `User '${args.username}' not found in Active Directory.`;

            let output = `User: ${user.cn}\n`;
            output += `Email: ${user.mail || 'N/A'}\n`;
            output += `Title: ${user.title || 'N/A'}\n`;
            output += `Department: ${user.department || 'N/A'}\n`;
            output += `Logon Name: ${user.sAMAccountName}\n`;

            if (user.memberOf) {
                output += `\nMember Of:\n`;
                const groups = Array.isArray(user.memberOf) ? user.memberOf : [user.memberOf];
                // Extract CN from DN for cleaner output
                groups.forEach((g: string) => {
                    const match = g.match(/CN=([^,]+)/);
                    if (match) output += `- ${match[1]}\n`;
                    else output += `- ${g}\n`;
                });
            }

            return output;
        } catch (err: any) {
            return `Error querying AD: ${err.message}`;
        }
    }
}

export class GetAdGroupTool implements ITool {
    name = 'get_ad_group';
    description = 'Get group members and details from Active Directory.';
    parameters = {
        type: 'object',
        properties: {
            groupName: { type: 'string', description: 'Common Name (CN) of the group' }
        },
        required: ['groupName']
    };

    constructor(private adClient: AdClient) { }

    async execute(args: any): Promise<string> {
        try {
            const group = await this.adClient.getGroup(args.groupName);
            if (typeof group === 'string') return group;

            if (!group) return `Group '${args.groupName}' not found.`;

            let output = `Group: ${group.cn}\n`;
            if (group.description) output += `Description: ${group.description}\n`;

            if (group.member) {
                const members = Array.isArray(group.member) ? group.member : [group.member];
                output += `\nMembers (${members.length}):\n`;
                members.forEach((m: string) => {
                    const match = m.match(/CN=([^,]+)/);
                    if (match) output += `- ${match[1]}\n`;
                    else output += `- ${m}\n`;
                });
            } else {
                output += `\nNo members found.\n`;
            }

            return output;
        } catch (err: any) {
            return `Error querying AD: ${err.message}`;
        }
    }
}

export class GetAdComputerTool implements ITool {
    name = 'get_ad_computer';
    description = 'Get computer object details from Active Directory.';
    parameters = {
        type: 'object',
        properties: {
            computerName: { type: 'string', description: 'Computer Name' }
        },
        required: ['computerName']
    };

    constructor(private adClient: AdClient) { }

    async execute(args: any): Promise<string> {
        try {
            const result = await this.adClient.getComputer(args.computerName);
            if (typeof result === 'string') return result;

            if (!result) return `Computer '${args.computerName}' not found.`;

            return `Computer: ${result.cn}\nOS: ${result.operatingSystem} ${result.operatingSystemVersion}\nDNS: ${result.dNSHostName}`;
        } catch (err: any) {
            return `Error querying AD: ${err.message}`;
        }
    }
}


export class SearchAdTool implements ITool {
    name = 'search_ad';
    description = 'Search Active Directory using an LDAP filter (debug mode: returns raw output).';
    parameters = {
        type: 'object',
        properties: {
            filter: { type: 'string', description: 'LDAP Filter (e.g. (objectClass=printer))' }
        },
        required: ['filter']
    };

    constructor(private adClient: AdClient) { }

    async execute(args: any): Promise<string> {
        try {
            if (!args.filter) return "Error: Filter is required.";

            const result = await this.adClient.searchAdObject(args.filter);
            if (typeof result === 'string') return result;

            if (!result) return "No objects found matching filter.";

            return JSON.stringify(result, null, 2);
        } catch (err: any) {
            return `Error searching AD: ${err.message}`;
        }
    }
}
