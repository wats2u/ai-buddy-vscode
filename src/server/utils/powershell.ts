import { spawn } from 'child_process';

export class PowerShellClient {
    constructor() { }

    public async executeCommand(command: string): Promise<any> {
        return new Promise((resolve, reject) => {
            // Encode command to Base64 to avoid escaping hell
            // Prepend $ProgressPreference = 'SilentlyContinue' to suppress CLIXML noise in stderr
            const fullCommand = `$ProgressPreference = 'SilentlyContinue'; ${command}`;
            const encodedCommand = Buffer.from(fullCommand, 'utf16le').toString('base64');
            const psProcess = spawn('powershell.exe', [
                '-NoProfile',
                '-NonInteractive',
                '-EncodedCommand', encodedCommand
            ]);

            let stdout = '';
            let stderr = '';

            psProcess.stdout.on('data', (data) => {
                stdout += data.toString();
            });

            psProcess.stderr.on('data', (data) => {
                const msg = data.toString();
                console.error(`[PS-ERR] ${msg}`);
                stderr += msg;
            });

            psProcess.on('close', (code) => {
                if (code !== 0) {
                    // Sometimes PS writes to stderr even on success (e.g. progress), but non-zero is usually bad.
                    // However, we'll try to parse stdout first in case it's just noise.
                    if (stdout.trim().length === 0) {
                        return reject(new Error(`PowerShell exited with code ${code}: ${stderr}`));
                    }
                }

                try {
                    const cleanOutput = stdout.trim();
                    if (!cleanOutput) return resolve(null);
                    const result = JSON.parse(cleanOutput);
                    resolve(result);
                } catch (e) {
                    // If not JSON, return raw string or error? 
                    // For this use case we assume we always pipe to ConvertTo-Json
                    // But if that fails, we might just have a string result.
                    resolve(stdout.trim());
                }
            });
        });
    }

    public async executeJsonCommand(psScript: string): Promise<any> {
        // Wrap command in a script block & { ... } to ensure output is captured and piped correctly
        // even if the script ends with a statement terminator or newline.
        const command = `& { ${psScript} } | ConvertTo-Json -Depth 5 -Compress`;
        return this.executeCommand(command);
    }
}
