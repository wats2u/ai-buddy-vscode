import { ITool } from '../../types';
import { LiteLMClient } from '../../llm/liteLmClient';
import { VectorStore } from '../../../rag/store';
import axios from 'axios';
import * as cheerio from 'cheerio';
import path from 'path';

export class IngestUrlTool implements ITool {
    name = 'ingest_url';
    description = 'Downloads content from a URL, splits it into chunks, and saves it to the local knowledge base.';
    parameters = {
        type: 'object',
        properties: {
            url: {
                type: 'string',
                description: 'The URL to ingest.'
            }
        },
        required: ['url']
    };

    constructor(private llmClient: LiteLMClient, private store: VectorStore) { }

    async execute(args: any): Promise<string> {
        try {
            const { url } = args;
            console.log(`Ingesting URL: ${url}`);

            // 1. Fetch Content
            const response = await axios.get(url, {
                headers: { 'User-Agent': 'Mozilla/5.0' } // Basic User Agent
            });
            const $ = cheerio.load(response.data);

            // Clean up
            $('script, style, noscript, nav, footer, header').remove();
            let text = $('body').text().replace(/\s+/g, ' ').trim();

            if (!text) return "No content found.";

            // 2. Chunking (Simple)
            const chunkSize = 1000; // chars
            const chunks: string[] = [];
            for (let i = 0; i < text.length; i += chunkSize) {
                chunks.push(text.substring(i, i + chunkSize));
            }

            console.log(`Split into ${chunks.length} chunks.`);

            // 3. Embed and Save
            let addedCount = 0;
            for (const chunk of chunks) {
                try {
                    const embedding = await this.llmClient.getEmbedding(chunk);
                    await this.store.addDocument(chunk, { source: url }, embedding);
                    addedCount++;
                } catch (embError: any) {
                    console.error(`Failed to embed chunk: ${embError.message}`);
                    // Continue to next chunk
                }
            }

            return `Successfully ingested ${addedCount} chunks from ${url} into the knowledge base.`;

        } catch (error: any) {
            console.error('Ingest Failed:', error);
            return `Error ingesting URL: ${error.message}`;
        }
    }
}

export class ResetKnowledgeTool implements ITool {
    name = 'reset_knowledge';
    description = 'Clears all data from the local knowledge base. Use with caution.';
    parameters = { type: 'object', properties: {} };

    constructor(private store: VectorStore) { }

    async execute(args: any): Promise<string> {
        this.store.reset();
        return "Knowledge base has been reset.";
    }
}

export class QueryKnowledgeTool implements ITool {
    name = 'query_knowledge';
    description = 'Searches the local knowledge base for relevant information.';
    parameters = {
        type: 'object',
        properties: {
            query: { type: 'string', description: 'The question or topic to search for.' }
        },
        required: ['query']
    };

    constructor(private llmClient: LiteLMClient, private store: VectorStore) { }

    async execute(args: any): Promise<string> {
        try {
            const { query } = args;
            const embedding = await this.llmClient.getEmbedding(query);
            const results = this.store.search(embedding, 3);

            if (results.length === 0) {
                return "No relevant information found in the knowledge base.";
            }

            const context = results.map(r => `[Score: ${r.score.toFixed(2)}] ${r.doc.content}`).join('\n\n');
            return `Found relevant info:\n${context}`;

        } catch (error: any) {
            return `Query failed: ${error.message}`;
        }
    }
}
