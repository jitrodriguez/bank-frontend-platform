import { start } from './standalone';

const stop = start(document.getElementById('app')!);
if (import.meta.hot) import.meta.hot.dispose(stop);
