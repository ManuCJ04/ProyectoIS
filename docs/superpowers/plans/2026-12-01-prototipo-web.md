# Prototipo web H.Nos Calvo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web estática (doble clic en `index.html`) que implementa los 30 CU con cambio de actor sobre datos compartidos.

**Architecture:** Scripts clásicos que comparten `window.App`. Las capas son `store` (estado + localStorage), `model` (reglas puras: máquinas de estado, cálculos, validaciones), `gestores` (los 8 gestores de la Entrega 6, únicos que mutan el estado), `ui`/`router` (componentes homogéneos, enrutado por hash con control de acceso) y `views/*` (una por área). La lógica se prueba en Node cargando los mismos ficheros en un contexto `vm`.

**Tech Stack:** HTML + CSS + JS vanilla (ES2017, sin módulos). Tests con Node 24 (`node tests/run.js`).

**Spec:** `docs/superpowers/specs/2026-12-01-prototipo-web-design.md`

## Global Constraints
- Se abre con `file://`: sin `type="module"`, sin `fetch`, sin CDN ni dependencias.
- Persistencia en una sola clave `localStorage` `calvo-demo-v1`. Si falla, se trabaja en memoria con un aviso.
- Nombres de gestores, métodos y estados idénticos a la memoria (Entrega 6/8).
- Estados de Pedido: `Pendiente`, `En preparación`, `Listo`, `En reparto`, `Pendiente de reprogramar`, `Entregado`, `Cancelado`.
- Estados de LineaStock: `Creado`, `Disponible`, `Stock bajo`, `Agotado`.
- Contraseña de todas las cuentas demo: `demo1234`.
- Interfaz en español; formularios y tablas generados siempre con los mismos helpers de `ui.js`.

## Review Focus
- **JSON guardado corrupto o de otra versión** → se reinicia a la semilla, no queda la pantalla en blanco (test en Task 1).
- **Acción sobre un pedido que otro rol ya ha cambiado** (pestaña desactualizada) → el gestor revalida la transición y rechaza con un mensaje (test en Task 2/3).
- **Decimales con coma** ("1,5") en campos de kg / precio / IVA → se aceptan (`ui.num` / `model.parseNum`; test en Task 2).
- **Fecha de entrega en el pasado o vacía** → error en el campo, no se crea el pedido (test en Task 2).
- **Cancelar un pedido que está en una ruta** → se quita de la ruta y se libera el stock si ya se había descontado (test en Task 3).

## Estado (`App.store.state`)
`usuarios, clientes, productos, precios, ingredientes, lineasStock, proveedores, albaranes, ajustes, pedidos, rutas, notificaciones, tiposMasa, calculos, sim{apiCaida, obradorOffline}, sesion{tipo:'personal'|'cliente', id}|null, ui{demoBar}, seq{}`.
Formas de cada entidad: ver `js/store.js` (`seed()`), que es la referencia.

---

### Task 1: Base, store, semilla y harness de tests
**Files:** Create `index.html`, `css/styles.css` (tokens + layout), `js/store.js`, `tests/run.js`, `tests/store.test.js`, `CREDENCIALES.txt`
**Produces:** `App.store.{state, load(), save(), reset(), nextId(entity):number}`, `App.store.seed():State`, `App.hoy():string(YYYY-MM-DD)`.
- [ ] Test: `reset()` crea 6 usuarios, ≥12 productos, pedidos en los 7 estados, ≥1 LineaStock en `Stock bajo` y otra en `Agotado`; `load()` con JSON inválido o `version !== 1` → vuelve a la semilla.
- [ ] Implementar y `node tests/run.js` → PASS. Commit.

### Task 2: model.js — reglas puras
**Produces:**
- `App.model.transiciones(pedido):string[]`, con nombres de método válidos desde su estado.
- `estadoLinea(cantidad, stockMinimo):string`.
- `calcularTotal(lineas):{base, iva, total}`.
- `validarPedido(datos, ahora):{ok, campos:{campo:msg}}`.
- `calcularMasa(tipoMasa, ingredientes, {piezas?, pesoKg?, temperatura, humedad}):{pesoTotal, numeroTandas, numeroPiezas, gramos:{nombre:g}}`.
- `parseNum(str):number|NaN`.

**Tests:**
- Transiciones según la tabla del spec §8.1.
- Estados de LineaStock en los límites 0 / =mínimo / >mínimo.
- Masa: 100 piezas × 0,5 kg con merma 0,1 → pesoTotal 55,56 kg y 1 tanda; T = 30 °C reduce la levadura un 18 %.
- Validaciones de teléfono (9 dígitos), fecha pasada, cantidad 0 y dirección vacía a domicilio.
- `parseNum("1,5") === 1.5`.

- [ ] Tests → FAIL. Implementar. Tests → PASS. Commit.

### Task 3: gestores.js — los 8 gestores
**Produces** (lanzan `App.ErrorNegocio(msg, campos?)` ante una excepción de CU):
- `GestorUsuarios.{iniciarSesion, cerrarSesion, recuperarContrasena, cambiarContrasena, añadirUsuario, modificarUsuarioYRol, eliminarUsuario}`
- `GestorClientes.{iniciarSesionCliente, añadirCliente, modificarCliente, eliminarCliente, consultarCliente}`
- `GestorPedidos.{comprobarDisponibilidad, realizarPedidoOnline, registrarPedidoManual, consultarEstadoPedido, modificarPedido, cancelarPedido, iniciarPreparacion, marcarListo, entregarEnTienda, reprogramarEntrega}`
- `GestorProductos.{consultarCatalogo, seleccionarProducto, validarDatos, añadirProducto, modificarProducto, añadirPrecio, modificarPrecio, precioVigente}`
- `GestorStock.{consultarStock, listarStock, registrarMercancia, ajustarStock, descontarStock, consultarHistorialCompras, añadirProveedor, modificarProveedor}`
- `GestorReparto.{pedidosPlanificables, planificarRuta, quitarPedidoDeRuta, consultarRutaAsignada, iniciarRuta, marcarPedidoEntregado, registrarClienteAusente, finalizarRuta, actualizarDisponibilidad}`
- `GestorNotificaciones.{notificar, notificarEntrega, enviarConfirmacionPedido, enviarAlertaStock, reenviarPendientes}`
- `GestorProduccion.{listarTiposMasa, calcularMasa, confirmarProduccion, modificarTipoMasa, consultarProduccionDiaria, sincronizar}`

**Tests:** cada excepción de la Entrega 4:
- stock insuficiente;
- datos inválidos;
- API caída → «pendiente de reenvío» y el pedido se guarda;
- albarán duplicado;
- cantidad negativa;
- sin pedidos listos o sin repartidor;
- cliente ausente → reprogramar;
- último gerente;
- nombreUsuario duplicado;
- obrador offline → cálculo sin comprobación de stock y marcado no sincronizado.

Además:
- La alerta de stock se envía solo al **entrar** en Stock bajo.
- Una acción sobre un pedido en un estado ya cambiado → `ErrorNegocio`.

- [ ] Tests → FAIL. Implementar. PASS. Commit.

### Task 4: Shell de la app
**Files:** `js/ui.js`, `js/router.js`, `js/views/auth.js`, `js/app.js`, CSS de componentes.
**Produces:**
- `App.ui.{h, form(def), table(def), badge(estado), modal, toast, confirm, run(fn), money, fecha}`
- `App.router.{register(ruta, {roles, menu, grupo, titulo, render}), go(ruta), render()}`
- `App.MENU`, generado desde las rutas registradas.

Contenido: login cliente / personal, barra demo (Ver como, WhatsApp, interruptores, reiniciar, ocultar), panel de WhatsApp, menú lateral por rol y pantalla "Acceso no autorizado".
- [ ] Verificación manual en navegador. Commit.

### Task 5–8: Vistas por rol
- **Task 5:** `views/cliente.js` — CU-06…10, 12–14, 16.
- **Task 6:** `views/pedidos.js` (CU-11, 12–15), `views/clientes.js` (CU-07–09), `views/catalogo.js` (CU-16–19), `views/stock.js` (CU-20–23).
- **Task 7:** `views/obrador.js` (CU-28–30, cola de CU-15), `views/reparto.js` (CU-24–27).
- **Task 8:** `views/usuarios.js` (CU-03–05), `views/gerente.js` (inicio con resumen), `views/ayuda.js` (mapa, manual, credenciales, recorrido guiado).

Cada task: verificación en navegador recorriendo los CU de la task. Commit.

### Task 9: Verificación final
Recorrido completo con Playwright del flujo del diagrama de actividad cambiando de actor, sin errores en consola, y `node tests/run.js` en verde.
