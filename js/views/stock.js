/* Stock y compras: CU-20 consultar stock, CU-21 albarán, CU-22 ajustes, CU-23 proveedores y compras. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router, V = App.vistas;

  function ajustar(l) {
    ui.modal('Ajustar stock: ' + l.articulo, function (cerrar) {
      return h('div', null, h('p', { class: 'muted small' }, 'CU-22 · Se registra la cantidad real. Si queda por debajo del mínimo se avisa al gerente por WhatsApp.'),
        ui.dl([['Cantidad actual', l.cantidad + ' ' + l.unidad], ['Stock mínimo', l.stockMinimo + ' ' + l.unidad], ['Estado', ui.badge(l.estado)]]),
        ui.form({ fields: [
          { name: 'nuevaCantidad', label: 'Nueva cantidad real (' + l.unidad + ')', required: true, inputmode: 'decimal', value: String(l.cantidad).replace('.', ',') },
          { name: 'motivo', label: 'Motivo', type: 'select', required: true, placeholder: '— Selecciona —', options: ['Merma', 'Rotura', 'Caducidad', 'Error de conteo'] }],
          submitLabel: 'Confirmar ajuste', onCancel: cerrar,
          onSubmit: function (v, api) {
            var r = ui.run(function () { App.GestorStock.ajustarStock(l.id, v.nuevaCantidad, v.motivo); return App.store.byId('lineasStock', l.id); },
              function (x) { return 'Stock ajustado: ' + l.articulo + ' → ' + x.cantidad + ' ' + l.unidad + ' (' + x.estado + ').'; }, api);
            if (r) cerrar();
          } }));
    });
  }
  function minimo(l) {
    ui.modal('Stock mínimo: ' + l.articulo, function (cerrar) {
      return ui.form({ fields: [{ name: 'stockMinimo', label: 'Stock mínimo (' + l.unidad + ')', required: true, inputmode: 'decimal', value: String(l.stockMinimo).replace('.', ',') }],
        submitLabel: 'Guardar', onCancel: cerrar,
        onSubmit: function (v, api) { if (ui.run(function () { App.GestorStock.modificarStockMinimo(l.id, v.stockMinimo); return true; }, 'Stock mínimo actualizado.', api)) cerrar(); } });
    });
  }

  R.register('stock', { roles: ['PersonalMostrador', 'OperarioObrador', 'Gerente'], titulo: 'Stock', grupo: 'Stock y compras', menu: 'Consultar stock', icono: '📦', cus: function (rol) { return rol === 'PersonalMostrador' ? ['20', '22'] : ['20']; }, render: function (params, rol) {
    var s = App.store.state;
    var tipo = params.tipo === 'producto' ? 'producto' : 'ingrediente';
    var lineas = App.GestorStock.listarStock(tipo);
    var todas = App.GestorStock.listarStock();
    var bajos = todas.filter(function (l) { return l.estado === 'Stock bajo'; }).length, agot = todas.filter(function (l) { return l.estado === 'Agotado'; }).length;
    var cus = rol === 'PersonalMostrador' ? ['20', '22'] : ['20'];
    return ui.page('Stock', cus, rol === 'PersonalMostrador' ? ui.btn('+ Registrar albarán', function () { R.go('albaran'); }, 'btn-pri') : null,
      h('div', { class: 'kpis' },
        ui.kpi('Artículos', todas.length, null, 'gris'),
        ui.kpi('Stock bajo', bajos, 'alerta al gerente', bajos ? 'ambar' : 'gris'),
        ui.kpi('Agotados', agot, null, agot ? 'rojo' : 'gris')),
      h('div', { class: 'tabs', role: 'tablist' },
        h('a', { href: '#/stock?tipo=ingrediente', role: 'tab', class: 'tab' + (tipo === 'ingrediente' ? ' activo' : ''), 'aria-selected': String(tipo === 'ingrediente') }, '🌾 Materias primas'),
        h('a', { href: '#/stock?tipo=producto', role: 'tab', class: 'tab' + (tipo === 'producto' ? ' activo' : ''), 'aria-selected': String(tipo === 'producto') }, '🥖 Productos terminados')),
      ui.card(null, ui.table({ id: 'stock-' + tipo, rows: lineas,
        search: function (l) { return l.articulo; },
        filters: [{ label: 'Estado', options: ['Disponible', 'Stock bajo', 'Agotado', 'Creado'], fn: function (l, v) { return l.estado === v; } }],
        columns: [
          { label: 'Artículo', render: function (l) { return h('strong', null, l.articulo); } },
          { label: 'Cantidad', cls: 'num', render: function (l) { return ui.num(l.cantidad) + ' ' + l.unidad; } },
          { label: 'Mínimo', cls: 'num', render: function (l) { return ui.num(l.stockMinimo) + ' ' + l.unidad; } },
          { label: 'Nivel', render: function (l) {
            var pct = Math.min(100, l.stockMinimo ? l.cantidad / (l.stockMinimo * 3) * 100 : 100);
            return h('div', { class: 'meter meter-' + (l.estado === 'Disponible' ? 'verde' : l.estado === 'Stock bajo' ? 'ambar' : 'rojo'), role: 'img', 'aria-label': 'Nivel ' + Math.round(pct) + ' %' }, h('span', { style: { width: pct + '%' } }));
          } },
          { label: 'Estado', render: function (l) { return ui.badge(l.estado); } },
          { label: 'Actualizado', render: function (l) { return ui.fecha(l.ultimaActualizacion); } }],
        actions: rol === 'OperarioObrador' ? null : function (l) {
          return rol === 'PersonalMostrador' ? [ui.btn('Ajustar', function () { ajustar(l); }, 'btn-sec btn-sm')] : [ui.btn('Mínimo', function () { minimo(l); }, 'btn-sec btn-sm')];
        } })),
      rol !== 'OperarioObrador' ? ui.card('Últimos ajustes de stock', ui.table({ id: 'ajustes', rows: s.ajustes.slice().reverse(), empty: 'Todavía no hay ajustes registrados.',
        columns: [
          { label: 'Fecha', render: function (a) { return ui.fecha(a.fecha); } },
          { label: 'Artículo', render: function (a) { return App.GestorStock.nombreArticulo(App.store.byId('lineasStock', a.idLineaStock)); } },
          { label: 'Antes', cls: 'num', render: function (a) { return ui.num(a.anterior); } },
          { label: 'Después', cls: 'num', render: function (a) { return ui.num(a.nueva); } },
          { label: 'Motivo', key: 'motivo' },
          { label: 'Usuario', render: function (a) { return a.idUsuario ? V.usuario(a.idUsuario).nombre : '—'; } }] })) : null);
  } });

  /* ───── CU-21 Registrar mercancía / albarán ───── */
  R.register('albaran', { roles: ['PersonalMostrador'], titulo: 'Registrar albarán', grupo: 'Stock y compras', menu: 'Registrar albarán', icono: '🧾', cus: ['21'], render: function () {
    var s = App.store.state;
    var articulos = App.GestorStock.listarStock().sort(function (a, b) { return a.tipo === b.tipo ? a.articulo.localeCompare(b.articulo) : a.tipo === 'ingrediente' ? -1 : 1; });
    var filas = [{ idLineaStock: '', cantidad: '', precio: '' }];
    var cont = h('div', { class: 'lineas-editor' }), totalEl = h('div', { class: 'lineas-total' });
    function total() {
      var t = filas.reduce(function (a, f) { var c = App.model.parseNum(f.cantidad), p = App.model.parseNum(f.precio); return a + (c > 0 && p >= 0 ? c * p : 0); }, 0);
      totalEl.innerHTML = ''; totalEl.appendChild(h('strong', null, 'Total albarán: ' + ui.money(t)));
    }
    function pinta() {
      cont.innerHTML = '';
      filas.forEach(function (f, i) {
        cont.appendChild(h('div', { class: 'linea-row' },
          h('select', { 'aria-label': 'Artículo', onchange: function (e) { f.idLineaStock = e.target.value; } },
            h('option', { value: '' }, '— Artículo —'),
            h('optgroup', { label: 'Materias primas' }, articulos.filter(function (a) { return a.tipo === 'ingrediente'; }).map(function (a) { return h('option', { value: a.id, selected: String(a.id) === String(f.idLineaStock) }, a.articulo + ' (' + a.unidad + ')'); })),
            h('optgroup', { label: 'Productos' }, articulos.filter(function (a) { return a.tipo === 'producto'; }).map(function (a) { return h('option', { value: a.id, selected: String(a.id) === String(f.idLineaStock) }, a.articulo); }))),
          h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Cantidad', value: f.cantidad, 'aria-label': 'Cantidad', class: 'qty', oninput: function (e) { f.cantidad = e.target.value; total(); } }),
          h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Precio €/ud', value: f.precio, 'aria-label': 'Precio de compra', class: 'qty', oninput: function (e) { f.precio = e.target.value; total(); } }),
          ui.btn('🗑', function () { filas.splice(i, 1); if (!filas.length) filas.push({ idLineaStock: '', cantidad: '', precio: '' }); pinta(); total(); }, 'btn-icon', { 'aria-label': 'Quitar línea' })));
      });
      cont.appendChild(ui.btn('+ Añadir línea', function () { filas.push({ idLineaStock: '', cantidad: '', precio: '' }); pinta(); }, 'btn-sec btn-sm'));
    }
    pinta(); total();
    var f = ui.form({ fields: [
      { name: 'idProveedor', label: 'Proveedor', type: 'select', required: true, placeholder: '— Proveedor —', options: s.proveedores.filter(function (p) { return p.activo; }).map(function (p) { return [p.id, p.nombre + ' (' + p.nifCif + ')']; }) },
      { name: 'numero', label: 'Nº de albarán', required: true, placeholder: 'ALB-2026-0001' },
      { name: 'fecha', label: 'Fecha de recepción', type: 'date', required: true, value: App.hoy() },
      { name: 'observaciones', label: 'Observaciones' },
      { type: 'custom', name: 'lineas', label: 'Líneas del albarán', full: true, node: h('div', null, cont, totalEl) }],
      submitLabel: 'Registrar albarán', onCancel: function () { R.go('stock'); },
      onSubmit: function (v, api) {
        var sel = filas.filter(function (x) { return x.idLineaStock || x.cantidad; });
        if (sel.some(function (x) { return !x.idLineaStock; })) { api.setErrors({ lineas: 'Selecciona el artículo en todas las líneas.' }, 'Artículo no encontrado en alguna línea.'); return; }
        var t = sel.reduce(function (a, x) { return a + (App.model.parseNum(x.cantidad) || 0) * (App.model.parseNum(x.precio) || 0); }, 0);
        ui.confirm('¿Registrar el albarán ' + v.numero + ' por un total de ' + ui.money(t) + '? Se incrementará el stock de ' + sel.length + ' artículo(s).', function () {
          var a = ui.run(function () { return App.GestorStock.registrarMercancia(v.idProveedor, v.numero, v.fecha, sel, v.observaciones); }, function (a) { return 'Albarán ' + a.numero + ' registrado (' + ui.money(a.total) + ') y stock actualizado (CU-21).'; }, api);
          if (a) R.go('stock');
        });
      } });
    return ui.page('Registrar mercancía / albarán', ['21'], null,
      h('p', { class: 'muted' }, 'Sustituye al archivo de albaranes en papel. No se admite el mismo nº de albarán dos veces para el mismo proveedor.'),
      ui.card(null, f),
      ui.card('Albaranes recientes', tablaAlbaranes(App.GestorStock.consultarHistorialCompras().slice(0, 8))));
  } });

  function verAlbaran(a) {
    var prov = App.store.byId('proveedores', a.idProveedor);
    ui.modal('Albarán ' + a.numero, h('div', null,
      ui.dl([['Proveedor', prov.nombre + ' (' + prov.nifCif + ')'], ['Fecha de recepción', ui.fecha(a.fecha)], ['Observaciones', a.observaciones]]),
      h('table', { class: 'table table-mini' }, h('thead', null, h('tr', null, h('th', null, 'Artículo'), h('th', { class: 'num' }, 'Cantidad'), h('th', { class: 'num' }, 'Precio'), h('th', { class: 'num' }, 'Importe'))),
        h('tbody', null, a.lineas.map(function (l) { var ls = App.store.byId('lineasStock', l.idLineaStock); return h('tr', null, h('td', null, App.GestorStock.nombreArticulo(ls)), h('td', { class: 'num' }, ui.num(l.cantidad) + ' ' + ls.unidad), h('td', { class: 'num' }, ui.money(l.precio)), h('td', { class: 'num' }, ui.money(l.cantidad * l.precio))); })),
        h('tfoot', null, h('tr', { class: 'total' }, h('td', { colspan: 3 }, 'Total'), h('td', { class: 'num' }, ui.money(a.total)))))), { ancho: true });
  }
  function tablaAlbaranes(rows, id) {
    return ui.table({ id: id || 'albaranes', rows: rows, empty: 'Sin albaranes.', onRow: verAlbaran,
      columns: [
        { label: 'Nº albarán', render: function (a) { return h('strong', null, a.numero); } },
        { label: 'Proveedor', render: function (a) { return App.store.byId('proveedores', a.idProveedor).nombre; } },
        { label: 'Fecha', render: function (a) { return ui.fecha(a.fecha); } },
        { label: 'Líneas', cls: 'num', render: function (a) { return a.lineas.length; } },
        { label: 'Total', cls: 'num', render: function (a) { return ui.money(a.total); } }] });
  }

  /* ───── CU-23 Proveedores y compras ───── */
  function formProveedor(p) {
    ui.modal(p ? 'Modificar proveedor' : 'Nuevo proveedor', function (cerrar) {
      return ui.form({ fields: [
        { name: 'nombre', label: 'Nombre / razón social', required: true, value: p && p.nombre, full: true },
        { name: 'nifCif', label: 'NIF / CIF', required: true, value: p && p.nifCif },
        { name: 'telefono', label: 'Teléfono', type: 'tel', required: true, value: p && p.telefono },
        { name: 'correo', label: 'Correo', type: 'email', value: p && p.correo, full: true }].concat(p ? [{ name: 'activo', label: 'Proveedor activo', type: 'checkbox', value: p.activo }] : []),
        submitLabel: p ? 'Guardar' : 'Añadir proveedor', onCancel: cerrar,
        onSubmit: function (v, api) {
          if (ui.run(function () { return p ? App.GestorStock.modificarProveedor(p.id, v) : App.GestorStock.añadirProveedor(v); }, p ? 'Proveedor actualizado.' : 'Proveedor añadido.', api)) cerrar();
        } });
    });
  }
  R.register('proveedores', { roles: ['Gerente'], titulo: 'Proveedores y compras', grupo: 'Stock y compras', menu: 'Proveedores y compras', icono: '🚛', cus: ['23'], render: function () {
    var s = App.store.state;
    var gasto = function (id) { return App.GestorStock.consultarHistorialCompras(id).reduce(function (a, x) { return a + x.total; }, 0); };
    return ui.page('Proveedores y compras', ['23'], ui.btn('+ Nuevo proveedor', function () { formProveedor(null); }, 'btn-pri'),
      ui.card('Proveedores', ui.table({ id: 'proveedores', rows: s.proveedores,
        search: function (p) { return p.nombre + ' ' + p.nifCif; },
        columns: [
          { label: 'Proveedor', render: function (p) { return h('strong', null, p.nombre); } },
          { label: 'NIF/CIF', key: 'nifCif' }, { label: 'Teléfono', key: 'telefono' }, { label: 'Correo', key: 'correo' },
          { label: 'Albaranes', cls: 'num', render: function (p) { return App.GestorStock.consultarHistorialCompras(p.id).length; } },
          { label: 'Total comprado', cls: 'num', render: function (p) { return ui.money(gasto(p.id)); } },
          { label: 'Estado', render: function (p) { return ui.badge(p.activo ? 'Activo' : 'Inactivo'); } }],
        actions: function (p) {
          return [ui.btn('Compras', function () { ui.modal('Historial de compras · ' + p.nombre, tablaAlbaranes(App.GestorStock.consultarHistorialCompras(p.id), 'alb-prov'), { ancho: true }); }, 'btn-sec btn-sm'),
            ui.btn('Editar', function () { formProveedor(p); }, 'btn-sec btn-sm')];
        } })),
      ui.card('Todas las compras (albaranes)', tablaAlbaranes(App.GestorStock.consultarHistorialCompras(), 'alb-todos')));
  } });
})(window.App);
