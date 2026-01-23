import axios from 'axios';
import { NtlmClient } from 'axios-ntlm';
import * as cheerio from 'cheerio';
import * as https from 'https';

export class GreylogClient {
    private client: any; // axios instance
    private baseUrl: string;
    private cookies: Map<string, string> = new Map();

    constructor(baseUrl: string, username?: string, password?: string) {
        this.baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash

        // Default cookies from PS script (still useful for session/filters)
        this.cookies.set('searchfilter', 'off');
        this.cookies.set('linesperpage', '100');

        // Setup initial client
        this.createClient(username, password);
    }

    private createClient(username?: string, password?: string) {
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
                    httpsAgent: new https.Agent({ rejectUnauthorized: false })
                }
            );
        } else {
            this.client = axios.create({
                baseURL: this.baseUrl,
                httpsAgent: new https.Agent({ rejectUnauthorized: false })
            });
        }
    }

    public updateConfig(url: string, username?: string, password?: string) {
        this.baseUrl = url.replace(/\/$/, '');
        this.createClient(username, password);

        // Reset defaults
        this.cookies.clear();
        this.cookies.set('searchfilter', 'off');
        this.cookies.set('linesperpage', '100');
    }

    private getCookieHeader(): string {
        return Array.from(this.cookies.entries())
            .map(([k, v]) => `${k}=${v}`)
            .join('; ');
    }

    private updateCookiesFromResponse(headers: any) {
        const setCookie = headers['set-cookie'];
        if (setCookie) {
            const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
            cookies.forEach((c: string) => {
                const parts = c.split(';');
                if (parts.length > 0) {
                    const [name, value] = parts[0].split('=');
                    if (name && value) {
                        this.cookies.set(name.trim(), value.trim());
                    }
                }
            });
        }
    }

    private async makeRequest(method: string, url: string, config: any = {}): Promise<any> {
        // Inject cookies
        if (!config.headers) config.headers = {};
        config.headers['Cookie'] = this.getCookieHeader();

        // For NTLM, we use the client instance directly
        // NtlmClient wrapper generally handles GET/POST methods matching axios signature
        let response;
        if (method.toLowerCase() === 'get') {
            response = await this.client.get(url, config);
        } else {
            response = await this.client.post(url, config.data, config);
        }

        this.updateCookiesFromResponse(response.headers);
        return response;
    }

    private async ensureSession() {
        if (!this.baseUrl) throw new Error("Greylog URL not configured.");

        // 1. Initial Visit (Triggers NTLM + Sets PHPSESSID)
        console.log(`[Greylog] Getting initial session from ${this.baseUrl}/search/`);
        try {
            await this.makeRequest('get', '/search/');
        } catch (error: any) {
            console.error('[Greylog] Initial session attempt failed:', error.message);
            // We proceed, as sometimes NTLM handshake 401s are swallowed or handled internally
        }
    }

    public async search(query: string, days: number = 3): Promise<any[]> {
        await this.ensureSession();

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);
        const endDate = new Date();

        const formatDate = (d: Date) => d.toISOString().split('T')[0]; // yyyy-MM-dd
        const startStr = formatDate(startDate);
        const endStr = formatDate(endDate);

        const encodedQuery = encodeURIComponent(query);
        // Note: axios-ntlm resolves relative to baseURL
        const searchUrl = `/search/?txtsearch=${encodedQuery}&mystartdate=${startStr}&myenddate=${endStr}`;

        console.log(`[Greylog] Visiting search page...`);

        // 2. Visit Search Page into session
        try {
            await this.makeRequest('get', searchUrl);
        } catch (error: any) {
            console.error('[Greylog] Search page visit failed:', error.message);
        }

        // 3. AJAX Request
        const ajaxUrl = `/search/ex1.php?useajax=true`;
        console.log(`[Greylog] Making AJAX request...`);

        try {
            const ajaxResp = await this.makeRequest('get', ajaxUrl, {
                headers: {
                    "X-Requested-With": "XMLHttpRequest",
                    "Accept": "*/*"
                }
            });

            const html = ajaxResp.data;
            if (html.includes("No Records Found")) return [];

            return this.parseHtmlTable(html);

        } catch (error: any) {
            console.error('[Greylog] AJAX request failed:', error.message);
            throw new Error(`Failed to get results: ${error.message}`);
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
