/* Piezas de vista compartidas: detalle de pedido, editor de líneas, utilidades de fecha. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h;
  var V = App.vistas = {};

  V.cliente = function (id) { return App.store.byId('clientes', id) || { nombre: '—' }; };
  V.producto = function (id) { return App.store.byId('productos', id) || { nombre: '—' }; };
  V.usuario = function (id) { return App.store.byId('usuarios', id) || { nombre: '—' }; };

  /** Próxima fecha/hora por defecto para entregas: mañana 09:00. */
  V.fechaEntregaDefecto = function () { return App.diaRel(1) + 'T09:00'; };

  V.modalidad = function (p) { return p.entregaADomicilio ? '🚚 Domicilio' : '🏪 Recogida'; };
  V.origen = function (p) { return p.tipo === 'online' ? '🌐 Web' : (p.canalOrigen === 'WhatsApp' ? '💬 WhatsApp' : p.canalOrigen === 'Teléfono' ? '📞 Teléfono' : '🧾 Mostrador'); };

  V.timeline = function (p) {
    var flujo = p.entregaADomicilio ? ['Pendiente', 'En preparación', 'Listo', 'En reparto', 'Entregado'] : ['Pendiente', 'En preparación', 'Listo', 'Entregado'];
    var idx = flujo.indexOf(p.estado);
    if (p.estado === 'Pendiente de reprogramar') idx = 3;
    return h('ol', { class: 'timeline' + (p.estado === 'Cancelado' ? ' cancelado' : '') }, flujo.map(function (e, i) {
      var cls = p.estado === 'Cancelado' ? '' : (i < idx ? 'hecho' : i === idx ? 'actual' : '');
      var label = (i === idx && p.estado === 'Pendiente de reprogramar') ? 'Pendiente de reprogramar' : e;
      return h('li', { class: cls }, h('span', { class: 'tl-dot', 'aria-hidden': 'true' }), h('span', null, label));
    }));
  };

  V.tablaLineas = function (lineas) {
    var t = App.model.calcularTotal(lineas);
    return h('table', { class: 'table table-mini' },
      h('thead', null, h('tr', null, h('th', null, 'Producto'), h('th', { class: 'num' }, 'Cant.'), h('th', { class: 'num' }, 'Precio'), h('th', { class: 'num' }, 'IVA'), h('th', { class: 'num' }, 'Subtotal'))),
      h('tbody', null, lineas.map(function (l) {
        return h('tr', null, h('td', null, V.producto(l.idProducto).nombre, l.notas ? h('div', { class: 'muted small' }, l.notas) : null), h('td', { class: 'num' }, l.cantidad),
          h('td', { class: 'num' }, ui.money(l.precioUnitario)), h('td', { class: 'num' }, l.iva + ' %'), h('td', { class: 'num' }, ui.money(l.cantidad * l.precioUnitario)));
      })),
      h('tfoot', null,
        h('tr', null, h('td', { colspan: 4 }, 'Base imponible'), h('td', { class: 'num' }, ui.money(t.base))),
        h('tr', null, h('td', { colspan: 4 }, 'IVA'), h('td', { class: 'num' }, ui.money(t.iva))),
        h('tr', { class: 'total' }, h('td', { colspan: 4 }, 'Total'), h('td', { class: 'num' }, ui.money(t.total)))));
  };

  /** Modal de detalle de pedido (salida). acciones: nodos opcionales. */
  V.detallePedido = function (p, acciones) {
    var c = V.cliente(p.idCliente);
    var ruta = p.idRuta ? App.store.byId('rutas', p.idRuta) : null;
    ui.modal('Pedido ' + p.codigo, function (cerrar) {
      return h('div', { class: 'detalle' },
        h('div', { class: 'detalle-head' }, ui.badge(p.estado), ' ', h('span', { class: 'muted' }, V.origen(p) + ' · ' + V.modalidad(p))),
        V.timeline(p),
        h('div', { class: 'grid-2' },
          ui.dl([['Cliente', c.nombre], ['Teléfono', p.telefono], ['Entrega', ui.fecha(p.fechaEntrega)], ['Dirección', p.entregaADomicilio ? p.direccionEntrega : 'Recogida en tienda']]),
          ui.dl([['Creado', ui.fecha(p.fechaCreacion)], ['Canal', p.tipo === 'online' ? 'Web (PedidoOnline)' : p.canalOrigen + ' (PedidoManual)'],
            ['Ruta', ruta ? '#' + ruta.id + ' · ' + ruta.zona + ' (' + ruta.estado + ')' : null], ['Cobro', p.cobro], ['Observaciones', p.observaciones]])),
        V.tablaLineas(p.lineas),
        h('h4', null, 'Historial'),
        h('ul', { class: 'historial' }, p.historial.slice().reverse().map(function (x) {
          return h('li', null, h('span', { class: 'muted' }, ui.fecha(x.fecha)), ' ', ui.badge(x.estado), x.nota ? ' ' + x.nota : '');
        })),
        acciones ? h('div', { class: 'form-actions' }, acciones(cerrar)) : null);
    }, { ancho: true });
  };

  /** Editor de líneas de pedido. Devuelve {node, get()} */
  V.editorLineas = function (iniciales, opciones) {
    opciones = opciones || {};
    var cat = App.GestorProductos.consultarCatalogo(true);
    var filas = (iniciales && iniciales.length ? iniciales : [{ idProducto: '', cantidad: 1 }]).map(function (l) { return { idProducto: l.idProducto, cantidad: l.cantidad, notas: l.notas || '' }; });
    var cont = h('div', { class: 'lineas-editor' });
    var resumen = h('div', { class: 'lineas-resumen' });
    function precio(id) { var x = cat.filter(function (c) { return c.id === Number(id); })[0]; return x; }
    function recalcula() {
      var ls = filas.filter(function (f) { return f.idProducto; }).map(function (f) { var c = precio(f.idProducto); return { cantidad: Number(f.cantidad) || 0, precioUnitario: c ? c.precio : 0, iva: c ? c.iva : 0, idProducto: Number(f.idProducto) }; });
      var t = App.model.calcularTotal(ls);
      var disp = App.GestorPedidos.comprobarDisponibilidad(ls.filter(function (l) { return l.cantidad > 0; }));
      resumen.innerHTML = '';
      if (!disp.ok) resumen.appendChild(ui.aviso('Sin stock suficiente: ' + disp.faltantes.map(function (f) { return f.nombre + ' (disponible ' + f.disponible + ')'; }).join(', '), 'warn'));
      resumen.appendChild(h('div', { class: 'lineas-total' }, 'Base ' + ui.money(t.base) + ' · IVA ' + ui.money(t.iva) + ' · ', h('strong', null, 'Total ' + ui.money(t.total))));
      if (opciones.onChange) opciones.onChange(ls, t);
    }
    function pinta() {
      cont.innerHTML = '';
      filas.forEach(function (f, i) {
        cont.appendChild(h('div', { class: 'linea-row' },
          h('select', { 'aria-label': 'Producto', onchange: function (e) { f.idProducto = e.target.value; recalcula(); pinta(); } },
            h('option', { value: '' }, '— Producto —'),
            cat.map(function (c) { return h('option', { value: c.id, selected: String(c.id) === String(f.idProducto) }, c.nombre + ' · ' + ui.money(c.precioConIva) + (c.stock <= 0 ? ' (agotado)' : ' (stock ' + c.stock + ')')); })),
          h('input', { type: 'number', min: 1, step: 1, value: f.cantidad, 'aria-label': 'Cantidad', class: 'qty', oninput: function (e) { f.cantidad = e.target.value; recalcula(); } }),
          opciones.notas ? h('input', { type: 'text', placeholder: 'Notas (opcional)', value: f.notas, 'aria-label': 'Notas', oninput: function (e) { f.notas = e.target.value; } }) : null,
          ui.btn('🗑', function () { filas.splice(i, 1); if (!filas.length) filas.push({ idProducto: '', cantidad: 1, notas: '' }); pinta(); recalcula(); }, 'btn-icon', { 'aria-label': 'Quitar línea', title: 'Quitar línea' })));
      });
      cont.appendChild(ui.btn('+ Añadir producto', function () { filas.push({ idProducto: '', cantidad: 1, notas: '' }); pinta(); }, 'btn-sec btn-sm'));
    }
    pinta(); recalcula();
    return { node: h('div', null, cont, resumen), get: function () { return filas.filter(function (f) { return f.idProducto; }).map(function (f) { return { idProducto: Number(f.idProducto), cantidad: App.model.parseNum(f.cantidad), notas: f.notas }; }); } };
  };

  /** Formulario modal para modificar un pedido (CU-13), usado por cliente y mostrador. */
  V.modificarPedido = function (p) {
    ui.modal('Modificar pedido ' + p.codigo, function (cerrar) {
      var ed = V.editorLineas(p.lineas, { notas: true });
      var f = ui.form({ fields: [
        { type: 'custom', name: 'lineas', label: 'Productos', full: true, node: ed.node },
        { name: 'fechaEntrega', label: 'Fecha y hora de entrega', type: 'datetime-local', required: true, value: p.fechaEntrega },
        { name: 'telefono', label: 'Teléfono (WhatsApp)', type: 'tel', required: true, value: p.telefono },
        { name: 'entregaADomicilio', label: 'Entrega a domicilio', type: 'checkbox', value: p.entregaADomicilio },
        { name: 'direccionEntrega', label: 'Dirección de entrega', value: p.direccionEntrega || V.cliente(p.idCliente).direccion, full: true },
        { name: 'observaciones', label: 'Observaciones', type: 'textarea', value: p.observaciones, full: true }],
        submitLabel: 'Guardar cambios', onCancel: cerrar,
        onSubmit: function (v, api) {
          var r = ui.run(function () { return App.GestorPedidos.modificarPedido(p.codigo, { lineas: ed.get(), fechaEntrega: v.fechaEntrega, telefono: v.telefono, entregaADomicilio: v.entregaADomicilio, direccionEntrega: v.direccionEntrega, observaciones: v.observaciones }); }, 'Pedido ' + p.codigo + ' modificado (CU-13).', api);
          if (r) cerrar();
        } });
      return h('div', null, h('p', { class: 'muted small' }, 'CU-13 · Solo se puede modificar mientras el pedido esté «Pendiente» (no iniciada la preparación).'), f);
    }, { ancho: true });
  };

  V.cancelarPedido = function (p) {
    ui.confirm('¿Cancelar el pedido ' + p.codigo + '?' + (p.stockDescontado ? ' Se devolverá al stock lo ya descontado.' : '') + ' Se avisará al cliente por WhatsApp.', function () {
      ui.run(function () { App.GestorPedidos.cancelarPedido(p.codigo); }, 'Pedido ' + p.codigo + ' cancelado (CU-14).');
    }, 'Cancelar pedido', true);
  };
})(window.App);
