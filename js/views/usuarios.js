/* Gerencia: inicio (resumen) y CU-04/05 gestión de usuarios y roles. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router, V = App.vistas;

  R.register('inicio', { roles: ['Gerente'], titulo: 'Inicio', grupo: 'Inicio', menu: 'Resumen del día', icono: '📊', render: function () {
    var s = App.store.state, hoy = App.hoy();
    var deHoy = s.pedidos.filter(function (p) { return p.fechaEntrega.slice(0, 10) === hoy; });
    var cuenta = function (e) { return s.pedidos.filter(function (p) { return p.estado === e; }).length; };
    var ventas = s.pedidos.filter(function (p) { return p.estado === 'Entregado' && p.historial[p.historial.length - 1].fecha.slice(0, 10) === hoy; }).reduce(function (a, p) { return a + p.total; }, 0);
    var bajos = App.GestorStock.listarStockBajo();
    var rutasHoy = s.rutas.filter(function (r) { return r.fecha === hoy; });
    var pendNot = s.notificaciones.filter(function (n) { return n.estado !== 'enviada'; }).length;
    var prod = App.GestorProduccion.consultarProduccionDiaria(hoy);
    return ui.page('Resumen del día · ' + ui.fecha(hoy), null, null,
      h('div', { class: 'kpis' },
        ui.kpi('Pedidos con entrega hoy', deHoy.length, null, 'gris'),
        ui.kpi('Por preparar', cuenta('Pendiente') + cuenta('En preparación'), 'pendientes + en preparación', 'azul'),
        ui.kpi('Listos sin ruta', App.GestorReparto.pedidosPlanificables().length, 'planificar reparto →', App.GestorReparto.pedidosPlanificables().length ? 'ambar' : 'gris', function () { R.go('rutas'); }),
        ui.kpi('Por reprogramar', cuenta('Pendiente de reprogramar'), null, cuenta('Pendiente de reprogramar') ? 'ambar' : 'gris'),
        ui.kpi('Cobrado hoy', ui.money(ventas), 'pedidos entregados', 'verde'),
        ui.kpi('Alertas de stock', bajos.length, 'ver stock →', bajos.length ? 'rojo' : 'gris', function () { R.go('stock'); })),
      h('div', { class: 'grid-2' },
        ui.card('Pedidos por estado', h('div', { class: 'barras' }, App.model.ESTADOS_PEDIDO.map(function (e) {
          var n = cuenta(e), max = Math.max.apply(null, App.model.ESTADOS_PEDIDO.map(cuenta).concat([1]));
          return h('div', { class: 'barra-row' }, h('span', { class: 'barra-label' }, e), h('span', { class: 'barra' }, h('span', { class: 'barra-fill fill-' + ({ 'Pendiente': 'gris', 'En preparación': 'azul', 'Listo': 'ambar', 'En reparto': 'azul', 'Pendiente de reprogramar': 'ambar', 'Entregado': 'verde', 'Cancelado': 'rojo' })[e], style: { width: (n / max * 100) + '%' } })), h('span', { class: 'barra-n' }, n));
        }))),
        ui.card('Stock bajo y agotado', bajos.length ? ui.table({ id: 'ini-stock', rows: bajos, columns: [
          { label: 'Artículo', key: 'articulo' }, { label: 'Cantidad', cls: 'num', render: function (l) { return ui.num(l.cantidad) + ' ' + l.unidad; } },
          { label: 'Mínimo', cls: 'num', render: function (l) { return ui.num(l.stockMinimo) + ' ' + l.unidad; } }, { label: 'Estado', render: function (l) { return ui.badge(l.estado); } }] }) : h('p', { class: 'muted' }, 'Todo el stock por encima del mínimo.'))),
      h('div', { class: 'grid-2' },
        ui.card('Rutas de hoy', rutasHoy.length ? ui.table({ id: 'ini-rutas', rows: rutasHoy, columns: [
          { label: 'Ruta', render: function (r) { return '#' + r.id + ' · ' + r.zona; } }, { label: 'Repartidor', render: function (r) { return V.usuario(r.idRepartidor).nombre; } },
          { label: 'Entregas', cls: 'num', render: function (r) { return r.puntos.filter(function (x) { return x.estado === 'entregado'; }).length + '/' + r.puntos.length; } },
          { label: 'Estado', render: function (r) { return ui.badge(r.estado); } }] }) : h('p', { class: 'muted' }, 'No hay rutas hoy.')),
        ui.card('Producción y avisos',
          ui.dl([['Producción confirmada hoy', ui.num(prod.totalPiezas, 0) + ' piezas · ' + ui.num(prod.masaTotalKg) + ' kg'], ['Notificaciones pendientes de reenvío', String(pendNot)]]),
          h('div', { class: 'row-gap' }, ui.btn('Ver producción', function () { R.go('obrador/produccion'); }, 'btn-sec btn-sm'), ui.btn('💬 Ver WhatsApp', function () { R.abrirWhatsApp('mio'); }, 'btn-sec btn-sm')))));
  } });

  function formUsuario(u) {
    ui.modal(u ? 'Modificar usuario' : 'Añadir usuario', function (cerrar) {
      var esRep = function (rol) { return rol === 'Repartidor'; };
      var f = ui.form({ fields: [
        { name: 'nombre', label: 'Nombre', required: true, value: u && u.nombre },
        { name: 'apellidos', label: 'Apellidos', value: u && u.apellidos },
        { name: 'nombreUsuario', label: 'Nombre de usuario', required: true, value: u && u.nombreUsuario, hint: 'Único. Se usa para iniciar sesión.' },
        { name: 'rol', label: 'Rol', type: 'select', required: true, options: App.ROLES.map(function (r) { return [r, R.ROL_LABEL[r]]; }), value: u ? u.rol : 'PersonalMostrador',
          onchange: function (v, api) { api.input('vehiculo').disabled = !esRep(v); api.input('turno').disabled = v === 'Gerente' || esRep(v); } },
        { name: 'telefono', label: 'Teléfono', type: 'tel', required: true, value: u && u.telefono },
        { name: 'email', label: 'Correo corporativo', type: 'email', required: true, value: u && u.email, placeholder: 'nombre@' + App.Acceso.DOMINIO, hint: 'Debe ser @' + App.Acceso.DOMINIO + ': es el que usa para iniciar sesión.' },
        { name: 'turno', label: 'Turno', type: 'select', options: ['Mañana', 'Tarde', 'Noche'], value: u && u.turno, attrs: u && (u.rol === 'Gerente' || u.rol === 'Repartidor') ? { disabled: true } : {} },
        { name: 'vehiculo', label: 'Vehículo (repartidor)', value: u && u.vehiculo, attrs: !u || u.rol !== 'Repartidor' ? { disabled: true } : {} }]
        .concat(u ? [] : [{ name: 'contrasenaTemporal', label: 'Contraseña temporal', required: true, value: 'temp' + Math.floor(1000 + Math.random() * 9000), hint: 'Se comunicará al empleado; podrá cambiarla en «Mi perfil».' }]),
        submitLabel: u ? 'Guardar cambios' : 'Dar de alta', onCancel: cerrar,
        onSubmit: function (v, api) {
          var r = ui.run(function () {
            return u ? App.GestorUsuarios.modificarUsuarioYRol(u.id, v, v.rol) : App.GestorUsuarios.añadirUsuario(v);
          }, u ? 'Usuario actualizado (CU-05).' : 'Usuario dado de alta (CU-04).', api);
          if (r) cerrar();
        } });
      return h('div', null, h('p', { class: 'muted small' }, u ? 'CU-05 · Los cambios de rol se aplican de inmediato.' : 'CU-04 · Alta de empleado con contraseña temporal.'), f);
    }, { ancho: true });
  }

  R.register('usuarios', { roles: ['Gerente'], titulo: 'Usuarios y roles', grupo: 'Administración', menu: 'Usuarios y roles', icono: '🔐', cus: ['04', '05'], render: function () {
    var s = App.store.state, yo = App.GestorUsuarios.actual();
    return ui.page('Usuarios y roles', ['04', '05'], ui.btn('+ Añadir usuario', function () { formUsuario(null); }, 'btn-pri'),
      ui.aviso('Los usuarios nunca se borran: se desactivan para conservar la trazabilidad de pedidos y albaranes. No se puede desactivar al último gerente activo.', 'info'),
      ui.card(null, ui.table({ id: 'usuarios', rows: s.usuarios,
        search: function (u) { return u.nombre + ' ' + u.apellidos + ' ' + u.nombreUsuario + ' ' + u.email; },
        filters: [{ label: 'Rol', options: App.ROLES.map(function (r) { return [r, R.ROL_LABEL[r]]; }), fn: function (u, v) { return u.rol === v; } },
          { label: 'Estado', options: [['1', 'Activos'], ['0', 'Inactivos']], fn: function (u, v) { return u.activo === (v === '1'); } }],
        columns: [
          { label: 'Nombre', render: function (u) { return h('div', null, h('strong', null, u.nombre + ' ' + (u.apellidos || '')), u.id === yo.id ? h('span', { class: 'muted small' }, ' (tú)') : null); } },
          { label: 'Correo (acceso)', render: function (u) { return h('code', null, u.email); } },
          { label: 'Rol', render: function (u) { return R.ROL_LABEL[u.rol]; } },
          { label: 'Teléfono', key: 'telefono' },
          { label: 'Detalle', render: function (u) { return u.rol === 'Repartidor' ? u.vehiculo + ' · ' + (u.disponible ? 'disponible' : 'no disponible') : (u.turno ? 'Turno ' + u.turno.toLowerCase() : '—'); } },
          { label: 'Estado', render: function (u) { return ui.badge(u.activo ? 'Activo' : 'Inactivo'); } }],
        actions: function (u) {
          return [ui.btn('Editar', function () { formUsuario(u); }, 'btn-sec btn-sm'),
            u.activo ? ui.btn('Desactivar', function () {
              ui.confirm('¿Desactivar a ' + u.nombre + '? No podrá iniciar sesión, pero se conserva su historial.', function () { ui.run(function () { App.GestorUsuarios.eliminarUsuario(u.id); }, 'Usuario desactivado (CU-05).'); }, 'Desactivar', true);
            }, 'btn-peligro-sec btn-sm') : ui.btn('Reactivar', function () { ui.run(function () { App.GestorUsuarios.reactivarUsuario(u.id); }, 'Usuario reactivado.'); }, 'btn-sec btn-sm')];
        } })));
  } });
})(window.App);
