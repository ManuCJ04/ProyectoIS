/* Pedidos (personal): CU-11 pedido manual, CU-12/13/14 gestión, CU-15 preparar y marcar listo. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router, V = App.vistas;

  /** Botones de acción válidos según el estado (diagrama de Pedido) y el rol. */
  V.accionesPedido = function (p, rol, compacto) {
    var t = App.model.transiciones(p), b = [];
    var sm = compacto ? ' btn-sm' : '';
    var es = function (m, roles) { return t.indexOf(m) >= 0 && roles.indexOf(rol) >= 0; };
    if (es('iniciarPreparacion', ['PersonalMostrador', 'OperarioObrador']))
      b.push(ui.btn('▶ Iniciar preparación', function () { ui.run(function () { App.GestorPedidos.iniciarPreparacion(p.codigo); }, p.codigo + ' en preparación: hay stock disponible (CU-15).'); }, 'btn-pri' + sm));
    if (es('marcarListo', ['PersonalMostrador', 'OperarioObrador']))
      b.push(ui.btn('✔ Marcar listo', function () { ui.run(function () { App.GestorPedidos.marcarListo(p.codigo); }, p.codigo + ' listo y stock actualizado' + (p.entregaADomicilio ? ': a la espera de ruta.' : ': avisado el cliente para recogida.')); }, 'btn-pri' + sm));
    if (es('entregarEnTienda', ['PersonalMostrador']))
      b.push(ui.btn('🏪 Entregar en tienda', function () { entregarEnTienda(p); }, 'btn-pri' + sm));
    if (es('reprogramarEntrega', ['PersonalMostrador']))
      b.push(ui.btn('📅 Reprogramar', function () { reprogramar(p); }, 'btn-pri' + sm));
    if (es('modificarPedido', ['PersonalMostrador']))
      b.push(ui.btn('Modificar', function () { V.modificarPedido(p); }, 'btn-sec' + sm));
    if (es('cancelarPedido', ['PersonalMostrador']))
      b.push(ui.btn('Cancelar', function () { V.cancelarPedido(p); }, 'btn-peligro-sec' + sm));
    return b;
  };

  function entregarEnTienda(p) {
    ui.modal('Entregar en tienda ' + p.codigo, function (cerrar) {
      return ui.form({ fields: [
        { type: 'custom', name: 'res', full: true, node: h('p', null, 'Cliente: ', h('strong', null, V.cliente(p.idCliente).nombre), ' · Total ', h('strong', null, ui.money(p.total))) },
        { name: 'cobro', label: 'Cobro', type: 'select', required: true, options: ['Efectivo', 'Tarjeta', 'Bizum', 'Ya pagado (online)'], value: p.tipo === 'online' && p.metodoPago !== 'Pago en la entrega' ? 'Ya pagado (online)' : 'Efectivo' }],
        submitLabel: 'Confirmar entrega', onCancel: cerrar,
        onSubmit: function (v) { if (ui.run(function () { App.GestorPedidos.entregarEnTienda(p.codigo, v.cobro); return true; }, p.codigo + ' entregado en tienda.')) cerrar(); } });
    });
  }
  function reprogramar(p) {
    ui.modal('Reprogramar entrega ' + p.codigo, function (cerrar) {
      return ui.form({ fields: [
        { type: 'custom', name: 'info', full: true, node: ui.aviso('El pedido vuelve a «Listo» y queda disponible para incluirlo en otra ruta (diagrama de estados: reprogramarEntrega()).', 'info') },
        { name: 'fecha', label: 'Nueva fecha y hora de entrega', type: 'datetime-local', required: true, value: V.fechaEntregaDefecto() }],
        submitLabel: 'Reprogramar', onCancel: cerrar,
        onSubmit: function (v, api) { if (ui.run(function () { App.GestorPedidos.reprogramarEntrega(p.codigo, v.fecha); return true; }, p.codigo + ' reprogramado.', api)) cerrar(); } });
    });
  }

  R.register('pedidos', { roles: ['PersonalMostrador'], titulo: 'Pedidos', grupo: 'Pedidos', menu: 'Todos los pedidos', icono: '📋', cus: ['12', '13', '14'], render: function (params, rol) {
    var s = App.store.state;
    var ps = s.pedidos.slice().sort(function (a, b) { return a.fechaEntrega < b.fechaEntrega ? -1 : 1; });
    var cuenta = function (e) { return s.pedidos.filter(function (p) { return p.estado === e; }).length; };
    return ui.page('Pedidos', ['12', '13', '14'], [ui.btn('+ Pedido manual', function () { R.go('pedido-manual'); }, 'btn-pri'), ui.btn('🥖 Preparación', function () { R.go('preparacion'); }, 'btn-sec')],
      h('div', { class: 'kpis' },
        ui.kpi('Pendientes', cuenta('Pendiente'), null, 'gris'), ui.kpi('En preparación', cuenta('En preparación'), null, 'azul'),
        ui.kpi('Listos', cuenta('Listo'), null, 'ambar'), ui.kpi('En reparto', cuenta('En reparto'), null, 'azul'),
        ui.kpi('Por reprogramar', cuenta('Pendiente de reprogramar'), null, cuenta('Pendiente de reprogramar') ? 'ambar' : 'gris')),
      ui.card(null, ui.table({ id: 'pedidos', rows: ps,
        search: function (p) { return p.codigo + ' ' + V.cliente(p.idCliente).nombre + ' ' + p.telefono; }, searchPlaceholder: 'Código, cliente o teléfono…',
        filters: [
          { label: 'Estado', options: App.model.ESTADOS_PEDIDO, fn: function (p, v) { return p.estado === v; } },
          { label: 'Canal', options: [['online', 'Web'], ['Teléfono', 'Teléfono'], ['WhatsApp', 'WhatsApp'], ['Mostrador', 'Mostrador']], fn: function (p, v) { return v === 'online' ? p.tipo === 'online' : p.canalOrigen === v; } },
          { label: 'Modalidad', options: [['d', 'Domicilio'], ['t', 'Recogida']], fn: function (p, v) { return (v === 'd') === p.entregaADomicilio; } }],
        onRow: function (p) { V.detallePedido(p, function (cerrar) { return V.accionesPedido(p, rol).map(function (b) { b.addEventListener('click', cerrar); return b; }); }); },
        columns: [
          { label: 'Código', render: function (p) { return h('strong', null, p.codigo); } },
          { label: 'Cliente', render: function (p) { return V.cliente(p.idCliente).nombre; } },
          { label: 'Canal', render: V.origen },
          { label: 'Entrega', render: function (p) { return ui.fecha(p.fechaEntrega); } },
          { label: 'Modalidad', render: V.modalidad },
          { label: 'Total', cls: 'num', render: function (p) { return ui.money(p.total); } },
          { label: 'Estado', render: function (p) { return ui.badge(p.estado); } }],
        actions: function (p) { return [ui.btn('Ver', function () { V.detallePedido(p); }, 'btn-sec btn-sm')].concat(V.accionesPedido(p, rol, true)); } })));
  } });

  R.register('pedido-manual', { roles: ['PersonalMostrador'], titulo: 'Registrar pedido manual', grupo: 'Pedidos', menu: 'Registrar pedido manual', icono: '📝', cus: ['11'], render: function () {
    var s = App.store.state, u = App.GestorUsuarios.actual();
    var clientes = s.clientes.filter(function (c) { return c.activo; });
    var ed = V.editorLineas([], { notas: true });
    var f = ui.form({ fields: [
      { type: 'section', label: 'Cliente y canal' },
      { name: 'idCliente', label: 'Cliente', type: 'select', required: true, placeholder: '— Selecciona cliente —', options: clientes.map(function (c) { return [c.id, c.nombre + ' · ' + c.telefono]; }),
        onchange: function (v, api) { var c = App.store.byId('clientes', v); if (c) { api.input('telefono').value = c.telefono; api.input('direccionEntrega').value = c.direccion; } } },
      { name: 'canalOrigen', label: 'Canal de recepción', type: 'select', required: true, options: [['Teléfono', '📞 Teléfono'], ['WhatsApp', '💬 WhatsApp'], ['Mostrador', '🧾 En mostrador']], value: 'Teléfono' },
      { type: 'custom', name: 'nuevoCli', full: true, node: h('div', { class: 'small' }, '¿Cliente nuevo? ', h('a', { href: '#/clientes?nuevo=1' }, 'Registrar cliente (CU-07)')) },
      { type: 'section', label: 'Productos' },
      { type: 'custom', name: 'lineas', full: true, node: ed.node },
      { type: 'section', label: 'Entrega' },
      { name: 'modalidad', label: 'Modalidad', type: 'select', required: true, options: [['tienda', '🏪 Recogida en tienda'], ['domicilio', '🚚 Entrega a domicilio']], value: 'tienda' },
      { name: 'fechaEntrega', label: 'Fecha y hora de entrega', type: 'datetime-local', required: true, value: V.fechaEntregaDefecto() },
      { name: 'telefono', label: 'Teléfono (WhatsApp)', type: 'tel', required: true },
      { name: 'direccionEntrega', label: 'Dirección (si es a domicilio)' },
      { name: 'observaciones', label: 'Observaciones', type: 'textarea', full: true }],
      submitLabel: 'Registrar pedido', onCancel: function () { R.go('pedidos'); },
      onSubmit: function (v, api) {
        var p = ui.run(function () {
          return App.GestorPedidos.registrarPedidoManual(v.idCliente, ed.get(), { fechaEntrega: v.fechaEntrega, entregaADomicilio: v.modalidad === 'domicilio', direccionEntrega: v.direccionEntrega, telefono: v.telefono, observaciones: v.observaciones }, v.canalOrigen, u.id);
        }, function (p) { return 'Pedido ' + p.codigo + ' registrado y confirmación enviada por WhatsApp (CU-11).'; }, api);
        if (p) R.go('pedidos');
      } });
    return ui.page('Registrar pedido manual', ['11'], null,
      h('p', { class: 'muted' }, 'Sustituye a la libreta de encargos: pedidos recibidos por teléfono, WhatsApp o en el propio mostrador.'),
      ui.card(null, f));
  } });

  R.register('preparacion', { roles: ['PersonalMostrador', 'OperarioObrador'], titulo: 'Preparación de pedidos', grupo: 'Pedidos', menu: 'Preparar pedidos', icono: '🥖', cus: ['15'], render: function (params, rol) {
    var s = App.store.state;
    var porFecha = function (a, b) { return a.fechaEntrega < b.fechaEntrega ? -1 : 1; };
    var col = function (estado) { return s.pedidos.filter(function (p) { return p.estado === estado; }).sort(porFecha); };
    // Totales a elaborar (pendientes + en preparación)
    var tot = {};
    s.pedidos.filter(function (p) { return p.estado === 'Pendiente' || p.estado === 'En preparación'; }).forEach(function (p) {
      p.lineas.forEach(function (l) { tot[l.idProducto] = (tot[l.idProducto] || 0) + l.cantidad; });
    });
    function tarjeta(p) {
      var stockOk = p.estado !== 'Pendiente' || App.GestorPedidos.comprobarDisponibilidad(p.lineas).ok;
      return h('div', { class: 'kcard' },
        h('div', { class: 'row-between' }, h('a', { href: 'javascript:void 0', onclick: function () { V.detallePedido(p); } }, h('strong', null, p.codigo)), h('span', { class: 'small muted' }, V.modalidad(p))),
        h('div', { class: 'small' }, V.cliente(p.idCliente).nombre, ' · ', h('strong', null, ui.fecha(p.fechaEntrega))),
        h('ul', { class: 'kcard-lineas' }, p.lineas.map(function (l) { return h('li', null, l.cantidad + ' × ' + V.producto(l.idProducto).nombre, l.notas ? h('em', { class: 'muted' }, ' — ' + l.notas) : null); })),
        stockOk ? null : ui.aviso('Sin stock suficiente para iniciar.', 'warn'),
        h('div', { class: 'row-gap' }, V.accionesPedido(p, rol, true).filter(function (b) { return !/Modificar|Cancelar/.test(b.textContent); })));
    }
    function columna(titulo, estado, nota) {
      var ps = col(estado);
      return h('div', { class: 'kanban-col' }, h('div', { class: 'kanban-head' }, ui.badge(titulo), h('span', { class: 'muted small' }, ps.length + (nota ? ' · ' + nota : ''))),
        ps.length ? ps.map(tarjeta) : h('p', { class: 'muted small' }, 'Nada por aquí.'));
    }
    return ui.page('Preparación de pedidos', ['15'], null,
      h('p', { class: 'muted' }, 'Pendiente → «Iniciar preparación» (comprueba que hay stock) → «Marcar listo» (actualiza el stock). Los pedidos a domicilio pasan a reparto; los de recogida se avisan y se entregan en tienda.'),
      ui.card('Total a elaborar (pendientes + en preparación)', Object.keys(tot).length
        ? h('div', { class: 'chips' }, Object.keys(tot).map(function (id) { return h('span', { class: 'chip estatico' }, h('strong', null, tot[id]), ' × ' + V.producto(id).nombre); }))
        : h('p', { class: 'muted' }, 'No hay producción pendiente.')),
      h('div', { class: 'kanban' }, columna('Pendiente', 'Pendiente'), columna('En preparación', 'En preparación'), columna('Listo', 'Listo', 'esperando ruta o recogida')));
  } });
})(window.App);
