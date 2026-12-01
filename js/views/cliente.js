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

  R.register('tienda', { roles: ['Cliente'], titulo: 'Catálogo', grupo: 'Tienda', menu: 'Catálogo', icono: '🥐', cus: ['16'], render: function () {
    var cat = App.GestorProductos.consultarCatalogo(true);
    var cats = []; cat.forEach(function (p) { if (cats.indexOf(p.categoria) < 0) cats.push(p.categoria); });
    var filtro = (App.store.state.ui.filtroCat || '');
    var lista = filtro ? cat.filter(function (p) { return p.categoria === filtro; }) : cat;
    var n = unidadesCarrito();
    return ui.page('Nuestros productos', ['16'],
      ui.btn('🛒 Ver carrito y pedir' + (n ? ' (' + n + ')' : ''), function () { R.go('pedido-nuevo'); }, n ? 'btn-pri' : 'btn-sec'),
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
    if (!cart.length) return ui.page('Realizar pedido', ['10'], null, ui.card(null, h('p', null, 'Tu carrito está vacío.'), ui.btn('Ir al catálogo', function () { R.go('tienda'); }, 'btn-pri')));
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
    return ui.page('Realizar pedido', ['10'], null, ui.card(null, f));
  } });

  R.register('mis-pedidos', { roles: ['Cliente'], titulo: 'Mis pedidos', grupo: 'Pedidos', menu: 'Mis pedidos', icono: '📦', cus: ['09', '12', '13', '14'], render: function () {
    var c = App.GestorClientes.actual();
    var ps = App.GestorClientes.consultarPedidos(c.id);
    var activos = ps.filter(function (p) { return ['Entregado', 'Cancelado'].indexOf(p.estado) < 0; });
    return ui.page('Mis pedidos', ['09', '12', '13', '14'], ui.btn('+ Nuevo pedido', function () { R.go('tienda'); }, 'btn-pri'),
      activos.length ? h('div', { class: 'grid-cards' }, activos.map(function (p) {
        return h('div', { class: 'card pedido-card' },
          h('div', { class: 'row-between' }, h('strong', null, p.codigo), ui.badge(p.estado)),
          h('div', { class: 'muted small' }, V.modalidad(p) + ' · ' + ui.fecha(p.fechaEntrega) + ' · ' + ui.money(p.total)),
          V.timeline(p),
          h('div', { class: 'row-gap' },
            ui.btn('Ver detalle', function () { V.detallePedido(p); }, 'btn-sec btn-sm'),
            App.model.puede(p, 'modificarPedido') ? ui.btn('Modificar', function () { V.modificarPedido(p); }, 'btn-sec btn-sm') : null,
            App.model.puede(p, 'cancelarPedido') ? ui.btn('Cancelar', function () { V.cancelarPedido(p); }, 'btn-peligro-sec btn-sm') : null));
      })) : null,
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
