import { ITool } from '../../types';
import { GreylogClient } from '../../../integrations/greylog';

export class SearchLogsTool implements ITool {
    name = 'search_logs';
    description = 'Search Greylog for events. Supports filtering by EventId, ReturnCode, Host, Message. Use the pipeline operator | to chain multiple filters.';
    parameters = {
        type: 'object',
        properties: {
            eventId: { type: 'string', description: 'Event ID (e.g. 4624) (optional)' },
            returnCode: { type: 'string', description: 'Event Log Return Code description (eg. success, fail, error, warning, critical) (optional)' },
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

            if (!Array.isArray(results) || results.length === 0) {
                return "Search successful. No logs found which match the criteria.";
            }

            // Format results into a table
            let output = `Search successful. Found ${results.length} results.\n\n`;

            // Define columns based on the script output
            const headers = ['datetime', 'host', 'program', 'log', 'eventid', 'source', 'username', 'returncode', 'message'];

            // Create Markdown table header
            output += `| ${headers.map(h => h.toUpperCase()).join(' | ')} |\n`;
            output += `| ${headers.map(() => '---').join(' | ')} |\n`;

            // Add rows
            results.slice(0, 20).forEach((row: any) => {
                const rowStr = headers.map(header => {
                    let val = row[header] || '';
                    // content replacement to avoid breaking markdown table
                    val = String(val).replace(/\n/g, ' ').replace(/\|/g, '\\|');
                    // Truncate long log messages
                    if (header === 'message' && val.length > 500) {
                        val = val.substring(0, 497) + '...';
                    }
                    return val;
                }).join(' | ');
                output += `| ${rowStr} |\n`;
            });

            if (results.length > 20) {
                output += `\n... ${results.length - 20} more results not shown. Please refine your search if needed.`;
            }

            return output;
        } catch (err: any) {
            return `Error searching logs: ${err.message}`;
        }
    }
}
