import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { LiteLMClient } from './core/llm/liteLmClient';
import { Agent } from './core/agent/agent';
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
import { AdClient } from './integrations/ad'; // AD Import

// Defaults or placeholders
const redmineClient = new RedmineClient(
    process.env.REDMINE_URL || '',
    process.env.REDMINE_API_KEY || '',
    process.env.REDMINE_USER || '',
    process.env.REDMINE_PROJECT || ''
);

const adClient = new AdClient(
    process.env.AD_URL || '',
    process.env.AD_BASE_DN || '',
    process.env.AD_USER || '',
    process.env.AD_PASS || ''
);

// Initialize Vector Store
import { VectorStore } from './rag/store';
import { IngestUrlTool, ResetKnowledgeTool, QueryKnowledgeTool } from './core/tools/implementations/ragTools';
import { SearchRedmineTool, GetRedmineIssueTool, GetMyRedmineIssuesTool } from './core/tools/implementations/redmineTools';
import { GetAdUserTool, GetAdGroupTool, GetAdComputerTool } from './core/tools/implementations/adTools'; // AD Tools Import
import { GreylogClient } from './integrations/greylog';
import { SearchLogsTool } from './core/tools/implementations/greylogTools';
import { BrmClient } from './integrations/brm'; // BRM Import
import { GetBrmDeviceTool, SearchBrmDevicesTool, GetBrmUserTool } from './core/tools/implementations/brmTools'; // BRM Tools Import
import path from 'path';

const greylogClient = new GreylogClient(process.env.GREYLOG_URL || 'https://usmgmt117.bethel.jw.org');
const brmClient = new BrmClient(process.env.BRM_URL || 'https://brm-qa.bethel.jw.org');

// Store data in a local 'data' folder for now
const dataDir = process.env.USER_DATA_PATH
    ? path.join(process.env.USER_DATA_PATH, 'data')
    : path.join(__dirname, '../../data');

console.log(`Vector Store Path: ${dataDir}`);
const vectorStore = new VectorStore(dataDir);

// Register Tools
agent.getRegistry().registerTool(new WebSearchTool());
agent.getRegistry().registerTool(new UrlContentTool());
agent.getRegistry().registerTool(new IngestUrlTool(llmClient, vectorStore));
agent.getRegistry().registerTool(new ResetKnowledgeTool(vectorStore));
agent.getRegistry().registerTool(new QueryKnowledgeTool(llmClient, vectorStore));
agent.getRegistry().registerTool(new SearchRedmineTool(redmineClient));
agent.getRegistry().registerTool(new GetRedmineIssueTool(redmineClient));
agent.getRegistry().registerTool(new GetMyRedmineIssuesTool(redmineClient));
agent.getRegistry().registerTool(new GetAdUserTool(adClient));
agent.getRegistry().registerTool(new GetAdGroupTool(adClient));
agent.getRegistry().registerTool(new GetAdComputerTool(adClient));
agent.getRegistry().registerTool(new SearchLogsTool(greylogClient));
agent.getRegistry().registerTool(new GetBrmDeviceTool(brmClient));
agent.getRegistry().registerTool(new SearchBrmDevicesTool(brmClient));
agent.getRegistry().registerTool(new GetBrmUserTool(brmClient));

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
                config.adBaseDn || '',
                config.adUsername || '',
                config.adPassword || ''
            );
            console.log('AD configuration updated.');
        }

        // Update Greylog Config
        if (config.greylogUrl) {
            greylogClient.updateConfig(
                config.greylogUrl,
                config.greylogUsername || undefined,
                config.greylogPassword || undefined
            );
            console.log('Greylog configuration updated.');
        }

        // Update BRM Config
        if (config.brmUrl) {
            brmClient.updateConfig(
                config.brmUrl,
                config.brmUsername || undefined,
                config.brmPassword || undefined
            );
            console.log('BRM configuration updated.');
        }

        // Update Agent Customization
        if (config.systemPrompt !== undefined || config.disabledTools !== undefined) {
            agent.updateConfig(config.systemPrompt || null, config.disabledTools || []);
            console.log('Agent customization updated.');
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
        io.emit('history', []); // Broadcast empty history to ALL clients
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
