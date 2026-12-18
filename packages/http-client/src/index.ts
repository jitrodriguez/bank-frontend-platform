export interface RequestOptions {
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export interface HttpClientConfig {
  baseURL: string;
  headers?: HeadersInit;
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

export function createHttpClient(config: HttpClientConfig): HttpClient {
  const base = config.baseURL.trim().replace(/\/+$/, '');
  const defaults = new Headers(config.headers);
  const send = config.fetch ?? globalThis.fetch.bind(globalThis);

  async function request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    options: RequestOptions = {},
    body?: unknown,
  ): Promise<T> {
    const endpoint = path.trim();
    if (
      /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(endpoint) ||
      endpoint.includes('\\')
    ) {
      throw new TypeError('Expected a relative endpoint');
    }

    const url = base + '/' + endpoint.replace(/^\//, '');
    const headers = new Headers(defaults);
    new Headers(options.headers).forEach((value, key) =>
      headers.set(key, value),
    );
    const init: RequestInit = { method, headers };
    if (options.signal) init.signal = options.signal;
    if (body !== undefined) {
      init.body = JSON.stringify(body);
      if (!headers.has('Content-Type'))
        headers.set('Content-Type', 'application/json');
    }

    const response = await send(url, init);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (response.status === 204 || response.status === 205)
      return undefined as T;
    return response.json();
  }

  return {
    get: (path, options) => request('GET', path, options),
    post: (path, body, options) => request('POST', path, options, body),
    put: (path, body, options) => request('PUT', path, options, body),
    delete: (path, options) => request('DELETE', path, options),
  };
}
