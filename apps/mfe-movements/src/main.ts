import { mount } from './index';
const container = document.getElementById('app')!;
const list = '/movimientos';
let dispose: (() => void) | undefined;
function show(confirmed = false) {
  dispose?.();
  if (location.pathname === '/') history.replaceState(null, '', list);
  dispose = mount(container, {
    mode: 'standalone',
    pathname: location.pathname,
    confirmed,
    signal: new AbortController().signal,
    navigate(path) {
      history.pushState(null, '', path);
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
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    window.removeEventListener('popstate', restore);
    dispose?.();
  });
