# Prototipo · Panadería Bollería H.Nos Calvo S.L.

Interfaz ejecutable (Entrega 10 de Ingeniería del Software) del sistema de gestión de la panadería: pedidos online y manuales, preparación, stock y compras, reparto con avisos por WhatsApp (simulados) y calculadora de masas para el obrador.

## Cómo ejecutarlo

Abre `index.html` con doble clic (Chrome, Edge o Firefox). No necesita instalación, servidor ni internet. Los datos se guardan en el navegador; **⚙ Simulación → Reiniciar datos de ejemplo** los restaura.

## Acceso

Un único inicio de sesión con correo y contraseña (`demo1234` en todas las cuentas de prueba):

- `@hnoscalvo.es` → personal (gerente, mostrador, obrador, repartidor), cada uno con su menú según su rol.
- Cualquier otro correo → cliente de la tienda online.

Credenciales completas en [CREDENCIALES.txt](CREDENCIALES.txt) y en la propia pantalla de acceso.

## Barra de sesiones (modo demo)

Cada pestaña de la barra superior es una sesión abierta. Así se puede, por ejemplo, tener abiertos un obrador y un repartidor y ver cómo interactúan sobre los mismos datos. El número de cada pestaña indica lo que tiene pendiente ese actor y cambia cuando actúan los demás. «+ Abrir sesión → Abrir otra ventana» permite ver dos sesiones lado a lado.

## Estructura

| Ruta | Contenido |
|---|---|
| `js/store.js` | Estado, persistencia y datos de ejemplo |
| `js/model.js` | Reglas puras: diagramas de estados de Pedido y LineaStock, cálculos |
| `js/gestores.js` | Las 8 clases gestoras de la Entrega 6 (únicas que modifican el estado) |
| `js/ui.js`, `js/router.js` | Componentes homogéneos, rutas con control de acceso por rol y barra de sesiones |
| `js/views/` | Una vista por área funcional (30 casos de uso) |
| `tests/` | Pruebas de la lógica: `node tests/run.js` |
| `docs/` | Diseño y plan de implementación |
