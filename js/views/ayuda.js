/* Ayuda: mapa de navegación por rol, manual de usuario, credenciales y recorrido guiado. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router;
  var ROLES = ['Cliente', 'PersonalMostrador', 'OperarioObrador', 'Repartidor', 'Gerente'];

  var MANUAL = {
    Cliente: [
      'Entra con tu correo y contraseña en «Iniciar sesión» o crea una cuenta en «Regístrate». El mismo acceso sirve para el personal: el sistema lo distingue por el dominio @hnoscalvo.es.',
      'En «Catálogo» añade productos con los botones + y −. Los productos agotados no se pueden pedir.',
      'En «Mi carrito / pedir» revisa las cantidades, elige recogida en tienda o entrega a domicilio, la fecha y la hora, y pulsa «Confirmar pedido». Recibirás la confirmación por WhatsApp.',
      'En «Mis pedidos» sigues el estado de cada pedido. Mientras esté «Pendiente» puedes modificarlo; puedes cancelarlo mientras no se haya entregado.',
      'En «Mis datos» actualizas tu teléfono, dirección o contraseña, o das de baja la cuenta.'],
    PersonalMostrador: [
      '«Registrar pedido manual»: para encargos por teléfono, WhatsApp o en el propio mostrador. Elige el cliente; el teléfono y la dirección se rellenan solos.',
      '«Preparar pedidos»: tablero Pendiente → En preparación → Listo. «Iniciar preparación» comprueba que hay stock; «Marcar listo» actualiza el stock y avisa al cliente si es para recoger.',
      '«Todos los pedidos»: búsqueda y filtros. Desde aquí se modifica, cancela, entrega en tienda o reprograma un pedido que no se pudo entregar.',
      '«Clientes»: alta, modificación, baja e historial de pedidos de cada cliente.',
      '«Productos y precios»: añade productos y modifica sus datos (nombre, categoría, IVA, alérgenos).',
      '«Consultar stock» → «Ajustar» para mermas, roturas o errores de conteo; «Registrar albarán» al recibir mercancía de un proveedor.'],
    OperarioObrador: [
      '«Calculadora de masas»: elige el tipo de masa, el número de piezas (o kg), la temperatura y la humedad, y pulsa «Calcular». Obtienes los gramos de cada ingrediente y las tandas de amasado.',
      'Funciona sin conexión: con el interruptor «Obrador sin conexión» activado el cálculo se hace igual y se sincroniza después.',
      '«Confirmar producción» añade el cálculo a la producción del día.',
      '«Tipos de masa»: ajusta hidratación, peso por pieza, merma y porcentajes de ingredientes.',
      '«Preparar pedidos»: consulta lo que hay que elaborar y marca los pedidos como listos.'],
    Repartidor: [
      '«Mi ruta de hoy» muestra la ruta que te ha asignado la gerencia con las paradas en orden.',
      'Pulsa «Iniciar ruta»: los pedidos pasan a «En reparto» y cada cliente recibe un WhatsApp.',
      'En cada parada pulsa «Confirmar entrega» (indicando el cobro) o «Cliente ausente». El cliente recibe el aviso automáticamente.',
      'Cuando no queden paradas pendientes pulsa «Finalizar ruta»: vuelves a estar disponible.'],
    Gerente: [
      '«Resumen del día»: pedidos por estado, cobros, alertas de stock, rutas y producción.',
      '«Usuarios y roles»: alta de empleados con contraseña temporal, cambio de rol y desactivación.',
      '«Productos y precios»: añade productos y fija precios (el anterior queda en el histórico).',
      '«Proveedores y compras»: datos de proveedores e historial de albaranes. «Consultar stock» permite fijar el stock mínimo.',
      '«Planificar ruta»: marca los pedidos listos para domicilio, ordénalos con ↑ ↓, elige un repartidor disponible y crea la ruta.',
      '«Producción diaria»: consulta lo que ha confirmado el obrador cada día.']
  };

  var PASOS = [
    { rol: 'Cliente', ruta: 'tienda', t: 'Cliente: añade productos al carrito y confirma un pedido a domicilio.', cu: '16 · 10' },
    { rol: null, wa: true, t: 'Cliente: pulsa «💬 Mi WhatsApp» (arriba a la derecha) para ver su confirmación. La pestaña del gerente mostrará 💬 con el aviso del pedido nuevo.', cu: '10' },
    { rol: 'PersonalMostrador', ruta: 'preparacion', t: 'Mostrador: en «Preparar pedidos» inicia la preparación del nuevo pedido (se comprueba que hay stock).', cu: '15' },
    { rol: 'OperarioObrador', ruta: 'obrador/calculadora', t: 'Obrador: calcula la masa necesaria y confirma la producción. Después, en «Preparar pedidos», marca el pedido como listo.', cu: '28 · 15' },
    { rol: 'Gerente', ruta: 'rutas', t: 'Gerente: planifica una ruta con el pedido y asígnala a Luis Gómez (repartidor disponible).', cu: '24' },
    { rol: 'Repartidor', ruta: 'mi-ruta', rep: 6, t: 'Repartidor (Luis): inicia la ruta; el cliente recibe «en reparto».', cu: '25' },
    { rol: 'Repartidor', ruta: 'mi-ruta', rep: 6, t: 'Confirma la entrega (o marca «Cliente ausente») y finaliza la ruta.', cu: '26 · 27' },
    { rol: 'Cliente', ruta: 'mis-pedidos', t: 'Cliente: comprueba que el pedido aparece como «Entregado» en su historial.', cu: '09 · 12' }
  ];

  function mapa() {
    return h('div', { class: 'mapa' }, ROLES.map(function (rol) {
      var grupos = {};
      R.orden.forEach(function (p) { var r = R.rutas[p]; if (r.menu && r.roles && r.roles.indexOf(rol) >= 0) (grupos[r.grupo] = grupos[r.grupo] || []).push(r); });
      return h('div', { class: 'mapa-rol' }, h('h3', null, R.ROL_LABEL[rol]),
        h('ul', null, Object.keys(grupos).map(function (g) {
          return h('li', null, h('strong', null, g), h('ul', null, grupos[g].map(function (r) {
            return h('li', null, (typeof r.menu === 'string' ? r.menu : r.titulo), r.cus ? h('span', { class: 'muted small' }, ' (CU-' + (typeof r.cus === 'function' ? r.cus(rol) : r.cus).join(', CU-') + ')') : null);
          })));
        })));
    }));
  }

  R.register('ayuda', { publica: true, roles: ROLES, titulo: 'Ayuda', grupo: 'Ayuda', menu: 'Ayuda y manual', icono: '❓', render: function (params, rol) {
    var s = App.store.state;
    return ui.page('Ayuda · manual de usuario', null, null,
      ui.card('Cómo usar este prototipo',
        h('p', null, 'Prototipo de la interfaz del sistema de gestión de Panadería Bollería H.Nos Calvo S.L. (Entrega 10). Funciona sin instalar nada: los datos se guardan en este navegador.'),
        h('ul', null,
          h('li', null, h('strong', null, 'Barra de sesiones'), ': cada pestaña es una sesión abierta (por ejemplo, un obrador y un repartidor). Pulsa una pestaña para cambiar a esa sesión; todas trabajan sobre los mismos datos. «+ Abrir sesión» abre otra, con correo y contraseña o con acceso rápido.'),
          h('li', null, h('strong', null, 'Avisos de la barra'), ': cuando una acción genera algo para otra sesión aparece un aviso bajo la barra («🔔 Pedro · Obrador — Nueva tarea…») y su pestaña parpadea; pulsarlo cambia a esa sesión. Al pasar el ratón por una pestaña se ve el detalle de lo pendiente y los últimos WhatsApp sin leer.'),
          h('li', null, h('strong', null, 'Contadores de cada pestaña'), ': 📋 tareas y 💬 WhatsApp sin leer. Indica lo que tiene pendiente ese actor (pedidos por preparar, paradas de la ruta…) y, en verde, los WhatsApp sin leer de esa persona: el cliente recibe confirmaciones y avisos de entrega, y la gerencia cada pedido nuevo, entrega, incidencia y alerta de stock. Se actualiza al momento cuando actúa otra sesión, así se ve la interacción entre actores.'),
          h('li', null, h('strong', null, 'Dos sesiones a la vez'), ': «+ Abrir sesión» → «Abrir otra ventana». Coloca las dos ventanas lado a lado: cada una mantiene su propia sesión y los cambios aparecen en la otra al instante.'),
          h('li', null, h('strong', null, '💬 Mi WhatsApp'), ': cada usuario tiene su propio WhatsApp en la cabecera, junto a su nombre, con los mensajes que le ha enviado la API (el cliente: confirmaciones y entregas; la gerencia: pedidos nuevos, entregas, incidencias y alertas de stock). El registro completo de envíos está en ⚙ Simulación.'),
          h('li', null, h('strong', null, '🧹 Día nuevo'), ': borra pedidos, rutas, WhatsApp y producción, como si la panadería acabara de abrir. Conserva catálogo, stock, clientes, empleados y las sesiones abiertas: ideal para seguir un pedido desde cero.'),
          h('li', null, h('strong', null, '⚙ Simulación'), ': «API de WhatsApp caída» (las operaciones se guardan y los avisos quedan «pendientes de reenvío») y «Obrador sin conexión» (la calculadora sigue funcionando, RNF-02). También permite reiniciar los datos de ejemplo y ocultar la barra.'),
          h('li', null, 'Cada pantalla indica los casos de uso que cubre (', ui.cu('10'), '). Cada rol solo ve en su menú los casos de uso que tiene autorizados. Si entra en otra ruta escribiendo la URL, ve «Acceso no autorizado».'))),
      ui.card('Esquemas animados',
        h('p', null, 'Antes de probar la app, mira cómo circula la información: dos esquemas animados con los actores, los estados y los WhatsApp de cada paso.'),
        h('div', { class: 'row-gap' },
          ui.btn('📦 Flujo de un pedido', function () { R.go('esquemas?flujo=pedidos'); }, 'btn-pri btn-sm'),
          ui.btn('🌾 Compra de stock', function () { R.go('esquemas?flujo=stock'); }, 'btn-pri btn-sm'))),
      ui.card('Documentación',
        h('p', null, 'Manuales completos, con índice y listos para imprimir o guardar en PDF.'),
        h('div', { class: 'row-gap' },
          ui.btn('📘 Manual de usuario', function () { R.go('docs/usuario'); }, 'btn-sec btn-sm'),
          ui.btn('🛠️ Manual del programador', function () { R.go('docs/programador'); }, 'btn-sec btn-sm'),
          ui.btn('📚 Documentación complementaria', function () { R.go('docs/complementaria'); }, 'btn-sec btn-sm'))),
      ui.card('Recorrido guiado: del pedido online a la entrega',
        h('p', { class: 'muted small' }, 'Sigue el diagrama de actividad de la Entrega 9 y los diagramas de estados de la Entrega 8.'),
        h('ol', { class: 'recorrido' }, PASOS.map(function (p, i) {
          return h('li', null, h('span', null, p.t, h('span', { class: 'muted small' }, ' · CU-' + p.cu)),
            ui.btn(p.wa ? 'Abrir WhatsApp' : 'Ir', function () {
              if (p.wa) { R.abrirWhatsApp('mio'); return; }
              R.cambiarActor(p.rol, p.rep);
              setTimeout(function () { R.go(p.ruta); }, 0);
            }, 'btn-sec btn-sm'));
        })),
        h('p', { class: 'small' }, 'Más pruebas: ajusta la harina por debajo de 100 kg (alerta de stock al gerente), registra dos veces el mismo albarán (rechazo por duplicado) o intenta desactivar al último gerente activo.')),
      ui.card('Mapa de navegación por rol', mapa()),
      ui.card('Manual por rol', h('div', { class: 'manual' }, ROLES.map(function (r) {
        return h('details', { open: r === rol }, h('summary', null, R.ROL_LABEL[r]), h('ol', null, MANUAL[r].map(function (x) { return h('li', null, x); })));
      }))),
      ui.card('Credenciales de prueba',
        h('table', { class: 'table table-mini' }, h('thead', null, h('tr', null, h('th', null, 'Rol'), h('th', null, 'Correo'), h('th', null, 'Contraseña'))),
          h('tbody', null, s.usuarios.map(function (u) { return h('tr', null, h('td', null, R.ROL_LABEL[u.rol]), h('td', null, h('code', null, u.email)), h('td', null, h('code', null, 'demo1234'))); })
            .concat(s.clientes.slice(0, 4).map(function (c) { return h('tr', null, h('td', null, 'Cliente (web)'), h('td', null, h('code', null, c.correo)), h('td', null, h('code', null, 'demo1234'))); })))),
        h('p', { class: 'muted small' }, 'Las contraseñas cambiadas durante la demo vuelven a «demo1234» con ⚙ Simulación → Reiniciar datos de ejemplo.')),
      !rol ? ui.btn('← Volver al acceso', function () { R.go('login'); }, 'btn-pri') : null);
  } });
})(window.App);
