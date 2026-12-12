/* Documentación: manual de usuario, manual del programador y documentación complementaria.
   Las partes que dependen del código (rutas, casos de uso por pantalla, API de los gestores,
   modelo de datos y transiciones de estados) se generan en vivo para que no se desactualicen. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router;
  var ROLES = ['Cliente', 'PersonalMostrador', 'OperarioObrador', 'Repartidor', 'Gerente'];

  /* ───────────── Helpers de maquetación ───────────── */
  /* Al generar los PDF se abre la página con ?pdf=1: los enlaces internos (#/ruta) se escriben
     absolutos a la web publicada para que sigan funcionando dentro del PDF. */
  var PDF = /[?&]pdf=1(&|$)/.test(location.search);
  function enlaceInterno(ruta) { return PDF ? 'https://manucj04.github.io/ProyectoIS/' + ruta : ruta; }
  /** Mini-marcado: `código`, **negrita** y [texto](#/ruta). El texto se escapa antes. */
  function md(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\(((?:#\/|https:\/\/)[^)\s]*)\)/g, '<a href="$2">$1</a>')
      .replace(/href="(#\/[^"]*)"/g, function (m, r) { return 'href="' + enlaceInterno(r) + '"'; });
  }
  function celda(x, tag) { return typeof x === 'string' || typeof x === 'number' ? h(tag || 'td', { html: md(x) }) : h(tag || 'td', null, x); }
  function P(s) { return h('p', { html: md(s) }); }
  function H(s) { return h('h3', { class: 'doc-h3', html: md(s) }); }
  function UL(items) { return h('ul', { class: 'doc-list' }, items.map(function (x) { return typeof x === 'string' ? h('li', { html: md(x) }) : h('li', null, x); })); }
  function OL(items) { return h('ol', { class: 'doc-list' }, items.map(function (x) { return typeof x === 'string' ? h('li', { html: md(x) }) : h('li', null, x); })); }
  function T(cab, filas, cls) {
    return h('div', { class: 'table-scroll doc-tabla' }, h('table', { class: 'table table-mini ' + (cls || '') },
      h('thead', null, h('tr', null, cab.map(function (c) { return celda(c, 'th'); }))),
      h('tbody', null, filas.map(function (f) { return h('tr', null, f.map(function (c) { return celda(c); })); }))));
  }
  function PRE(code) { return h('pre', { class: 'doc-pre' }, h('code', null, code)); }
  function NOTA(s, tipo) { return h('div', { class: 'aviso aviso-' + (tipo || 'info') + ' doc-nota', html: md(s) }); }
  function S(id, titulo) { return { id: id, titulo: titulo, hijos: Array.prototype.slice.call(arguments, 2) }; }

  var WEB = 'https://manucj04.github.io/ProyectoIS/';
  var WEB_ALT = 'https://proyectois.pages.dev/';
  var DOCS = [
    { path: 'docs/usuario', menu: 'Manual de usuario', icono: '📘', titulo: 'Manual de usuario' },
    { path: 'docs/programador', menu: 'Manual del programador', icono: '🛠️', titulo: 'Manual del programador' },
    { path: 'docs/complementaria', menu: 'Documentación complementaria', icono: '📚', titulo: 'Documentación complementaria' }
  ];

  /** Página de documento: pestañas, índice, secciones numeradas e impresión. */
  function documento(actual, intro, secciones, rol) {
    var def = DOCS.filter(function (d) { return d.path === actual; })[0];
    function ir(id) { var el = document.getElementById('doc-' + id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    var indice = h('nav', { class: 'card doc-indice', 'aria-label': 'Índice' },
      h('h2', { class: 'card-title' }, 'Índice'),
      h('ol', null, secciones.map(function (s) { return h('li', null, h('button', { type: 'button', class: 'linklike', onclick: function () { ir(s.id); } }, s.titulo)); })));
    return ui.page(def.titulo, null,
      [ui.btn('🖨 Imprimir / guardar PDF', function () { document.querySelectorAll('.doc-det').forEach(function (d) { d.open = true; }); window.print(); }, 'btn-sec btn-sm'),
        !rol ? ui.btn('← Volver al acceso', function () { R.go('login'); }, 'btn-sec btn-sm') : null],
      h('div', { class: 'tabs doc-tabs', role: 'tablist' }, DOCS.map(function (d) {
        return h('a', { href: '#/' + d.path, role: 'tab', class: 'tab' + (d.path === actual ? ' activo' : ''), 'aria-selected': String(d.path === actual) }, d.icono + ' ' + d.menu);
      })),
      h('div', { class: 'doc-intro' }, intro.map(P),
        h('p', { class: 'doc-web' }, '🌐 Versión en línea: ', h('a', { href: WEB + '#/' + actual }, WEB + '#/' + actual),
          h('span', { class: 'muted small' }, ' · Aplicación: ', h('a', { href: WEB }, WEB), ' · Réplica: ', h('a', { href: WEB_ALT }, WEB_ALT)))),
      indice,
      secciones.map(function (s, i) {
        return h('section', { class: 'card doc-sec', id: 'doc-' + s.id },
          h('div', { class: 'doc-sec-head' }, h('h2', { class: 'card-title' }, (i + 1) + '. ' + s.titulo),
            h('button', { type: 'button', class: 'linklike small doc-arriba', onclick: function () { window.scrollTo({ top: 0, behavior: 'smooth' }); } }, '↑ Índice')),
          s.hijos);
      }),
      h('p', { class: 'muted small doc-pie' }, 'Panadería Bollería H.Nos Calvo S.L. · Prototipo de la Entrega 10 de Ingeniería del Software · Datos ficticios · ', h('a', { href: WEB }, WEB)));
  }

  /* ───────────── Datos derivados del código ───────────── */
  var CASOS = [
    ['01', 'Iniciar sesión (personal)', 'Seguridad y Usuarios', 'Gerente, Mostrador, Repartidor, Obrador'],
    ['02', 'Cerrar sesión', 'Seguridad y Usuarios', 'Gerente, Mostrador, Repartidor, Obrador'],
    ['03', 'Recuperar / cambiar contraseña', 'Seguridad y Usuarios', 'Gerente, Mostrador, Repartidor, Obrador'],
    ['04', 'Añadir usuario', 'Seguridad y Usuarios', 'Gerente'],
    ['05', 'Modificar / desactivar usuario y rol', 'Seguridad y Usuarios', 'Gerente'],
    ['06', 'Iniciar sesión (cliente web)', 'Clientes', 'Cliente'],
    ['07', 'Registrar cliente', 'Clientes', 'Cliente, PersonalMostrador'],
    ['08', 'Modificar / eliminar cliente', 'Clientes', 'Cliente, PersonalMostrador'],
    ['09', 'Consultar historial de pedidos', 'Clientes', 'Cliente, PersonalMostrador'],
    ['10', 'Realizar pedido online', 'Pedidos', 'Cliente, ApiWhatsApp'],
    ['11', 'Registrar pedido manual', 'Pedidos', 'PersonalMostrador, ApiWhatsApp'],
    ['12', 'Consultar estado del pedido', 'Pedidos', 'Cliente, PersonalMostrador'],
    ['13', 'Modificar pedido', 'Pedidos', 'Cliente, PersonalMostrador'],
    ['14', 'Cancelar pedido', 'Pedidos', 'Cliente, PersonalMostrador'],
    ['15', 'Preparar pedido y marcar listo', 'Pedidos', 'PersonalMostrador, OperarioObrador'],
    ['16', 'Consultar catálogo', 'Catálogo y Precios', 'Cliente, PersonalMostrador'],
    ['17', 'Añadir producto', 'Catálogo y Precios', 'PersonalMostrador, Gerente'],
    ['18', 'Modificar producto', 'Catálogo y Precios', 'PersonalMostrador'],
    ['19', 'Añadir / modificar precio', 'Catálogo y Precios', 'Gerente'],
    ['20', 'Consultar stock', 'Stock y Compras', 'PersonalMostrador, Obrador, Gerente'],
    ['21', 'Registrar mercancía / albarán', 'Stock y Compras', 'PersonalMostrador'],
    ['22', 'Registrar ajustes / eliminación de stock', 'Stock y Compras', 'PersonalMostrador, ApiWhatsApp'],
    ['23', 'Gestionar proveedores y consultar compras', 'Stock y Compras', 'Gerente'],
    ['24', 'Planificar ruta de reparto', 'Reparto y Notif.', 'Gerente'],
    ['25', 'Consultar e iniciar ruta asignada', 'Reparto y Notif.', 'Repartidor, ApiWhatsApp'],
    ['26', 'Registrar entrega y notificar al cliente', 'Reparto y Notif.', 'Repartidor, ApiWhatsApp, Cliente'],
    ['27', 'Finalizar ruta y actualizar disponibilidad', 'Reparto y Notif.', 'Repartidor'],
    ['28', 'Calcular masa para producción (offline)', 'Obrador', 'OperarioObrador'],
    ['29', 'Modificar tipo de masa', 'Obrador', 'OperarioObrador'],
    ['30', 'Consultar producción diaria', 'Obrador', 'OperarioObrador, Gerente']
  ];
  var PERSONAL = ['Gerente', 'PersonalMostrador', 'OperarioObrador', 'Repartidor'];
  // Casos de uso que no pertenecen a una pantalla del menú (acceso, cabecera…)
  var EXTRA = {
    '01': [{ path: 'login', titulo: 'Acceso', roles: PERSONAL }],
    '02': [{ path: null, titulo: 'Botón «Cerrar sesión» de la cabecera', roles: PERSONAL.concat(['Cliente']) }],
    '03': [{ path: 'recuperar', titulo: 'Recuperar contraseña', roles: PERSONAL.concat(['Cliente']) }],
    '06': [{ path: 'login', titulo: 'Acceso', roles: ['Cliente'] }],
    '07': [{ path: 'registro', titulo: 'Registro de cliente', roles: ['Cliente'] }]
  };

  /** Pantallas que implementan un CU, con los roles que lo ven (leído del router). */
  function pantallasDe(cu) {
    var res = (EXTRA[cu] || []).slice();
    R.orden.forEach(function (p) {
      var r = R.rutas[p];
      if (!r.cus || !r.roles) return;
      var roles = r.roles.filter(function (rol) { return (typeof r.cus === 'function' ? r.cus(rol) : r.cus).indexOf(cu) >= 0; });
      if (roles.length) res.push({ path: p, titulo: r.menu && typeof r.menu === 'string' ? r.menu : r.titulo, roles: roles });
    });
    return res;
  }
  function enlace(p) { return p.path ? h('a', { href: enlaceInterno('#/' + p.path) }, p.titulo) : h('span', null, p.titulo); }

  var CORTO = { Cliente: 'Cliente', PersonalMostrador: 'Mostrador', OperarioObrador: 'Obrador', Repartidor: 'Repartidor', Gerente: 'Gerente' };

  function tablaCasos() {
    return T(['CU', 'Nombre', 'Paquete', 'Actores (Entrega 3)', 'Pantalla del prototipo'], CASOS.map(function (c) {
      var ps = pantallasDe(c[0]);
      return ['**CU-' + c[0] + '**', c[1], c[2], c[3], ps.length ? h('span', null, ps.map(function (p, i) { return [i ? ' · ' : null, enlace(p)]; })) : '—'];
    }), 'doc-cus');
  }
  function matrizRoles() {
    return T(['CU'].concat(ROLES.map(function (r) { return CORTO[r]; })), CASOS.map(function (c) {
      var ps = pantallasDe(c[0]);
      return ['CU-' + c[0] + ' ' + c[1]].concat(ROLES.map(function (rol) {
        return ps.some(function (p) { return p.roles.indexOf(rol) >= 0; }) ? h('span', { class: 'doc-si', title: 'Autorizado' }, '✓') : h('span', { class: 'muted' }, '·');
      }));
    }), 'doc-matriz');
  }

  var ACCION = {
    modificarPedido: 'Modificar (CU-13)', iniciarPreparacion: 'Iniciar preparación (CU-15)', cancelarPedido: 'Cancelar (CU-14)',
    marcarListo: 'Marcar listo (CU-15)', iniciarRuta: 'Salir en una ruta (CU-24/25)', entregarEnTienda: 'Entregar en tienda (CU-15)',
    marcarPedidoEntregado: 'Confirmar entrega (CU-26)', clienteAusente: 'Cliente ausente (CU-26)', reprogramarEntrega: 'Reprogramar (CU-13)'
  };
  var SIGNIFICADO = {
    'Pendiente': 'Pedido confirmado y a la espera de que el mostrador inicie su preparación.',
    'En preparación': 'Se está elaborando en el obrador (el stock está reservado para él).',
    'Listo': 'Elaborado y con el stock descontado. Espera recogida en tienda o una ruta de reparto.',
    'En reparto': 'Va en una ruta en curso camino del cliente.',
    'Pendiente de reprogramar': 'No se pudo entregar (cliente ausente): hay que fijar una nueva fecha.',
    'Entregado': 'Entregado y cobrado. Estado final.',
    'Cancelado': 'Anulado por el cliente o el mostrador. Estado final.'
  };
  /** Acciones posibles por estado, leídas de App.model.transiciones (fuente única de verdad). */
  function tablaEstadosPedido() {
    return T(['Estado', 'Significado', 'Acciones posibles (domicilio)', 'Acciones posibles (recogida)'], App.model.ESTADOS_PEDIDO.map(function (e) {
      var dom = App.model.transiciones({ estado: e, entregaADomicilio: true }), rec = App.model.transiciones({ estado: e, entregaADomicilio: false });
      var f = function (l) { return l.length ? l.map(function (m) { return ACCION[m] || m; }).join(' · ') : '— (estado final)'; };
      return [h('span', null, ui.badge(e)), SIGNIFICADO[e] || '', f(dom), f(rec)];
    }));
  }

  var GESTORES = {
    GestorUsuarios: 'Personal: inicio de sesión, contraseñas, alta, cambio de rol y desactivación (CU-01..05).',
    GestorClientes: 'Clientes: acceso web, registro, modificación, baja e historial (CU-06..09).',
    GestorProductos: 'Catálogo, precios vigentes e histórico de precios (CU-16..19).',
    GestorStock: 'Líneas de stock, albaranes, ajustes, mínimos y proveedores (CU-20..23).',
    GestorPedidos: 'Ciclo de vida del pedido según el diagrama de estados (CU-10..15).',
    GestorReparto: 'Rutas, paradas, entregas y disponibilidad de repartidores (CU-24..27).',
    GestorProduccion: 'Calculadora de masas, tipos de masa y producción diaria (CU-28..30).',
    GestorNotificaciones: 'Mensajes de WhatsApp simulados, bandejas por usuario y reenvío.'
  };
  function params(fn) { var m = /^function\s*[^(]*\(([^)]*)\)/.exec(String(fn)); return m ? m[1].replace(/\s+/g, ' ').trim() : ''; }
  /** API pública de cada gestor, leída en vivo de los objetos App.Gestor*. */
  function apiGestores() {
    return h('div', null, Object.keys(GESTORES).map(function (g) {
      var obj = App[g] || {};
      var met = Object.keys(obj).filter(function (k) { return typeof obj[k] === 'function' && k.charAt(0) !== '_'; });
      return h('details', { class: 'doc-det', open: true }, h('summary', null, h('code', null, 'App.' + g), ' — ', GESTORES[g], h('span', { class: 'muted small' }, ' (' + met.length + ' métodos)')),
        h('div', { class: 'doc-metodos' }, met.map(function (k) { return h('code', null, k + '(' + params(obj[k]) + ')'); })));
    }));
  }

  var COLECCIONES = {
    usuarios: 'Personal (Gerente, PersonalMostrador, OperarioObrador, Repartidor). Jerarquía Usuario de la Entrega 5.',
    clientes: 'Clientes de la tienda online y de los pedidos manuales.',
    productos: 'Catálogo de venta.', precios: 'Histórico de precios: uno vigente por producto.',
    ingredientes: 'Materias primas del obrador.', lineasStock: 'Existencias de productos (id 1–99) e ingredientes (id 101+), con su estado.',
    proveedores: 'Proveedores de materias primas.', albaranes: 'Entradas de mercancía por proveedor (CU-21).',
    ajustes: 'Ajustes manuales de stock con su motivo (CU-22).', pedidos: 'Pedidos online y manuales con su historial de estados.',
    rutas: 'Rutas de reparto con sus puntos (PuntoReparto).', notificaciones: 'Mensajes enviados por la API de WhatsApp (simulada).',
    tiposMasa: 'Recetas base de la calculadora (hidratación, merma, % de ingredientes).', calculos: 'Cálculos de masa confirmados (producción diaria).'
  };
  /** Modelo de datos leído del estado actual (campos = unión de claves de los registros). */
  function modeloDatos() {
    var s = App.store.state;
    return T(['Colección', 'Registros', 'Descripción', 'Campos'], Object.keys(COLECCIONES).map(function (k) {
      var campos = [];
      (s[k] || []).forEach(function (o) { Object.keys(o).forEach(function (c) { if (campos.indexOf(c) < 0) campos.push(c); }); });
      return ['`' + k + '`', String((s[k] || []).length), COLECCIONES[k], campos.length ? h('span', { class: 'doc-campos' }, campos.map(function (c) { return h('code', null, c); })) : h('span', { class: 'muted small' }, 'sin registros ahora mismo')];
    }));
  }

  function credenciales() {
    var s = App.store.state;
    return T(['Rol', 'Correo', 'Contraseña', 'Notas'], s.usuarios.map(function (u) {
      return [R.ROL_LABEL[u.rol], '`' + u.email + '`', '`demo1234`', u.rol === 'Repartidor' ? (u.disponible ? 'Disponible para nuevas rutas' : 'Con ruta en curso') : (u.turno ? 'Turno de ' + u.turno.toLowerCase() : '')];
    }).concat(s.clientes.slice(0, 4).map(function (c) { return ['Cliente (web)', '`' + c.correo + '`', '`demo1234`', c.direccion]; })));
  }

  /* ═════════════════════ MANUAL DE USUARIO ═════════════════════ */
  function manualUsuario(rol) {
    return documento('docs/usuario', [
      'Este manual explica cómo usar el sistema de gestión de **Panadería Bollería H.Nos Calvo S.L.**: la tienda online para los clientes y la gestión interna para el personal (mostrador, obrador, reparto y gerencia).',
      'Está organizado por tareas: primero lo común a todos (acceso, pantalla, avisos) y después una guía paso a paso para cada perfil. Si buscas cómo está construida la aplicación, consulta el [Manual del programador](#/docs/programador).'
    ], [
      S('intro', 'Qué es esta aplicación',
        P('La aplicación cubre el día a día de la panadería: los clientes encargan pan y dulces por internet; el mostrador registra los encargos por teléfono o WhatsApp y prepara los pedidos; el obrador calcula las masas; la gerencia planifica el reparto y controla stock, precios y personal; y el repartidor confirma las entregas desde su ruta. Cada paso importante avisa por WhatsApp a quien corresponda.'),
        NOTA('**Prototipo con datos ficticios.** Es una simulación que se ejecuta entera en el navegador: no hay servidor, no se envían WhatsApp reales y ningún dato sale de tu equipo. Todos los nombres, teléfonos y direcciones son inventados.', 'warn'),
        T(['Perfil', 'Para qué usa la aplicación', 'Pantalla de inicio'], [
          ['🛒 Cliente', 'Consultar el catálogo, hacer y seguir sus pedidos, gestionar sus datos.', '[Catálogo](#/tienda)'],
          ['🧾 Personal de mostrador', 'Pedidos manuales, preparación, clientes, catálogo, stock y albaranes.', '[Todos los pedidos](#/pedidos)'],
          ['🥖 Operario de obrador', 'Calculadora de masas, tipos de masa, producción y preparación.', '[Calculadora de masas](#/obrador/calculadora)'],
          ['🚚 Repartidor', 'Ruta del día: iniciarla, confirmar entregas y finalizarla.', '[Mi ruta de hoy](#/mi-ruta)'],
          ['📊 Gerente', 'Resumen del día, usuarios, precios, proveedores, rutas y producción.', '[Resumen del día](#/inicio)']])),

      S('requisitos', 'Requisitos y puesta en marcha',
        UL(['**Navegador**: Chrome, Edge o Firefox actualizados (ordenador, tableta o móvil).',
          '**En línea**: entra en [manucj04.github.io/ProyectoIS](https://manucj04.github.io/ProyectoIS/) (réplica en [proyectois.pages.dev](https://proyectois.pages.dev/)). Cada navegador guarda sus propios datos de prueba.',
          '**Sin conexión**: abre el fichero `index.html` del proyecto con doble clic. No necesita instalación ni internet.',
          '**Datos**: se guardan en el propio navegador. Si cierras y vuelves a abrir, siguen ahí.',
          '**Volver al principio**: «⚙ Simulación → Reiniciar datos de ejemplo» restaura los datos de fábrica; «🧹 Día nuevo» deja la panadería sin pedidos pero conserva catálogo, stock y personas.']),
        NOTA('Si el navegador bloquea el almacenamiento (por ejemplo, en algunos modos privados) verás un aviso amarillo: la aplicación funciona igual, pero los cambios se pierden al recargar.')),

      S('acceso', 'Acceso al sistema',
        H('Iniciar sesión (CU-01 / CU-06)'),
        OL(['Abre la aplicación: aparece la pantalla [Acceso](#/login).',
          'Escribe tu **correo** y tu **contraseña**. Mientras escribes, un aviso indica si el correo es de **personal** (dominio `@hnoscalvo.es`) o de **cliente**.',
          'Pulsa **Entrar**. Llegarás a la pantalla de inicio de tu perfil y verás en el menú lateral solo las opciones que tienes autorizadas.']),
        P('En la propia pantalla de acceso hay una tabla «Credenciales de prueba»: pulsar una fila rellena el formulario.'),
        H('Crear una cuenta de cliente (CU-07)'),
        OL(['En el acceso pulsa «¿Eres cliente y no tienes cuenta? Regístrate».',
          'Rellena nombre, DNI/NIE/CIF, teléfono (9 dígitos), dirección, correo y contraseña (mínimo 6 caracteres).',
          'Pulsa **Crear cuenta**. Entrarás directamente a la tienda.']),
        NOTA('El dominio `@hnoscalvo.es` está reservado al personal: un cliente no puede registrarse con él. Las cuentas del personal las crea la gerencia (CU-04).'),
        H('He olvidado la contraseña (CU-03)'),
        P('En el acceso pulsa «¿Has olvidado tu contraseña?», escribe tu correo y pulsa **Enviar enlace**. Recibirás un enlace de restablecimiento en tu WhatsApp (puedes verlo en «💬 Mi WhatsApp»). El personal también puede cambiarla desde [Mi perfil y contraseña](#/perfil).'),
        H('Cerrar sesión (CU-02)'),
        P('Pulsa **Cerrar sesión** en la cabecera, a la derecha de tu nombre.'),
        H('Credenciales de prueba'),
        credenciales()),

      S('interfaz', 'La pantalla de trabajo',
        T(['Elemento', 'Dónde está', 'Para qué sirve'], [
          ['Cabecera', 'Arriba', 'Logotipo (vuelve a tu inicio), «💬 Mi WhatsApp», tu nombre y rol, y «Cerrar sesión».'],
          ['Menú lateral', 'Izquierda (en móvil, botón ☰)', 'Opciones agrupadas por área. Junto a cada una aparecen los casos de uso que cubre (p. ej. `CU-10`).'],
          ['Chips CU-xx', 'Bajo el título de cada pantalla', 'Casos de uso del análisis que implementa esa pantalla.'],
          ['💬 Mi WhatsApp', 'Cabecera', 'Mensajes que te ha enviado la panadería. El número indica los no leídos.'],
          ['Avisos destacados', 'Encima del contenido', 'Gerente: pedidos listos sin ruta. Repartidor: si está libre o cuántas entregas le quedan. Pulsa «Ver más →».'],
          ['Mensajes emergentes', 'Esquina inferior', 'Verde: operación correcta. Rojo: no se ha podido hacer y por qué. Amarillo: advertencia.']]),
        H('Formularios'),
        UL(['Los campos con `*` son obligatorios.',
          'Si algo no es válido, el campo se marca en rojo con una explicación y aparece un resumen arriba del formulario. Corrige y vuelve a pulsar el botón.',
          'Las acciones que no se pueden deshacer (cancelar, dar de baja, reiniciar) piden confirmación.']),
        H('Listados'),
        UL(['Caja **Buscar…** para filtrar por texto y desplegables para filtrar por estado, canal, categoría, etc.',
          'El contador «n de m» indica cuántas filas se muestran del total.',
          'Los botones de cada fila (Ver, Modificar, Ajustar…) actúan sobre ese registro.']),
        H('Colores de estado'),
        h('div', { class: 'row-gap' }, ui.badge('Pendiente'), ui.badge('En preparación'), ui.badge('Listo'), ui.badge('Entregado'), ui.badge('Cancelado'), ui.badge('Stock bajo'), ui.badge('Agotado')),
        P('Gris: a la espera · Azul: en curso · Ámbar: requiere atención · Verde: completado o correcto · Rojo: anulado o sin existencias.')),

      S('demo', 'Herramientas de demostración',
        P('La barra oscura superior (etiqueta **DEMO**) no forma parte del sistema real: sirve para enseñar cómo interactúan varios usuarios a la vez sobre los mismos datos.'),
        T(['Herramienta', 'Qué hace'], [
          ['Pestañas de sesión', 'Cada pestaña es una persona con la sesión abierta. Pulsa una para trabajar como esa persona. 📋 = tareas pendientes; 💬 = WhatsApp sin leer. Al pasar el ratón se ve el detalle.'],
          ['Avisos bajo la barra', 'Cuando lo que haces genera trabajo para otra persona (p. ej. un pedido nuevo para el mostrador), aparece un aviso y su pestaña parpadea. Pulsarlo cambia a esa sesión.'],
          ['+ Abrir sesión', 'Entrar con correo y contraseña, o acceso rápido a cualquier empleado o cliente sin contraseña. «Abrir otra ventana» permite ver dos sesiones lado a lado.'],
          ['🧹 Día nuevo', 'Borra pedidos, rutas, WhatsApp y producción. Conserva catálogo, stock, clientes y empleados.'],
          ['⚙ Simulación', 'Registro de todos los WhatsApp enviados; simular **API de WhatsApp caída** o **Obrador sin conexión**; reiniciar datos de ejemplo; ocultar la barra.']]),
        P('En [Ayuda y manual](#/ayuda) hay un **recorrido guiado** de 8 pasos y en [Esquemas del flujo](#/esquemas) dos animaciones con el recorrido de un pedido y de una compra de stock.')),

      S('cliente', 'Guía del cliente',
        H('Hacer un pedido (CU-16, CU-10)'),
        OL(['En [Catálogo](#/tienda) busca o filtra por categoría. Cada producto muestra precio con IVA, alérgenos y disponibilidad.',
          'Añade unidades con **+** y quítalas con **−**. Los productos agotados no se pueden pedir.',
          'Pulsa **🛒 Ver carrito y pedir** (o [Mi carrito / pedir](#/pedido-nuevo)).',
          'Revisa cantidades, elige **recogida en tienda** o **entrega a domicilio** (la dirección es obligatoria), la fecha y la hora (deben ser futuras) y tu teléfono.',
          'Pulsa **Confirmar pedido**. Se comprueba que hay existencias y recibirás un WhatsApp con el código del pedido (PED-xxxx).']),
        H('Seguir mis pedidos (CU-09, CU-12)'),
        P('[Mis pedidos](#/mis-pedidos) muestra el historial y, para cada pedido, una línea de seguimiento con su estado: Pendiente → En preparación → Listo → En reparto → Entregado. También recibirás un WhatsApp cuando esté listo para recoger, salga en reparto o se entregue.'),
        H('Modificar o cancelar (CU-13, CU-14)'),
        UL(['**Modificar**: solo mientras el pedido está «Pendiente» (todavía no se ha empezado a preparar).',
          '**Cancelar**: en cualquier momento antes de que se entregue. Se pedirá confirmación y recibirás el aviso.']),
        H('Mis datos (CU-08)'),
        P('En [Mis datos](#/mis-datos) cambias teléfono, dirección o contraseña, o das de baja tu cuenta con **Dar de baja mi cuenta**. No se puede dar de baja con pedidos en curso.')),

      S('mostrador', 'Guía del personal de mostrador',
        H('Registrar un encargo telefónico o por WhatsApp (CU-11)'),
        OL(['Abre [Registrar pedido manual](#/pedido-manual).',
          'Elige el **cliente** (su teléfono y dirección se rellenan solos) o regístralo antes en [Clientes](#/clientes).',
          'Indica el **canal** (Teléfono, WhatsApp o Mostrador), añade líneas con **+ Añadir línea** y fija la modalidad, fecha y hora.',
          'Pulsa **Registrar pedido**. El cliente recibe la confirmación por WhatsApp y la gerencia el aviso de pedido nuevo.']),
        H('Preparar pedidos (CU-15)'),
        OL(['En [Preparar pedidos](#/preparacion) verás el tablero **Pendiente → En preparación → Listo**.',
          '**▶ Iniciar preparación** comprueba que hay stock libre (descontando lo reservado por otros pedidos). Si falta, el mensaje dice qué y cuánto.',
          'Cuando el obrador termina, **✔ Marcar listo** descuenta el stock. Si es para recoger, el cliente recibe el aviso.',
          'Cuando el cliente pasa por la tienda, **🏪 Entregar en tienda** registra el cobro y cierra el pedido.']),
        H('Gestionar pedidos existentes (CU-12, CU-13, CU-14)'),
        P('[Todos los pedidos](#/pedidos) permite buscar por código o cliente y filtrar por estado y canal. Desde **Ver detalle** se modifica (si está Pendiente), se cancela o, si el reparto falló, se usa **📅 Reprogramar** para fijar una nueva fecha: el pedido vuelve a «Listo» y queda disponible para otra ruta.'),
        H('Clientes (CU-07, CU-08, CU-09)'),
        P('[Clientes](#/clientes): **+ Registrar cliente**, **Modificar**, **Dar de baja** / **Reactivar** e **Historial** de pedidos de cada cliente.'),
        H('Catálogo (CU-16, CU-17, CU-18)'),
        P('[Productos y precios](#/catalogo): **+ Añadir producto** y **Editar** nombre, descripción, categoría, IVA y alérgenos. Los precios los fija la gerencia.'),
        H('Stock y albaranes (CU-20, CU-21, CU-22)'),
        UL(['[Consultar stock](#/stock): existencias de productos e ingredientes con su estado.',
          '**Ajustar**: corrige una cantidad indicando el motivo (merma, rotura, caducidad, error de conteo…). Si baja del mínimo, la gerencia recibe una alerta por WhatsApp.',
          '[Registrar albarán](#/albaran): al recibir mercancía, elige proveedor, número de albarán, fecha y líneas (artículo, cantidad, precio). El stock sube automáticamente. Un mismo número de albarán no puede registrarse dos veces para el mismo proveedor.'])),

      S('obrador', 'Guía del operario de obrador',
        H('Calcular una masa (CU-28)'),
        OL(['Abre [Calculadora de masas](#/obrador/calculadora).',
          'Elige el **tipo de masa** e indica el **número de piezas** o el **peso en kg**.',
          'Indica la **temperatura** (−5 a 45 °C) y la **humedad** (0 a 100 %) del obrador: ajustan el agua y la levadura.',
          'Pulsa **🧮 Calcular**: obtienes los gramos de cada ingrediente, el peso total y las **tandas** de amasado (la amasadora admite 120 kg). Si falta algún ingrediente en el almacén, se avisa.',
          'Pulsa **✔ Confirmar producción** para añadirlo a la producción del día, o **Descartar**.']),
        NOTA('La calculadora **funciona sin conexión** (RNF-02). Con «⚙ Simulación → Obrador sin conexión» el cálculo se hace igual y se marca para sincronizar; al volver la conexión se sincroniza solo.'),
        H('Tipos de masa (CU-29)'),
        P('[Tipos de masa](#/obrador/masas): **Editar** hidratación, peso por pieza, merma de cocción y porcentajes de cada ingrediente.'),
        H('Producción y preparación (CU-30, CU-15)'),
        P('[Producción diaria](#/obrador/produccion) lista lo confirmado cada día. En [Preparar pedidos](#/preparacion) ves qué elaborar para cada pedido «En preparación» y lo marcas como listo.')),

      S('repartidor', 'Guía del repartidor',
        P('Al entrar verás un aviso con tu situación: **libre**, o cuántos pedidos te quedan por entregar y cuál es la próxima parada.'),
        OL(['Abre [Mi ruta de hoy](#/mi-ruta): la ruta que te asignó la gerencia, con las paradas en orden, dirección y hora estimada.',
          'Pulsa **▶ Iniciar ruta** (CU-25): los pedidos pasan a «En reparto» y cada cliente recibe un WhatsApp.',
          'En cada parada: **✔ Confirmar entrega** indicando la forma de cobro, o **✕ Cliente ausente** con el motivo (CU-26). El cliente y la gerencia reciben el aviso.',
          'Con todas las paradas resueltas pulsa **🏁 Finalizar ruta** (CU-27): la gerencia recibe el resumen y vuelves a estar disponible.']),
        NOTA('No puedes marcarte como disponible con una ruta en curso: finalízala antes.')),

      S('gerente', 'Guía del gerente',
        T(['Tarea', 'Pantalla', 'Cómo'], [
          ['Ver cómo va el día', '[Resumen del día](#/inicio)', 'Pedidos por estado, cobros, alertas de stock, rutas y producción.'],
          ['Dar de alta a un empleado (CU-04)', '[Usuarios y roles](#/usuarios)', '**+ Añadir usuario** con rol y contraseña temporal (mín. 6 caracteres).'],
          ['Cambiar rol o desactivar (CU-05)', '[Usuarios y roles](#/usuarios)', '**Modificar** / **Desactivar**. Siempre debe quedar al menos un gerente activo.'],
          ['Productos y precios (CU-17, CU-19)', '[Productos y precios](#/catalogo)', '**+ Añadir producto**; **€ Precio** fija el nuevo precio y el anterior pasa al histórico.'],
          ['Proveedores y compras (CU-23)', '[Proveedores y compras](#/proveedores)', '**+ Nuevo proveedor**, **Editar** y **Compras** (historial de albaranes).'],
          ['Stock mínimo (CU-20)', '[Consultar stock](#/stock)', '**Mínimo** fija el umbral por debajo del cual salta la alerta.'],
          ['Planificar el reparto (CU-24)', '[Planificar ruta](#/rutas)', 'Marca los pedidos listos a domicilio, ordénalos con ↑ ↓, elige un repartidor disponible, zona y hora, y pulsa **Crear ruta planificada**.'],
          ['Producción (CU-30)', '[Producción diaria](#/obrador/produccion)', 'Consulta lo confirmado por el obrador.']]),
        P('La gerencia recibe por WhatsApp cada pedido nuevo, entrega, incidencia de reparto, fin de ruta y alerta de stock (grupo «Gerencia»).')),

      S('estados', 'Ciclo de vida de un pedido',
        P('Un pedido avanza por estos estados. La tabla se genera a partir de las reglas del propio sistema, así que siempre coincide con lo que permite la aplicación.'),
        tablaEstadosPedido(),
        P('Recorrido típico a domicilio: **Pendiente → En preparación → Listo → En reparto → Entregado**. Si el cliente no está: **En reparto → Pendiente de reprogramar → (Reprogramar) → Listo** y vuelve a una ruta.')),

      S('whatsapp', 'Avisos por WhatsApp',
        T(['Momento', 'Lo recibe', 'Ejemplo'], [
          ['Pedido confirmado (online o manual)', 'Cliente y Gerencia', '«✅ Tu pedido PED-0011 ha sido confirmado…» / «🆕 Nuevo pedido PED-0011 (web)…»'],
          ['Pedido listo para recoger', 'Cliente', '«🥖 Tu pedido PED-0011 ya está listo para recoger en tienda»'],
          ['Pedido recogido en tienda', 'Cliente y Gerencia', '«🏪 PED-0011 recogido en tienda…»'],
          ['Ruta iniciada', 'Cada cliente de la ruta', '«🚚 Tu pedido PED-0011 ha salido en reparto»'],
          ['Entrega confirmada', 'Cliente y Gerencia', '«✅ Tu pedido PED-0011 ha sido entregado»'],
          ['Cliente ausente', 'Cliente y Gerencia', '«⚠️ PED-0011 no entregado… Queda pendiente de reprogramar»'],
          ['Pedido cancelado', 'Cliente y Gerencia', '«❌ Pedido PED-0011… cancelado»'],
          ['Ruta finalizada', 'Gerencia', '«🏁 Ruta #2 finalizada por Luis: 3/3 entregados»'],
          ['Stock por debajo del mínimo', 'Gerencia', '«⚠️ Stock bajo: Levadura fresca (3 kg, mínimo 4 kg)»'],
          ['Recuperar contraseña', 'Quien lo solicita', '«🔑 Enlace para restablecer tu contraseña…»']]),
        NOTA('Si la API de WhatsApp no responde, la operación se guarda igualmente y el mensaje queda **«pendiente de reenvío»**. Desde «⚙ Simulación → Registro de envíos» se pueden reenviar cuando vuelva la conexión.')),

      S('errores', 'Mensajes de error y cómo resolverlos',
        T(['Mensaje', 'Por qué aparece', 'Qué hacer'], [
          ['Usuario o contraseña incorrectos', 'Correo o contraseña no coinciden.', 'Revisa mayúsculas; en la demo la contraseña es `demo1234`.'],
          ['El usuario está desactivado', 'La gerencia ha desactivado la cuenta.', 'Pide a un gerente que la reactive.'],
          ['El dominio @hnoscalvo.es está reservado', 'Un cliente intenta registrarse con correo del personal.', 'Usa otro correo.'],
          ['Teléfono no válido (9 dígitos)', 'El teléfono no empieza por 6, 7, 8 o 9 o no tiene 9 cifras.', 'Escríbelo sin prefijo: `600111222`.'],
          ['La fecha de entrega debe ser futura', 'Fecha u hora ya pasadas.', 'Elige una fecha posterior a ahora.'],
          ['Stock insuficiente para…', 'No hay existencias para lo pedido.', 'Reduce cantidades o espera a que el obrador produzca.'],
          ['No hay stock disponible para preparar', 'Otros pedidos ya reservaron esas existencias.', 'Registra producción o un ajuste de stock y vuelve a intentarlo.'],
          ['…está en estado «X»; esta acción ya no es posible', 'Otra persona cambió el pedido mientras lo mirabas.', 'La vista se actualiza sola: revisa el estado nuevo.'],
          ['Albarán duplicado', 'Ese número ya está registrado para ese proveedor.', 'Comprueba el número del papel; no lo registres dos veces.'],
          ['No se puede desactivar al último gerente activo', 'El sistema se quedaría sin administrador.', 'Da de alta otro gerente antes.'],
          ['El repartidor seleccionado no está disponible', 'Tiene una ruta en curso o se marcó no disponible.', 'Elige otro repartidor o espera a que finalice.'],
          ['Quedan n parada(s) sin resolver', 'Se intenta finalizar la ruta con entregas pendientes.', 'Confirma la entrega o marca «Cliente ausente» en cada parada.'],
          ['El cliente tiene pedidos en curso', 'Baja de un cliente con pedidos sin terminar.', 'Cancela o entrega esos pedidos primero.']])),

      S('faq', 'Preguntas frecuentes',
        H('¿Puedo usarlo en el móvil?'), P('Sí. En pantallas pequeñas el menú lateral se abre con el botón ☰ y las tablas se adaptan.'),
        H('¿Por qué no veo una opción que sí ve un compañero?'), P('Cada perfil solo ve los casos de uso que tiene autorizados. Si escribes a mano la dirección de una pantalla ajena verás «Acceso no autorizado».'),
        H('He hecho pruebas y quiero empezar de cero'), P('«🧹 Día nuevo» si quieres conservar catálogo y personas; «⚙ Simulación → Reiniciar datos de ejemplo» para volver exactamente al estado inicial.'),
        H('¿Cómo veo lo que ocurre en dos puestos a la vez?'), P('«+ Abrir sesión → Abrir otra ventana» y coloca las dos ventanas lado a lado: cada una mantiene su propia sesión y los cambios aparecen al instante en la otra.'),
        H('¿Los WhatsApp se envían de verdad?'), P('No. Es una simulación: los mensajes se guardan en el navegador y se consultan en «💬 Mi WhatsApp» o en el registro de envíos.'))
    ], rol);
  }

  /* ═════════════════════ MANUAL DEL PROGRAMADOR ═════════════════════ */
  function manualProgramador(rol) {
    return documento('docs/programador', [
      'Guía técnica para entender, ejecutar, mantener y ampliar el prototipo. Describe la arquitectura, las responsabilidades de cada módulo, las APIs internas y las recetas para añadir funcionalidad sin romper el diseño de las Entregas 5 a 9.',
      'Las tablas de rutas, casos de uso, API de los gestores y modelo de datos se **generan en vivo a partir del código**, por lo que reflejan siempre la versión que estás ejecutando.'
    ], [
      S('vision', 'Visión general y principios',
        UL(['**100 % cliente**: HTML + CSS + JavaScript sin servidor. Toda la lógica y los datos viven en el navegador (simulación, datos ficticios).',
          '**Sin dependencias ni compilación**: no hay npm, bundler ni frameworks. Se abre `index.html` con doble clic (`file://`).',
          '**Scripts clásicos (ES5)**: no se usan módulos ES porque los navegadores bloquean `import` en `file://`. Cada fichero es una IIFE que cuelga su API del espacio de nombres global `window.App`.',
          '**Capas separadas**: vistas → gestores → modelo/almacén. Solo los **gestores** modifican el estado (clases gestoras de la Entrega 6).',
          '**Fuente única de verdad**: las transiciones de estado del pedido están en `App.model.transiciones`; la interfaz y los gestores las consultan en lugar de duplicarlas.',
          '**Trazabilidad**: cada pantalla declara los casos de uso que implementa (`cus`) y el router los muestra en el menú y en la cabecera de la pantalla.'])),

      S('entorno', 'Entorno de desarrollo',
        OL(['Clona o descomprime el proyecto y ábrelo en tu editor (recomendado VS Code).',
          'Abre `index.html` en el navegador. Opcionalmente sirve la carpeta: `python -m http.server 8000` y entra en `http://localhost:8000`.',
          'Tras editar un fichero, recarga la página (F5). No hay paso de compilación.',
          'Ejecuta las pruebas de la lógica con Node.js 16+: `node tests/run.js`.']),
        H('Publicación'),
        UL(['**GitHub Pages**: [manucj04.github.io/ProyectoIS](https://manucj04.github.io/ProyectoIS/) se publica desde la rama `main` (carpeta raíz). Cada `git push` a `main` actualiza la web en uno o dos minutos.',
          '**Cloudflare Pages** (réplica): [proyectois.pages.dev](https://proyectois.pages.dev/), conectado al mismo repositorio.',
          'Al ser ficheros estáticos no hay que configurar nada más: ni servidor, ni variables de entorno, ni paso de compilación.',
          'Los PDF de `docs/pdf/` se generan imprimiendo estas páginas desde la versión en línea (Chrome → Imprimir → Guardar como PDF, sin encabezados), así que sus enlaces apuntan a la web publicada. Hay que regenerarlos si cambia el contenido.']),
        H('Depurar desde la consola del navegador (F12)'),
        PRE("App.store.state                      // todo el estado\nApp.store.state.pedidos              // una colección\nApp.GestorPedidos.listarPorEstado('Listo')\nApp.model.transiciones({ estado: 'Pendiente' })\nApp.router.cambiarActor('Repartidor', 6)   // abrir sesión como Luis\nApp.store.reset(); App.router.render()     // datos de fábrica"),
        NOTA('Los datos se guardan en `localStorage` con la clave `calvo-demo-v1`; la sesión activa de cada ventana en `sessionStorage` (`calvo-sesion-activa`). Borrarlos desde las herramientas del navegador equivale a reiniciar.')),

      S('estructura', 'Estructura del proyecto',
        T(['Ruta', 'Contenido'], [
          ['`index.html`', 'Página única. Carga los scripts en orden y define `#app` (contenido) y `#toasts` (mensajes).'],
          ['`css/styles.css`', 'Estilos: variables de color en `:root`, componentes, diseño adaptable y reglas de impresión.'],
          ['`js/store.js`', 'Estado global, persistencia, datos semilla, `ErrorNegocio` y utilidades de fecha.'],
          ['`js/model.js`', 'Reglas puras sin estado: diagramas de estados, validaciones, totales, fórmula de masas.'],
          ['`js/gestores.js`', 'Las 8 clases gestoras + `Acceso` y `ApiWhatsApp` simulada. Únicas que modifican el estado.'],
          ['`js/ui.js`', 'Componentes homogéneos: `h`, formularios, tablas, modales, toasts, badges, tarjetas.'],
          ['`js/router.js`', 'Rutas por hash con control de acceso por rol, layout, barra de sesiones y panel de WhatsApp.'],
          ['`js/views/*.js`', 'Una vista por área funcional; cada una registra sus rutas con `App.router.register`.'],
          ['`js/views/documentacion.js`', 'Estos manuales (contenido + tablas generadas desde el código).'],
          ['`js/app.js`', 'Arranque: carga el estado, sincroniza entre pestañas y pinta la ruta actual.'],
          ['`tests/`', 'Pruebas de la lógica (`store`, `model`, `gestores`) con un ejecutor propio sobre `vm` de Node.'],
          ['`docs/`', 'Especificación de diseño y plan de implementación del prototipo.'],
          ['`Trabajo/`', 'Entregas 1–9 de la asignatura (análisis, casos de uso, diagramas UML, memoria).'],
          ['`robots.txt`', 'Impide la indexación por buscadores (junto con las etiquetas `meta robots`).']])),

      S('arquitectura', 'Arquitectura',
        P('La arquitectura sigue el diagrama de componentes de la Entrega 9, trasladado a una aplicación de una sola página:'),
        PRE(
          'index.html ─► app.js (arranque)\n' +
          '      │\n' +
          '      ▼\n' +
          'router.js      control de acceso por rol, layout, barra demo\n' +
          '      │  render(params, rol)\n' +
          '      ▼\n' +
          'views/*.js     pantallas: leen el estado y llaman a los gestores\n' +
          '      │  ui.run(function () { App.GestorX.metodo(...) })\n' +
          '      ▼\n' +
          'gestores.js    reglas de negocio; únicos que modifican el estado\n' +
          '      │\n' +
          '      ├─► model.js      reglas puras (estados, validaciones, cálculos)\n' +
          '      ├─► store.js ◄──► localStorage / sessionStorage\n' +
          '      └─► ApiWhatsApp   sistema externo (simulado)'),
        H('Flujo de una operación'),
        OL(['El usuario pulsa un botón de una vista.',
          'La vista invoca `ui.run(fn, mensajeOk, formApi)`, donde `fn` llama a un método de un gestor.',
          'El gestor valida (con `App.model` y sus propias reglas). Si algo falla lanza `App.err(mensaje, campos)` → `ErrorNegocio`.',
          'Si todo es correcto modifica `App.store.state`, envía notificaciones si procede y llama a `App.store.save()`.',
          '`ui.run` muestra el toast (verde o rojo), marca los campos con error en el formulario y vuelve a pintar con `App.router.render()`.',
          'El evento `storage` sincroniza las demás pestañas abiertas, que se repintan solas.']),
        H('Orden de carga'),
        P('El orden de los `<script>` en `index.html` importa: `store` → `model` → `gestores` → `ui` → `router` → `views/*` → `app`. Las vistas necesitan `App.router` para registrarse y `app.js` debe ir el último.')),

      S('store', 'Almacén de estado (store.js)',
        T(['Miembro', 'Descripción'], [
          ['`App.store.state`', 'Objeto con todas las colecciones (`usuarios`, `pedidos`…), contadores `seq`, interruptores `sim`, `sesion` y preferencias `ui`.'],
          ['`load()`', 'Lee `localStorage`. Si no hay datos, son de otra `VERSION` o están corruptos, genera la semilla con `seed()`.'],
          ['`save()`', 'Serializa el estado en `localStorage` y la sesión en `sessionStorage`. Llama a `onChange` si existe.'],
          ['`reset()`', 'Vuelve a los datos semilla conservando las sesiones abiertas.'],
          ['`limpiarDia()`', 'Vacía pedidos, rutas, notificaciones, cálculos y ajustes; marca disponibles a los repartidores.'],
          ['`nextId(col)`', 'Siguiente identificador de una colección (autoincremento en `seq`).'],
          ['`byId(col, id)`', 'Busca un registro por id.'],
          ['`persistente`', '`false` si el navegador no permite guardar (se muestra un aviso).'],
          ['`App.err(msg, campos)`', 'Lanza `App.ErrorNegocio`. `campos` es `{ nombreCampo: \'mensaje\' }` para marcar el formulario.'],
          ['`App.hoy()`, `App.ahora()`, `App.diaRel(n)`', 'Fechas en formato `YYYY-MM-DD` / `YYYY-MM-DDTHH:MM`, relativas al día real.']]),
        NOTA('**Cambiar la forma de los datos**: si añades campos o colecciones a la semilla, incrementa la constante `VERSION` de `store.js`. Los navegadores con la versión anterior regenerarán los datos al cargar, evitando estados incompatibles.', 'warn')),

      S('model', 'Reglas puras (model.js)',
        T(['Función', 'Uso'], [
          ['`ESTADOS_PEDIDO`', 'Lista ordenada de estados del pedido.'],
          ['`transiciones(p)` / `puede(p, metodo)`', 'Métodos válidos desde el estado actual (diagrama de estados v2 de Pedido). Las vistas muestran solo los botones permitidos y los gestores lo exigen con `_exigir`.'],
          ['`estadoLinea(cantidad, minimo)`', 'Estado de una LineaStock: `Agotado`, `Stock bajo` o `Disponible`.'],
          ['`calcularTotal(lineas)`', 'Base imponible, IVA y total redondeados a céntimos.'],
          ['`validarPedido(datos, ahora)`', 'Teléfono, fecha futura, dirección si es a domicilio y cantidades enteras > 0.'],
          ['`validarTelefono(t)`', '9 dígitos empezando por 6, 7, 8 o 9.'],
          ['`calcularMasa(tipo, ingredientes, o)`', 'Gramos por ingrediente, peso total, piezas y tandas (capacidad de amasadora `CAPACIDAD_AMASADORA_KG` = 120).'],
          ['`parseNum(v)`', 'Convierte texto con coma o punto decimal; `NaN` si no es numérico.']]),
        P('Al no tener estado, `model.js` es lo más fácil de probar y reutilizar (por ejemplo, en un futuro servidor).')),

      S('gestores', 'Clases gestoras (gestores.js)',
        P('Implementan los métodos de la Entrega 6 y las secuencias de la Entrega 7. Convenciones:'),
        UL(['Los métodos con prefijo `_` son internos (`_get`, `_exigir`, `_cambiarEstado`…).',
          'Toda validación que falle lanza `App.err(...)`; nunca devuelven códigos de error.',
          'Cada cambio de estado de un pedido se registra en `pedido.historial` (`{ fecha, estado, nota }`).',
          'Las notificaciones se envían desde los gestores, no desde las vistas.',
          '`App.Acceso.iniciarSesion(correo, pass)` decide personal o cliente por el dominio `@hnoscalvo.es` y delega en `GestorUsuarios` o `GestorClientes`.']),
        H('API pública (generada en vivo)'),
        apiGestores()),

      S('notificaciones', 'WhatsApp simulado',
        UL(['`ApiWhatsApp.comprobarConexion()` devuelve `false` si está activo «API de WhatsApp caída» (`state.sim.apiCaida`).',
          '`GestorNotificaciones.notificar(tipo, destinatario, telefono, mensaje, idPedido, para)` crea la notificación con estado `enviada` o `pendiente de reenvío`.',
          'El campo `para` dirige el mensaje: `cliente:<id>`, `personal:<id>` o `gerencia` (llega a todos los gerentes activos).',
          '`bandeja(ses)`, `noLeidas(ses)` y `marcarLeidas(ses)` alimentan «💬 Mi WhatsApp» y los contadores de la barra de sesiones.',
          '`reenviarPendientes()` reintenta los mensajes pendientes cuando la API vuelve a estar disponible.']),
        P('Para conectar una API real bastaría con sustituir `ApiWhatsApp.enviarMensaje` por una llamada HTTP a un servidor propio que use la API de WhatsApp Business; el resto del código no cambia.')),

      S('router', 'Router y control de acceso (router.js)',
        P('Las rutas son fragmentos de la URL: `#/pedidos`, `#/esquemas?flujo=stock`. Cada vista se registra así:'),
        PRE("App.router.register('mi-pantalla', {\n  roles: ['PersonalMostrador', 'Gerente'], // quién puede entrar\n  publica: false,       // true = accesible sin iniciar sesión\n  soloAnonimo: false,   // true = solo sin sesión (login, registro)\n  titulo: 'Mi pantalla',\n  grupo: 'Pedidos',     // grupo del menú lateral (lista GRUPOS)\n  menu: 'Texto del menú', // omitir = no aparece en el menú\n  icono: '📋',\n  cus: ['12', '13'],    // o function (rol) { return [...]; }\n  render: function (params, rol) { return App.ui.page('Mi pantalla', ['12'], null, /* nodos */); }\n});"),
        T(['Función', 'Descripción'], [
          ['`go(path)`', 'Navega a una ruta (cambia el hash o repinta si es la misma).'],
          ['`render()`', 'Repinta todo: barra demo, cabecera, menú y contenido. Comprueba sesión y permisos.'],
          ['`rolActual()`', 'Rol de la sesión de esta ventana o `null`.'],
          ['`HOME`', 'Pantalla de inicio por rol.'],
          ['`cambiarActor(rol, id)`', 'Abre la sesión de un usuario (lo usan el recorrido guiado y los esquemas).'],
          ['`abrirWhatsApp(\'mio\' | \'registro\')`', 'Abre el panel de WhatsApp de la sesión o el registro de la API.']]),
        H('Rutas registradas (en vivo)'),
        T(['Ruta', 'Título', 'Grupo', 'Roles', 'CU'], R.orden.map(function (p) {
          var r = R.rutas[p];
          var cus = r.cus ? (typeof r.cus === 'function' ? ROLES.reduce(function (a, rol) { (r.roles.indexOf(rol) >= 0 ? r.cus(rol) : []).forEach(function (c) { if (a.indexOf(c) < 0) a.push(c); }); return a; }, []) : r.cus) : [];
          return ['`#/' + p + '`', r.titulo, r.grupo || '—', r.publica ? 'Pública' : (r.roles || []).map(function (x) { return CORTO[x]; }).join(', '), cus.length ? cus.sort().map(function (c) { return 'CU-' + c; }).join(', ') : '—'];
        }))),

      S('ui', 'Componentes de interfaz (ui.js)',
        T(['Componente', 'Firma', 'Notas'], [
          ['Elemento', '`h(tag, attrs, ...hijos)`', 'Crea nodos DOM. `class`, `style` (objeto), `onclick`… Los hijos pueden ser texto, nodos o arrays; `null`/`false` se ignoran. `html` inserta HTML (solo con texto propio).'],
          ['Página', '`page(titulo, cus, acciones, ...contenido)`', 'Cabecera con título, chips CU y botones.'],
          ['Tarjeta', '`card(titulo, ...contenido)`', 'Bloque con borde y sombra.'],
          ['Formulario', '`form({ fields, submitLabel, onSubmit(values, api), onCancel })`', 'Tipos: text, number, email, password, date, datetime-local, select, textarea, checkbox, section, custom. Valida obligatorios; `api.setErrors(campos, msg)`.'],
          ['Tabla', '`table({ columns, rows, search, filters, actions, onRow, empty })`', 'Búsqueda y filtros persistentes por tabla; responsive con `data-label`.'],
          ['Operación', '`run(fn, okMsg, formApi)`', 'Ejecuta una operación de negocio, gestiona `ErrorNegocio` y repinta.'],
          ['Avisos', '`toast(msg, tipo)`, `aviso(texto, tipo)`', 'Tipos: `ok`, `error`, `warn`, `info`.'],
          ['Diálogos', '`modal(titulo, contenido, opts)`, `confirm(msg, onOk, okLabel, peligro)`', 'Se cierran con Escape o pulsando fuera.'],
          ['Otros', '`btn`, `badge(estado)`, `cu(...)`, `kpi`, `dl(pares)`, `money`, `fecha`, `num`', 'El color del badge sale del mapa `COLOR` según el estado.']]),
        NOTA('Seguridad: todo el texto de usuario se inserta como nodo de texto (`h` usa `createTextNode`). Reserva el atributo `html` para contenido fijo escrito por el programador.')),

      S('recetas', 'Recetas para ampliar el sistema',
        H('Añadir una pantalla nueva'),
        OL(['Crea `js/views/mi-area.js` con una IIFE `(function (App) { ... })(window.App);`.',
          'Registra la ruta con `App.router.register(...)` (ver sección Router).',
          'Añade `<script src="js/views/mi-area.js"></script>` en `index.html` antes de `js/app.js`.',
          'Si usas un grupo de menú nuevo, añádelo a la lista `GRUPOS` de `router.js`.']),
        H('Añadir una operación de negocio'),
        PRE("// gestores.js → dentro de GestorPedidos\nmarcarUrgente: function (codigo) {\n  var p = this._get(codigo);\n  if (p.estado !== 'Pendiente') err('Solo se pueden marcar urgentes los pedidos pendientes.');\n  p.urgente = true;\n  this._cambiarEstado(p, p.estado, 'Marcado como urgente');\n  save();\n  return p;\n}\n\n// vista\nui.btn('⚡ Urgente', function () {\n  ui.run(function () { return App.GestorPedidos.marcarUrgente(p.codigo); }, 'Pedido marcado como urgente.');\n}, 'btn-sec btn-sm')"),
        H('Añadir un estado o transición al pedido'),
        OL(['Añade el estado a `ESTADOS_PEDIDO` y su caso en `transiciones()` de `model.js`.',
          'Implementa el método en `GestorPedidos` usando `_exigir(p, \'metodo\')` y `_cambiarEstado`.',
          'Asigna un color en el mapa `COLOR` de `ui.js`.',
          'Añade una prueba en `tests/model.test.js` y otra en `tests/gestores.test.js`.']),
        H('Añadir datos de ejemplo'),
        P('Edita `seed()` en `store.js`, actualiza `s.seq` si añades registros con id fijo e **incrementa `VERSION`**.')),

      S('pruebas', 'Pruebas automáticas',
        P('`tests/run.js` carga `store.js`, `model.js` y `gestores.js` en un contexto `vm` de Node con un `localStorage` falso, ejecuta todos los `*.test.js` de la carpeta y muestra el resultado. Termina con código 1 si alguna falla.'),
        PRE("// tests/mi-area.test.js\ntest('no se puede preparar un pedido cancelado', () => {\n  const App = app();                       // contexto nuevo con datos semilla\n  App.GestorPedidos.cancelarPedido('PED-0001', 'prueba');\n  assert.throws(() => App.GestorPedidos.iniciarPreparacion('PED-0001'), /ya no es posible/);\n});"),
        UL(['`app()` devuelve un `App` nuevo y aislado con los datos semilla.',
          '`nuevoContexto()` devuelve el contexto sin cargar datos.',
          '`assert` es el módulo estándar de Node.',
          'Las vistas no tienen pruebas automáticas: se comprueban con el recorrido guiado de [Ayuda](#/ayuda).'])),

      S('convenciones', 'Convenciones de código',
        UL(['Idioma: identificadores y textos en **español**, igual que el análisis (CU, clases y métodos de las Entregas 5–7).',
          'ES5: `var`, funciones clásicas y `\'use strict\'`; nada de `import`, clases ni funciones flecha en el código de la aplicación (las pruebas sí pueden usar ES2015+, porque corren en Node).',
          'Una IIFE por fichero; la API pública se expone en `App`.',
          'Nombres de métodos de gestores = nombres del diagrama de clases (`realizarPedidoOnline`, `planificarRuta`…).',
          'Comentarios con el caso de uso o diagrama que implementan (p. ej. `/** Diagrama de Pedido: marcarListo() */`).',
          'Accesibilidad: botones reales (`<button>`), `aria-label` en iconos, foco visible y `prefers-reduced-motion` en animaciones.'])),

      S('trazabilidad', 'Trazabilidad con el diseño',
        T(['Entrega', 'Artefacto', 'Dónde está en el código'], [
          ['1–2', 'Análisis inicial y toma de información', 'Datos semilla (`store.js`): productos, zonas de reparto, proveedores reales del sector.'],
          ['3', 'Casos de uso y RNF', 'Propiedad `cus` de cada ruta; matriz en [Documentación complementaria](#/docs/complementaria).'],
          ['4', 'Descripción de casos de uso', 'Flujos normales y excepciones en los gestores (mensajes de `App.err`).'],
          ['5', 'Diagrama de clases', 'Colecciones de `App.store.state` y jerarquía Usuario.'],
          ['6', 'Métodos y atributos', 'Métodos de `App.Gestor*` y campos de las entidades.'],
          ['7', 'Diagramas de secuencia', '`GestorProductos.modificarProducto` y `GestorNotificaciones.notificarEntrega`.'],
          ['8', 'Diagramas de estados', '`App.model.transiciones` (Pedido) y `App.model.estadoLinea` (LineaStock).'],
          ['9', 'Actividad y componentes', 'Recorrido guiado, [Esquemas del flujo](#/esquemas) y separación por capas.'],
          ['10', 'Interfaz', 'Este prototipo.']])),

      S('produccion', 'Del prototipo a producción',
        P('El prototipo simula en el navegador lo que en el sistema real haría un servidor. Pasos para convertirlo en una aplicación de trabajo, coherentes con RNF-03 (capa gratuita de Cloudflare) y RNF-04 (RGPD):'),
        OL(['**Backend**: mover `gestores.js` y `model.js` a Cloudflare Workers; sustituir `store.js` por una base de datos D1 (SQLite) con una tabla por colección.',
          '**API**: las vistas llamarían a `fetch(\'/api/...\')` en lugar de a los gestores directamente; `ui.run` ya centraliza la gestión de errores.',
          '**Autenticación**: contraseñas con hash (bcrypt/argon2), sesiones con cookie `HttpOnly` y comprobación del rol en el servidor (no solo en el router).',
          '**WhatsApp**: integración con la API de WhatsApp Business y cola de reintentos para los mensajes pendientes.',
          '**Obrador sin conexión (RNF-02)**: Service Worker + caché de los tipos de masa e IndexedDB para cálculos pendientes de sincronizar.',
          '**RGPD/LOPD-GDD**: consentimiento en el registro, derecho de supresión (la baja ya existe), registro de actividades y cifrado en tránsito (HTTPS).',
          '**Quitar herramientas de demo**: barra de sesiones, acceso rápido sin contraseña y simulación de fallos.']))
    ], rol);
  }

  /* ═════════════════════ DOCUMENTACIÓN COMPLEMENTARIA ═════════════════════ */
  function complementaria(rol) {
    var s = App.store.state;
    return documento('docs/complementaria', [
      'Información de referencia sobre el sistema: contexto del negocio, catálogo completo de casos de uso con la pantalla que los implementa, requisitos, diagramas de estados, modelo de datos, reglas de negocio, glosario, limitaciones e historial de versiones.'
    ], [
      S('negocio', 'Contexto del negocio',
        P('**Panadería Bollería H.Nos Calvo S.L.** es una panadería artesana familiar de **Peñalsordo (Badajoz)** que elabora pan, bollería y dulces tradicionales extremeños. Vende en su tienda (C/ Salao, 3; recogida de 06:00 a 15:00) y reparte cada mañana en furgoneta por Peñalsordo, Capilla y Zarza-Capilla a particulares y hostelería.'),
        P('Antes del sistema los encargos llegaban por teléfono y WhatsApp y se apuntaban a mano; el stock y las rutas se controlaban de memoria. El sistema persigue:'),
        UL(['Recibir pedidos online y unificar los manuales en un único flujo.',
          'Avisar automáticamente al cliente por WhatsApp en cada paso.',
          'Controlar stock, compras a proveedores y alertas de mínimos.',
          'Planificar rutas de reparto y registrar entregas y cobros.',
          'Ayudar al obrador a calcular las masas según temperatura y humedad, incluso sin conexión.'])),

      S('actores', 'Actores',
        T(['Actor', 'Tipo', 'Descripción'], [
          ['Cliente', 'Humano', 'Particular o negocio que compra por la web o por encargo.'],
          ['Personal de mostrador', 'Humano (Usuario)', 'Atiende la tienda, registra encargos, prepara pedidos y recibe mercancía.'],
          ['Operario de obrador', 'Humano (Usuario)', 'Elabora el pan y la bollería; usa la calculadora de masas.'],
          ['Repartidor', 'Humano (Usuario)', 'Realiza las rutas de reparto con su vehículo.'],
          ['Gerente', 'Humano (Usuario)', 'Administra personal, precios, proveedores, rutas y supervisa el negocio.'],
          ['ApiWhatsApp', 'Sistema externo', 'Envía las notificaciones a clientes y gerencia (simulada en el prototipo).']])),

      S('casos', 'Catálogo de casos de uso',
        P('Los 30 casos de uso de la Entrega 3 y la pantalla del prototipo que implementa cada uno (pulsa para abrirla; si no tienes permiso verás «Acceso no autorizado»).'),
        tablaCasos()),

      S('matriz', 'Matriz de permisos: roles × casos de uso',
        P('Generada a partir del control de acceso del router: ✓ indica que el rol tiene en su menú al menos una pantalla que implementa el caso de uso.'),
        matrizRoles()),

      S('rnf', 'Requisitos no funcionales',
        T(['Requisito', 'Enunciado', 'Cómo lo cumple el prototipo'], [
          ['RNF-01 Usabilidad y simplicidad', 'Interfaz intuitiva para personal sin formación técnica, con flujos homogéneos.', 'Mismos componentes de formulario y tabla en todas las pantallas, menú por rol, mensajes de error en lenguaje llano, avisos destacados y diseño adaptable a móvil.'],
          ['RNF-02 Disponibilidad offline', 'El cálculo de masas (CU-28) debe funcionar sin conexión con presets locales.', 'La calculadora usa los tipos de masa guardados localmente; con «Obrador sin conexión» calcula, marca el cálculo para sincronizar y sincroniza al reconectar.'],
          ['RNF-03 Eficiencia en costes', 'Arquitectura ligera sobre la capa gratuita de Cloudflare y software libre.', 'Sin dependencias ni servidor; ficheros estáticos publicables gratis. Ruta de migración a Workers/D1 descrita en el manual del programador.'],
          ['RNF-04 RGPD y LOPD-GDD', 'Protección de los datos personales de clientes, pedidos y usuarios.', 'Datos ficticios, guardados solo en el navegador; baja de clientes; acceso restringido por rol; páginas no indexables (`robots.txt` y `meta robots`).']])),

      S('estados-pedido', 'Diagrama de estados: Pedido',
        P('Transiciones permitidas (leídas de `App.model.transiciones`). Cualquier intento de acción fuera de esta tabla es rechazado por el gestor.'),
        tablaEstadosPedido(),
        PRE('Pendiente ──iniciarPreparacion──► En preparación ──marcarListo──► Listo\n    │                                                         │\n    │ modificarPedido (vuelve a Pendiente)        domicilio   │   recogida\n    │                                    ┌────────────────────┴──────────┐\n    │                                    ▼                               ▼\n    │                              En reparto                  entregarEnTienda\n    │                     ┌──────────────┴─────────────┐                │\n    │          marcarPedidoEntregado          clienteAusente           │\n    │                     ▼                            ▼                ▼\n    │                 Entregado       Pendiente de reprogramar      Entregado\n    │                                        │ reprogramarEntrega\n    │                                        └──────────► Listo\n    └── cancelarPedido (desde cualquier estado no final) ──► Cancelado')),

      S('estados-otros', 'Otros diagramas de estados',
        H('LineaStock'),
        T(['Estado', 'Condición', 'Efecto'], [
          [ui.badge('Disponible'), 'cantidad > stock mínimo', '—'],
          [ui.badge('Stock bajo'), '0 < cantidad ≤ stock mínimo', 'Alerta por WhatsApp a la gerencia al entrar en el estado.'],
          [ui.badge('Agotado'), 'cantidad ≤ 0', 'Si es un producto, deja de poder pedirse en la tienda.']]),
        H('Ruta de reparto'),
        T(['Estado', 'Paso a', 'Con'], [
          [ui.badge('planificada'), 'en curso', '`iniciarRuta` (repartidor; requiere al menos una parada).'],
          [ui.badge('en curso'), 'finalizada', '`finalizarRuta` (todas las paradas resueltas).'],
          [ui.badge('finalizada'), '—', 'Estado final; el repartidor vuelve a estar disponible.']]),
        H('PuntoReparto (parada) y Notificación'),
        T(['Entidad', 'Estados'], [
          ['PuntoReparto', 'pendiente → entregado | no entregado (con motivo)'],
          ['Notificacion', 'enviada | pendiente de reenvío → enviada (al reenviar)']])),

      S('modelo', 'Modelo de datos',
        P('Colecciones del estado y campos presentes ahora mismo (generado en vivo a partir de los datos del navegador). Corresponden a las clases del diagrama de la Entrega 5.'),
        modeloDatos()),

      S('reglas', 'Reglas de negocio',
        UL(['El dominio `@hnoscalvo.es` identifica al personal y está reservado: ningún cliente puede usarlo.',
          'Contraseñas de al menos 6 caracteres; las nuevas cuentas del personal se crean con contraseña temporal.',
          'Siempre debe existir al menos un gerente activo (no se puede desactivar ni quitar el rol al último).',
          'Teléfonos españoles de 9 dígitos que empiezan por 6, 7, 8 o 9. DNI/NIE/CIF con formato válido.',
          'La fecha de entrega de un pedido debe ser futura; la dirección es obligatoria si es a domicilio; cantidades enteras mayores que 0.',
          'Al confirmar un pedido se comprueba la disponibilidad; al iniciar la preparación se tiene en cuenta el stock **reservado** por otros pedidos en preparación; al marcar listo se **descuenta** el stock.',
          'Solo se modifica un pedido «Pendiente»; no se cancela uno entregado o ya cancelado.',
          'Un cliente con pedidos en curso no puede darse de baja.',
          'Cada producto tiene un único precio vigente; el cambio de precio cierra el anterior en el histórico.',
          'Un albarán se identifica por número + proveedor: no puede registrarse dos veces.',
          'Los ajustes de stock exigen motivo y quedan registrados con el usuario y las cantidades anterior y nueva.',
          'No se crean rutas vacías; solo se asignan repartidores activos y disponibles; los pedidos deben estar «Listo», ser a domicilio y no tener ruta.',
          'Una ruta solo se finaliza con todas sus paradas resueltas; un repartidor con ruta en curso no puede marcarse disponible.',
          'Calculadora: temperatura entre −5 y 45 °C, humedad entre 0 y 100 %, piezas o peso mayor que 0.'])),

      S('formula', 'Fórmula de la calculadora de masas',
        P('Implementada en `App.model.calcularMasa` (CalculoMasa.calcularGramos + calcularTandas):'),
        PRE('pesoTotal      = piezas × pesoPorPieza / (1 − mermaCoccion)        (o el peso indicado)\nhidratación    = hidratacionBase − 0,005 × (humedad − 60) / 10\nfactorLevadura = acotado[0,5 ; 1,5]( 1 − 0,03 × (temperatura − 24) )\nharina (kg)    = pesoTotal / (1 + hidratación + Σ % otros ingredientes)\nagua           = harina × hidratación\nlevadura       = harina × %levadura × factorLevadura\notros          = harina × % del ingrediente\ntandas         = ⌈ pesoTotal / 120 kg ⌉'),
        P('Más humedad ambiente → menos agua; más temperatura → menos levadura (la fermentación es más rápida).')),

      S('datos', 'Datos de ejemplo',
        T(['Dato', 'Cantidad actual'], [
          ['Empleados', String(s.usuarios.length)], ['Clientes', String(s.clientes.length)], ['Productos', String(s.productos.length)],
          ['Ingredientes', String(s.ingredientes.length)], ['Proveedores', String(s.proveedores.length)], ['Pedidos', String(s.pedidos.length)],
          ['Rutas', String(s.rutas.length)], ['Mensajes de WhatsApp', String(s.notificaciones.length)], ['Tipos de masa', String(s.tiposMasa.length)]]),
        P('Los datos de fábrica incluyen pedidos en todos los estados (uno en reparto, uno pendiente de reprogramar, uno entregado y otro cancelado), una ruta en curso de José Francisco con una parada fallida, un ingrediente con stock bajo (levadura), otro agotado (huevos), un producto agotado (flores fritas) y un aviso de WhatsApp pendiente de reenvío. Así se pueden probar todos los casos sin preparar nada.'),
        NOTA('Todos los datos son **ficticios**. Cualquier parecido con personas, teléfonos o direcciones reales es casual.', 'warn')),

      S('glosario', 'Glosario',
        T(['Término', 'Definición'], [
          ['Albarán', 'Documento del proveedor que acompaña a la mercancía entregada; al registrarlo sube el stock.'],
          ['Ajuste de stock', 'Corrección manual de existencias por merma, rotura, caducidad o error de conteo.'],
          ['Canal de origen', 'Vía por la que llegó un pedido manual: teléfono, WhatsApp o mostrador.'],
          ['CU', 'Caso de uso del análisis (Entrega 3), numerado CU-01 a CU-30.'],
          ['Gestor', 'Clase controladora (Entrega 6) que contiene la lógica de un área y es la única que modifica datos.'],
          ['Hidratación', 'Proporción de agua respecto a la harina en una masa.'],
          ['LineaStock', 'Registro de existencias de un producto o ingrediente con su mínimo y estado.'],
          ['Merma de cocción', 'Peso que pierde la masa al cocerse.'],
          ['Pedido manual', 'Pedido registrado por el mostrador en nombre del cliente.'],
          ['Pedido online', 'Pedido hecho por el cliente desde la tienda web.'],
          ['PuntoReparto', 'Parada de una ruta: un pedido con su dirección, orden y hora estimada.'],
          ['RNF', 'Requisito no funcional.'],
          ['Ruta', 'Conjunto ordenado de entregas asignado a un repartidor para una fecha.'],
          ['Stock mínimo', 'Umbral por debajo del cual se avisa a la gerencia para reponer.'],
          ['Stock reservado', 'Existencias comprometidas por pedidos en preparación que aún no se han descontado.'],
          ['Tanda', 'Cantidad de masa que cabe en una amasada (120 kg).']])),

      S('limitaciones', 'Limitaciones conocidas del prototipo',
        UL(['Los datos viven en un solo navegador: otro equipo u otro navegador tiene su propia copia.',
          'Las contraseñas se guardan en claro (solo aceptable con datos ficticios).',
          'El control de permisos se hace en el navegador; en un sistema real debe repetirse en el servidor.',
          'No hay pasarela de pago: el cobro se registra como efectivo, tarjeta o Bizum en la entrega.',
          'Las rutas no se optimizan por distancia: el gerente decide el orden de las paradas.',
          'La calculadora usa una fórmula simplificada para la demostración, no una receta profesional.',
          'Si se borran los datos del navegador, la demo vuelve a los datos de fábrica.'])),

      S('versiones', 'Historial de versiones',
        T(['Fecha', 'Cambio'], [
          ['01/12/2026', 'Prototipo web de la Entrega 10: 30 casos de uso, 5 roles, 8 gestores, WhatsApp simulado, calculadora offline.'],
          ['01/12/2026', 'Barra de sesiones con avisos en directo, esquemas animados del flujo de pedidos y de compra de stock.'],
          ['01/12/2026', 'Seguimiento del pedido para el cliente; descripciones en los esquemas y tablas alineadas.'],
          ['01/12/2026', 'Aviso al gerente de pedidos listos para organizar el reparto.'],
          ['01/12/2026', 'Aviso al repartidor: libre o pedidos pendientes para finalizar el reparto.'],
          ['02/12/2026', 'Bloqueo de indexación por buscadores (`meta robots` y `robots.txt`).'],
          ['12/12/2026', 'Manual de usuario, manual del programador y documentación complementaria integrados en la web, con versión PDF.'],
          ['12/12/2026', 'Publicación en GitHub Pages (manucj04.github.io/ProyectoIS) además de Cloudflare Pages.']]))
    ], rol);
  }

  /* ───────────── Registro de rutas ───────────── */
  var RENDER = { 'docs/usuario': manualUsuario, 'docs/programador': manualProgramador, 'docs/complementaria': complementaria };
  DOCS.forEach(function (d) {
    R.register(d.path, { publica: true, roles: ROLES, titulo: d.titulo, grupo: 'Documentación', menu: d.menu, icono: d.icono,
      render: function (params, rol) { return RENDER[d.path](rol); } });
  });
})(window.App);
