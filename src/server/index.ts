import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { LiteLMClient } from './core/llm/liteLmClient';
import { Agent } from './core/agent/agent';
import { WebSearchTool } from './core/tools/implementations/webSearchTool';
import { BraveSearchTool } from './core/tools/implementations/braveSearchTool';
import { DateTimeTool } from './core/tools/implementations/dateTimeTool';
import { UrlContentTool } from './core/tools/implementations/urlContentTool';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "http://localhost:3000",
        methods: ["GET", "POST"]
    }
});

// Initialize Agent with defaults, will be updated by client
let liteLmUrl = process.env.LITELM_URL || 'http://localhost:4000';
let apiKey = process.env.LITE_API_KEY || 'sk-test';
let model = process.env.LITE_MODEL || 'gpt-3.5-turbo';
let embeddingModel = process.env.LITE_EMBED_MODEL || 'text-embedding-ada-002';

const llmClient = new LiteLMClient(liteLmUrl, apiKey, model, embeddingModel);
const agent = new Agent(llmClient);

// Initialize Integrations
import { RedmineClient } from './integrations/redmine';
import { AdClient } from './integrations/ad'; // AD Import

// Defaults or placeholders
const redmineClient = new RedmineClient(
    process.env.REDMINE_URL || '',
    process.env.REDMINE_API_KEY || '',
    process.env.REDMINE_USER || '',
    process.env.REDMINE_PROJECT || ''
);

const adClient = new AdClient(
    process.env.AD_BASE_DN || ''
);

// Initialize Vector Store
import { VectorStore } from './rag/store';
import { IngestUrlTool, ResetKnowledgeTool, QueryKnowledgeTool, IngestTextTool } from './core/tools/implementations/ragTools';
import { SearchRedmineTool, GetRedmineIssueTool, GetMyRedmineIssuesTool, GetProjectIssuesTool, UpdateRedmineTicketTool } from './core/tools/implementations/redmineTools';
import { GetAdUserTool, GetAdGroupTool, GetAdComputerTool, SearchAdTool } from './core/tools/implementations/adTools'; // AD Tools Import
import { GreylogClient } from './integrations/greylog';
import { SearchLogsTool } from './core/tools/implementations/greylogTools';
import { BrmClient } from './integrations/brm'; // BRM Import
import { GetBrmDeviceTool, SearchBrmDevicesTool, GetBrmUserTool } from './core/tools/implementations/brmTools'; // BRM Tools Import
import { PowerShellTool } from './core/tools/implementations/powershellTool';
import path from 'path';
import { PDFParse } from 'pdf-parse';

import mammoth from 'mammoth';

const greylogClient = new GreylogClient(process.env.GREYLOG_URL || 'https://usmgmt117.bethel.jw.org');
const brmClient = new BrmClient(process.env.BRM_URL || 'https://brm-qa.bethel.jw.org');

// Store data in a local 'data' folder for now
const dataDir = process.env.USER_DATA_PATH
    ? path.join(process.env.USER_DATA_PATH, 'data')
    : path.join(__dirname, '../../data');

console.log(`Vector Store Path: ${dataDir}`);
const vectorStore = new VectorStore(dataDir);

// Register Tools
const braveSearchTool = new BraveSearchTool(process.env.BRAVE_SEARCH_API_KEY || '');
agent.getRegistry().registerTool(new WebSearchTool());
agent.getRegistry().registerTool(braveSearchTool);
agent.getRegistry().registerTool(new DateTimeTool());
agent.getRegistry().registerTool(new UrlContentTool());
agent.getRegistry().registerTool(new IngestUrlTool(llmClient, vectorStore));
agent.getRegistry().registerTool(new IngestTextTool(llmClient, vectorStore));
agent.getRegistry().registerTool(new ResetKnowledgeTool(vectorStore));
agent.getRegistry().registerTool(new QueryKnowledgeTool(llmClient, vectorStore));
agent.getRegistry().registerTool(new SearchRedmineTool(redmineClient));
agent.getRegistry().registerTool(new GetRedmineIssueTool(redmineClient));
agent.getRegistry().registerTool(new GetMyRedmineIssuesTool(redmineClient));
agent.getRegistry().registerTool(new GetProjectIssuesTool(redmineClient));
agent.getRegistry().registerTool(new UpdateRedmineTicketTool(redmineClient));
agent.getRegistry().registerTool(new GetAdUserTool(adClient));
agent.getRegistry().registerTool(new GetAdGroupTool(adClient));
agent.getRegistry().registerTool(new GetAdComputerTool(adClient));
agent.getRegistry().registerTool(new SearchAdTool(adClient));
agent.getRegistry().registerTool(new SearchLogsTool(greylogClient));
agent.getRegistry().registerTool(new GetBrmDeviceTool(brmClient));
agent.getRegistry().registerTool(new SearchBrmDevicesTool(brmClient));
agent.getRegistry().registerTool(new GetBrmUserTool(brmClient));
agent.getRegistry().registerTool(new PowerShellTool());

io.on('connection', (socket) => {
    console.log('Client connected');

    socket.on('configure', (config) => {
        console.log('Received configuration:', config);

        // Update LLM Config
        if (config.url && config.model) {
            llmClient.updateConfig(
                config.url,
                config.apiKey || 'sk-test',
                config.model,
                config.embeddingModel || 'text-embedding-ada-002'
            );
        }

        // Update Redmine Config
        if (config.redmineUrl || config.redmineApiKey) {
            redmineClient.updateConfig(
                config.redmineUrl || '',
                config.redmineApiKey || '',
                config.redmineUsername || '',
                config.redmineProject || ''
            );
            console.log('Redmine configuration updated.');
        }

        // Update AD Config
        if (config.adUrl || config.adBaseDn) {
            adClient.updateConfig(
                config.adUrl || '',
                config.adBaseDn || ''
            );
            console.log('AD configuration updated.');
        }

        // Update Greylog Config
        if (config.greylogUrl) {
            greylogClient.updateConfig(
                config.greylogUrl
            );
            console.log('Greylog configuration updated.');
        }

        // Update BRM Config
        if (config.brmUrl) {
            brmClient.updateConfig(
                config.brmUrl
            );
            console.log('BRM configuration updated.');
        }

        // Update Brave Config
        if (config.braveApiKey !== undefined) {
            braveSearchTool.setApiKey(config.braveApiKey);
            console.log('Brave configuration updated.');
        }

        // Update Agent Customization
        if (config.systemPrompt !== undefined || config.disabledTools !== undefined) {
            agent.updateConfig(config.systemPrompt || null, config.disabledTools || []);
            console.log('Agent customization updated.');
        }

        console.log(`Agent reconfigured.`);
    });

    socket.on('ingest-url', async (data) => {
        const { url, urls, useAuthenticatedFetch, content, source } = data;
        console.log(`Manual ingestion requested. Auth: ${useAuthenticatedFetch} Content Provided: ${!!content}`);
        try {
            const ingestTool = new IngestUrlTool(llmClient, vectorStore);
            const result = await ingestTool.execute({ url, urls, useAuthenticatedFetch, content, source });
            socket.emit('notification', { type: 'success', message: result });
        } catch (error: any) {
            console.error('Manual ingestion failed:', error);
            socket.emit('notification', { type: 'error', message: `Ingestion failed: ${error.message}` });
        }
    });

    socket.on('ingest-file', async (data) => {
        const { name, content, type } = data;
        console.log(`File ingestion requested: ${name} (${type})`);

        try {
            let textToIngest = '';

            // Handle different file types
            if (type === 'application/pdf') {
                try {
                    const buffer = Buffer.from(content);
                    console.log(`Parsing PDF buffer of size: ${buffer.length}.`);
                    const parser = new PDFParse({ data: buffer });
                    const pdfData = await parser.getText();
                    if (!pdfData || !pdfData.text) {
                        console.warn('PDF parsing returned empty data.');
                    }
                    textToIngest = pdfData.text || '';
                } catch (pdfError: any) {
                    console.error('PDF Parse Error:', pdfError);
                    throw new Error(`Failed to parse PDF: ${pdfError.message}`);
                }
            } else if (type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
                const buffer = Buffer.from(content);
                const result = await mammoth.extractRawText({ buffer });
                textToIngest = result.value;
            } else if (type.startsWith('text/')) {
                // Determine encoding or assume UTF-8
                textToIngest = Buffer.from(content).toString('utf-8');
            } else {
                throw new Error(`Unsupported file type: ${type}`);
            }

            if (!textToIngest || textToIngest.trim().length === 0) {
                throw new Error("No text content could be extracted from the file.");
            }

            const ingestTool = new IngestTextTool(llmClient, vectorStore);
            const result = await ingestTool.execute({ text: textToIngest, title: name });

            socket.emit('notification', { type: 'success', message: `File '${name}' ingested: ${result}` });

        } catch (error: any) {
            console.error('File ingestion failed:', error);
            socket.emit('notification', { type: 'error', message: `File ingestion failed: ${error.message}` });
        }
    });

    socket.on('reset-knowledge', async () => {
        console.log('Manual knowledge reset requested.');
        try {
            const resetTool = new ResetKnowledgeTool(vectorStore);
            const result = await resetTool.execute({});
            socket.emit('notification', { type: 'success', message: result });
        } catch (error: any) {
            console.error('Manual reset failed:', error);
            socket.emit('notification', { type: 'error', message: `Reset failed: ${error.message}` });
        }
    });

    socket.on('new-chat', () => {
        console.log('New chat requested. Clearing history.');
        agent.clearHistory();
        io.emit('history', []); // Broadcast empty history to ALL clients
        socket.emit('notification', { type: 'success', message: 'New chat started.' });
    });

    // Send history on connection
    socket.emit('history', agent.getHistory());

    socket.on('message', async (data) => {
        const { text } = data;

        try {
            const response = await agent.processMessage(
                text,
                (token) => {
                    socket.emit('token', { text: token });
                },
                (history) => {
                    io.emit('history', history);
                }
            );
            // Final Broadcast history update (just in case)
            io.emit('history', agent.getHistory());

            if (response && response.includes('[APPROVAL_REQUIRED]')) {
                socket.emit('token', { text: response });
            }
        } catch (error: any) {
            console.error('Agent processing error:', error);
            socket.emit('error', error.message);
        }
    });

    socket.on('approve-tool', async (data) => {
        try {
            console.log("Received tool approval:", data);
            const response = await agent.approveToolCall(data.toolCallId);

            // Broadcast history update
            io.emit('history', agent.getHistory());

            if (response && response.includes('[APPROVAL_REQUIRED]')) {
                socket.emit('token', { text: response });
            } else {
                socket.emit('message', {
                    role: 'assistant',
                    content: response
                });
            }
        } catch (error: any) {
            console.error('Tool approval error:', error);
            socket.emit('error', 'Failed to approve tool');
        }
    });

    socket.on('reject-tool', async (data) => {
        try {
            console.log("Received tool rejection:", data);
            const response = await agent.rejectToolCall(data.toolCallId);

            // Broadcast history update (could be optimized to just send the delta)
            io.emit('history', agent.getHistory());

            if (response && response.includes('[APPROVAL_REQUIRED]')) {
                socket.emit('token', { text: response });
            } else {
                socket.emit('message', {
                    role: 'assistant',
                    content: response
                });
            }

        } catch (error: any) {
            console.error('Tool rejection error:', error);
            socket.emit('error', 'Failed to reject tool');
        }
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected');
    });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});