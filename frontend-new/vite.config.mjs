import {fileURLToPath} from 'node:url';

import react from '@vitejs/plugin-react';
import {defineConfig, loadEnv} from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const sourceDir = fileURLToPath(new URL('./src', import.meta.url));

export default defineConfig(({command, mode}) => {
    const env = loadEnv(mode, root, ['APP_BACKEND_URL', 'REACT_APP_GOOGLE_CLIENT_ID']);
    const backendUrl = env.APP_BACKEND_URL || '';
    const backendProxy = {target: backendUrl, changeOrigin: true};

    return {
        root,
        base: command === 'build' ? '/frontend/' : '/',
        plugins: [react()],
        resolve: {tsconfigPaths: true},
        css: {
            preprocessorOptions: {
                scss: {loadPaths: [sourceDir]},
            },
        },
        envPrefix: [],
        define: {
            'import.meta.env.APP_BACKEND_URL': JSON.stringify(backendUrl),
            'import.meta.env.REACT_APP_GOOGLE_CLIENT_ID': JSON.stringify(env.REACT_APP_GOOGLE_CLIENT_ID || ''),
        },
        server: {
            host: '127.0.0.1',
            port: 9991,
            strictPort: true,
            proxy: backendUrl ? {'/api': backendProxy, '/backend': backendProxy} : undefined,
        },
        build: {
            target: 'es2020',
            outDir: 'public/frontend',
            copyPublicDir: false,
        },
    };
});
