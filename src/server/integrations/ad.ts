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
                Get-ADUser -Identity "${username}" -Properties * -Server "${this.baseDn || '$env:USERDNSDOMAIN'}" -ErrorAction Stop
            } catch {
                Write-Error "Failed to get user '${username}': $_"
                return $null
            }
        `;
        return this.ps.executeJsonCommand(script);
    }

    public async getGroup(groupName: string): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                Get-ADGroup -Identity "${groupName}" -Properties * -Server "${this.baseDn || '$env:USERDNSDOMAIN'}" -ErrorAction Stop
            } catch {
                Write-Error "Failed to get group '${groupName}': $_"
                return $null
            }
        `;
        return this.ps.executeJsonCommand(script);
    }

    public async getComputer(computerName: string): Promise<any> {
        const script = `
            ${this.getCommonScript()}
            try {
                Get-ADComputer -Identity "${computerName}" -Properties * -Server "${this.baseDn || '$env:USERDNSDOMAIN'}" -ErrorAction Stop
            } catch {
                Write-Error "Failed to get computer '${computerName}': $_"
                return $null
            }
        `;
        return this.ps.executeJsonCommand(script);
    }
}
