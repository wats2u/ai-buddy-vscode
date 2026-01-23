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

    private getCommonScript(): string {
        return `
            if (-not (Get-Module -Name ActiveDirectory)) {
                try {
                    Import-Module ActiveDirectory -ErrorAction Stop
                } catch {
                    Write-Error "Failed to import ActiveDirectory module. Ensure RSAT-AD-PowerShell is installed."
                    return $null
                }
            }
        `;
    }

    public async getUser(username: string): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                Get-ADUser -Identity "${username}" -Properties samaccountname,name,department,CN,LastLogonDate,LockedOut,emailaddress,enabled,extensionAttribute1,extensionAttribute2,mail,office,officephone,whencreated,whenchanged,memberof -ErrorAction Stop | Out-String -Width 4096
            } catch {
                return "Error fetching user '${username}': $_"
            }
        `;
        return this.ps.executeCommand(script);
    }

    public async getGroup(groupName: string): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                Get-ADGroup -Identity "${groupName}" -Properties CN,Description,Members,MemberOf,WhenChanged,whenCreated -ErrorAction Stop | Out-String -Width 4096
            } catch {
                return "Error fetching group '${groupName}': $_"
            }
        `;
        return this.ps.executeCommand(script);
    }

    public async getComputer(computerName: string): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                Get-ADComputer -Identity "${computerName}" -Properties CN,DistinguishedName,IPv4Address,LastLogonDate,LockedOut,MemberOf,OperatingSystem,OperatingSystemVersion,whenChanged,WhenCreated -ErrorAction Stop | Out-String -Width 4096
            } catch {
                return "Error fetching computer '${computerName}': $_"
            }
        `;
        return this.ps.executeCommand(script);
    }

    public async searchAdObject(filter: string): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                Get-ADObject -LDAPFilter '${filter}' -Properties CN,DistinguishedName,samaccountname,DisplayName,WhenChanged,whenCreated -ErrorAction Stop | Out-String -Width 4096
            } catch {
                return "Error searching AD with filter '${filter}': $_"
            }
        `;
        return this.ps.executeCommand(script);
    }
}
