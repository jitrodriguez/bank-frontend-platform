import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { federation } from '@module-federation/vite';
const server = { host: '127.0.0.1', port: 5175, strictPort: true };
export default defineConfig(({ mode }) => ({
  server,
  preview: server,
  base: './',
  build: { target: 'es2022' },
  plugins:
    mode === 'test'
      ? [vue()]
      : [
          vue(),
          federation({
            name: 'movements',
            filename: 'remoteEntry.js',
            exposes: { './mount': './src/index.ts' },
            dts: false,
          }),
        ],
}));
