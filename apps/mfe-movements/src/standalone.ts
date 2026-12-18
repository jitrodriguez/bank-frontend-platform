import { mount } from './index';
import { list, originOf } from './presentation';

export function start(container: HTMLElement) {
  const previousRestoration = history.scrollRestoration;
  history.scrollRestoration = 'manual';
  let dispose: (() => void) | undefined;

  function show(confirmed = false) {
    dispose?.();
    if (location.pathname === '/') history.replaceState(null, '', list);
    const pathname = location.pathname;
    const state: unknown = history.state?.movements;
    let returning = false;
    dispose = mount(container, {
      mode: 'standalone',
      pathname,
      confirmed,
      signal: new AbortController().signal,
      entry: {
        state,
        replace(movements) {
          history.replaceState({ ...history.state, movements }, '');
        },
        back() {
          if (returning) return;
          returning = true;
          if (originOf(state, pathname) === list && history.length > 1) {
            history.back();
          } else {
            history.replaceState(null, '', list);
            show();
          }
        },
      },
      navigate(path, movements) {
        history.pushState(movements ? { movements } : null, '', path);
        show();
      },
      registered() {
        history.replaceState(null, '', list);
        show(true);
      },
    });
  }
  const restore = () => show();
  window.addEventListener('popstate', restore);
  show();
  return () => {
    history.scrollRestoration = previousRestoration;
    window.removeEventListener('popstate', restore);
    dispose?.();
  };
}
