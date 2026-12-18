import { createApp } from 'vue';
import Panel from './Panel.vue';
import css from './panel.css?inline';
export const contractVersion = 1;
export interface Context {
  readonly mode: 'standalone' | 'integrated';
  readonly pathname: string;
  readonly accountId?: string;
  readonly confirmed?: boolean;
  readonly signal: AbortSignal;
  readonly navigate: (path: string, state?: unknown) => void;
  readonly entry?: {
    readonly state: unknown;
    readonly replace: (state: unknown) => void;
    readonly back: () => void;
  };
  readonly registered: (accountId: string) => void;
}
export function mount(container: HTMLElement, context: Context) {
  const controller = new AbortController();
  const signal = AbortSignal.any([context.signal, controller.signal]);
  const style = document.createElement('style');
  style.textContent = css;
  const app = createApp(Panel, { context, signal });
  app.mount(container);
  container.prepend(style);
  return () => {
    controller.abort();
    app.unmount();
    style.remove();
  };
}
