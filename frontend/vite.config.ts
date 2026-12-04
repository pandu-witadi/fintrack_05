import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { join } from 'path';

export default defineConfig({
    plugins: [react()],
    build: {
        outDir: join(__dirname, '../backend_fastify/dist/public'),
        emptyOutDir: true,
        sourcemap: false,
    },
    server: {
        port: 5173,
    },
});