const messages = {
  CONFIG: 'Invalid HTTP client configuration',
  VALIDATION: 'Invalid HTTP request',
  NETWORK: 'Network request failed',
  PARSE: 'Invalid JSON response',
  ABORT: 'Request cancelled',
  TIMEOUT: 'Request timed out',
};

type Category = keyof typeof messages;
type Failure = { [K in Category]: { type: K } }[Category];
export type HttpClientError = Error &
  (Failure | { type: 'HTTP'; status: number; data?: unknown });

const marker = Symbol.for('@bank/http-client/error');

export function isHttpClientError(value: unknown): value is HttpClientError {
  if (!value || typeof value !== 'object') return false;
  try {
    if (
      !(marker in value) ||
      value[marker] !== true ||
      !('message' in value) ||
      typeof value.message !== 'string' ||
      !('type' in value) ||
      typeof value.type !== 'string'
    )
      return false;
    return value.type === 'HTTP'
      ? 'status' in value && typeof value.status === 'number'
      : Object.hasOwn(messages, value.type);
  } catch {
    return false;
  }
}

function mark<T extends Error>(error: T): T {
  return Object.defineProperty(error, marker, { value: true });
}

export function failure<K extends Category>(type: K, cause?: unknown) {
  const Constructor = type === 'VALIDATION' ? TypeError : Error;
  return Object.assign(
    mark(new Constructor(messages[type], cause === undefined ? {} : { cause })),
    { type },
  );
}

function httpError(
  status: number,
  data?: unknown,
  cause?: unknown,
): HttpClientError {
  return Object.assign(
    mark(new Error(`HTTP ${status}`, cause === undefined ? {} : { cause })),
    {
      type: 'HTTP' as const,
      status,
      ...(data === undefined ? {} : { data }),
    },
  );
}

export async function readResponse(response: Response): Promise<unknown> {
  const { status, ok } = response;
  if (status === 204 || status === 205) return undefined;
  let text: string;
  try {
    text = await response.text();
  } catch (cause) {
    throw ok ? failure('NETWORK', cause) : httpError(status, undefined, cause);
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (cause) {
    throw ok ? failure('PARSE', cause) : httpError(status, undefined, cause);
  }
  if (!ok) throw httpError(status, data);
  return data;
}
