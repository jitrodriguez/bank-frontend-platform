import { defineConfig } from 'vite';
import { federation } from '@module-federation/vite';
const server = { host: '127.0.0.1', port: 5174, strictPort: true };
export default defineConfig(({ mode }) => ({
  server,
  preview: server,
  base: './',
  build: { target: 'es2022' },
  plugins:
    mode === 'test'
      ? []
      : [
          federation({
            name: 'accounts',
            filename: 'remoteEntry.js',
            exposes: { './mount': './src/index.ts' },
            dts: false,
          }),
        ],
}));
