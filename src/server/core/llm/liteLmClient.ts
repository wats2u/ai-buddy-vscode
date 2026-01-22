import axios from 'axios';
import { IMessage } from '../types';

export class LiteLMClient {
    private url: string;
    private apiKey: string;
    private model: string;

    constructor(url: string, apiKey: string, model: string) {
        this.url = url;
        this.apiKey = apiKey;
        this.model = model;
    }

    public updateConfig(url: string, apiKey: string, model: string) {
        this.url = url;
        this.apiKey = apiKey;
        this.model = model;
    }

    public async complete(messages: IMessage[], tools?: any[]): Promise<any> {
        try {
            // Remove trailing slash if present
            const baseUrl = this.url.endsWith('/') ? this.url.slice(0, -1) : this.url;
            const endpoint = `${baseUrl}/chat/completions`;

            console.log(`Sending request to: ${endpoint}`);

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
}
