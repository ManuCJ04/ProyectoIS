# Prototipo web — Panadería Bollería H.Nos Calvo S.L. (Entrega 10)

Fecha: 2026-12-01 · Fuente de verdad del modelo: `Trabajo/Proyecto IS/Memoria_Final_Calvo_Cordero_Sayritupac.docx` (entregas 1–9).

## 1. Intención y porqué

La Entrega 10 de Ingeniería del Software pide la **interfaz ejecutable** del sistema modelado:
- cada usuario solo accede a los procesos para los que está autorizado;
- mostrar cómo se navega por la aplicación;
- entradas (formularios) con diseño homogéneo;
- se valoran salidas (consultas, listados) y un pequeño manual de usuario;
- debe poder ejecutarse desde el zip de entrega, con credenciales de prueba documentadas.

Fecha tope: **12 de diciembre de 2026, 23:59**.

El usuario quiere que el prototipo recoja **todas las funcionalidades (los 30 CU)** y que se pueda **alternar entre lo que ve cada actor**, sobre los mismos datos, para que se vea cómo una acción de un rol repercute en los demás.

## 2. Objetivos, no-objetivos, anti-objetivos

**Objetivos**
- Los 30 casos de uso de la matriz (Entrega 3) son operativos, no solo pantallas.
- Los 8 CU detallados en la Entrega 4 (CU-04/05, 10, 18, 21, 22, 24, 26, 28) implementan su secuencia normal **y sus excepciones**.
- Los cambios de estado respetan los diagramas de estados de **Pedido** y **LineaStock** (Entrega 8). Las transiciones no permitidas no están disponibles en la interfaz.
- El flujo "pedido online hasta dejarlo listo" (diagrama de actividad, Entrega 9) se puede recorrer cambiando de actor.
- La nomenclatura (clases, gestores, métodos, estados) coincide con la memoria, para que el profesor pueda trazarla.

**No-objetivos**
- Backend real, seguridad real (hash de contraseñas) o persistencia entre navegadores.
- Integración real con WhatsApp: se simula.
- Responsive perfecto en móvil. Debe verse bien en PC y tableta; en móvil, que sea usable.

**Anti-objetivos** (fallaría aunque "funcione")
- Que requiera instalar algo, un servidor o internet para abrirse.
- Que un rol vea o pueda ejecutar un CU que no le corresponde según la matriz.
- Que los nombres o estados contradigan la memoria entregada.
- Que formularios y listados tengan estilos distintos entre pantallas (el enunciado exige homogeneidad).

## 3. Restricciones

- Se abre con **doble clic en `index.html`** (`file://`) en Chrome, Edge y Firefox.
  - Consecuencia: **no se usan módulos ES (`type="module"`) ni `fetch`** de ficheros locales, porque fallan en `file://` por CORS.
  - Se usan `<script>` clásicos en orden y un espacio de nombres global `App`.
- Sin dependencias externas ni CDN: todo el CSS, el JS y los iconos (SVG inline o emoji) van locales.
- La persistencia se guarda en `localStorage` bajo una sola clave (`calvo-demo-v1`).
  - Si el almacenamiento falla (modo privado, por ejemplo), se trabaja en memoria y se muestra un aviso discreto.
- Idioma de la interfaz: español.

## 4. Enfoques considerados

| Enfoque | Ventajas | Inconvenientes |
|---|---|---|
| **A. Web estática con JS vanilla (elegido)** | Se abre con doble clic, sin instalar nada; funciona dentro del zip; control total | Router, estado y render escritos a mano |
| B. React/Vite compilado | Mejor estructura de componentes | Necesita Node para editar; el bundle puede fallar en `file://`; más riesgo con el plazo |
| C. Con servidor (Node + SQLite) | Más "real" | El profesor tendría que instalar y arrancar; contradice "se debe poder ejecutar" |

Elegido **A** por el usuario.

## 5. Estructura de ficheros

```
prototipo IS/
  index.html            ← punto de entrada (doble clic)
  css/styles.css        ← tokens de diseño, layout, componentes (form, tabla, badge, modal, toast)
  js/
    store.js            ← estado, persistencia, datos semilla, reinicio
    model.js            ← reglas de negocio: máquinas de estado Pedido/LineaStock, cálculos
    gestores.js         ← GestorUsuarios, GestorClientes, GestorPedidos, GestorProductos,
                          GestorStock, GestorReparto, GestorNotificaciones, GestorProduccion
    ui.js               ← helpers de render: formularios homogéneos, tablas, badges, modal, toast
    router.js           ← enrutado por hash (#/rol/pantalla), control de acceso
    views/*.js          ← una vista por área: auth, cliente, pedidos, catalogo, stock,
                          reparto, obrador, usuarios, ayuda
    app.js              ← arranque
  CREDENCIALES.txt      ← usuarios de prueba (requisito de entrega)
  .gitignore            ← excluye Trabajo/
```

Las vistas **nunca modifican el estado directamente**: llaman a métodos de los gestores, que llevan los mismos nombres que en la Entrega 6 (p. ej. `GestorPedidos.realizarPedidoOnline`). Así la interfaz refleja la arquitectura modelada.

## 6. Experiencia general

### 6.1 Acceso
- Pantalla de inicio con dos entradas:
  - "Soy cliente" → login web, CU-06, con correo y contraseña; desde ahí también registro, CU-07.
  - "Acceso personal" → CU-01, con usuario y contraseña.
- Recuperar o cambiar contraseña (CU-03): formulario simulado. Muestra un toast con "se ha enviado un enlace por WhatsApp" y añade un mensaje al panel de WhatsApp.
- Cerrar sesión (CU-02) desde el menú de usuario.

### 6.2 Barra de modo demo (siempre visible arriba)
- **"Ver como"**: botones Cliente · Mostrador · Obrador · Repartidor · Gerente.
  - Cambia la sesión al usuario de prueba de ese rol sin pedir contraseña.
  - El cliente por defecto es "María López". Un desplegable permite elegir otro cliente o repartidor.
- **💬 WhatsApp (n)**: abre el panel de mensajes simulados.
- **Interruptores de simulación**: "API WhatsApp caída" y "Obrador sin conexión".
- **↺ Reiniciar demo**: restaura los datos semilla, con confirmación.
- **Botón para ocultar la barra**: así se demuestra el flujo de login real.

### 6.3 Layout
- Cabecera con el nombre del usuario y su rol.
- Menú lateral con **solo los CU de ese rol**, agrupados por módulo.
- Área de contenido.
- Si se accede por URL a una ruta no autorizada, se muestra la pantalla "Acceso no autorizado para el rol X".

### 6.4 Diseño homogéneo
Todas las entradas usan el mismo componente de formulario:
- etiqueta encima del campo;
- campos obligatorios marcados con \*;
- validación al confirmar, con los campos erróneos resaltados y el mensaje bajo cada uno;
- botones siempre en el mismo orden: [Cancelar] [Confirmar].

Todas las salidas usan el mismo componente de tabla:
- buscador y filtros arriba;
- estados como badges de color;
- acciones por fila a la derecha.

Hay un panel de "Detalle" para cada entidad. Paleta cálida de panadería (crema, marrón tostado), con colores de estado consistentes:

| Color | Estados |
|---|---|
| Gris | Pendiente / Creado |
| Azul | En preparación / En reparto |
| Ámbar | Listo / Stock bajo / Pendiente de reprogramar |
| Verde | Entregado / Disponible |
| Rojo | Cancelado / Agotado |

### 6.5 Panel WhatsApp simulado
Cajón lateral con aspecto de chat. Cada `Notificacion` muestra:
- destinatario (cliente o gerente) y teléfono;
- tipo: confirmación, en reparto, entregado, cliente ausente, alerta de stock o recuperación de contraseña;
- mensaje, hora y estado: «enviada» o «pendiente de reenvío».

Si el interruptor "API caída" está activo, las notificaciones nuevas quedan como «pendiente de reenvío» y la operación de negocio se guarda igualmente, como dictan las excepciones de los CU. El botón "Reenviar pendientes" llama a `GestorNotificaciones.reenviarPendientes()`.

## 7. Pantallas por rol (los 30 CU)

**Cliente** (portal web)
- CU-16 Catálogo: tarjetas con precio vigente con IVA, alérgenos y disponibilidad.
- CU-10 Realizar pedido online: carrito → disponibilidad → datos de entrega → resumen → confirmar.
- CU-12 Estado de mis pedidos: línea de tiempo de estados.
- CU-13 Modificar pedido: solo en «Pendiente».
- CU-14 Cancelar pedido: no permitido si ya está entregado.
- CU-09 Historial de pedidos.
- CU-08 Mis datos: modificar o darse de baja.

**PersonalMostrador**
- CU-11 Registrar pedido manual: buscar o crear cliente, canal (teléfono / WhatsApp / mostrador), líneas, entrega.
- Panel de pedidos (CU-12, CU-13, CU-14): listado filtrable por estado y canal.
- CU-15 Preparar pedido:
  - «Iniciar preparación» comprueba que hay stock (descontando lo reservado por otros pedidos en preparación);
  - «Marcar listo»;
  - «Entregar en tienda» si no va a domicilio.
- CU-07, CU-08, CU-09: gestión de clientes, alta / modificación / baja e historial.
- CU-16, CU-17, CU-18: catálogo; añadir producto y modificar producto.
- CU-20 Consultar stock: listado de LineaStock con estado.
- CU-21 Registrar albarán.
- CU-22 Ajustar stock.

**OperarioObrador**
- CU-28 Calculadora de masas: funciona con "Obrador sin conexión".
- CU-29 Tipos de masa: editar hidratación, peso por pieza, merma y porcentajes de ingredientes.
- CU-30 Producción diaria: cálculos confirmados del día y total de piezas.
- CU-20 Consultar stock: solo lectura.
- CU-15 Preparar pedido: el obrador ve la cola «En preparación» con los productos que elaborar y puede marcar listo.

**Repartidor**
- CU-25 Mi ruta: ver la ruta asignada e iniciarla. Los pedidos pasan a «En reparto» y se notifica a cada cliente.
- CU-26 Paradas en orden. En cada una: «Confirmar entrega», con cobro si procede, o «Cliente ausente», con motivo.
- CU-27 Finalizar ruta y cambiar mi disponibilidad.

**Gerente**
- Inicio con resumen de salidas:
  - pedidos de hoy por estado;
  - stock bajo o agotado;
  - rutas del día;
  - notificaciones pendientes.
- CU-04/05 Usuarios: alta con contraseña temporal, modificar datos o rol, desactivar.
- CU-17, CU-19: catálogo y precios; añadir producto, añadir o modificar precio con histórico de precios.
- CU-23 Proveedores y compras: CRUD de proveedores e historial de albaranes por proveedor.
- CU-20 Consultar stock.
- CU-24 Planificar ruta.
- CU-30 Producción diaria: consulta.

**Comunes al personal**: CU-01, CU-02, CU-03.

**ApiWhatsApp**: actor externo, representado por el panel de WhatsApp.

## 8. Reglas de negocio

### 8.1 Pedido (diagrama de estados v2)

Transiciones:

| Desde | Método | Guarda | Hacia | Efecto |
|---|---|---|---|---|
| — | `confirmarPedido()` | — | Pendiente | genera código `PED-0001…`; notificación de confirmación |
| Pendiente | `modificarPedido()` | no iniciada la preparación | Pendiente | — |
| Pendiente | `iniciarPreparacion()` | hay stock disponible | En preparación | — |
| En preparación | `marcarListo()` | — | Listo | actualizar stock (descuenta los productos) |
| Listo | `iniciarRuta()` | entregaADomicilio = true | En reparto | notificación "en reparto" |
| Listo | `entregarEnTienda()` | entregaADomicilio = false | Entregado | — |
| En reparto | `marcarPedidoEntregado()` | — | Entregado | registra cobro; notificación de entrega |
| En reparto | `clienteAusente()` | — | Pendiente de reprogramar | notificación al cliente |
| Pendiente de reprogramar | `reprogramarEntrega()` | — | Listo | se quita de la ruta y queda asignable a otra |
| Cualquier estado activo | `cancelarPedido()` | no entregado | Cancelado | si el stock ya se había descontado, se libera |

- Precondición para iniciar preparación: si no hay stock suficiente, el botón queda deshabilitado con el motivo.
- La interfaz solo ofrece las acciones válidas desde el estado actual. Hay una única función `transiciones(pedido)` en `model.js` que es la fuente de verdad.

### 8.2 LineaStock (diagrama de estados v2)

- Al crear una línea: estado **Creado**, cantidad 0.
- `registrarEntrada`, `descontar` y `ajustarCantidad` recalculan el estado:
  - cantidad = 0 → **Agotado**;
  - 0 < cantidad ≤ stockMinimo → **Stock bajo**;
  - cantidad > stockMinimo → **Disponible**.
- Al **entrar** en Stock bajo (no al seguir en él) se lanza `GestorNotificaciones.enviarAlertaStock`, dirigida al gerente.
- El ajuste exige cantidad ≥ 0 y un motivo: merma, rotura o error de conteo.

Las LineaStock cubren tanto **productos terminados** (unidades) como **ingredientes** (kg / l).

- El pedido descuenta las LineaStock de producto al marcarse listo.
- Productos: al pasar a «Agotado» se marcan como no disponibles para la venta, y al pasar a «Disponible» desde «Agotado» o «Creado» se vuelven a marcar disponibles, como indica el diagrama. Entre «Agotado» y «Stock bajo» el diagrama no lo indica, así que el producto sigue no disponible hasta que el mostrador lo reactive.
- El albarán puede añadir a cualquiera de los dos tipos.

### 8.3 Pedido online (CU-10 y diagrama de actividad)

- `comprobarDisponibilidad`: avisa de qué líneas superan el stock disponible del producto, para que el cliente ajuste las cantidades.
- `validarDatos`:
  - teléfono de 9 dígitos;
  - fecha y hora de entrega futuras;
  - cantidades > 0;
  - dirección obligatoria si es a domicilio.
- El total se calcula con IVA a partir del `Precio` vigente de cada producto (`calcularTotal`).

El pedido manual (CU-11) usa las mismas validaciones y también envía la confirmación por WhatsApp. Un cliente solo ve, modifica o cancela sus propios pedidos.

### 8.4 Albarán (CU-21)
- Se rechaza el registro si se repite la combinación número + proveedor (`esDuplicado`).
- Las líneas deben tener cantidad > 0.
- El total del albarán es la suma de cantidad × precio.

### 8.5 Rutas (CU-24, CU-25, CU-27)

**Planificar** (CU-24):
- Se elige fecha, zona y un repartidor con `disponible = true`.
- Se eligen pedidos «Listo» con entrega a domicilio que no estén ya en otra ruta.
- Las paradas se ordenan con flechas ↑↓, lo que fija `PuntoReparto.orden`.
- Estado inicial de la ruta: «planificada».
- Excepciones: no se crean rutas vacías; si no hay repartidores disponibles, se muestra un aviso.

**Iniciar y finalizar**:
- `iniciarRuta`: la ruta pasa a «en curso» y sus pedidos a «En reparto».
- `finalizarRuta`: solo cuando todas las paradas están resueltas. La ruta pasa a «finalizada».
- Disponibilidad del repartidor (secuencia «Notificar al cliente»): planificar no la cambia; la cambia el propio repartidor con `actualizarDisponibilidad()`. La interfaz la llama tras `iniciarRuta()` (no disponible) y tras `finalizarRuta()` (disponible).

### 8.6 Usuarios (CU-04/05)
- `nombreUsuario` debe ser único.
- No se puede desactivar al último gerente activo.
- No hay borrado físico: se pone `activo = false`, y un usuario inactivo no puede iniciar sesión.

### 8.7 Calculadora de masas (CU-28)

**Entradas**:
- TipoMasa;
- número de piezas *o* peso objetivo en kg;
- temperatura ambiente en °C;
- humedad relativa en %.

**Fórmula** (decisión mía, documentada en pantalla como "fórmula del prototipo"):
- `pesoMasa = piezas × pesoPorPieza / (1 − mermaCoccion)`
- Hidratación ajustada:
  - `hidr = hidratación − 0,5 pp` por cada 10 % de humedad por encima del 60 %;
  - `+0,5 pp` por cada 10 % por debajo.
- Levadura ajustada: `lev = %levadura × (1 − 0,03 × (T − 24))`, acotada entre 50 % y 150 % del valor base.
- `harina = pesoMasa / (1 + hidr + %sal + lev + otros%)`. El resto de ingredientes se calcula como `harina × %`.
- `tandas = ceil(pesoMasa / 120 kg)`, que es la capacidad de la amasadora (decisión mía).

**Comprobación de stock** (`comprobarStock`):
- Con conexión: compara los gramos con las LineaStock de ingredientes y avisa si falta algo, sin bloquear.
- Con "Obrador sin conexión": se omite y el cálculo queda marcado "pendiente de sincronizar". Al volver la conexión se sincroniza automáticamente.

**Confirmar producción**: añade el cálculo a la `ProduccionDiaria` de hoy.

## 9. Datos semilla

**Usuarios** (contraseña de todos: `demo1234`, recogida también en `CREDENCIALES.txt`):

| Usuario | Persona | Rol |
|---|---|---|
| `joseluis` | José Luis | Gerente |
| `julia` | Julia Fernández | Gerente |
| `ana.mostrador` | Ana Ruiz | PersonalMostrador |
| `obrador` | Pedro Sánchez | OperarioObrador |
| `josefrancisco` | José Francisco | Repartidor, con la ruta #1 en curso (no disponible) |
| `repartidor2` | Luis Gómez | Repartidor, disponible para planificar nuevas rutas |

**Clientes**: 4 clientes, de los cuales `maria@demo.es / demo1234` es el cliente por defecto. Mezcla de particulares y un bar local.

**Productos (≈12)**, con categoría, unidad, alérgenos, IVA (4 % pan común, 10 % bollería) y precio vigente más uno histórico:
- pan candeal, pan de pueblo, torta, barra, pan integral;
- magdalenas, perrunillas, roscas fritas, bizcocho, hojaldres, flores fritas, rosquillas.

**Ingredientes (≈8)**: harina, agua, sal, levadura, azúcar, aceite, huevos y manteca. Al menos uno arranca en Stock bajo y otro en Agotado, para que se vea.

**Proveedores**: 3 (harinera, levaduras y distribuidor de azúcar/aceite), con 2 albaranes históricos.

**Pedidos (≈10) repartidos por todos los estados**:
- 2 Pendiente;
- 1 En preparación;
- 3 Listo (2 a domicilio, para poder planificar ruta);
- 1 En reparto, dentro de una ruta en curso de José Francisco;
- 1 Pendiente de reprogramar;
- 1 Entregado;
- 1 Cancelado.

**Tipos de masa**: 3 (pan candeal, torta y masa de bollería), con porcentajes.

**Producción**: un cálculo ya confirmado hoy.

**Notificaciones**: algunas ya enviadas y una «pendiente de reenvío».

## 10. Ayuda y manual

La página "Ayuda", accesible desde todos los roles, contiene:
1. El mapa de navegación por rol: árbol de menús con los CU.
2. El manual de usuario breve por rol.
3. La tabla de credenciales.
4. Un "Recorrido guiado" de 8 pasos que sigue el diagrama de actividad. Cada paso tiene un botón que cambia al rol correcto y abre la pantalla correspondiente.

El texto está pensado para poder copiarse a la memoria de la Entrega 10.

## 11. Qué queda a criterio del constructor
- Detalle visual: tipografía del sistema y espaciados, dentro de la paleta indicada.
- Textos exactos de los mensajes de WhatsApp.
- Paginación de tablas: no hace falta con este volumen de datos.

## 12. Decisiones tomadas por Claude (a revisar)
- Seguir la **memoria** frente al `.txt` de clases de la Entrega 3 cuando difieren.
- La fórmula de la calculadora de masas y la capacidad de 120 kg por tanda.
- El stock se **comprueba** al iniciar la preparación y se **actualiza al marcar listo**, como dice el diagrama de estados de Pedido (`marcarListo() / actualizar stock`). Cancelar solo devuelve stock si ya se había descontado.
- Ampliaciones aceptadas que no están en los documentos: WhatsApp a la gerencia (pedido nuevo, entrega, ausencia, cancelación, fin de ruta), bandeja de WhatsApp por usuario, acceso único por dominio de correo y barra de sesiones de la demo.
- Los nombres de los empleados se toman del organigrama; Ana Ruiz, Pedro Sánchez, Luis Gómez y los clientes son inventados.
- Persistencia en `localStorage` con botón de reinicio, y cliente por defecto María López.
