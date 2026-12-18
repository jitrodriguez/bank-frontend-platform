import { defineConfig } from 'vite';
const local = { host: '127.0.0.1', port: 5173, strictPort: true };
export default defineConfig({ server: local, preview: local });
