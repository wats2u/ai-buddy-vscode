import { Client, ClientOptions } from 'ldapts';

export class AdClient {
    private client: Client | null = null;
    private url: string;
    private baseDn: string;
    private bindDn: string;
    private bindPass: string;

    constructor(url: string, baseDn: string, bindDn: string, bindPass: string) {
        this.url = url;
        this.baseDn = baseDn;
        this.bindDn = bindDn;
        this.bindPass = bindPass;
    }

    public updateConfig(url: string, baseDn: string, bindDn: string, bindPass: string) {
        this.url = url;
        this.baseDn = baseDn;
        this.bindDn = bindDn;
        this.bindPass = bindPass;
        // Force reconnection on next request
        if (this.client) {
            this.client.unbind().catch(() => { });
            this.client = null;
        }
    }

    private async ensureConnection() {
        if (!this.url) throw new Error("AD URL not configured.");

        if (!this.client) {
            const options: ClientOptions = {
                url: this.url,
                timeout: 5000,
                connectTimeout: 5000,
                tlsOptions: { rejectUnauthorized: false } // Only for internal Lab environments
            };

            this.client = new Client(options);
            try {
                await this.client.bind(this.bindDn, this.bindPass);
                console.log('Bound to LDAP server');
            } catch (err) {
                console.error('LDAP Bind failed:', err);
                this.client = null;
                throw err;
            }
        }
    }

    public async getUser(username: string): Promise<any> {
        await this.ensureConnection();
        // sAMAccountName is standard for searching users in AD
        const filter = `(&(objectClass=user)(sAMAccountName=${username}))`;

        try {
            const { searchEntries } = await this.client!.search(this.baseDn, {
                scope: 'sub',
                filter: filter,
                attributes: ['cn', 'mail', 'memberOf', 'department', 'title', 'sAMAccountName', 'userPrincipalName']
            });
            return searchEntries.length > 0 ? searchEntries[0] : null;
        } catch (err) {
            console.error('LDAP getUser failed:', err);
            return null;
        }
    }

    public async getGroup(groupName: string): Promise<any> {
        await this.ensureConnection();
        const filter = `(&(objectClass=group)(cn=${groupName}))`;

        try {
            const { searchEntries } = await this.client!.search(this.baseDn, {
                scope: 'sub',
                filter: filter,
                attributes: ['cn', 'description', 'member']
            });
            return searchEntries.length > 0 ? searchEntries[0] : null;

        } catch (err) {
            console.error('LDAP getGroup failed:', err);
            return null;
        }
    }

    public async getComputer(computerName: string): Promise<any> {
        await this.ensureConnection();
        const filter = `(&(objectClass=computer)(cn=${computerName}))`;

        try {
            const { searchEntries } = await this.client!.search(this.baseDn, {
                scope: 'sub',
                filter: filter,
                attributes: ['cn', 'operatingSystem', 'operatingSystemVersion', 'dNSHostName']
            });
            return searchEntries.length > 0 ? searchEntries[0] : null;

        } catch (err) {
            console.error('LDAP getComputer failed:', err);
            return null;
        }
    }
}
