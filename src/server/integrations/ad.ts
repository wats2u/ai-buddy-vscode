import { PowerShellClient } from '../utils/powershell';

export class AdClient {
    private ps: PowerShellClient;
    private baseDn: string = '';

    constructor(baseDn?: string) {
        this.baseDn = baseDn || '';
        this.ps = new PowerShellClient();
    }

    public updateConfig(url: string, baseDn: string) {
        this.baseDn = baseDn;
    }

    private getAdObject(filter: string): Promise<any> {
        // [adsisearcher] automatically uses current user token (Passthrough)
        const script = `
            $searcher = [adsisearcher]"${filter}";
            ${this.baseDn ? `$searcher.SearchRoot = [adsi]"LDAP://${this.baseDn}";` : ''}
            $res = $searcher.FindOne();
            
            if (-not $res) {
                 Write-Error "AD Search returned no results. Filter: '${filter}' BaseDN: '${this.baseDn}'"
                 return $null
            }
            
            if ($res) {
                $props = @{};
                $res.Properties.PropertyNames | ForEach-Object {
                    # Convert to string or array depending on count
                    $val = $res.Properties[$_];
                    if ($val.Count -eq 1) {
                        $props[$_] = $val[0];
                    } else {
                        $props[$_] = $val;
                    }
                }
                return $props;
            }
            return $null;
        `;
        return this.ps.executeJsonCommand(script);
    }

    public async getUser(username: string): Promise<any> {
        // sAMAccountName is standard for searching users in AD
        return this.getAdObject(`(&(objectClass=user)(sAMAccountName=${username}))`);
    }

    public async getGroup(groupName: string): Promise<any> {
        return this.getAdObject(`(&(objectClass=group)(cn=${groupName}))`);
    }

    public async getComputer(computerName: string): Promise<any> {
        return this.getAdObject(`(&(objectClass=computer)(cn=${computerName}))`);
    }
}
