import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';
import { fork } from 'child_process';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
    app.quit();
}

let serverProcess: any;

let mainWindow: BrowserWindow | null = null;

const createWindow = () => {
    mainWindow = new BrowserWindow({
        width: 1000,
        height: 800,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
        },
    });

    // In production, we load the built index.html
    // In dev, we might ideally want to load localhost:3000, but for packaging we focus on the built artifacts.
    // The 'dist/client' folder will contain the Vite build.

    if (app.isPackaged) {
        mainWindow.loadFile(path.join(__dirname, '../client/index.html'));
    } else {
        // In dev mode, we can still load the local file if we build client first, 
        // or load localhost if we want hot reload (but that requires running vite separately).
        // For simplicity in the 'electron' context, let's assume we load the built file.
        // Or we can try to connect to the dev server if running.
        mainWindow.loadURL('http://localhost:3000');
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
};

const startServer = () => {
    // Path to the built server entry point
    // When unpackaged, we run from dist/server/index.js relative to electron/main.js
    // When packaged, we need to point to the unpacked asar directory

    let serverPath = '';

    if (app.isPackaged) {
        // In packed app, dist/server is unpacked to app.asar.unpacked/dist/server
        serverPath = path.join(process.resourcesPath, 'app.asar.unpacked', 'dist', 'server', 'index.js');
    } else {
        serverPath = path.join(__dirname, '../../dist/server/index.js');
    }

    console.log(`Starting server from: ${serverPath}`);

    const userDataPath = app.getPath('userData');
    console.log(`Server Data Path: ${userDataPath}`);

    const logFilePath = path.join(userDataPath, 'server.log');

    // Clear log file on startup
    try {
        fs.writeFileSync(logFilePath, `--- Server Log Started: ${new Date().toISOString()} ---\n`);
    } catch (err) {
        console.error('Failed to initialize log file:', err);
    }

    const logToFile = (msg: string) => {
        try {
            fs.appendFileSync(logFilePath, msg + '\n');
        } catch (err) {
            console.error('Failed to write to log file:', err);
        }
    };

    serverProcess = fork(serverPath, [], {
        env: {
            ...process.env,
            ELECTRON_RUN: 'true',
            ELECTRON_RUN_AS_NODE: '1',
            USER_DATA_PATH: userDataPath
        },
        stdio: ['pipe', 'pipe', 'pipe', 'ipc']
    });

    serverProcess.stdout.on('data', (data: any) => {
        const msg = `[Server]: ${data}`;
        console.log(msg);
        logToFile(msg.trim());
    });

    serverProcess.stderr.on('data', (data: any) => {
        const msg = `[Server Error]: ${data}`;
        console.error(msg);
        logToFile(msg.trim());
    });

    serverProcess.on('message', (msg: any) => {
        console.log('Server message:', msg);
        logToFile(`[Server Message]: ${JSON.stringify(msg)}`);
    });

    serverProcess.on('error', (err: any) => {
        console.error('Failed to start server:', err);
        logToFile(`[Server Process Error]: ${err}`);
    });
};

app.on('ready', () => {
    // IPC Handlers
    ipcMain.handle('ingest-auth', async (event, url) => {
        console.log(`[Main] Starting interactive ingest for: ${url}`);
        return new Promise((resolve, reject) => {
            const authWindow = new BrowserWindow({
                width: 1000,
                height: 800,
                webPreferences: {
                    nodeIntegration: false,
                    contextIsolation: true
                },
                autoHideMenuBar: true,
                parent: mainWindow || undefined,
                modal: true
            });

            authWindow.loadURL(url);

            // Inject a floating "Ingest Now" button
            const injectionScript = `
                const btn = document.createElement('button');
                btn.innerText = 'Ingest This Page';
                btn.style.position = 'fixed';
                btn.style.bottom = '20px';
                btn.style.right = '20px';
                btn.style.zIndex = '999999';
                btn.style.padding = '15px 30px';
                btn.style.backgroundColor = '#28a745';
                btn.style.color = 'white';
                btn.style.border = 'none';
                btn.style.borderRadius = '5px';
                btn.style.fontSize = '18px';
                btn.style.cursor = 'pointer';
                btn.style.boxShadow = '0 4px 6px rgba(0,0,0,0.1)';
                
                btn.onclick = () => {
                    btn.innerText = 'Ingesting...';
                    btn.disabled = true;
                    // Send content back to main process via title change hack or specialized IPC if preload existed
                    // Ideally we use executeJavaScript from main, but we need a trigger.
                    // Simple trigger: change title prefix
                    document.title = '[INGEST_READY] ' + document.title;
                };

                document.body.appendChild(btn);
            `;

            authWindow.webContents.on('did-finish-load', () => {
                authWindow.webContents.executeJavaScript(injectionScript).catch(() => { });
            });

            // Poll for title change as a simple IPC mechanism without full preload setup for the auth window
            const pollInterval = setInterval(async () => {
                if (authWindow.isDestroyed()) {
                    clearInterval(pollInterval);
                    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
                    reject(new Error('Window closed by user'));
                    return;
                }
                const title = authWindow.getTitle();
                if (title.startsWith('[INGEST_READY]')) {
                    clearInterval(pollInterval);
                    try {
                        // Grab text content
                        const content = await authWindow.webContents.executeJavaScript('document.body.innerText');
                        authWindow.close();
                        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
                        resolve(content);
                    } catch (err) {
                        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
                        reject(err);
                    }
                }
            }, 500);

            authWindow.on('closed', () => {
                clearInterval(pollInterval);
                if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
                // If resolved already, this is no-op (Promise logic handles single settlement)
                // If not, it means user closed without clicking
                reject(new Error('Ingestion cancelled by user'));
            });
        });
    });

    startServer();
    createWindow();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

app.on('will-quit', () => {
    if (serverProcess) {
        serverProcess.kill();
    }
});
