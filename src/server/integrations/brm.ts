import { PowerShellClient } from '../utils/powershell';

export class BrmClient {
    private ps: PowerShellClient;
    private baseUrl: string;

    constructor(baseUrl: string) {
        this.baseUrl = baseUrl.replace(/\/$/, '');
        this.ps = new PowerShellClient();
    }

    public updateConfig(url: string) {
        this.baseUrl = url.replace(/\/$/, '');
    }

    private getCommonScript(): string {
        // Ignore SSL errors in .NET for the session
        return `
            [System.Net.ServicePointManager]::ServerCertificateValidationCallback = {$true};
            $baseUrl = "${this.baseUrl}";
        `;
    }

    public async getBranches(): Promise<any[]> {
        const script = `
            ${this.getCommonScript()}
            Invoke-RestMethod -Uri "$baseUrl/core/settings/branches/list" -Method Get -UseDefaultCredentials
        `;
        try {
            return await this.ps.executeJsonCommand(script) || [];
        } catch (error: any) {
            console.error('BRM getBranches failed:', error.message);
            return [];
        }
    }

    public async getDeviceByName(deviceName: string, branchId: number = 103): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                Invoke-RestMethod -Uri "$baseUrl/core/branches/${branchId}/devices/${deviceName}" -Method Get -UseDefaultCredentials
            } catch {
                return $null
            }
        `;
        try {
            return await this.ps.executeJsonCommand(script);
        } catch (error: any) {
            console.error(`BRM getDeviceByName(${deviceName}) failed:`, error.message);
            return null;
        }
    }

    public async getDeviceBySerialNumber(serialNumber: string, branchId: number = 103): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                 Invoke-RestMethod -Uri "$baseUrl/core/branches/${branchId}/devices/serialnumber/${serialNumber}" -Method Get -UseDefaultCredentials
            } catch {
                return $null
            }
        `;
        try {
            return await this.ps.executeJsonCommand(script);
        } catch (error: any) {
            console.error(`BRM getDeviceBySerialNumber(${serialNumber}) failed:`, error.message);
            return null;
        }
    }

    public async getUserAccount(accountName: string, domain: string = 'bethel'): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                Invoke-RestMethod -Uri "$baseUrl/core/accounts?domain=${domain}&accountName=${accountName}" -Method Get -UseDefaultCredentials
            } catch {
                return $null
            }
        `;
        try {
            return await this.ps.executeJsonCommand(script);
        } catch (error: any) {
            console.error(`BRM getUserAccount(${accountName}) failed:`, error.message);
            return null;
        }
    }

    public async searchDevices(filter: string, branchId: number = 103, activeOnly: boolean = true): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            $body = @{
                filter = "${filter}"
                pageNumber = 1
                rowCount = 25
                sortOrder = "Asc"
                sortColumn = "Name"
                searchFilters = @()
            } | ConvertTo-Json

            try {
                Invoke-RestMethod -Uri "$baseUrl/core/branches/${branchId}/devices/search?activeOnly=$${activeOnly}" -Method Post -Body $body -ContentType "application/json" -UseDefaultCredentials
            } catch {
                return @{ totalResults = 0; devices = @() }
            }
        `;
        try {
            return await this.ps.executeJsonCommand(script);
        } catch (error: any) {
            console.error(`BRM searchDevices(${filter}) failed:`, error.message);
            return { totalResults: 0, devices: [] };
        }
    }
}
