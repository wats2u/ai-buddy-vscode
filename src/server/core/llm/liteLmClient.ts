import axios from 'axios';
import { IMessage } from '../types';

export class LiteLMClient {
    private url: string;
    private apiKey: string;
    private model: string;
    private embeddingModel: string;

    constructor(url: string, apiKey: string, model: string, embeddingModel: string = 'text-embedding-ada-002') {
        this.url = url;
        this.apiKey = apiKey;
        this.model = model;
        this.embeddingModel = embeddingModel;
    }

    public updateConfig(url: string, apiKey: string, model: string, embeddingModel: string) {
        this.url = url;
        this.apiKey = apiKey;
        this.model = model;
        this.embeddingModel = embeddingModel || 'text-embedding-ada-002';
    }

    public async complete(messages: IMessage[], tools?: any[], onChunk?: (token: string) => void): Promise<any> {
        try {
            // Remove trailing slash if present
            const baseUrl = this.url.endsWith('/') ? this.url.slice(0, -1) : this.url;
            const endpoint = `${baseUrl}/chat/completions`;

            console.log(`Sending request to: ${endpoint} (Model: ${this.model}, Stream: ${!!onChunk})`);

            const payload: any = {
                model: this.model,
                messages: messages,
                temperature: 0.7,
                stream: !!onChunk
            };

            if (tools && tools.length > 0) {
                payload.tools = tools;
                payload.tool_choice = "auto";
                // If tools are present, we might want to disable streaming or handle tool streams carefully.
                // For simplicity, if tools are forced, we might disable streaming or handle it.
                // But OpenAI supports streaming tool calls. Let's assume we proceed with streaming if requested.
            }

            const response = await axios.post(
                endpoint,
                payload,
                {
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.apiKey}`
                    },
                    responseType: onChunk ? 'stream' : 'json'
                }
            );

            if (onChunk) {
                // Handle Streaming Response
                return new Promise((resolve, reject) => {
                    let fullContent = '';
                    let toolCalls: any[] = [];
                    let currentToolCall: any = null;

                    const stream = response.data;

                    stream.on('data', (chunk: Buffer) => {
                        const lines = chunk.toString().split('\n');
                        for (const line of lines) {
                            if (line.trim() === '') continue;
                            if (line.trim() === 'data: [DONE]') continue;
                            if (!line.startsWith('data: ')) continue;

                            const jsonStr = line.replace('data: ', '');
                            try {
                                const data = JSON.parse(jsonStr);
                                const choice = data.choices[0];

                                if (choice.delta) {
                                    // Handle Content
                                    if (choice.delta.content) {
                                        const token = choice.delta.content;
                                        fullContent += token;
                                        onChunk(token);
                                    }

                                    // Handle Reasoning Content (DeepSeek style)
                                    // Some models send this as a separate field.
                                    // We stream it as if it were content so the user sees it.
                                    // ideally we might want to wrap it in <think> if the model doesn't, 
                                    // but let's first ensure we are receiving it.
                                    if ((choice.delta as any).reasoning_content) {
                                        const token = (choice.delta as any).reasoning_content;
                                        fullContent += token;
                                        // We might want to wrap this in <think> tags if they are missing
                                        // But for now, just stream it.
                                        onChunk(token);
                                    }

                                    // Handle Tool Calls (Accumulate them)
                                    if (choice.delta.tool_calls) {
                                        for (const tc of choice.delta.tool_calls) {
                                            if (tc.index !== undefined) {
                                                if (!toolCalls[tc.index]) {
                                                    toolCalls[tc.index] = {
                                                        id: tc.id || '',
                                                        type: 'function',
                                                        function: { name: '', arguments: '' }
                                                    };
                                                }
                                                const current = toolCalls[tc.index];
                                                if (tc.id) current.id = tc.id;
                                                if (tc.function) {
                                                    if (tc.function.name) current.function.name += tc.function.name;
                                                    if (tc.function.arguments) current.function.arguments += tc.function.arguments;
                                                }
                                            }
                                        }
                                    }
                                }
                            } catch (e) {
                                console.error('Error parsing stream chunk:', e);
                            }
                        }
                    });

                    stream.on('end', () => {
                        const message: any = {
                            role: 'assistant',
                            content: fullContent || null
                        };
                        if (toolCalls.length > 0) {
                            message.tool_calls = toolCalls;
                        }
                        resolve(message);
                    });

                    stream.on('error', (err: any) => {
                        reject(err);
                    });
                });

            } else {
                // Handle Normal JSON Response
                if (response.data && response.data.choices && response.data.choices.length > 0) {
                    return response.data.choices[0].message;
                } else {
                    const dataStr = JSON.stringify(response.data).substring(0, 200);
                    console.error('Invalid Response Data:', response.data);
                    throw new Error(`Invalid response format from LiteLM. Received: ${dataStr}...`);
                }
            }
        } catch (error: any) {
            console.error('LiteLM Request Failed:', error);
            if (error.response) {
                // If stream request failed, response might be a stream we need to read or just text
                // Check if it's a stream that emitted data? Usually error response is JSON even if requested stream
                const errorData = JSON.stringify(error.response.data).substring(0, 200);
                throw new Error(`LiteLM Request Failed: ${error.response.status} - ${errorData}`);
            }
            throw new Error(`LiteLM Request Failed: ${error.message}`);
        }
    }

    public async getEmbedding(text: string): Promise<number[]> {
        try {
            // Remove trailing slash if present
            const baseUrl = this.url.endsWith('/') ? this.url.slice(0, -1) : this.url;
            const endpoint = `${baseUrl}/embeddings`;

            console.log(`Getting embedding from: ${endpoint} (Model: ${this.embeddingModel})`);

            const response = await axios.post(
                endpoint,
                {
                    model: this.embeddingModel,
                    input: text
                },
                {
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.apiKey}`
                    }
                }
            );

            if (response.data && response.data.data && response.data.data.length > 0) {
                return response.data.data[0].embedding;
            } else {
                throw new Error('Invalid embedding response format');
            }

        } catch (error: any) {
            console.error('Embedding Request Failed:', error);
            if (error.response) {
                throw new Error(`Embedding Failed: ${error.response.status} - ${JSON.stringify(error.response.data)}`);
            }
            throw new Error(`Embedding Failed: ${error.message}`);
        }
    }
}
