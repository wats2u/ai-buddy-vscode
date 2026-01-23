import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    base: './',
    plugins: [react()],
    root: 'src/client',
    build: {
        outDir: '../../dist/client',
        emptyOutDir: true,
    },
    server: {
        port: 3000,
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src/client'),
        },
    },
});
