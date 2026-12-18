export type Panel = 'accounts' | 'movements';
export type Cleanup = () => void;

export interface MountContext {
  readonly mode: 'integrated' | 'standalone';
  readonly pathname: string;
  readonly accountId?: string;
  readonly signal: AbortSignal;
  /** Panel-local presentation data only. Do not include banking data or credentials. */
  readonly entry?: {
    readonly state: unknown;
    readonly replace: (state: unknown) => void;
    readonly back: () => void;
  };
  readonly navigate: (path: string, state?: unknown) => void;
  readonly registered: (accountId: string) => void;
}

export interface RemoteModule {
  readonly contractVersion: 1;
  readonly mount: (container: HTMLElement, context: MountContext) => Cleanup;
}

export type LoadRemote = (panel: Panel) => Promise<RemoteModule>;
