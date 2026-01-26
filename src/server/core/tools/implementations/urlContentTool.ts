import { ITool } from '../../types';
import axios from 'axios';
import * as cheerio from 'cheerio';

export class UrlContentTool implements ITool {
    name = 'read_url';
    description = 'Fetches and reads the main text content from a given URL. Use this to read search results, articles, or other web content.';
    parameters = {
        type: 'object',
        properties: {
            url: {
                type: 'string',
                description: 'The URL to read content from.'
            }
        },
        required: ['url']
    };

    async execute(args: any): Promise<string> {
        try {
            console.log(`Reading URL: ${args.url}`);

            const response = await axios.get(args.url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                }
            });

            const $ = cheerio.load(response.data);

            // Remove script, style, and other non-content elements
            $('script').remove();
            $('style').remove();
            $('noscript').remove();
            $('iframe').remove();
            $('svg').remove();
            $('nav').remove();
            $('footer').remove();
            $('header').remove();

            // Extract text from body
            let text = $('body').text();

            // Clean up whitespace
            text = text.replace(/\s+/g, ' ').trim();

            // Limit content length to avoid overflowing context window (approx 2000 words / 10k chars)
            if (text.length > 10000) {
                text = text.substring(0, 10000) + '... [Content Truncated]';
            }

            if (!text) {
                return "No readable content found on the page.";
            }

            return `Content from ${args.url}:\n\n${text}`;

        } catch (error: any) {
            console.error('Read URL Failed:', error);
            return `Error reading URL: ${error.message}`;
        }
    }
}
