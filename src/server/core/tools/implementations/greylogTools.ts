import { ITool } from '../../types';
import { GreylogClient } from '../../../integrations/greylog';

export class SearchLogsTool implements ITool {
    name = 'search_logs';
    description = 'Search Greylog for events. Supports filtering by EventId, ReturnCode, Host, Message.';
    parameters = {
        type: 'object',
        properties: {
            eventId: { type: 'string', description: 'Event ID (e.g. 4624)' },
            returnCode: { type: 'string', description: 'Return Code (e.g. 0x0)' },
            host: { type: 'string', description: 'Hostname' },
            message: { type: 'string', description: 'Message content keywords' },
            days: { type: 'number', description: 'Number of days to search back (default 3)' }
        }
    };

    constructor(private client: GreylogClient) { }

    async execute(args: any): Promise<string> {
        // Construct query string for the client
        // The client expects a raw query string like "@eventid=... @host=..."

        let queryParts = [];
        if (args.eventId) queryParts.push(`@eventid=${args.eventId}`);
        if (args.returnCode) queryParts.push(`@returncode=${args.returnCode}`);
        if (args.host) queryParts.push(`@host=${args.host}`);
        if (args.message) queryParts.push(`@message=${args.message}`);

        if (queryParts.length === 0) {
            return "Error: At least one filter (eventId, returnCode, host, message) must be provided.";
        }

        const queryString = queryParts.join(' ');

        try {
            const results = await this.client.search(queryString, args.days || 3);
            if (results.length === 0) return "No logs found matching criteria.";

            // Format results
            return JSON.stringify(results.slice(0, 20), null, 2); // Limit to top 20
        } catch (err: any) {
            return `Error searching logs: ${err.message}`;
        }
    }
}
