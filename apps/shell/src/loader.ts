import { createInstance } from '@module-federation/runtime';
import type { LoadRemote, Panel, RemoteModule } from '@bank/shell-contract';

async function readConfig(): Promise<Record<string, unknown>> {
  const response = await fetch('/remotes.json', {
    cache: 'no-store',
    mode: 'same-origin',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Configuración no disponible');
  return response.json();
}

function remoteEntry(value: unknown) {
  if (typeof value !== 'string') throw new Error('Falta el remoto');
  const url = new URL(value);
  const local =
    url.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((!local && url.protocol !== 'https:') || url.username || url.password)
    throw new Error('Origen inválido');
  return url;
}

export function federationLoader(): LoadRemote {
  const runtime = createInstance({ name: 'shell', remotes: [] });
  const modules = new Map<Panel, Promise<RemoteModule>>();
  const failed = new Set<Panel>();
  let config: ReturnType<typeof readConfig> | undefined;

  async function resolve(panel: Panel) {
    const settings = await (config ??= readConfig());
    const url = remoteEntry(settings[panel]);
    const retry = failed.has(panel);
    if (retry) url.searchParams.set('retry', String(Date.now()));
    runtime.registerRemotes(
      [{ name: panel, type: 'module', entry: url.href }],
      { force: retry },
    );
    const remote = await runtime.loadRemote<RemoteModule>(panel + '/mount');
    if (
      !remote ||
      remote.contractVersion !== 1 ||
      typeof remote.mount !== 'function'
    )
      throw new Error('Contrato incompatible');
    return remote;
  }
  return (panel) => {
    let pending = modules.get(panel);
    if (!pending) {
      pending = resolve(panel).catch((error) => {
        modules.delete(panel);
        failed.add(panel);
        config = undefined;
        throw error;
      });
      modules.set(panel, pending);
    }
    return pending;
  };
}
