import * as vscode from 'vscode';
import * as path from 'path';
import { LiteLMClient } from '../core/llm/liteLmClient';
import { Agent } from '../core/agent/agent';
import { IMessage } from '../core/types';
import { MockTool } from '../core/tools/implementations/mockTool';
import { WebSearchTool } from '../core/tools/implementations/webSearchTool';
import { UrlContentTool } from '../core/tools/implementations/urlContentTool';

export function activate(context: vscode.ExtensionContext) {
    console.log('AI Buddy is acting!');

    // Initialize Config
    const config = vscode.workspace.getConfiguration('aiBuddy');
    const liteLmUrl = config.get<string>('liteLmUrl') || 'http://localhost:4000';
    const apiKey = config.get<string>('apiKey') || 'sk-test';
    const model = config.get<string>('model') || 'gpt-3.5-turbo';

    const llmClient = new LiteLMClient(liteLmUrl, apiKey, model);
    const agent = new Agent(llmClient);

    // Phase 2: Register Mock Tool
    agent.getRegistry().registerTool(new MockTool());

    // Phase 3: Register Web Search Tool
    agent.getRegistry().registerTool(new WebSearchTool());
    agent.getRegistry().registerTool(new UrlContentTool());

    // Listen for config changes
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('aiBuddy')) {
            const newConfig = vscode.workspace.getConfiguration('aiBuddy');
            llmClient.updateConfig(
                newConfig.get<string>('liteLmUrl') || 'http://localhost:4000',
                newConfig.get<string>('apiKey') || 'sk-test',
                newConfig.get<string>('model') || 'gpt-3.5-turbo'
            );
        }
    }));

    // Register Command
    let currentPanel: vscode.WebviewPanel | undefined = undefined;

    context.subscriptions.push(
        vscode.commands.registerCommand('aiBuddy.start', () => {
            if (currentPanel) {
                currentPanel.reveal(vscode.ViewColumn.One);
                // Refresh history in case it changed
                currentPanel.webview.postMessage({
                    command: 'updateHistory',
                    data: agent.getHistory()
                });
            } else {
                currentPanel = vscode.window.createWebviewPanel(
                    'aiBuddy',
                    'AI Buddy',
                    vscode.ViewColumn.One,
                    {
                        enableScripts: true,
                        localResourceRoots: [
                            vscode.Uri.file(path.join(context.extensionPath, 'out', 'webview'))
                        ]
                    }
                );

                currentPanel.webview.html = getWebviewContent(currentPanel.webview, context.extensionPath);

                // Handle messages from the webview
                currentPanel.webview.onDidReceiveMessage(
                    async message => {
                        switch (message.command) {
                            case 'webviewReady':
                                currentPanel?.webview.postMessage({
                                    command: 'updateHistory',
                                    data: agent.getHistory()
                                });
                                return;
                            case 'sendMessage':
                                try {
                                    const userText = message.text;
                                    const responseText = await agent.processMessage(userText);

                                    currentPanel?.webview.postMessage({
                                        command: 'receiveMessage',
                                        data: { role: 'assistant', content: responseText }
                                    });
                                } catch (error: any) {
                                    vscode.window.showErrorMessage(`AI Buddy Error: ${error.message}`);
                                    currentPanel?.webview.postMessage({
                                        command: 'receiveMessage',
                                        data: { role: 'assistant', content: `Error: ${error.message}` }
                                    });
                                }
                                return;
                        }
                    },
                    undefined,
                    context.subscriptions
                );

                currentPanel.onDidDispose(
                    () => {
                        currentPanel = undefined;
                    },
                    null,
                    context.subscriptions
                );
            }
        })
    );
}

function getWebviewContent(webview: vscode.Webview, extensionPath: string) {
    const scriptPathOnDisk = vscode.Uri.file(
        path.join(extensionPath, 'out', 'webview', 'webview.js')
    );
    const scriptUri = webview.asWebviewUri(scriptPathOnDisk);

    return `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>AI Buddy</title>
    </head>
    <body>
        <div id="root"></div>
        <script src="${scriptUri}"></script>
    </body>
    </html>`;
}

export function deactivate() { }
