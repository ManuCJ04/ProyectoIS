# Prototipo · Panadería Bollería H.Nos Calvo S.L.

Interfaz ejecutable (Entrega 10 de Ingeniería del Software) del sistema de gestión de la panadería: pedidos online y manuales, preparación, stock y compras, reparto con avisos por WhatsApp (simulados) y calculadora de masas para el obrador.

## Web publicada

- https://manucj04.github.io/ProyectoIS/ (GitHub Pages, se actualiza con cada push a `main`)
- https://proyectois.pages.dev/ (Cloudflare Pages, réplica)

## Cómo ejecutarlo

Abre `index.html` con doble clic (Chrome, Edge o Firefox). No necesita instalación, servidor ni internet. Los datos se guardan en el navegador; **⚙ Simulación → Reiniciar datos de ejemplo** los restaura.

## Acceso

Un único inicio de sesión con correo y contraseña (`demo1234` en todas las cuentas de prueba):

- `@hnoscalvo.es` → personal (gerente, mostrador, obrador, repartidor), cada uno con su menú según su rol.
- Cualquier otro correo → cliente de la tienda online.

Credenciales completas en [CREDENCIALES.txt](CREDENCIALES.txt) y en la propia pantalla de acceso.

## Barra de sesiones (modo demo)

Cada pestaña de la barra superior es una sesión abierta. Así se puede, por ejemplo, tener abiertos un obrador y un repartidor y ver cómo interactúan sobre los mismos datos. El número de cada pestaña indica lo que tiene pendiente ese actor y cambia cuando actúan los demás. «+ Abrir sesión → Abrir otra ventana» permite ver dos sesiones lado a lado.

## Documentación

Dentro de la propia web, menú **Documentación** (también desde la pantalla de acceso):

- `#/docs/usuario` — Manual de usuario: acceso, interfaz, guía paso a paso por rol, estados del pedido, avisos de WhatsApp, errores frecuentes y FAQ.
- `#/docs/programador` — Manual del programador: arquitectura, módulos, API de los gestores, router, componentes de UI, recetas para ampliar, pruebas y paso a producción.
- `#/docs/complementaria` — Casos de uso con su pantalla, matriz de permisos, requisitos no funcionales, diagramas de estados, modelo de datos, reglas de negocio, glosario, limitaciones e historial de versiones.

Cada documento tiene índice y botón «Imprimir / guardar PDF». Las tablas de rutas, permisos, API y modelo de datos se generan en vivo a partir del código.

Versión en PDF en [`docs/pdf/`](docs/pdf/): un fichero por documento y `Documentacion_completa_HNos_Calvo.pdf` con los tres unidos (con marcadores).

## Estructura

| Ruta | Contenido |
|---|---|
| `js/store.js` | Estado, persistencia y datos de ejemplo |
| `js/model.js` | Reglas puras: diagramas de estados de Pedido y LineaStock, cálculos |
| `js/gestores.js` | Las 8 clases gestoras de la Entrega 6 (únicas que modifican el estado) |
| `js/ui.js`, `js/router.js` | Componentes homogéneos, rutas con control de acceso por rol y barra de sesiones |
| `js/views/` | Una vista por área funcional (30 casos de uso) |
| `js/views/documentacion.js` | Manual de usuario, manual del programador y documentación complementaria (menú «Documentación», también sin iniciar sesión) |
| `tests/` | Pruebas de la lógica: `node tests/run.js` |
| `docs/` | Diseño y plan de implementación |
