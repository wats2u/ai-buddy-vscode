import { ITool } from '../../types';
import axios from 'axios';
import * as cheerio from 'cheerio';

export class WebSearchTool implements ITool {
    name = 'web_search';
    description = 'Performs a web search using DuckDuckGo to find information on the internet. Do not user for orginization information.';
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

    async execute(args: any): Promise<string> {
        try {
            console.log(`Executing Web Search (HTML Scraper) for: ${args.query}`);

            // Use html.duckduckgo.com which is lighter and easier to scrape
            const url = 'https://html.duckduckgo.com/html/';
            const response = await axios.post(url,
                `q=${encodeURIComponent(args.query)}`,
                {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                    }
                }
            );

            const $ = cheerio.load(response.data);
            const results: any[] = [];

            // DuckDuckGo HTML structure usually has results in .result
            $('.result').each((i, element) => {
                if (i >= 5) return false; // Limit to 5

                const titleElement = $(element).find('.result__a');
                const title = titleElement.text().trim();
                const link = titleElement.attr('href');
                const snippet = $(element).find('.result__snippet').text().trim();

                if (title && link) {
                    results.push({
                        title,
                        url: link,
                        description: snippet
                    });
                }
            });

            if (results.length === 0) {
                // Fallback debugging if selectors change
                console.log('No results parsed. Response sample:', response.data.substring(0, 200));
                return "No results found. The search engine structure might have changed.";
            }

            return results.map(r =>
                `Title: ${r.title}\nURL: ${r.url}\nDescription: ${r.description}`
            ).join('\n\n');

        } catch (error: any) {
            console.error('Web Search Failed:', error);
            return `Error executing web search: ${error.message}`;
        }
    }
}
