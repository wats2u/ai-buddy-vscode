import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { LiteLMClient } from './core/llm/liteLmClient';
import { Agent } from './core/agent/agent';
import { MockTool } from './core/tools/implementations/mockTool';
import { WebSearchTool } from './core/tools/implementations/webSearchTool';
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
// Defaults or placeholders
const redmineClient = new RedmineClient(
    process.env.REDMINE_URL || '',
    process.env.REDMINE_API_KEY || '',
    process.env.REDMINE_USER || '',
    process.env.REDMINE_PROJECT || ''
);

// Initialize Vector Store
import { VectorStore } from './rag/store';
import { IngestUrlTool, ResetKnowledgeTool, QueryKnowledgeTool } from './core/tools/implementations/ragTools';
import { SearchRedmineTool, GetRedmineIssueTool, GetMyRedmineIssuesTool } from './core/tools/implementations/redmineTools';
import path from 'path';

// Store data in a local 'data' folder for now
const vectorStore = new VectorStore(path.join(__dirname, '../../data'));

// Register Tools
agent.getRegistry().registerTool(new MockTool());
agent.getRegistry().registerTool(new WebSearchTool());
agent.getRegistry().registerTool(new UrlContentTool());
agent.getRegistry().registerTool(new IngestUrlTool(llmClient, vectorStore));
agent.getRegistry().registerTool(new ResetKnowledgeTool(vectorStore));
agent.getRegistry().registerTool(new QueryKnowledgeTool(llmClient, vectorStore));
agent.getRegistry().registerTool(new SearchRedmineTool(redmineClient));
agent.getRegistry().registerTool(new GetRedmineIssueTool(redmineClient));
agent.getRegistry().registerTool(new GetMyRedmineIssuesTool(redmineClient));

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

        console.log(`Agent reconfigured.`);
    });

    socket.on('ingest-url', async (data) => {
        const { url } = data;
        console.log(`Manual ingestion requested for: ${url}`);
        try {
            const ingestTool = new IngestUrlTool(llmClient, vectorStore);
            const result = await ingestTool.execute({ url });
            socket.emit('notification', { type: 'success', message: result });
        } catch (error: any) {
            console.error('Manual ingestion failed:', error);
            socket.emit('notification', { type: 'error', message: `Ingestion failed: ${error.message}` });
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
        socket.emit('history', []); // Broadcast empty history
        socket.emit('notification', { type: 'success', message: 'New chat started.' });
    });

    // Send history on connection
    socket.emit('history', agent.getHistory());

    socket.on('message', async (data) => {
        const { text } = data;

        try {
            const response = await agent.processMessage(text);
            // Broadcast history update (could be optimized to just send the delta)
            io.emit('history', agent.getHistory());
        } catch (error: any) {
            console.error('Agent processing error:', error);
            socket.emit('error', error.message);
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
