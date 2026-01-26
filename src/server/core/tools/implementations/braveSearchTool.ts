import { ITool } from '../../types';
import axios from 'axios';

export class BraveSearchTool implements ITool {
    name = 'brave_web_search';
    description = 'Performs a web search using Brave Search API. Do not use for orginization information.';
    parameters = {
        type: 'object',
        properties: {
            query: {
                type: 'string',
                description: 'The search query to execute.'
            }
        },
        required: ['query']
    };

    private apiKey: string;

    constructor(apiKey: string) {
        this.apiKey = apiKey;
    }

    public setApiKey(apiKey: string) {
        this.apiKey = apiKey;
    }

    async execute(args: any): Promise<string> {
        if (!this.apiKey) {
            return "Error: Brave Search API key is not configured. Please add it in the settings.";
        }

        try {
            console.log(`Executing Brave Web Search for: ${args.query}`);

            const url = 'https://api.search.brave.com/res/v1/web/search';

            // Rate limit delay: 1.2 seconds
            await new Promise(resolve => setTimeout(resolve, 1200));

            const response = await axios.get(url, {
                params: {
                    q: args.query,
                    count: 5 // Limit results
                },
                headers: {
                    'Accept': 'application/json',
                    'Accept-Encoding': 'gzip',
                    'X-Subscription-Token': this.apiKey
                }
            });

            const results = response.data.web?.results || [];

            if (results.length === 0) {
                return "No results found.";
            }

            return results.map((r: any) =>
                `Title: ${r.title}\nURL: ${r.url}\nDescription: ${r.description}`
            ).join('\n\n');

        } catch (error: any) {
            console.error('Brave Search Failed:', error);
            // Handle common errors
            if (error.response?.status === 401) {
                return "Error: Invalid Brave Search API Key.";
            }
            if (error.response?.status === 429) {
                return "Error: Brave Search Rate Limit Exceeded.";
            }

            return `Error executing brave search: ${error.message}`;
        }
    }
}
