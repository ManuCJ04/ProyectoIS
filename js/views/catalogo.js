/* Catálogo y precios: CU-16 consultar, CU-17 añadir producto, CU-18 modificar producto, CU-19 añadir/modificar precio. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router;
  var CATEGORIAS = ['Pan', 'Bollería', 'Dulces tradicionales', 'Pastelería', 'Otros'];

  function formProducto(p) {
    ui.modal(p ? 'Modificar producto' : 'Añadir producto', function (cerrar) {
      var fields = [
        { name: 'nombre', label: 'Nombre', required: true, value: p && p.nombre },
        { name: 'categoria', label: 'Categoría', type: 'select', required: true, options: CATEGORIAS, value: p ? p.categoria : 'Pan' },
        { name: 'descripcion', label: 'Descripción', type: 'textarea', full: true, value: p && p.descripcion },
        { name: 'unidadVenta', label: 'Unidad de venta', value: p ? p.unidadVenta : 'unidad', placeholder: 'unidad, docena, ½ kg…' },
        { name: 'iva', label: 'IVA (%)', required: true, inputmode: 'decimal', value: p ? String(p.iva) : '4', hint: 'Pan común 4 %, bollería 10 %.' },
        { name: 'alergenos', label: 'Alérgenos', full: true, value: p && p.alergenos, placeholder: 'Gluten, huevo, leche…' }];
      if (!p) fields.push(
        { name: 'importe', label: 'Precio sin IVA (€)', required: true, inputmode: 'decimal', placeholder: '1,20' },
        { name: 'stockMinimo', label: 'Stock mínimo', inputmode: 'decimal', value: '5', hint: 'Se crea su LineaStock en estado «Creado».' });
      else fields.push({ name: 'disponible', label: 'Disponible para la venta', type: 'checkbox', value: p.disponible, full: true });
      return h('div', null, h('p', { class: 'muted small' }, p ? 'CU-18 · Se validan nombre (no vacío ni duplicado), categoría e IVA ≥ 0 (validarDatos).' : 'CU-17 · Añadir producto al catálogo.'),
        ui.form({ fields: fields, submitLabel: p ? 'Guardar cambios' : 'Añadir producto', onCancel: cerrar,
          onSubmit: function (v, api) {
            var r = ui.run(function () {
              return p ? App.GestorProductos.modificarProducto(p.id, v.nombre, v.descripcion, v.categoria, v.iva, { alergenos: v.alergenos, unidadVenta: v.unidadVenta, disponible: v.disponible })
                : App.GestorProductos.añadirProducto(v);
            }, p ? 'Producto actualizado (CU-18).' : 'Producto añadido (CU-17).', api);
            if (r) cerrar();
          } }));
    });
  }

  function formPrecio(p) {
    ui.modal('Precio de ' + p.nombre, function (cerrar) {
      var hist = App.GestorProductos.historialPrecios(p.id);
      var actual = App.GestorProductos.precioVigente(p.id);
      return h('div', null, h('p', { class: 'muted small' }, 'CU-19 · El precio anterior se cierra (fechaFin) y el nuevo pasa a vigente. Se conserva el histórico.'),
        ui.form({ fields: [
          { type: 'custom', name: 'act', full: true, node: h('p', null, 'Precio vigente: ', h('strong', null, actual ? ui.money(actual.importe) : '—'), ' + IVA ' + p.iva + ' % = ', h('strong', null, actual ? ui.money(actual.importe * (1 + p.iva / 100)) : '—')) },
          { name: 'importe', label: 'Nuevo precio sin IVA (€)', required: true, inputmode: 'decimal', value: actual ? String(actual.importe).replace('.', ',') : '' }],
          submitLabel: 'Guardar precio', onCancel: cerrar,
          onSubmit: function (v, api) { if (ui.run(function () { return App.GestorProductos.modificarPrecio(p.id, v.importe); }, 'Precio actualizado (CU-19).', api)) cerrar(); } }),
        h('h4', null, 'Histórico de precios'),
        ui.table({ id: 'hist-precio', rows: hist, columns: [
          { label: 'Importe', cls: 'num', render: function (x) { return ui.money(x.importe); } },
          { label: 'Desde', render: function (x) { return ui.fecha(x.fechaInicio); } },
          { label: 'Hasta', render: function (x) { return x.fechaFin ? ui.fecha(x.fechaFin) : '—'; } },
          { label: 'Vigente', render: function (x) { return ui.badge(x.vigente ? 'Sí' : 'No'); } }] }));
    }, { ancho: true });
  }

  R.register('catalogo', { roles: ['PersonalMostrador', 'Gerente'], titulo: 'Catálogo', grupo: 'Catálogo y precios', menu: 'Productos y precios', icono: '🥐', cus: function (rol) { return rol === 'Gerente' ? ['16', '17', '19'] : ['16', '17', '18']; }, render: function (params, rol) {
    var cat = App.GestorProductos.consultarCatalogo(false);
    var cus = rol === 'Gerente' ? ['16', '17', '19'] : ['16', '17', '18'];
    return ui.page('Catálogo de productos', cus, ui.btn('+ Añadir producto', function () { formProducto(null); }, 'btn-pri'),
      rol === 'Gerente' ? ui.aviso('Como gerente gestionas los precios (CU-19). La edición de datos descriptivos la realiza el personal de mostrador (CU-18).', 'info') : null,
      ui.card(null, ui.table({ id: 'catalogo', rows: cat,
        search: function (p) { return p.nombre + ' ' + p.categoria + ' ' + p.alergenos; },
        filters: [{ label: 'Categoría', options: CATEGORIAS, fn: function (p, v) { return p.categoria === v; } },
          { label: 'Stock', options: ['Disponible', 'Stock bajo', 'Agotado', 'Creado'], fn: function (p, v) { return p.estadoStock === v; } }],
        columns: [
          { label: 'Producto', render: function (p) { return h('div', null, h('strong', null, p.nombre), h('div', { class: 'muted small' }, p.alergenos ? 'Alérgenos: ' + p.alergenos : '')); } },
          { label: 'Categoría', key: 'categoria' }, { label: 'Unidad', key: 'unidadVenta' },
          { label: 'Precio', cls: 'num', render: function (p) { return ui.money(p.precio); } },
          { label: 'IVA', cls: 'num', render: function (p) { return p.iva + ' %'; } },
          { label: 'PVP', cls: 'num', render: function (p) { return h('strong', null, ui.money(p.precioConIva)); } },
          { label: 'Stock', render: function (p) { return h('span', null, ui.badge(p.estadoStock), ' ', h('span', { class: 'muted small' }, p.stock)); } },
          { label: 'Venta', render: function (p) { return ui.badge(p.disponible ? 'Sí' : 'No'); } }],
        actions: function (p) {
          return rol === 'Gerente' ? [ui.btn('€ Precio', function () { formPrecio(p); }, 'btn-sec btn-sm')]
            : [ui.btn('Modificar', function () { formProducto(App.GestorProductos.seleccionarProducto(p.id)); }, 'btn-sec btn-sm')];
        } })));
  } });
})(window.App);
