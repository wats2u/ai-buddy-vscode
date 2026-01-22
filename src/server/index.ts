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

const llmClient = new LiteLMClient(liteLmUrl, apiKey, model);
const agent = new Agent(llmClient);

// Register Tools
agent.getRegistry().registerTool(new MockTool());
agent.getRegistry().registerTool(new WebSearchTool());
agent.getRegistry().registerTool(new UrlContentTool());

io.on('connection', (socket) => {
    console.log('Client connected');

    socket.on('configure', (config) => {
        console.log('Received configuration:', config);
        if (config.url && config.model) {
            llmClient.updateConfig(config.url, config.apiKey || 'sk-test', config.model);
            console.log(`Agent reconfigured for ${config.model} at ${config.url}`);
        }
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
