declare module '*.css';

interface IElectronAPI {
    ingestAuth: (url: string) => Promise<string>;
}

declare global {
    interface Window {
        electronAPI?: IElectronAPI;
    }
}

