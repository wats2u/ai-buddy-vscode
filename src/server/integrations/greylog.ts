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

    public async search(filters: { eventId?: string, returnCode?: string, host?: string, message?: string } = {}, days: number = 3): Promise<any[]> {
        const script = `
            [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12;
            [System.Net.ServicePointManager]::ServerCertificateValidationCallback = {$true};
            $baseUrl = "${this.baseUrl}";
            $days = ${days};
            
            # Build Query
            $queryParts = @()
            ${filters.eventId ? `$queryParts += "@eventid=${filters.eventId}"` : ''}
            ${filters.returnCode ? `$queryParts += "@returncode=${filters.returnCode}"` : ''}
            ${filters.host ? `$queryParts += "@host=${filters.host}"` : ''}
            ${filters.message ? `$queryParts += "@message=${filters.message}"` : ''}
            
            $query = if ($queryParts.Count -gt 0) { $queryParts -join " " } else { "*" }

            # Calculate dates
            $endDate = Get-Date;
            $startDate = $endDate.AddDays(-$days);
            $startStr = $startDate.ToString("yyyy-MM-dd");
            $endStr = $endDate.ToString("yyyy-MM-dd");

            # 1. Init Session
            try {
                Invoke-WebRequest -Uri "$baseUrl/search/" -SessionVariable "sess" -UseDefaultCredentials | Out-Null;
            } catch {
                # Ignore initial 401/403
            }

            # 2. Visit Search Page
            $encodedQuery = [System.Uri]::EscapeDataString($query);
            $searchUrl = "$baseUrl/search/?txtsearch=$encodedQuery&mystartdate=$startStr&myenddate=$endStr";
            try {
                Invoke-WebRequest -Uri $searchUrl -WebSession $sess -UseDefaultCredentials | Out-Null;
            } catch { }

            # 3. Get AJAX Results
            $ajaxUrl = "$baseUrl/search/ex1.php?useajax=true";
            try {
                $response = Invoke-WebRequest -Uri $ajaxUrl -WebSession $sess -UseDefaultCredentials -Headers @{ "X-Requested-With" = "XMLHttpRequest" };
                return $response.Content;
            } catch {
                return "";
            }
        `;

        try {
            const html = await this.ps.executeCommand(script);
            if (!html || typeof html !== 'string') return [];
            if (html.includes("No Records Found")) return [];

            return this.parseHtmlTable(html);
        } catch (error: any) {
            console.error('[Greylog] Search failed:', error.message);
            return [];
        }
    }

    private parseHtmlTable(html: string): any[] {
        const $ = cheerio.load(html);
        const results: any[] = [];

        const table = $('table.tbl');

        // Headers
        const headers: string[] = [];
        const ths = $('th');
        ths.each((i, el) => {
            let text = $(el).text().trim();
            text = text.replace(/[^a-zA-Z0-9]/g, '');
            if (!text) text = `Column${i + 1}`;
            headers.push(text);
        });

        // Rows
        const rows = $('tr').not(':has(th)');
        rows.each((i, el) => {
            const tds = $(el).find('td');
            if (tds.length > 0) {
                const rowObj: any = {};
                tds.each((j, td) => {
                    const header = headers[j] || `Column${j + 1}`;
                    rowObj[header] = $(td).text().trim();
                });
                results.push(rowObj);
            }
        });

        return results;
    }
}
