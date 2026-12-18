import { failure, isHttpClientError, type HttpClientError } from './errors.js';

export interface ResourceState<T> {
  readonly data: T | undefined;
  readonly loading: boolean;
  readonly error: HttpClientError | undefined;
}

type Observer<T> = (state: ResourceState<T>) => void;

export interface Resource<Args extends unknown[], T> {
  execute(...args: Args): Promise<T>;
  getState(): ResourceState<T>;
  subscribe(observer: Observer<T>): () => void;
}

function reportObserverError(error: unknown) {
  if (typeof reportError === 'function') reportError(error);
  else
    queueMicrotask(() => {
      throw error;
    });
}

export function createResource<Args extends unknown[], T>(
  fn: (...args: Args) => Promise<T>,
): Resource<Args, T> {
  let state: ResourceState<T> = Object.freeze({
    data: undefined,
    loading: false,
    error: undefined,
  });
  let latest: symbol;
  const observers = new Map<symbol, Observer<T>>();
  const pending: { id: symbol; next: ResourceState<T> }[] = [];

  function publish(id: symbol, next: ResourceState<T>) {
    if (id !== latest) return;
    // Nested executions wait until every observer has seen the current snapshot.
    pending.push({ id, next });
    if (pending.length > 1) return;
    try {
      for (const update of pending) {
        if (update.id !== latest) continue;
        const { data, loading, error } = update.next;
        if (
          Object.is(state.data, data) &&
          state.loading === loading &&
          state.error === error
        )
          continue;
        state = Object.freeze(update.next);
        for (const key of [...observers.keys()]) {
          try {
            observers.get(key)?.(state);
          } catch (cause) {
            reportObserverError(cause);
          }
        }
      }
    } finally {
      pending.length = 0;
    }
  }

  async function execute(...args: Args): Promise<T> {
    const id = Symbol();
    latest = id;
    publish(id, { data: state.data, loading: true, error: undefined });
    let data: T;
    try {
      data = await fn(...args);
    } catch (cause) {
      const error = isHttpClientError(cause)
        ? cause
        : failure('VALIDATION', cause);
      publish(id, { data: state.data, loading: false, error });
      throw error;
    }
    publish(id, { data, loading: false, error: undefined });
    return data;
  }

  function subscribe(observer: Observer<T>) {
    const key = Symbol();
    observers.set(key, observer);
    try {
      observer(state);
    } catch (cause) {
      observers.delete(key);
      throw cause;
    }
    return () => {
      observers.delete(key);
    };
  }

  return { execute, getState: () => state, subscribe };
}
