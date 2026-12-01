/* Reparto: CU-24 planificar ruta (gerente), CU-25/26/27 ruta del repartidor. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router, V = App.vistas;
  var sel = [];
  var datos = { fecha: null, zona: '', horaSalida: '09:00', idRepartidor: '' };

  function detalleRuta(r) {
    var rep = V.usuario(r.idRepartidor);
    ui.modal('Ruta #' + r.id + ' · ' + r.zona, function (cerrar) {
      return h('div', null,
        ui.dl([['Fecha', ui.fecha(r.fecha)], ['Salida', r.horaSalida], ['Repartidor', rep.nombre + ' (' + (rep.vehiculo || '') + ')'], ['Estado', ui.badge(r.estado)]]),
        h('ol', { class: 'paradas' }, r.puntos.map(function (pt) {
          var p = App.store.byId('pedidos', pt.idPedido);
          return h('li', null, h('div', { class: 'row-between' }, h('span', null, h('strong', null, pt.horaEstimada + ' · ' + p.codigo), ' ', V.cliente(p.idCliente).nombre), ui.badge(pt.estado)),
            h('div', { class: 'muted small' }, pt.direccion, pt.motivo ? ' — ' + pt.motivo : ''),
            r.estado === 'planificada' ? ui.btn('Quitar de la ruta', function () { ui.run(function () { App.GestorReparto.quitarPedidoDeRuta(r.id, p.id); }, p.codigo + ' quitado de la ruta.'); cerrar(); }, 'btn-sec btn-sm') : null);
        })));
    }, { ancho: true });
  }

  R.register('rutas', { roles: ['Gerente'], titulo: 'Planificar rutas', grupo: 'Reparto', menu: 'Planificar ruta', icono: '🗺️', cus: ['24'], render: function () {
    var s = App.store.state;
    var plan = App.GestorReparto.pedidosPlanificables();
    var reps = App.GestorReparto.repartidoresDisponibles();
    sel = sel.filter(function (id) { return plan.some(function (p) { return p.id === id; }); });
    datos.fecha = datos.fecha || App.hoy();

    var listaSel = h('ol', { class: 'paradas editable' }, sel.length ? sel.map(function (id, i) {
      var p = App.store.byId('pedidos', id);
      return h('li', null, h('div', { class: 'row-between' },
        h('span', null, h('strong', null, (i + 1) + '. ' + p.codigo), ' ', V.cliente(p.idCliente).nombre, h('div', { class: 'muted small' }, p.direccionEntrega)),
        h('span', { class: 'row-gap' },
          ui.btn('↑', function () { if (i > 0) { sel.splice(i - 1, 0, sel.splice(i, 1)[0]); R.render(); } }, 'btn-icon', { 'aria-label': 'Subir parada', disabled: i === 0 }),
          ui.btn('↓', function () { if (i < sel.length - 1) { sel.splice(i + 1, 0, sel.splice(i, 1)[0]); R.render(); } }, 'btn-icon', { 'aria-label': 'Bajar parada', disabled: i === sel.length - 1 }),
          ui.btn('✕', function () { sel.splice(i, 1); R.render(); }, 'btn-icon', { 'aria-label': 'Quitar parada' }))));
    }) : h('li', { class: 'muted' }, 'Marca pedidos en la lista de la izquierda.'));

    var f = ui.form({ fields: [
      { name: 'fecha', label: 'Fecha', type: 'date', required: true, value: datos.fecha, onchange: function (v) { datos.fecha = v; } },
      { name: 'horaSalida', label: 'Hora de salida', type: 'time', required: true, value: datos.horaSalida, onchange: function (v) { datos.horaSalida = v; } },
      { name: 'zona', label: 'Zona', required: true, value: datos.zona, placeholder: 'Peñalsordo / Capilla…', onchange: function (v) { datos.zona = v; } },
      { name: 'idRepartidor', label: 'Repartidor', type: 'select', required: true, placeholder: reps.length ? '— Repartidor disponible —' : 'No hay repartidores disponibles', options: reps.map(function (u) { return [u.id, u.nombre + ' · ' + u.vehiculo]; }), value: datos.idRepartidor, onchange: function (v) { datos.idRepartidor = v; } },
      { type: 'custom', name: 'pedidos', label: 'Paradas (orden de reparto)', full: true, node: listaSel }],
      submitLabel: 'Crear ruta planificada',
      onSubmit: function (v, api) {
        var r = ui.run(function () { return App.GestorReparto.planificarRuta(v.fecha, v.idRepartidor, sel.slice(), v.zona, v.horaSalida); }, function (r) { return 'Ruta #' + r.id + ' planificada con ' + r.puntos.length + ' parada(s) (CU-24).'; }, api);
        if (r) { sel = []; datos.zona = ''; datos.idRepartidor = ''; R.render(); }
      } });

    return ui.page('Planificar ruta de reparto', ['24'], null,
      !plan.length ? ui.aviso('No hay pedidos «Listo» con entrega a domicilio pendientes de asignar: no se puede crear una ruta vacía.', 'info') : null,
      !reps.length ? ui.aviso('No hay repartidores disponibles. Un repartidor queda disponible al finalizar su ruta (CU-27).', 'warn') : null,
      h('div', { class: 'grid-2' },
        ui.card('Pedidos listos para domicilio (' + plan.length + ')', plan.length ? h('ul', { class: 'check-list' }, plan.map(function (p) {
          var on = sel.indexOf(p.id) >= 0;
          return h('li', null, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on, onchange: function (e) { if (e.target.checked) sel.push(p.id); else sel.splice(sel.indexOf(p.id), 1); R.render(); } }),
            h('span', null, h('strong', null, p.codigo), ' · ', V.cliente(p.idCliente).nombre, h('div', { class: 'muted small' }, p.direccionEntrega + ' · entrega ' + ui.fecha(p.fechaEntrega)))));
        })) : h('p', { class: 'muted' }, 'Ninguno.')),
        ui.card('Nueva ruta', f)),
      ui.card('Rutas', ui.table({ id: 'rutas', rows: s.rutas.slice().reverse(), empty: 'No hay rutas.', onRow: detalleRuta,
        filters: [{ label: 'Estado', options: ['planificada', 'en curso', 'finalizada'], fn: function (r, v) { return r.estado === v; } }],
        columns: [
          { label: 'Ruta', render: function (r) { return h('strong', null, '#' + r.id); } },
          { label: 'Fecha', render: function (r) { return ui.fecha(r.fecha) + ' ' + r.horaSalida; } },
          { label: 'Zona', key: 'zona' },
          { label: 'Repartidor', render: function (r) { return V.usuario(r.idRepartidor).nombre; } },
          { label: 'Paradas', cls: 'num', render: function (r) { var e = r.puntos.filter(function (x) { return x.estado === 'entregado'; }).length; return e + '/' + r.puntos.length; } },
          { label: 'Estado', render: function (r) { return ui.badge(r.estado); } }] })));
  } });

  function entregar(p) {
    ui.modal('Confirmar entrega ' + p.codigo, function (cerrar) {
      return ui.form({ fields: [
        { type: 'custom', name: 'i', full: true, node: h('p', null, V.cliente(p.idCliente).nombre, ' · ', h('strong', null, ui.money(p.total))) },
        { name: 'cobro', label: 'Cobro', type: 'select', required: true, options: ['Efectivo', 'Tarjeta (datáfono)', 'Bizum', 'Sin cobro (ya pagado)'], value: p.tipo === 'online' && p.metodoPago !== 'Pago en la entrega' ? 'Sin cobro (ya pagado)' : 'Efectivo' }],
        submitLabel: '✔ Confirmar entrega', onCancel: cerrar,
        onSubmit: function (v) {
          if (ui.run(function () { App.GestorReparto.marcarPedidoEntregado(p.id, v.cobro); return true; }, function () {
            var n = App.store.state.notificaciones.filter(function (x) { return x.idPedido === p.id && x.para === 'cliente:' + p.idCliente; }).pop();
            return p.codigo + ' entregado. ' + (n.estado === 'enviada' ? 'Cliente avisado por WhatsApp.' : 'Aviso pendiente de reenvío (API sin respuesta).');
          })) cerrar();
        } });
    });
  }
  function ausente(p) {
    ui.modal('Cliente ausente · ' + p.codigo, function (cerrar) {
      return ui.form({ fields: [{ name: 'motivo', label: 'Motivo', type: 'select', required: true, options: ['Cliente ausente', 'Dirección incorrecta', 'Rechaza el pedido', 'Otro'], value: 'Cliente ausente' },
        { name: 'nota', label: 'Nota', full: true }],
        submitLabel: 'Registrar no entregado', onCancel: cerrar,
        onSubmit: function (v) { if (ui.run(function () { App.GestorReparto.registrarClienteAusente(p.id, v.motivo + (v.nota ? ': ' + v.nota : '')); return true; }, p.codigo + ' pasa a «Pendiente de reprogramar» y se avisa al cliente.')) cerrar(); } });
    });
  }

  R.register('mi-ruta', { roles: ['Repartidor'], titulo: 'Mi ruta', grupo: 'Reparto', menu: 'Mi ruta de hoy', icono: '🚚', cus: ['25', '26', '27'], render: function () {
    var u = App.GestorUsuarios.actual();
    var r = App.GestorReparto.consultarRutaAsignada(u.id);
    var hechas = App.store.state.rutas.filter(function (x) { return x.idRepartidor === u.id && x.estado === 'finalizada'; });
    var dispo = ui.card('Mi disponibilidad', h('div', { class: 'row-between' },
      h('div', null, ui.badge(u.disponible ? 'Disponible' : 'No disponible', u.disponible ? 'verde' : 'gris'), h('div', { class: 'muted small' }, u.vehiculo)),
      ui.btn(u.disponible ? 'Marcarme no disponible' : 'Marcarme disponible', function () { ui.run(function () { App.GestorReparto.actualizarDisponibilidad(u.id, !u.disponible); }, 'Disponibilidad actualizada (CU-27).'); }, 'btn-sec btn-sm')));

    var cuerpo;
    if (!r) cuerpo = ui.card('Sin ruta asignada', h('p', { class: 'muted' }, 'No tienes ninguna ruta pendiente. La gerencia te asignará una al planificar el reparto.'));
    else {
      var pend = r.puntos.filter(function (x) { return x.estado === 'pendiente'; }).length;
      cuerpo = ui.card('Ruta #' + r.id + ' · ' + r.zona,
        h('div', { class: 'row-between' }, h('div', null, ui.badge(r.estado), ' ', h('span', { class: 'muted' }, ui.fecha(r.fecha) + ' · salida ' + r.horaSalida + ' · ' + r.puntos.length + ' parada(s)')),
          r.estado === 'planificada' ? ui.btn('▶ Iniciar ruta', function () {
            ui.confirm('Al iniciar la ruta los pedidos pasan a «En reparto», se avisa a cada cliente por WhatsApp y quedas como no disponible.', function () {
              ui.run(function () { App.GestorReparto.iniciarRuta(r.id); App.GestorReparto.actualizarDisponibilidad(u.id, false); }, 'Ruta iniciada (CU-25).');
            }, 'Iniciar ruta');
          }, 'btn-pri') : r.estado === 'en curso' ? ui.btn('🏁 Finalizar ruta', function () {
            ui.run(function () { App.GestorReparto.finalizarRuta(r.id); App.GestorReparto.actualizarDisponibilidad(u.id, true); }, 'Ruta finalizada y disponibilidad actualizada (CU-27).');
          }, pend ? 'btn-sec' : 'btn-pri', { disabled: !!pend, title: pend ? 'Quedan paradas por resolver' : '' }) : null),
        h('ol', { class: 'paradas' }, r.puntos.map(function (pt) {
          var p = App.store.byId('pedidos', pt.idPedido);
          var c = V.cliente(p.idCliente);
          var activa = r.estado === 'en curso' && pt.estado === 'pendiente' && p.estado === 'En reparto';
          return h('li', { class: activa ? 'activa' : '' },
            h('div', { class: 'row-between' }, h('span', null, h('strong', null, pt.orden + '. ' + pt.horaEstimada + ' · ' + c.nombre)), ui.badge(pt.estado)),
            h('div', { class: 'small' }, '📍 ', pt.direccion, ' · 📞 ', h('a', { href: 'tel:' + p.telefono }, p.telefono)),
            h('div', { class: 'small muted' }, p.codigo + ' · ' + p.lineas.map(function (l) { return l.cantidad + '× ' + V.producto(l.idProducto).nombre; }).join(', ') + ' · ' + ui.money(p.total) + (p.observaciones ? ' · «' + p.observaciones + '»' : '')),
            pt.motivo ? h('div', { class: 'small' }, '⚠️ ' + pt.motivo) : null,
            activa ? h('div', { class: 'row-gap' }, ui.btn('✔ Confirmar entrega', function () { entregar(p); }, 'btn-pri btn-sm'), ui.btn('✕ Cliente ausente', function () { ausente(p); }, 'btn-peligro-sec btn-sm')) : null);
        })));
    }
    return ui.page('Mi ruta', ['25', '26', '27'], null, cuerpo, dispo,
      hechas.length ? ui.card('Rutas finalizadas', ui.table({ id: 'rutas-hechas', rows: hechas.slice().reverse(), onRow: detalleRuta,
        columns: [{ label: 'Ruta', render: function (x) { return '#' + x.id; } }, { label: 'Fecha', render: function (x) { return ui.fecha(x.fecha); } }, { label: 'Zona', key: 'zona' },
          { label: 'Entregados', cls: 'num', render: function (x) { return x.puntos.filter(function (p) { return p.estado === 'entregado'; }).length + '/' + x.puntos.length; } }] })) : null);
  } });
})(window.App);
