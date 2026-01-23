import { app, BrowserWindow } from 'electron';
import path from 'path';
import { fork } from 'child_process';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
    app.quit();
}

let serverProcess: any;

const createWindow = () => {
    const mainWindow = new BrowserWindow({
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
};

const startServer = () => {
    // Path to the built server entry point
    const serverPath = app.isPackaged
        ? path.join(__dirname, '../server/index.js')
        : path.join(__dirname, '../../dist/server/index.js');

    console.log(`Starting server from: ${serverPath}`);

    serverProcess = fork(serverPath, [], {
        env: { ...process.env, ELECTRON_RUN: 'true' }
    });

    serverProcess.on('message', (msg: any) => {
        console.log('Server message:', msg);
    });
};

app.on('ready', () => {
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
