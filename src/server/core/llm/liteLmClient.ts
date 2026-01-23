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

    public async complete(messages: IMessage[], tools?: any[]): Promise<any> {
        try {
            // Remove trailing slash if present
            const baseUrl = this.url.endsWith('/') ? this.url.slice(0, -1) : this.url;
            const endpoint = `${baseUrl}/chat/completions`;

            console.log(`Sending request to: ${endpoint} (Model: ${this.model})`);

            const payload: any = {
                model: this.model,
                messages: messages,
                temperature: 0.7
            };

            if (tools && tools.length > 0) {
                payload.tools = tools;
                payload.tool_choice = "auto";
            }

            const response = await axios.post(
                endpoint,
                payload,
                {
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.apiKey}`
                    }
                }
            );

            if (response.data && response.data.choices && response.data.choices.length > 0) {
                return response.data.choices[0].message;
            } else {
                const dataStr = JSON.stringify(response.data).substring(0, 200);
                console.error('Invalid Response Data:', response.data);
                throw new Error(`Invalid response format from LiteLM. Received: ${dataStr}...`);
            }
        } catch (error: any) {
            console.error('LiteLM Request Failed:', error);
            if (error.response) {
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
