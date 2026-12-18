# API simulada

Desde la raíz del monorepo con Node 22.23.1 y pnpm 11.9.0:

```sh
pnpm install --frozen-lockfile
pnpm --filter @bank/mock-api dev
```

También puedes ejecutar `pnpm dev` para iniciar las aplicaciones del workspace.
Para iniciar solo la API sin reinicio automático usa `pnpm --filter @bank/mock-api start`.
Node ejecuta directamente `src/server.ts` sin dependencias de ejecución.

```sh
pnpm --filter @bank/mock-api test
pnpm check
```

Escucha en `http://127.0.0.1:3001`. Usa `PORT=4000 pnpm --filter @bank/mock-api start` para cambiar el puerto.
Permite CORS sin credenciales. Cada instancia empieza con los mismos datos ficticios.
Los cambios se pierden al reiniciar.

## Contrato JSON

| Método y ruta          | Respuesta                                              |
| ---------------------- | ------------------------------------------------------ |
| GET /api/accounts      | 200, arreglo de cuentas                                |
| GET /api/accounts/:id  | 200, una cuenta                                        |
| GET /api/movements     | 200, arreglo de movimientos con las altas al inicio    |
| GET /api/movements/:id | 200, un movimiento                                     |
| POST /api/movements    | 201, movimiento creado y cabecera Location con su ruta |

Los identificadores son cadenas. Los importes y saldos son enteros seguros en centavos.
La moneda es `PEN` o `USD`. Las fechas usan ISO 8601 en UTC.

Ejemplo de GET /api/accounts/acc-1 al iniciar:

```json
{
  "id": "acc-1",
  "name": "Cuenta diaria",
  "currency": "PEN",
  "balanceCents": 125000
}
```

La segunda cuenta, `acc-2`, opera en USD. Hay movimientos iniciales `mov-1` y `mov-2`.

### Registrar y consultar

```sh
curl -i http://127.0.0.1:3001/api/movements \
  -H 'Content-Type: application/json' \
  -d '{"accountId":"acc-1","amountCents":550,"concept":"Café","type":"debit"}'
```

Los cuatro campos son obligatorios. La cuenta debe existir, el importe debe ser
positivo y el concepto debe ser texto con contenido tras quitar espacios exteriores.
El servidor genera el ID y la fecha, toma la moneda de la cuenta e ignora campos
adicionales. `credit` suma al saldo y `debit` resta. Se permiten saldos negativos.

Ejemplo de respuesta 201 con ID y fecha ilustrativos:

```json
{
  "id": "36f4068b-07d9-4c82-bf37-430357ae1dcc",
  "accountId": "acc-1",
  "amountCents": 550,
  "currency": "PEN",
  "concept": "Café",
  "type": "debit",
  "createdAt": "2026-02-01T09:30:00.000Z"
}
```

Usa GET con la ruta devuelta en `Location`, por ejemplo
`/api/movements/36f4068b-07d9-4c82-bf37-430357ae1dcc`.
El saldo de la primera cuenta tras este único débito será de 124450 centavos.

### Simulación por solicitud

- `GET /api/accounts?delay=750` espera 750 ms. Se admiten enteros de 0 a 10000.
- `GET /api/movements?empty=true` devuelve `[]`. Solo afecta a las dos listas.
- `POST /api/movements?error=true` devuelve 500 sin guardar cambios.
- `GET /api/accounts/acc-1?delay=500&error=true` espera y luego falla.

La demora y el error funcionan en las cinco rutas. El error tiene prioridad sobre
la lista vacía. Ningún parámetro cambia las solicitudes siguientes.

### Errores

Ejemplo de respuesta 400:

```json
{
  "code": "INVALID_AMOUNT",
  "message": "El importe debe ser un entero positivo en centavos."
}
```

| HTTP | Códigos                                                                                                                                                    |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400  | INVALID_BODY (JSON inválido, objeto ausente o más de 65536 unidades UTF-16), INVALID_ACCOUNT, INVALID_AMOUNT, INVALID_CONCEPT, INVALID_TYPE, INVALID_DELAY |
| 404  | ACCOUNT_NOT_FOUND (también en POST), MOVEMENT_NOT_FOUND, NOT_FOUND                                                                                         |
| 500  | SIMULATED_ERROR                                                                                                                                            |
