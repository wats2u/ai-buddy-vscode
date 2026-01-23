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

        const formatDate = (date: Date) => date.toISOString().split('T')[0];
        const startStr = formatDate(startDate);
        const endStr = formatDate(endDate);

        // Build Query in TS
        const queryParts: string[] = [];
        if (filters.eventId) queryParts.push(`@eventid=${filters.eventId}`);
        if (filters.returnCode) queryParts.push(`@returncode=${filters.returnCode}`);
        if (filters.host) queryParts.push(`@host=${filters.host}`);
        if (filters.message) queryParts.push(`@message=${filters.message}`);

        let query = queryParts.join(" ");
        if (!query) query = "*";

        // Encode in TS
        const encodedQuery = encodeURIComponent(query);

        // Construct full URL in TS to be safe
        const searchUrl = `${this.baseUrl}/search/?txtsearch=${encodedQuery}&mystartdate=${startStr}&myenddate=${endStr}`;

        const script = `
            $searchUrl = "${searchUrl}";
            
            # 1. Init Session
            try {
                Invoke-WebRequest -Uri "${this.baseUrl}/search/" -SessionVariable "sess" -UseDefaultCredentials | Out-Null;
            } catch {
                # Ignore initial 401/403
            }

            # 2. Visit Search Page and Return Content
            try {
                $response = Invoke-WebRequest -Uri $searchUrl -WebSession $sess -UseDefaultCredentials;
                return $response.Content;
            } catch {
                return "Error accessing Search Page. URL: $searchUrl. Error: $_"
            }
        `;

        try {
            let html = await this.ps.executeCommand(script);
            if (!html || typeof html !== 'string') return [];

            // Clean up PowerShell CLIXML/serialization artifacts
            html = html.replace(/_x000D__x000A_/g, '')
                .replace(/_x000D_/g, '')
                .replace(/_x000A_/g, '');

            if (html.includes("No Records Found")) return "No Records Found in Greylog response.";

            // Return raw HTML for debugging
            return html;
        } catch (error: any) {
            console.error('[Greylog] Search failed:', error.message);
            return [];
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
