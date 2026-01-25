import axios, { AxiosInstance } from 'axios';

export class RedmineClient {
    private client: AxiosInstance;
    private projectId: string;
    private username: string;

    constructor(baseUrl: string, apiKey: string, username: string, projectId: string) {
        this.projectId = projectId;
        this.username = username;

        // Ensure base URL doesn't have a trailing slash
        const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;

        this.client = axios.create({
            baseURL: cleanBaseUrl,
            headers: {
                'Content-Type': 'application/json',
                'X-Redmine-API-Key': apiKey,
                'X-Redmine-Username': username,
                'User-Agent': 'redmine-cli' // Matching the PS script
            }
        });
    }

    public updateConfig(baseUrl: string, apiKey: string, username: string, projectId: string) {
        const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
        this.projectId = projectId;
        this.username = username;

        this.client.defaults.baseURL = cleanBaseUrl;
        this.client.defaults.headers['X-Redmine-API-Key'] = apiKey;
        this.client.defaults.headers['X-Redmine-Username'] = username;
    }

    public async getIssues(limit: number = 20): Promise<{ issues: any[], total_count: number }> {
        try {
            const url = `/projects/${this.projectId}/issues.json?limit=${limit}&status_id=open&sort=updated_on:desc`;
            const response = await this.client.get(url);
            return {
                issues: response.data.issues || [],
                total_count: response.data.total_count || 0
            };
        } catch (error: any) {
            console.error('Redmine getIssues failed:', error.message);
            return {
                issues: [],
                total_count: 0
            };
        }
    }

    public async searchIssues(query: string, limit: number = 5): Promise<any[]> {
        try {
            const encodedQuery = encodeURIComponent(query);
            // using global search endpoint or project specific? PS used project specific
            const url = `/projects/${this.projectId}/search.json?q=${encodedQuery}&limit=${limit}`;
            const response = await this.client.get(url);
            return response.data.results || [];
        } catch (error: any) {
            console.error('Redmine searchIssues failed:', error.message);
            return [];
        }
    }

    public async getIssue(issueId: number): Promise<any> {
        try {
            const url = `/issues/${issueId}.json?include=journals`;
            const response = await this.client.get(url);
            return response.data.issue;
        } catch (error: any) {
            console.error(`Redmine getIssue(${issueId}) failed:`, error.message);
            if (error.response && error.response.status === 404) return null;
            throw new Error(`Failed to fetch issue #${issueId}: ${error.message}`);
        }
    }

    public async getMyIssues(limit: number = 20): Promise<any[]> {
        try {
            const url = `/issues.json?assigned_to_id=me&limit=${limit}&status_id=open&sort=updated_on:desc`;
            const response = await this.client.get(url);
            return response.data.issues || [];
        } catch (error: any) {
            console.error('Redmine getMyIssues failed:', error.message);
            return [];
        }
    }

    public async updateIssue(issueId: number, issue: any): Promise<boolean> {
        try {
            const url = `/issues/${issueId}.json`;
            await this.client.put(url, { issue });
            return true;
        } catch (error: any) {
            console.error(`Redmine updateIssue(${issueId}) failed:`, error.message);
            throw new Error(`Failed to update issue #${issueId}: ${error.message}`);
        }
    }
}
