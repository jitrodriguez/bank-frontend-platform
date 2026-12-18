# 010 · Demo en Vercel con Turso

Aprobada · [Plan](plan.md) · [Tareas](tasks.md)

## Objetivo y alcance

Permitir que quien evalúa la prueba abra la demo integrada o cada consumidor por separado y compruebe que un registro simulado modifica el saldo. Se usan cuatro proyectos Vercel del mismo repositorio y una base Turso para la [API simulada](../../apps/mock-api/README.md).

La base `8093a3f` contiene [Cuentas](../006-mfe-accounts/spec.md). La validación integrada depende de incorporar el Shell (004) y Movimientos (007). Se excluyen datos bancarios reales, autenticación bancaria, cambios a la librería HTTP y la migración de pruebas de la 009.

## Requisitos funcionales

- **FR-01** — La API, Cuentas, Movimientos y el Shell deben tener direcciones HTTPS independientes. Las interfaces deben identificarse como demos con datos ficticios.
- **FR-02** — Los consumidores deben funcionar de forma autónoma y como remotos del Shell. Debe poder abrirse y recargarse una ruta interna sin perder la selección. Las aplicaciones publicadas deben utilizar direcciones desplegadas.
- **FR-03** — La API desplegada debe conservar las rutas y formatos existentes. El alta de un movimiento y el cambio de saldo en Turso deben confirmarse juntos. Una nueva instancia debe poder leer lo confirmado sin reinicializar los datos.
- **FR-04** — Solo la API debe recibir credenciales de Turso. El entorno local y las pruebas deben seguir funcionando en memoria sin credenciales ni acceso a la base de la demo.
- **FR-05** — Si falla un remoto, el Shell debe mantener la navegación y permitir reintentar el panel afectado sin repetir escrituras.

- **FR-06** — La demo es pública sin login. Todos los visitantes comparten los datos ficticios. Avisar antes del registro de que el concepto será visible y debe ser ficticio.
- **FR-07** — Aceptar hasta diez registros por IP en cualquier ventana de 60 segundos. Devolver 429 al superar el límite sin modificar cuentas ni movimientos.
- **FR-08** — Solo el operador puede reiniciar manualmente los datos. Publicar una versión o reiniciar una instancia no debe borrar cambios.
- **FR-09** — Tras superar Verify monorepo en main, publicar únicamente los proyectos afectados por cambios directos o dependencias. Las pull requests solo validan.

## Criterios de aceptación

### AC-01 · Acceso independiente (FR-01, FR-02)

- **Given** — La API y los dos consumidores están desplegados.
- **When** — Se abre cada consumidor por su propia URL sin iniciar el Shell.
- **Then** — Cada uno muestra su listado ficticio y la identificación de demo. Ninguna petición se dirige a localhost.

### AC-02 · Composición y recarga (FR-01, FR-02)

- **Given** — Los cuatro proyectos están disponibles.
- **When** — Se abre directamente y se recarga `/cuentas/acc-1` en el Shell.
- **Then** — React presenta la cuenta y Vue solo sus movimientos. Los módulos y sus recursos se descargan desde sus orígenes sin errores de CORS.

### AC-03 · Persistencia (FR-03)

- **Given** — Una cuenta ficticia tiene un saldo conocido y no hay otras escrituras.
- **When** — Se registra un débito de 550 centavos, se recibe 201 y se consulta desde otra instancia de la API dentro de la misma demo.
- **Then** — El movimiento aparece una vez y el saldo disminuye exactamente 550 centavos. Recargar mantiene ambos valores.

### AC-04 · Fallo de escritura (FR-03)

- **Given** — En un entorno de prueba se fuerza un fallo entre el alta y el cambio de saldo.
- **When** — Se intenta registrar la operación y se vuelven a consultar ambas entidades.
- **Then** — La API informa del fallo sin confirmar el alta. Ni el listado ni el saldo cambian.

### AC-05 · Configuración y ejecución local (FR-04)

- **Given** — Se dispone de las compilaciones públicas y de un clon sin variables de Turso.
- **When** — Se inspeccionan los artefactos del navegador y se ejecutan las pruebas y la API en memoria.
- **Then** — Los artefactos no contienen credenciales. La API local permite consultar y registrar sin acceder a Turso.

### AC-06 · Remoto indisponible (FR-05)

- **Given** — En el detalle de cuenta falla la descarga de Movimientos.
- **When** — Se restablece el remoto y se pulsa «Reintentar».
- **Then** — La navegación y el saldo siguen disponibles. Movimientos se recupera sin enviar ningún POST.

### AC-07 · Datos compartidos (FR-06)

- **Given** — Dos visitantes sin sesión abren la demo.
- **When** — Uno registra un movimiento ficticio después de ver el aviso y el otro recarga la cuenta.
- **Then** — Ambos ven el mismo registro y saldo sin iniciar sesión.

### AC-08 · Límite compartido por IP (FR-07)

- **Given** — Una IP ha completado diez altas en menos de un minuto.
- **When** — Intenta otra desde una instancia diferente.
- **Then** — Recibe 429 sin cambios. Otra IP puede registrar. La primera recupera capacidad al expirar el registro más antiguo.

### AC-09 · Reinicio manual (FR-08)

- **Given** — Hay registros adicionales y se ha vuelto a desplegar la API.
- **When** — El operador comprueba su persistencia y ejecuta el reinicio autorizado.
- **Then** — Regresan las dos cuentas y los dos movimientos iniciales. No existe ruta pública para reiniciar.

### AC-10 · Publicación selectiva (FR-09)

- **Given** — Existe una ejecución exitosa de main y hay proyectos desplegables.
- **When** — Un cambio llega a main y supera CI.
- **Then** — Un cambio en Movimientos publica solo Movimientos. Un cambio en el cliente HTTP publica sus consumidores. Documentación o pruebas aisladas omiten la publicación. Tras un fallo se consideran los cambios acumulados desde el último éxito.
