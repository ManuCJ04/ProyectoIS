/* Clientes (mostrador): CU-07 registrar, CU-08 modificar/eliminar, CU-09 historial. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router, V = App.vistas;

  function campos(c) {
    c = c || {};
    return [
      { name: 'nombre', label: 'Nombre / razón social', required: true, value: c.nombre },
      { name: 'dni', label: 'DNI / NIE / CIF', required: true, value: c.dni, placeholder: '12345678A' },
      { name: 'telefono', label: 'Teléfono (WhatsApp)', type: 'tel', required: true, value: c.telefono },
      { name: 'correo', label: 'Correo electrónico', type: 'email', required: true, value: c.correo },
      { name: 'direccion', label: 'Dirección', full: true, value: c.direccion }];
  }
  function formCliente(c) {
    ui.modal(c ? 'Modificar cliente' : 'Registrar cliente', function (cerrar) {
      return h('div', null, h('p', { class: 'muted small' }, c ? 'CU-08 · Modificar cliente' : 'CU-07 · Registrar cliente (desde mostrador). Contraseña web inicial: demo1234.'),
        ui.form({ fields: campos(c), submitLabel: c ? 'Guardar' : 'Registrar', onCancel: cerrar,
          onSubmit: function (v, api) {
            var r = ui.run(function () { return c ? App.GestorClientes.modificarCliente(c.id, v) : App.GestorClientes.añadirCliente(v, false); }, c ? 'Cliente actualizado.' : 'Cliente registrado.', api);
            if (r) cerrar();
          } }));
    });
  }
  function historial(c) {
    var ps = App.GestorClientes.consultarPedidos(c.id);
    var total = ps.filter(function (p) { return p.estado === 'Entregado'; }).reduce(function (a, p) { return a + p.total; }, 0);
    ui.modal('Historial de ' + c.nombre, h('div', null,
      h('p', { class: 'muted small' }, 'CU-09 · ' + ps.length + ' pedido(s) · facturado (entregados): ' + ui.money(total)),
      ui.table({ id: 'hist-cli', rows: ps, empty: 'Sin pedidos.',
        onRow: function (p) { V.detallePedido(p); },
        columns: [{ label: 'Código', key: 'codigo' }, { label: 'Entrega', render: function (p) { return ui.fecha(p.fechaEntrega); } }, { label: 'Canal', render: V.origen },
          { label: 'Total', cls: 'num', render: function (p) { return ui.money(p.total); } }, { label: 'Estado', render: function (p) { return ui.badge(p.estado); } }] })), { ancho: true });
  }

  R.register('clientes', { roles: ['PersonalMostrador'], titulo: 'Clientes', grupo: 'Clientes', menu: 'Clientes', icono: '👥', cus: ['07', '08', '09'], render: function (params) {
    var s = App.store.state;
    if (params.nuevo) setTimeout(function () { history.replaceState(null, '', '#/clientes'); formCliente(null); }, 0);
    return ui.page('Clientes', ['07', '08', '09'], ui.btn('+ Registrar cliente', function () { formCliente(null); }, 'btn-pri'),
      ui.card(null, ui.table({ id: 'clientes', rows: s.clientes,
        search: function (c) { return c.nombre + ' ' + c.dni + ' ' + c.telefono + ' ' + c.correo; }, searchPlaceholder: 'Nombre, DNI, teléfono o correo…',
        filters: [{ label: 'Estado', options: [['1', 'Activos'], ['0', 'De baja']], fn: function (c, v) { return c.activo === (v === '1'); } }],
        onRow: historial,
        columns: [
          { label: 'Nombre', render: function (c) { return h('strong', null, c.nombre); } },
          { label: 'DNI/CIF', key: 'dni' }, { label: 'Teléfono', key: 'telefono' }, { label: 'Correo', key: 'correo' }, { label: 'Dirección', key: 'direccion' },
          { label: 'Pedidos', cls: 'num', render: function (c) { return App.GestorClientes.consultarPedidos(c.id).length; } },
          { label: 'Estado', render: function (c) { return ui.badge(c.activo ? 'Activo' : 'Inactivo'); } }],
        actions: function (c) {
          return [ui.btn('Historial', function () { historial(c); }, 'btn-sec btn-sm'),
            ui.btn('Editar', function () { formCliente(c); }, 'btn-sec btn-sm'),
            c.activo ? ui.btn('Dar de baja', function () { ui.confirm('¿Dar de baja a ' + c.nombre + '? Se conserva su historial.', function () { ui.run(function () { App.GestorClientes.eliminarCliente(c.id); }, 'Cliente dado de baja (CU-08).'); }, 'Dar de baja', true); }, 'btn-peligro-sec btn-sm')
              : ui.btn('Reactivar', function () { ui.run(function () { App.GestorClientes.reactivarCliente(c.id); }, 'Cliente reactivado.'); }, 'btn-sec btn-sm')];
        } })));
  } });
})(window.App);
