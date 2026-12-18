import { mount } from './index';
const container = document.getElementById('app')!;
let cleanup: (() => void) | undefined;
function navigate(path: string) {
  history.pushState(null, '', path);
  show();
}
function show() {
  cleanup?.();
  if (location.pathname === '/') history.replaceState(null, '', '/cuentas');
  const controller = new AbortController();
  const dispose = mount(container, {
    mode: 'standalone',
    pathname: location.pathname,
    navigate,
    signal: controller.signal,
  });
  cleanup = () => {
    controller.abort();
    dispose();
  };
}
window.addEventListener('popstate', show);
show();
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    window.removeEventListener('popstate', show);
    cleanup?.();
  });
