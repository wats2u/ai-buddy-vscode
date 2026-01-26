import { ITool } from '../../types';
import { LiteLMClient } from '../../llm/liteLmClient';
import { VectorStore } from '../../../rag/store';
import axios from 'axios';
import * as cheerio from 'cheerio';
import path from 'path';
import { PowerShellClient } from '../../../utils/powershell';

export class IngestUrlTool implements ITool {
    name = 'ingest_url';
    description = 'Downloads content from one or more URLs and saves it to the local knowledge base. Supports authenticated fetching.';
    parameters = {
        type: 'object',
        properties: {
            url: {
                type: 'string',
                description: 'Single URL or multiple URLs separated by newlines.'
            },
            urls: {
                type: 'array',
                items: { type: 'string' },
                description: 'List of URLs to ingest.'
            },
            useAuthenticatedFetch: {
                type: 'boolean',
                description: 'If true, uses system credentials (PowerShell) to fetch content.'
            }
        },
        required: ['url']
    };

    constructor(private llmClient: LiteLMClient, private store: VectorStore) { }

    private async fetchWithPowerShell(url: string): Promise<string> {
        const ps = new PowerShellClient();
        // Invoke-WebRequest is used to get the raw content (HTML)
        const script = `
            $ProgressPreference = 'SilentlyContinue'; 
            try {
                $response = Invoke-WebRequest -Uri "${url}" -Method Get -UseDefaultCredentials -UseBasicParsing
                return $response.Content
            } catch {
                Write-Error $_.Exception.Message
            }
        `;
        try {
            // executeCommand will try to JSON parse, but fall back to string if it fails (which HTML will)
            return await ps.executeCommand(script);
        } catch (error: any) {
            throw new Error(`PowerShell fetch failed: ${error.message || error}`);
        }
    }

    async execute(args: any): Promise<string> {
        try {
            // Direct Content Injection (Interactive Ingest)
            if (args.content && args.source) {
                console.log(`Ingesting pre-fetched content from: ${args.source}`);
                const { content, source } = args;

                // Chunking
                const chunkSize = 1000;
                const chunks: string[] = [];
                for (let i = 0; i < content.length; i += chunkSize) {
                    chunks.push(content.substring(i, i + chunkSize));
                }

                let addedCount = 0;
                for (const chunk of chunks) {
                    try {
                        const embedding = await this.llmClient.getEmbedding(chunk);
                        await this.store.addDocument(chunk, { source }, embedding);
                        addedCount++;
                    } catch (embError: any) {
                        console.error(`Failed to embed chunk for ${source}: ${embError.message}`);
                    }
                }
                return `Successfully ingested ${addedCount} chunks from ${source} (Interactive Mode).`;
            }

            let urlsToProcess: string[] = [];

            // Handle 'urls' array
            if (args.urls && Array.isArray(args.urls)) {
                urlsToProcess = [...args.urls];
            }

            // Handle 'url' string (backward comp + multiline support)
            if (args.url && typeof args.url === 'string') {
                const lines = args.url.split(/[\n,;]+/).map((u: string) => u.trim()).filter((u: string) => u.length > 0);
                urlsToProcess = [...urlsToProcess, ...lines];
            }

            // Deduplicate
            urlsToProcess = [...new Set(urlsToProcess)];

            if (urlsToProcess.length === 0) {
                return "No valid URLs provided.";
            }

            const useAuthenticatedFetch = args.useAuthenticatedFetch === true;
            console.log(`Ingesting ${urlsToProcess.length} URLs. Authenticated: ${useAuthenticatedFetch}`);

            const results: string[] = [];

            for (const url of urlsToProcess) {
                try {
                    console.log(`Processing URL: ${url}`);
                    let htmlData = '';

                    // 1. Fetch Content
                    if (useAuthenticatedFetch) {
                        htmlData = await this.fetchWithPowerShell(url);
                    } else {
                        const response = await axios.get(url, {
                            headers: { 'User-Agent': 'Mozilla/5.0' }
                        });
                        htmlData = response.data;
                    }

                    if (!htmlData) {
                        results.push(`[${url}] Failed: No content retrieved.`);
                        continue;
                    }

                    const $ = cheerio.load(htmlData);

                    // Clean up
                    $('script, style, noscript, nav, footer, header').remove();
                    let text = $('body').text().replace(/\s+/g, ' ').trim();

                    if (!text) {
                        results.push(`[${url}] Failed: No body text found.`);
                        continue;
                    }

                    // 2. Chunking (Simple)
                    const chunkSize = 1000; // chars
                    const chunks: string[] = [];
                    for (let i = 0; i < text.length; i += chunkSize) {
                        chunks.push(text.substring(i, i + chunkSize));
                    }

                    // 3. Embed and Save
                    let addedCount = 0;
                    for (const chunk of chunks) {
                        try {
                            const embedding = await this.llmClient.getEmbedding(chunk);
                            await this.store.addDocument(chunk, { source: url }, embedding);
                            addedCount++;
                        } catch (embError: any) {
                            console.error(`Failed to embed chunk for ${url}: ${embError.message}`);
                        }
                    }
                    results.push(`[${url}] Success: ${addedCount} chunks ingested.`);

                } catch (urlError: any) {
                    console.error(`Error processing ${url}:`, urlError);
                    results.push(`[${url}] Error: ${urlError.message}`);
                }
            }

            return results.join('\n');

        } catch (error: any) {
            console.error('Ingest Tool Failed:', error);
            return `Error ingesting URLs: ${error.message}`;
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
    description = 'Searches the local knowledge base for relevant information and orginization knowledge. This includes policies, procedures, and other internal documentation. It can help with acronyms, definitions, and unique internal terms.';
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
            const results = this.store.search(embedding, 5);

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

export class IngestTextTool implements ITool {
    name = 'ingest_text';
    description = 'Saves raw text to the local knowledge base for long term retrival by the agent.';
    parameters = {
        type: 'object',
        properties: {
            text: { type: 'string', description: 'The text content to save.' },
            title: { type: 'string', description: 'An optional title or source identifier for this text.' }
        },
        required: ['text']
    };

    constructor(private llmClient: LiteLMClient, private store: VectorStore) { }

    async execute(args: any): Promise<string> {
        try {
            const { text, title } = args;
            if (!text || text.trim().length === 0) return "Error: Text content is empty.";

            const source = title || 'manual_entry';

            // Chunking
            const chunkSize = 1000;
            const chunks: string[] = [];
            for (let i = 0; i < text.length; i += chunkSize) {
                chunks.push(text.substring(i, i + chunkSize));
            }

            let addedCount = 0;
            for (const chunk of chunks) {
                try {
                    const embedding = await this.llmClient.getEmbedding(chunk);
                    await this.store.addDocument(chunk, { source }, embedding);
                    addedCount++;
                } catch (embError: any) {
                    console.error(`Failed to embed text chunk: ${embError.message}`);
                }
            }

            return `Successfully ingested ${addedCount} chunks as '${source}'.`;
        } catch (error: any) {
            return `Error ingesting text: ${error.message}`;
        }
    }
}
