import { ITool } from '../../types';
import { GreylogClient } from '../../../integrations/greylog';

export class SearchLogsTool implements ITool {
    name = 'search_logs';
    description = 'Search Greylog for events. Supports filtering by EventId, ReturnCode, Host, Message.';
    parameters = {
        type: 'object',
        properties: {
            eventId: { type: 'string', description: 'Event ID (e.g. 4624) (optional)' },
            returnCode: { type: 'string', description: 'Event Log Return Code description (eg. success, failed, warning, critical) (optional)' },
            host: { type: 'string', description: 'Hostname of the computer generating the log. Can be a client or server. (optional)' },
            message: { type: 'string', description: 'Message content keywords. Can search for user names, computer names, or other keywords. (optional)' },
            days: { type: 'number', description: 'Number of days to search back (default 3)' }
        }
    };

    constructor(private client: GreylogClient) { }

    async execute(args: any): Promise<string> {
        try {
            const filters = {
                eventId: args.eventId,
                returnCode: args.returnCode,
                host: args.host,
                message: args.message
            };

            const results = await this.client.search(filters, args.days || 3);

            if (typeof results === 'string') return results;

            if (results.length === 0) return "No logs found matching criteria.";

            // Format results
            return JSON.stringify(results.slice(0, 20), null, 2); // Limit to top 20
        } catch (err: any) {
            return `Error searching logs: ${err.message}`;
        }
    }
}
