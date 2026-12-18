# Demo pública 010

[Shell](https://bank-demo-shell.vercel.app) · [Cuentas](https://bank-demo-accounts.vercel.app/cuentas) · [Movimientos](https://bank-demo-movements.vercel.app/movimientos) · [API](https://bank-demo-api.vercel.app/api/accounts)

Demo independiente sin login. Todo el contenido es público y compartido. Utilizar solo conceptos ficticios. Las operaciones cambian los datos de la demo hasta que el operador los reinicia. El límite es de diez altas confirmadas por IP en 60 segundos. La API devuelve 429 al excederlo y 503 si no puede completar la operación. No repetir automáticamente un POST. La cuota se guarda con HMAC de la IP de Vercel y las entradas vencidas se purgan al registrar.

## Preparación

Usar Node y pnpm del monorepo, las CLI de Turso y Vercel autenticadas y los proyectos indicados. Desde la raíz ejecutar `pnpm install --frozen-lockfile` y `pnpm build`. En la primera publicación se usaron los árboles de trabajo de la 004 y la 007 porque aún no se habían fusionado. Compilar sus dependencias antes de usar rutas externas. La publicación automática utiliza exclusivamente el código integrado en main.

## Base y credenciales

La base exclusiva es `bank-frontend-demo`. Para crear tablas y añadir los datos que falten, ejecutar en una subshell las siguientes instrucciones. No se borran registros existentes.

```sh
(
  set -e
  export TURSO_DATABASE_URL="$(turso db show bank-frontend-demo --url)"
  export TURSO_AUTH_TOKEN="$(turso db tokens create bank-frontend-demo -e 1d)"
  node --experimental-strip-types apps/mock-api/src/admin.ts init
)
```

Solo en producción de bank-demo-api configurar TURSO_DATABASE_URL, TURSO_AUTH_TOKEN y DEMO_IP_SECRET (clave aleatoria de 32 bytes). Usar secretos de Vercel. El token desplegado dura **30 días desde el 18 de diciembre de 2026** y permite escritura en esta base. Renovarlo antes del 17 de enero de 2027. Tras vincular la carpeta de la API, sustituir el token y volver a publicar la API.

```sh
cd .demo-build/api
token=$(turso db tokens create bank-frontend-demo -e 30d) && printf '%s' "$token" | vercel env add TURSO_AUTH_TOKEN production --sensitive --force
unset token
vercel deploy --prod --yes
```

## Publicación automática

En GitHub Actions configurar el secreto de repositorio `VERCEL_TOKEN` con acceso a los cuatro proyectos de la demo. Sus identificadores públicos están en [CI](../.github/workflows/ci.yml). Renovar el token antes de su vencimiento. Mantener las credenciales de Turso en Vercel y evitar una segunda publicación automática desde la integración Git de Vercel.

Cada push a main, incluidos los merges, debe superar **Verify monorepo**. El job **Deploy affected projects** calcula los cambios acumulados desde el último push exitoso del workflow. Si no hay historial disponible utiliza el commit anterior al push. Las PR ejecutan las pruebas sin publicar.

- Cambiar una aplicación publica esa aplicación. Los paquetes compartidos afectan a sus consumidores según el lockfile. Las URL estables permiten actualizar un remoto sin reconstruir el Shell.
- Cambiar `deploy/api.sh` afecta a la API y cambiar `deploy/frontend.sh` afecta a las tres interfaces disponibles. La primera integración de ambos scripts selecciona todos los proyectos con entrada desplegable.
- La documentación y los archivos de prueba aislados se omiten. Los cambios de configuración común de Node, pnpm o TypeScript pueden afectar a todos.
- La publicación sigue el orden API, Cuentas, Movimientos y Shell. Si falla a mitad, los proyectos ya publicados conservan su versión. Corregir la causa y repetir el job fallido si el commit sigue en la punta de main. El siguiente push también recoge los cambios pendientes y puede volver a publicar proyectos del intento parcial.

Desde una copia limpia con Ruby 3.2 o superior, ejecutar `ruby deploy/affected.test.rb` y `ruby deploy/affected.rb <sha-base>` para comprobar la selección sin publicar.

## Publicación manual

Desde la raíz, preparar la función y vincularla a su proyecto. La primera publicación requiere configurar los secretos antes de desplegar.

```sh
sh deploy/api.sh
(cd .demo-build/api && vercel link --project bank-demo-api --yes && vercel deploy --prod --yes)
```

Para las interfaces, publicar únicamente la salida estática. El script acepta como segundo parámetro opcional la raíz del worktree de cada app. Si cambian los dominios, configurar VITE_API_BASE_URL incluyendo el sufijo /api, ACCOUNTS_URL y MOVEMENTS_URL sin barra final.

```sh
for app in accounts movements shell; do
  out=$(sh deploy/frontend.sh "$app") || exit 1
  (cd "$out" && vercel link --project "bank-demo-$app" --yes && vercel deploy --prod --yes) || exit 1
done
```

## Reinicio manual

Solo el operador puede hacerlo desde consola. Esta acción elimina los movimientos añadidos y las cuotas, y restaura los saldos y movimientos iniciales. En el bloque de inicialización anterior sustituir `init` por `reset-demo-confirmed` únicamente cuando se quiera descartar el estado compartido. No hay ruta HTTP de reinicio.
