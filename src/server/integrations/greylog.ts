import * as path from 'path';
import * as cheerio from 'cheerio';
import { PowerShellClient } from '../utils/powershell';

export class GreylogClient {
    private ps: PowerShellClient;
    private baseUrl: string;

    constructor(baseUrl: string) {
        this.baseUrl = baseUrl.replace(/\/$/, '');
        this.ps = new PowerShellClient();
    }

    public updateConfig(url: string) {
        this.baseUrl = url.replace(/\/$/, '');
    }

    public async search(filters: { eventId?: string, returnCode?: string, host?: string, message?: string } = {}, days: number = 3): Promise<any> {
        // Calculate dates in TS (avoid PS locale/CLM issues)
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(endDate.getDate() - days);

        const formatDate = (date: Date) => {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };
        const startStr = formatDate(startDate);
        const endStr = formatDate(endDate);

        // Path to script
        const scriptPath = path.join(__dirname, '../scripts/greylog_search.ps1');

        // Construct command to run the script file
        let command = `& "${scriptPath}" -BaseUrl "${this.baseUrl}" -StartDate "${startStr}" -EndDate "${endStr}"`;

        if (filters.eventId) command += ` -EventId "${filters.eventId}"`;
        if (filters.returnCode) command += ` -ReturnCode "${filters.returnCode}"`;
        if (filters.host) command += ` -HostName "${filters.host}"`;
        if (filters.message) command += ` -Message "${filters.message}"`;

        try {
            // executeJsonCommand wraps in & { ... } | ConvertTo-Json
            const results = await this.ps.executeJsonCommand(command);

            if (!results) return "No logs found matching criteria (or script error).";

            return results;
        } catch (error: any) {
            console.error('[Greylog] Search failed:', error.message);
            return `Error: ${error.message}`;
        }
    }

    private parseHtmlTable(html: string): any[] {
        const $ = cheerio.load(html);
        const results: any[] = [];

        // Try to find the results table. 
        // 1. Look for .tbl (legacy)
        // 2. Look for any table with rows
        let table = $('table.tbl');
        if (table.length === 0) {
            table = $('table');
        }

        if (table.length === 0) return [];

        // Headers
        const headers: string[] = [];
        let ths = table.find('th');

        // If no THs, try first TR
        if (ths.length === 0) {
            const firstRow = table.find('tr').first();
            ths = firstRow.find('td');
        }

        ths.each((i, el) => {
            let text = $(el).text().trim();
            // Clean up text
            text = text.replace(/[^a-zA-Z0-9_]/g, '');
            if (!text) text = `Column${i + 1}`;
            headers.push(text);
        });

        // Rows - start after header row if we used first row as header
        let rows = table.find('tr');
        if (table.find('th').length === 0) {
            rows = rows.slice(1);
        } else {
            rows = rows.not(':has(th)');
        }

        rows.each((i, el) => {
            const tds = $(el).find('td');
            if (tds.length > 0) {
                const rowObj: any = {};
                tds.each((j, td) => {
                    const header = headers[j] || `Column${j + 1}`;
                    const val = $(td).text().trim();
                    rowObj[header] = val;
                });
                results.push(rowObj);
            }
        });

        return results;
    }
}
