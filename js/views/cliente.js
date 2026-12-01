/* Portal web del cliente: CU-16 catálogo, CU-10 pedido online, CU-09/12/13/14 mis pedidos, CU-08 mis datos. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router, V = App.vistas;

  function carrito() {
    var s = App.store.state, c = App.GestorClientes.actual();
    s.ui.carritos = s.ui.carritos || {};
    return (s.ui.carritos[c.id] = s.ui.carritos[c.id] || []);
  }
  function setCantidad(idProducto, cant) {
    var cart = carrito(), l = cart.filter(function (x) { return x.idProducto === idProducto; })[0];
    if (cant <= 0) { var i = cart.indexOf(l); if (i >= 0) cart.splice(i, 1); }
    else if (l) l.cantidad = cant; else cart.push({ idProducto: idProducto, cantidad: cant });
    App.store.save();
  }
  function unidadesCarrito() { return carrito().reduce(function (a, l) { return a + l.cantidad; }, 0); }

  /* ───── Seguimiento del pedido (estilo tienda online) ───── */
  var DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  function cuando(f) {
    if (!f) return '';
    var d = new Date(f.slice(0, 10) + 'T12:00'), hoy = App.hoy(), man = App.diaRel(1);
    var dia = f.slice(0, 10) === hoy ? 'hoy' : f.slice(0, 10) === man ? 'mañana' : DIAS[d.getDay()] + ' ' + f.slice(8, 10) + '/' + f.slice(5, 7);
    return dia + (f.length > 10 ? ' a las ' + f.slice(11, 16) : '');
  }
  function horaDe(p, estado) {
    var e = p.historial.filter(function (x) { return x.estado === estado; }).pop();
    return e ? cuando(e.fecha) : '';
  }
  /** Qué está pasando ahora con el pedido y qué viene después, en lenguaje de cliente. */
  function situacion(p) {
    var dom = p.entregaADomicilio, ruta = p.idRuta ? App.store.byId('rutas', p.idRuta) : null;
    var rep = ruta ? App.store.byId('usuarios', ruta.idRepartidor) : null;
    var pt = ruta ? ruta.puntos.filter(function (x) { return x.idPedido === p.id; })[0] : null;
    var entrega = (dom ? 'Entrega prevista ' : 'Recogida prevista ') + cuando(p.fechaEntrega);
    switch (p.estado) {
      case 'Pendiente': return { paso: 0, tono: 'info', titulo: 'Pedido confirmado', texto: 'Lo hemos recibido. La panadería empezará a prepararlo en breve; hasta entonces puedes modificarlo.', siguiente: 'Preparación en el obrador', entrega: entrega };
      case 'En preparación': return { paso: 1, tono: 'info', titulo: 'Estamos preparándolo', texto: 'El obrador está elaborando tus productos.', siguiente: dom ? 'Se asignará a una ruta de reparto' : 'Te avisaremos cuando puedas recogerlo', entrega: entrega };
      case 'Listo':
        if (!dom) return { paso: 2, tono: 'ok', titulo: '¡Listo para recoger!', texto: 'Pásate por la tienda (C/ Salao, 3) de 06:00 a 15:00.', siguiente: 'Recogida en tienda', entrega: entrega };
        if (ruta) return { paso: 2, tono: 'info', titulo: 'Listo y asignado a una ruta', texto: 'Saldrá con ' + (rep ? rep.nombre : 'el repartidor') + ' en la ruta de las ' + ruta.horaSalida + (pt ? ' (parada ' + pt.orden + ', hacia las ' + pt.horaEstimada + ')' : '') + '.', siguiente: 'Salida en reparto', entrega: entrega };
        return { paso: 2, tono: 'info', titulo: 'Listo, esperando ruta de reparto', texto: 'Tu pedido ya está preparado. La gerencia lo asignará a la próxima ruta de reparto.', siguiente: 'Asignación a un repartidor', entrega: entrega };
      case 'En reparto':
        var antes = ruta && pt ? ruta.puntos.filter(function (x) { return x.orden < pt.orden && x.estado === 'pendiente'; }).length : 0;
        return { paso: 3, tono: 'info', titulo: '¡En camino! 🚚', texto: (rep ? rep.nombre : 'El repartidor') + ' lleva tu pedido' + (pt ? ': eres la parada ' + pt.orden + ' de ' + ruta.puntos.length + ', llegada estimada hacia las ' + pt.horaEstimada : '') + '. ' + (antes === 1 ? 'Queda 1 parada antes que la tuya.' : antes > 1 ? 'Quedan ' + antes + ' paradas antes que la tuya.' : 'Eres la siguiente parada.'), siguiente: 'Entrega en tu dirección', entrega: entrega };
      case 'Pendiente de reprogramar': return { paso: 3, tono: 'warn', titulo: 'No pudimos entregarlo', texto: 'Pasamos por ' + p.direccionEntrega + (pt && pt.motivo ? ' (' + pt.motivo.toLowerCase() + ')' : '') + '. Te contactaremos para fijar una nueva entrega.', siguiente: 'Nueva fecha de entrega', entrega: entrega };
      case 'Entregado': return { paso: 4, tono: 'ok', titulo: dom ? 'Entregado ✅' : 'Recogido ✅', texto: '¡Gracias por tu compra! ' + (p.cobro ? 'Pago: ' + p.cobro + '.' : ''), siguiente: null, entrega: (dom ? 'Entregado ' : 'Recogido ') + horaDe(p, 'Entregado') };
    }
    return null;
  }
  function tarjetaSeguimiento(p) {
    var s = situacion(p), dom = p.entregaADomicilio;
    var pasos = dom ? [['Confirmado', 'Pendiente'], ['En preparación', 'En preparación'], ['Listo', 'Listo'], ['En camino', 'En reparto'], ['Entregado', 'Entregado']]
      : [['Confirmado', 'Pendiente'], ['En preparación', 'En preparación'], ['Listo para recoger', 'Listo'], ['Recogido', 'Entregado']];
    var actual = dom ? s.paso : Math.min(s.paso, 3);
    if (!dom && p.estado === 'Entregado') actual = 3;
    var pct = actual / (pasos.length - 1) * 100;
    var resumen = p.lineas.map(function (l) { return l.cantidad + '× ' + V.producto(l.idProducto).nombre; }).join(', ');
    return h('article', { class: 'seg seg-' + s.tono, 'aria-label': 'Seguimiento del pedido ' + p.codigo },
      h('div', { class: 'seg-head' },
        h('div', null, h('div', { class: 'seg-titulo' }, s.titulo), h('div', { class: 'seg-entrega' }, s.entrega)),
        h('div', { class: 'seg-cod' }, h('strong', null, p.codigo), h('span', { class: 'muted small' }, V.modalidad(p) + ' · ' + ui.money(p.total)))),
      h('div', { class: 'seg-track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': pasos.length - 1, 'aria-valuenow': actual, 'aria-valuetext': pasos[actual][0] },
        h('div', { class: 'seg-linea' }, h('span', { class: 'seg-relleno', style: { width: pct + '%' } })),
        pasos.map(function (ps, i) {
          var hora = i <= actual ? horaDe(p, ps[1]) : '';
          return h('div', { class: 'seg-paso' + (i < actual ? ' hecho' : i === actual ? ' actual' : ''), style: { left: (i / (pasos.length - 1) * 100) + '%' } },
            h('span', { class: 'seg-punto', 'aria-hidden': 'true' }, i < actual ? '✓' : ''),
            h('span', { class: 'seg-lbl' }, ps[0]), hora ? h('span', { class: 'seg-hora' }, hora) : null);
        })),
      h('p', { class: 'seg-texto' }, s.texto),
      h('div', { class: 'seg-pie' },
        h('span', { class: 'muted small seg-items' }, resumen),
        s.siguiente ? h('span', { class: 'seg-sig' }, 'Siguiente: ', h('strong', null, s.siguiente)) : null,
        h('span', { class: 'seg-acc' },
          ui.btn('Ver detalle', function () { V.detallePedido(p); }, 'btn-sec btn-sm'),
          App.model.puede(p, 'modificarPedido') ? ui.btn('Modificar', function () { V.modificarPedido(p); }, 'btn-sec btn-sm') : null,
          App.model.puede(p, 'cancelarPedido') ? ui.btn('Cancelar', function () { V.cancelarPedido(p); }, 'btn-peligro-sec btn-sm') : null)));
  }
  /** Sección «Tus pedidos en curso»: pedidos activos y los entregados hoy. null si no hay ninguno. */
  /** Pedidos que el cliente sigue: activos y entregados hoy, el más próximo primero. */
  function pedidosEnCurso(c) {
    var hoy = App.hoy();
    return App.GestorClientes.consultarPedidos(c.id).filter(function (p) {
      if (p.estado === 'Cancelado') return false;
      if (p.estado === 'Entregado') { var u = p.historial[p.historial.length - 1]; return u && u.fecha.slice(0, 10) === hoy; }
      return true;
    }).sort(function (a, b) { return a.fechaEntrega < b.fechaEntrega ? -1 : 1; });
  }
  /** Aviso compacto y destacado para el resto de pantallas: lleva a «Mis pedidos». */
  function resumenSeguimiento(c) {
    var ps = pedidosEnCurso(c);
    // destaca primero lo que más le importa al cliente: en camino, incidencias, listo… y a igualdad, la entrega más próxima
    var PRIORIDAD = { 'En reparto': 0, 'Pendiente de reprogramar': 1, 'Listo': 2, 'En preparación': 3, 'Pendiente': 4 };
    var activos = ps.filter(function (p) { return p.estado !== 'Entregado'; }).sort(function (a, b) {
      return (PRIORIDAD[a.estado] - PRIORIDAD[b.estado]) || (a.fechaEntrega < b.fechaEntrega ? -1 : a.fechaEntrega > b.fechaEntrega ? 1 : 0);
    });
    if (!ps.length) return null;
    var p = activos[0] || ps[0], s = situacion(p);
    var n = activos.length;
    var titulo = n ? n + (n === 1 ? ' pedido en curso' : ' pedidos en curso') : 'Pedido entregado hoy';
    var ir = function () { R.go('mis-pedidos'); };
    return h('button', { type: 'button', class: 'seg-aviso seg-aviso-' + s.tono, onclick: ir, 'aria-label': titulo + '. ' + p.codigo + ': ' + s.titulo + '. Ver seguimiento' },
      h('span', { class: 'seg-aviso-ico', 'aria-hidden': 'true' }, '📦', n ? h('span', { class: 'seg-aviso-latido' }) : null),
      h('span', { class: 'seg-aviso-cuerpo' },
        h('strong', { class: 'seg-aviso-tit' }, titulo),
        h('span', { class: 'seg-aviso-det' }, h('strong', null, p.codigo + ': ' + s.titulo.replace(' 🚚', '').replace(' ✅', '')), ' · ' + s.entrega.charAt(0).toLowerCase() + s.entrega.slice(1))),
      h('span', { class: 'seg-aviso-ir' }, 'Ver seguimiento →'));
  }
  function seguimiento(c) {
    var ps = pedidosEnCurso(c);
    if (!ps.length) return null;
    return h('section', { class: 'seg-seccion', 'aria-label': 'Tus pedidos en curso' },
      h('h2', { class: 'seg-h2' }, 'Tus pedidos en curso', h('span', { class: 'seg-n' }, ps.length)),
      ps.map(tarjetaSeguimiento));
  }

  R.register('tienda', { roles: ['Cliente'], titulo: 'Catálogo', grupo: 'Tienda', menu: 'Catálogo', icono: '🥐', cus: ['16'], render: function () {
    var cat = App.GestorProductos.consultarCatalogo(true);
    var cats = []; cat.forEach(function (p) { if (cats.indexOf(p.categoria) < 0) cats.push(p.categoria); });
    var filtro = (App.store.state.ui.filtroCat || '');
    var lista = filtro ? cat.filter(function (p) { return p.categoria === filtro; }) : cat;
    var n = unidadesCarrito();
    return ui.page('Nuestros productos', ['16'],
      ui.btn('🛒 Ver carrito y pedir' + (n ? ' (' + n + ')' : ''), function () { R.go('pedido-nuevo'); }, n ? 'btn-pri' : 'btn-sec'),
      resumenSeguimiento(App.GestorClientes.actual()),
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtrar por categoría' },
        [''].concat(cats).map(function (c) {
          return h('button', { type: 'button', class: 'chip' + (filtro === c ? ' activo' : ''), 'aria-pressed': String(filtro === c), onclick: function () { App.store.state.ui.filtroCat = c; App.store.save(); R.render(); } }, c || 'Todo');
        })),
      h('div', { class: 'productos' }, lista.map(function (p) {
        var enCarrito = (carrito().filter(function (x) { return x.idProducto === p.id; })[0] || {}).cantidad || 0;
        var agotado = p.stock <= 0;
        return h('article', { class: 'producto' + (agotado ? ' agotado' : '') },
          h('div', { class: 'producto-img', 'aria-hidden': 'true' }, p.categoria === 'Pan' ? '🍞' : p.categoria === 'Bollería' ? '🧁' : '🍩'),
          h('div', { class: 'producto-body' },
            h('h3', null, p.nombre), h('p', { class: 'muted small' }, p.descripcion),
            h('p', { class: 'small' }, h('span', { class: 'muted' }, 'Alérgenos: '), p.alergenos || 'ninguno'),
            h('div', { class: 'producto-foot' },
              h('div', null, h('div', { class: 'precio' }, ui.money(p.precioConIva)), h('div', { class: 'muted small' }, 'IVA ' + p.iva + ' % incl. · ' + p.unidadVenta)),
              agotado ? ui.badge('Agotado') : p.estadoStock === 'Stock bajo' ? h('span', { class: 'badge badge-ambar' }, 'Últimas ' + p.stock) : null),
            agotado ? null : h('div', { class: 'qty-ctrl' },
              ui.btn('−', function () { setCantidad(p.id, enCarrito - 1); R.render(); }, 'btn-icon', { 'aria-label': 'Quitar uno de ' + p.nombre, disabled: !enCarrito }),
              h('span', { class: 'qty-val', 'aria-live': 'polite' }, enCarrito),
              ui.btn('+', function () {
                if (enCarrito + 1 > p.stock) { ui.toast('Solo quedan ' + p.stock + ' unidades de ' + p.nombre + '.', 'warn'); return; }
                setCantidad(p.id, enCarrito + 1); R.render();
              }, 'btn-icon btn-pri', { 'aria-label': 'Añadir uno de ' + p.nombre }))));
      })));
  } });

  R.register('pedido-nuevo', { roles: ['Cliente'], titulo: 'Realizar pedido', grupo: 'Tienda', menu: 'Mi carrito / pedir', icono: '🛒', cus: ['10'], render: function () {
    var c = App.GestorClientes.actual();
    var cart = carrito();
    if (!cart.length) return ui.page('Realizar pedido', ['10'], null, resumenSeguimiento(c), ui.card(null, h('p', null, 'Tu carrito está vacío.'), ui.btn('Ir al catálogo', function () { R.go('tienda'); }, 'btn-pri')));
    var ed = V.editorLineas(cart, { notas: true, onChange: function (ls) {
      App.store.state.ui.carritos[c.id] = ls.filter(function (l) { return l.cantidad > 0; }).map(function (l) { return { idProducto: l.idProducto, cantidad: l.cantidad }; });
      App.store.save();
    } });
    var f = ui.form({ fields: [
      { type: 'section', label: '1 · Productos (se comprueba la disponibilidad en stock)' },
      { type: 'custom', name: 'lineas', full: true, node: ed.node },
      { type: 'section', label: '2 · Datos de entrega' },
      { name: 'modalidad', label: 'Modalidad', type: 'select', required: true, options: [['domicilio', '🚚 Entrega a domicilio'], ['tienda', '🏪 Recogida en tienda']], value: 'domicilio',
        onchange: function (v, api) { api.input('direccionEntrega').disabled = v !== 'domicilio'; } },
      { name: 'fechaEntrega', label: 'Fecha y hora de entrega', type: 'datetime-local', required: true, value: V.fechaEntregaDefecto(), hint: 'Reparto por las mañanas; tienda de 06:00 a 15:00.' },
      { name: 'direccionEntrega', label: 'Dirección de entrega', value: c.direccion, full: true },
      { name: 'telefono', label: 'Teléfono (WhatsApp)', type: 'tel', required: true, value: c.telefono, hint: 'Aquí recibirás la confirmación.' },
      { name: 'metodoPago', label: 'Forma de pago', type: 'select', options: ['Pago en la entrega', 'Tarjeta (simulado)', 'Bizum (simulado)'], value: 'Pago en la entrega' },
      { name: 'observaciones', label: 'Observaciones', type: 'textarea', full: true, placeholder: 'Ej.: llamar al timbre 2º B' },
      { type: 'section', label: '3 · Revisa el total y confirma' }],
      submitLabel: 'Confirmar pedido', cancelLabel: 'Seguir comprando', onCancel: function () { R.go('tienda'); },
      onSubmit: function (v, api) {
        var p = ui.run(function () {
          return App.GestorPedidos.realizarPedidoOnline(c.id, ed.get(), { fechaEntrega: v.fechaEntrega, entregaADomicilio: v.modalidad === 'domicilio', direccionEntrega: v.direccionEntrega, telefono: v.telefono, observaciones: v.observaciones, metodoPago: v.metodoPago });
        }, null, api);
        if (p) {
          App.store.state.ui.carritos[c.id] = []; App.store.save();
          R.go('mis-pedidos');
          ui.modal('¡Pedido confirmado!', function (cerrar) {
            var nt = App.store.state.notificaciones.filter(function (x) { return x.idPedido === p.id && x.para === 'cliente:' + p.idCliente; }).pop();
            return h('div', { class: 'ok-box' }, h('div', { class: 'ok-ico', 'aria-hidden': 'true' }, '✅'),
              h('p', null, 'Tu pedido ', h('strong', null, p.codigo), ' ha quedado registrado en estado ', ui.badge('Pendiente'), '.'),
              h('p', null, 'Total: ', h('strong', null, ui.money(p.total))),
              nt.estado === 'enviada' ? h('p', null, '💬 Te hemos enviado la confirmación por WhatsApp al ' + p.telefono + '.')
                : ui.aviso('La API de WhatsApp no responde: tu pedido está guardado y la confirmación queda pendiente de reenvío.', 'warn'),
              h('div', { class: 'form-actions' }, ui.btn('Ver mis pedidos', cerrar, 'btn-pri')));
          });
        }
      } });
    return ui.page('Realizar pedido', ['10'], null, resumenSeguimiento(c), ui.card(null, f));
  } });

  R.register('mis-pedidos', { roles: ['Cliente'], titulo: 'Mis pedidos', grupo: 'Pedidos', menu: 'Mis pedidos', icono: '📦', cus: ['09', '12', '13', '14'], render: function () {
    var c = App.GestorClientes.actual();
    var ps = App.GestorClientes.consultarPedidos(c.id);
    return ui.page('Mis pedidos', ['09', '12', '13', '14'], ui.btn('+ Nuevo pedido', function () { R.go('tienda'); }, 'btn-pri'),
      seguimiento(c),
      ui.card('Historial de pedidos', ui.table({ id: 'mis-pedidos', rows: ps, empty: 'Aún no has hecho ningún pedido.',
        search: function (p) { return p.codigo; }, searchPlaceholder: 'Buscar por código…',
        filters: [{ label: 'Estado', options: App.model.ESTADOS_PEDIDO, fn: function (p, v) { return p.estado === v; } }],
        onRow: function (p) { V.detallePedido(p); },
        columns: [
          { label: 'Código', render: function (p) { return h('strong', null, p.codigo); } },
          { label: 'Realizado', render: function (p) { return ui.fecha(p.fechaCreacion); } },
          { label: 'Entrega', render: function (p) { return ui.fecha(p.fechaEntrega); } },
          { label: 'Modalidad', render: V.modalidad },
          { label: 'Total', cls: 'num', render: function (p) { return ui.money(p.total); } },
          { label: 'Estado', render: function (p) { return ui.badge(p.estado); } }] })));
  } });

  R.register('mis-datos', { roles: ['Cliente'], titulo: 'Mis datos', grupo: 'Mi cuenta', menu: 'Mis datos', icono: '👤', cus: ['08'], render: function () {
    var c = App.GestorClientes.actual();
    return ui.page('Mis datos', ['08'], null,
      resumenSeguimiento(c),
      ui.card('Datos personales', ui.form({ fields: [
        { name: 'nombre', label: 'Nombre y apellidos', required: true, value: c.nombre },
        { name: 'dni', label: 'DNI / NIE', required: true, value: c.dni },
        { name: 'telefono', label: 'Teléfono (WhatsApp)', type: 'tel', required: true, value: c.telefono },
        { name: 'correo', label: 'Correo electrónico', type: 'email', required: true, value: c.correo },
        { name: 'direccion', label: 'Dirección', full: true, value: c.direccion },
        { name: 'contrasena', label: 'Nueva contraseña (opcional)', type: 'password', hint: 'Déjalo vacío para mantener la actual.' }],
        submitLabel: 'Guardar cambios',
        onSubmit: function (v, api) {
          if (v.contrasena && v.contrasena.length < 6) { api.setErrors({ contrasena: 'Mínimo 6 caracteres.' }, 'Contraseña demasiado corta.'); return; }
          ui.run(function () { App.GestorClientes.modificarCliente(c.id, v); }, 'Datos actualizados (CU-08).', api);
        } })),
      ui.card('Darme de baja', h('p', { class: 'muted' }, 'Tu cuenta se desactivará. Conservamos el historial de pedidos según la normativa (RGPD / LOPD-GDD).'),
        ui.btn('Dar de baja mi cuenta', function () {
          ui.confirm('¿Seguro que quieres darte de baja?', function () { ui.run(function () { App.GestorClientes.eliminarCliente(c.id); R.go('login'); }, 'Cuenta dada de baja.'); }, 'Darme de baja', true);
        }, 'btn-peligro-sec')));
  } });
})(window.App);
