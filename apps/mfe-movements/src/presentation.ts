export const list = '/movimientos';
const account = /^\/cuentas\/[a-zA-Z0-9_-]+$/;

export function originOf(value: unknown, path: string) {
  if (
    !value ||
    typeof value !== 'object' ||
    !('path' in value) ||
    value.path !== path ||
    !('origin' in value)
  )
    return;
  const origin = value.origin;
  if (typeof origin === 'string' && (origin === list || account.test(origin)))
    return origin;
}

// El filtro es texto libre. Descartar posibles credenciales y referencias bancarias.
export function safeSearch(text: string) {
  if (
    text.length > 1024 ||
    /(?:\d[\s.-]*){6}|@|\$|s\/|\b(?:dni|cci|pin|token|clave|saldo|tarjeta|password|contraseña|cvv|otp)\b/i.test(
      text,
    )
  )
    return '';
  return text;
}

export function listState(value: unknown, path: string, accountId?: string) {
  if (
    accountId === undefined
      ? path !== list
      : !account.test(path) || path !== '/cuentas/' + accountId
  )
    return;
  if (
    !value ||
    typeof value !== 'object' ||
    !('path' in value) ||
    value.path !== path ||
    !('search' in value) ||
    typeof value.search !== 'string' ||
    !('scrollY' in value) ||
    typeof value.scrollY !== 'number' ||
    !Number.isFinite(value.scrollY) ||
    value.scrollY < 0
  )
    return;
  return { search: safeSearch(value.search), scrollY: value.scrollY };
}
