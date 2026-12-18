import { failure, readResponse } from './errors.js';

export function validateTimeout(timeout: number | undefined) {
  if (
    timeout !== undefined &&
    (!Number.isInteger(timeout) || timeout < 1 || timeout > 2147483647)
  )
    throw new RangeError('Invalid timeout');
}

async function sendOnce(send: typeof fetch, url: string, init: RequestInit) {
  let response: Response;
  try {
    response = await send(url, init);
  } catch (cause) {
    throw failure('NETWORK', cause);
  }
  return readResponse(response);
}

export async function execute(
  send: typeof fetch,
  url: string,
  init: RequestInit,
  signal: AbortSignal | undefined,
  timeout: number | undefined,
): Promise<unknown> {
  if (signal?.aborted) throw failure('ABORT', signal.reason);
  if (!signal && timeout === undefined) return sendOnce(send, url, init);

  const controller = timeout === undefined ? undefined : new AbortController();
  if (controller) init.signal = controller.signal;
  else if (signal) init.signal = signal;

  // Settle independently of transports that ignore the signal.
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    function finish() {
      if (settled) return false;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      return true;
    }
    function cancel(error: Error) {
      if (!finish()) return;
      reject(error);
      controller?.abort(error);
    }
    function onAbort() {
      cancel(failure('ABORT', signal?.reason));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
    if (timeout !== undefined)
      timer = setTimeout(() => cancel(failure('TIMEOUT')), timeout);
    sendOnce(send, url, init).then(
      (value) => {
        if (finish()) resolve(value);
      },
      (error) => {
        if (finish()) reject(error);
      },
    );
  });
}
