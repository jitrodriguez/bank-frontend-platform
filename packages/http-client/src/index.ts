import { createResource } from './resource.js';
export type { Resource, ResourceState } from './resource.js';
import { failure } from './errors.js';
import { execute, validateTimeout } from './transport.js';
export { isHttpClientError, type HttpClientError } from './errors.js';

export interface RequestOptions {
  headers?: HeadersInit;
  timeout?: number;
  signal?: AbortSignal;
}

export interface HttpClientConfig {
  baseURL: string;
  headers?: HeadersInit;
  timeout?: number;
  fetch?: typeof fetch;
}

export interface HttpClient {
  get<T = unknown>(path: string, options?: RequestOptions): Promise<T>;
  post<T = unknown, B = unknown>(
    path: string,
    body: B,
    options?: RequestOptions,
  ): Promise<T>;
  put<T = unknown, B = unknown>(
    path: string,
    body: B,
    options?: RequestOptions,
  ): Promise<T>;
  delete<T = void>(path: string, options?: RequestOptions): Promise<T>;
}

export interface ResourceHttpClient extends HttpClient {
  resource: typeof createResource;
}

export function createHttpClient(config: HttpClientConfig): ResourceHttpClient {
  let base: string;
  let defaults: Headers;
  let send: typeof fetch;
  let timeout: number | undefined;
  try {
    if (typeof config.baseURL !== 'string')
      throw new TypeError('Missing baseURL');
    base = config.baseURL.trim().replace(/\/+$/, '');
    defaults = new Headers(config.headers);
    send = config.fetch ?? globalThis.fetch.bind(globalThis);
    if (typeof send !== 'function') throw new TypeError('Missing transport');
    timeout = config.timeout;
    validateTimeout(timeout);
  } catch (cause) {
    throw failure('CONFIG', cause);
  }

  async function request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    options: RequestOptions = {},
    body?: unknown,
  ): Promise<T> {
    let url: string;
    let init: RequestInit;
    let localTimeout: number | undefined;
    try {
      localTimeout = options.timeout;
      validateTimeout(localTimeout);
      const endpoint = path.trim();
      if (
        /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(endpoint) ||
        endpoint.includes('\\')
      ) {
        throw new TypeError('Expected a relative endpoint');
      }

      url = base + '/' + endpoint.replace(/^\//, '');
      const headers = new Headers(defaults);
      new Headers(options.headers).forEach((value, key) =>
        headers.set(key, value),
      );
      init = { method, headers };

      if (body !== undefined) {
        const json = JSON.stringify(body);
        if (json === undefined) throw new TypeError('Expected JSON');
        init.body = json;
        if (!headers.has('Content-Type'))
          headers.set('Content-Type', 'application/json');
      }
    } catch (cause) {
      throw failure('VALIDATION', cause);
    }
    return execute(
      send,
      url,
      init,
      options.signal,
      localTimeout ?? timeout,
    ) as Promise<T>;
  }

  return {
    resource: createResource,
    get: (path, options) => request('GET', path, options),
    post: (path, body, options) => request('POST', path, options, body),
    put: (path, body, options) => request('PUT', path, options, body),
    delete: (path, options) => request('DELETE', path, options),
  };
}
