import { useState, type ReactNode } from 'react';
import type { ResourceState } from '@bank/http-client';
import type { Context, Account } from './index';
import logo from './assets/bcp-white.svg';
import symbol from './assets/bcp-light.svg';
import css from './panel.css?inline';

const paths = {
  wallet:
    'M20 9V6H5a2 2 0 0 1 0-4h13v4M3 4v15a2 2 0 0 0 2 2h15v-5M22 10h-6a3 3 0 0 0 0 6h6zM17 13h.1',
  bank: 'M2 9l10-6 10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
  arrow: 'M9 6l6 6-6 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  hide: 'M3 3l18 18M6 7q-2 1-4 5 5 8 13 7M9 5q8-2 13 7l-3 4M10 10a3 3 0 0 0 4 4',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v5m0-9v.2',
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
function money(a: Account) {
  const prefix = a.currency === 'PEN' ? 'S/' : 'US$';
  const cents = Math.abs(a.balanceCents);
  return (
    prefix +
    ' ' +
    (a.balanceCents < 0 ? '-' : '') +
    Math.floor(cents / 100).toLocaleString('es-PE') +
    '.' +
    String(cents % 100).padStart(2, '0')
  );
}
const currency = { PEN: 'Soles', USD: 'Dólares' };
interface Props {
  context: Context;
  state: ResourceState<Account[]>;
  load: () => void;
  id: string | null | undefined;
}
export function Panel({
  context,
  state: { data, loading, error },
  load,
  id,
}: Props) {
  const [hidden, setHidden] = useState(false);
  const standalone = context.mode === 'standalone';
  function link(href: string, content: ReactNode, kind: string) {
    return (
      <a
        className={kind}
        href={href}
        onClick={(e) => {
          if (
            e.button === 0 &&
            !e.metaKey &&
            !e.ctrlKey &&
            !e.shiftKey &&
            !e.altKey
          ) {
            e.preventDefault();
            context.navigate(href);
          }
        }}
      >
        {content}
      </a>
    );
  }
  const detail = data?.[0];
  const missing = id && error?.type === 'HTTP' && error.status === 404;
  const amount = (item: Account) => (hidden ? '••••••' : money(item));
  return (
    <div className={'bank-accounts ' + (standalone ? 'solo' : 'embedded')}>
      <style>{css}</style>
      {standalone && (
        <header>
          <div>
            <img src={logo} width="92" height="24" alt="BCP" />
            <span>Demo · Banca por internet</span>
          </div>
        </header>
      )}
      <section aria-label={standalone ? 'Cuentas' : undefined}>
        {id !== undefined &&
          link(
            '/cuentas',
            <>
              <Icon name="back" />
              Volver a mis cuentas
            </>,
            'back',
          )}
        <div className="title">
          <h1>
            {id === null
              ? 'Página no encontrada'
              : id
                ? 'Detalle de cuenta'
                : 'Mis cuentas'}
          </h1>
          {!!data?.length && !error && (
            <button type="button" onClick={() => setHidden(!hidden)}>
              <Icon name={hidden ? 'hide' : 'eye'} />
              {hidden ? 'Mostrar' : 'Ocultar'} {id ? 'saldo' : 'saldos'}
            </button>
          )}
        </div>
        {id === null ? null : loading ? (
          <p className="loading" role="status">
            <span aria-hidden="true">
              <img src={symbol} width="32" height="32" alt="" />
            </span>
            Cargando {id ? 'cuenta' : 'cuentas'}…
          </p>
        ) : error ? (
          <div role="alert" className="notice">
            {missing ? (
              'Esta cuenta no existe.'
            ) : (
              <>
                <p>No pudimos cargar {id ? 'la cuenta' : 'tus cuentas'}.</p>
                <button type="button" onClick={load}>
                  Reintentar
                </button>
              </>
            )}
          </div>
        ) : !detail ? (
          <p role="status" className="notice">
            Aún no tienes cuentas para mostrar.
          </p>
        ) : id ? (
          <article>
            <div className="identity">
              <span className="symbol">
                <Icon name="wallet" />
              </span>
              <h2>{detail.name}</h2>
            </div>
            <div className="balance">
              Saldo disponible<strong>{amount(detail)}</strong>
            </div>
            <dl>
              <dt>Moneda</dt>
              <dd>
                {currency[detail.currency]} ({detail.currency})
              </dd>
              <dt>Referencia</dt>
              <dd>{detail.id}</dd>
            </dl>
          </article>
        ) : (
          <ul>
            {data.map((item) => (
              <li key={item.id}>
                {link(
                  '/cuentas/' + encodeURIComponent(item.id),
                  <>
                    <span className="symbol">
                      <Icon
                        name={item.currency === 'PEN' ? 'wallet' : 'bank'}
                      />
                    </span>
                    <span className="name">
                      <strong>{item.name}</strong>
                      {currency[item.currency]} · {item.currency}
                    </span>
                    <span className="available">
                      Disponible<strong>{amount(item)}</strong>
                    </span>
                    <Icon name="arrow" />
                  </>,
                  'row',
                )}
              </li>
            ))}
          </ul>
        )}
        {standalone && (
          <small>
            <Icon name="info" />
            Entorno de demostración con datos ficticios
          </small>
        )}
      </section>
    </div>
  );
}
