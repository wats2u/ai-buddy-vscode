import axios from 'axios';
import { NtlmClient } from 'axios-ntlm';
import * as https from 'https';

export class BrmClient {
    private client: any; // axios instance
    private baseUrl: string;

    constructor(baseUrl: string, username?: string, password?: string) {
        this.baseUrl = baseUrl.replace(/\/$/, '');
        this.client = axios.create({
            baseURL: this.baseUrl,
            httpsAgent: new https.Agent({ rejectUnauthorized: false }),
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });

        if (username && password) {
            // Apply NTLM
            // Extract domain if present (DOMAIN\User or User@Domain)
            let domain = '';
            let user = username;

            if (username.includes('\\')) {
                [domain, user] = username.split('\\');
            }

            this.client = NtlmClient(
                { username: user, password, domain },
                {
                    baseURL: this.baseUrl,
                    httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    }
                }
            );
        }
    }

    public updateConfig(url: string, username?: string, password?: string) {
        this.baseUrl = url.replace(/\/$/, '');

        if (username && password) {
            let domain = '';
            let user = username;
            if (username.includes('\\')) {
                [domain, user] = username.split('\\');
            }

            this.client = NtlmClient(
                { username: user, password, domain },
                {
                    baseURL: this.baseUrl,
                    httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    }
                }
            );
        } else {
            // Fallback to plain axios if creds cleared (though BRM requires Auth)
            this.client = axios.create({
                baseURL: this.baseUrl,
                httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            });
        }
    }

    public async getBranches(): Promise<any[]> {
        try {
            const response = await this.client.get('/core/settings/branches/list');
            return response.data;
        } catch (error: any) {
            console.error('BRM getBranches failed:', error.message);
            return [];
        }
    }

    public async getDeviceByName(deviceName: string, branchId: number = 103): Promise<any> {
        try {
            const response = await this.client.get(`/core/branches/${branchId}/devices/${deviceName}`);
            return response.data;
        } catch (error: any) {
            // Check status code for 404
            console.error(`BRM getDeviceByName(${deviceName}) failed:`, error.response?.status, error.message);
            return null;
        }
    }

    public async getDeviceBySerialNumber(serialNumber: string, branchId: number = 103): Promise<any> {
        try {
            const response = await this.client.get(`/core/branches/${branchId}/devices/serialnumber/${serialNumber}`);
            return response.data;
        } catch (error: any) {
            console.error(`BRM getDeviceBySerialNumber(${serialNumber}) failed:`, error.message);
            return null;
        }
    }

    public async getUserAccount(accountName: string, domain: string = 'bethel'): Promise<any> {
        try {
            const response = await this.client.get(`/core/accounts`, {
                params: {
                    domain,
                    accountName
                }
            });
            return response.data;
        } catch (error: any) {
            console.error(`BRM getUserAccount(${accountName}) failed:`, error.message);
            return null;
        }
    }

    public async searchDevices(filter: string, branchId: number = 103, activeOnly: boolean = true): Promise<any> {
        try {
            // NtlmClient might behave slightly differently with POST, verify signature
            // NtlmClient returns an axios instance, so api is same.

            const body = {
                filter,
                pageNumber: 1,
                rowCount: 25,
                sortOrder: 'Asc',
                sortColumn: 'Name',
                searchFilters: []
            };

            const response = await this.client.post(`/core/branches/${branchId}/devices/search`, body, {
                params: { activeOnly }
            });
            return response.data;
        } catch (error: any) {
            console.error(`BRM searchDevices(${filter}) failed:`, error.message);
            return { totalResults: 0, devices: [] };
        }
    }
}
