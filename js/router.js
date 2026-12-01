/* Router por hash con control de acceso por rol + layout (barra demo, cabecera, menú lateral, panel WhatsApp). */
(function (root) {
  'use strict';
  var App = root.App = root.App || {};
  var doc = root.document;
  var rutas = {};
  var orden = [];

  var ROL_LABEL = { Cliente: 'Cliente', Gerente: 'Gerente', PersonalMostrador: 'Personal de mostrador', OperarioObrador: 'Operario de obrador', Repartidor: 'Repartidor' };
  var HOME = { Cliente: 'tienda', Gerente: 'inicio', PersonalMostrador: 'pedidos', OperarioObrador: 'obrador/calculadora', Repartidor: 'mi-ruta' };
  var GRUPOS = ['Inicio', 'Tienda', 'Pedidos', 'Clientes', 'Catálogo y precios', 'Stock y compras', 'Reparto', 'Obrador', 'Administración', 'Mi cuenta', 'Ayuda'];

  function rolActual() {
    var s = App.store.state.sesion;
    if (!s) return null;
    if (s.tipo === 'cliente') return App.GestorClientes.actual() ? 'Cliente' : null;
    var u = App.GestorUsuarios.actual();
    return u && u.activo ? u.rol : null;
  }
  function nombreActual() {
    var s = App.store.state.sesion;
    if (!s) return '';
    var x = s.tipo === 'cliente' ? App.GestorClientes.actual() : App.GestorUsuarios.actual();
    return x ? (x.nombre + (x.apellidos ? ' ' + x.apellidos : '')) : '';
  }

  function register(path, def) { def.path = path; rutas[path] = def; orden.push(path); }
  function go(path) { if (location.hash === '#/' + path) render(); else location.hash = '#/' + path; }
  function actual() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var q = raw.indexOf('?');
    var path = q >= 0 ? raw.slice(0, q) : raw, params = {};
    if (q >= 0) raw.slice(q + 1).split('&').forEach(function (kv) { var p = kv.split('='); params[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    return { path: path, params: params };
  }
  function puede(path, rol) { var r = rutas[path]; return !!r && (r.publica || (rol && r.roles.indexOf(rol) >= 0)); }

  /* ───── Sesiones abiertas (barra superior) ───── */
  var ICONO = { Cliente: '🛒', PersonalMostrador: '🧾', OperarioObrador: '🥖', Repartidor: '🚚', Gerente: '📊' };
  var CORTO = { Cliente: 'Cliente', PersonalMostrador: 'Mostrador', OperarioObrador: 'Obrador', Repartidor: 'Repartidor', Gerente: 'Gerente' };
  var DEFECTO = { Gerente: 1, PersonalMostrador: 3, OperarioObrador: 4, Repartidor: 5 };

  function clave(x) { return x ? x.tipo + ':' + x.id : ''; }
  /** Datos de una sesión {tipo,id}: entidad, rol y nombre (null si ya no es válida). */
  function infoSesion(x) {
    if (!x) return null;
    if (x.tipo === 'cliente') { var c = App.store.byId('clientes', x.id); return c && c.activo ? { ent: c, rol: 'Cliente', nombre: c.nombre } : null; }
    var u = App.store.byId('usuarios', x.id);
    return u && u.activo ? { ent: u, rol: u.rol, nombre: u.nombre } : null;
  }
  function sesiones() {
    var s = App.store.state;
    s.ui.sesiones = (s.ui.sesiones || []).filter(function (x) { return !!infoSesion(x); });
    return s.ui.sesiones;
  }
  function registrarSesion(x) {
    var l = sesiones();
    if (x && !l.some(function (y) { return clave(y) === clave(x); })) l.push({ tipo: x.tipo, id: x.id });
  }
  /** Abre (o activa) en esta ventana la sesión de un usuario o cliente concreto. */
  function abrirSesion(tipo, id) {
    var s = App.store.state, x = { tipo: tipo, id: Number(id) }, inf = infoSesion(x);
    if (!inf) { App.ui.toast('Esa cuenta no está activa.', 'error'); return; }
    s.sesion = x; registrarSesion(x); App.store.save();
    go(HOME[inf.rol]);
  }
  /** Abre la sesión del usuario por defecto de un rol (o la indicada). Lo usan el recorrido guiado y las pruebas. */
  function cambiarActor(rol, id) {
    var s = App.store.state;
    if (rol === 'Cliente') {
      var c = App.store.byId('clientes', id || 1);
      if (!c || !c.activo) c = s.clientes.filter(function (x) { return x.activo; })[0];
      if (!c) { App.ui.toast('No hay clientes activos.', 'error'); return; }
      return abrirSesion('cliente', c.id);
    }
    var u = App.store.byId('usuarios', id || DEFECTO[rol]);
    if (!u || !u.activo || u.rol !== rol) u = s.usuarios.filter(function (x) { return x.rol === rol && x.activo; })[0];
    if (!u) { App.ui.toast('No hay ningún usuario activo con rol ' + ROL_LABEL[rol] + '.', 'error'); return; }
    abrirSesion('personal', u.id);
  }
  function cerrarSesion(x) {
    var s = App.store.state, k = clave(x);
    s.ui.sesiones = sesiones().filter(function (y) { return clave(y) !== k; });
    if (clave(s.sesion) === k) {
      var sig = s.ui.sesiones[s.ui.sesiones.length - 1] || null;
      s.sesion = sig ? { tipo: sig.tipo, id: sig.id } : null;
      App.store.save();
      App.ui.toast('Sesión cerrada (CU-02).');
      go(sig ? HOME[infoSesion(sig).rol] : 'login');
    } else { App.store.save(); render(); }
  }
  function nuevaSesionConCorreo() { App.store.state.sesion = null; App.store.save(); go('login'); }

  /** Lo que tiene pendiente cada actor: cambia cuando actúan los demás, así se ve la interacción. */
  function pendientes(x) {
    var s = App.store.state, inf = infoSesion(x);
    if (!inf) return null;
    var n = 0, txt = '';
    switch (inf.rol) {
      case 'Cliente':
        var visto = (s.ui.waVistoPor || {})[clave(x)] || 0;
        n = s.notificaciones.filter(function (m) { return m.id > visto && m.telefonoDestino === inf.ent.telefono; }).length;
        return { n: n, txt: n + ' mensaje(s) de WhatsApp nuevos', wa: true };
      case 'PersonalMostrador':
        n = s.pedidos.filter(function (p) { return p.estado === 'Pendiente' || p.estado === 'Pendiente de reprogramar' || (p.estado === 'Listo' && !p.entregaADomicilio); }).length;
        txt = n + ' pedido(s) por preparar, reprogramar o entregar en tienda'; break;
      case 'OperarioObrador':
        n = s.pedidos.filter(function (p) { return p.estado === 'En preparación'; }).length;
        txt = n + ' pedido(s) en preparación'; break;
      case 'Repartidor':
        var r = App.GestorReparto.consultarRutaAsignada(inf.ent.id);
        n = r ? r.puntos.filter(function (pt) { return pt.estado === 'pendiente'; }).length : 0;
        txt = n + ' parada(s) pendientes en su ruta'; break;
      case 'Gerente':
        n = App.GestorReparto.pedidosPlanificables().length + App.GestorStock.listarStockBajo().length;
        txt = n + ' aviso(s): pedidos listos sin ruta y alertas de stock'; break;
    }
    return { n: n, txt: txt };
  }

  /** Desplegable sencillo: botón + panel que se cierra al pulsar fuera o con Escape. */
  function desplegable(contenidoBoton, attrsBoton, construir, alinearDerecha) {
    var h = App.ui.h, panel = null, cont, btn;
    function cerrar() { if (panel) { panel.remove(); panel = null; doc.removeEventListener('mousedown', fuera, true); doc.removeEventListener('keydown', esc); btn.setAttribute('aria-expanded', 'false'); } }
    function fuera(e) { if (panel && !panel.contains(e.target) && !btn.contains(e.target)) cerrar(); }
    function esc(e) { if (e.key === 'Escape') { cerrar(); btn.focus(); } }
    btn = h('button', Object.assign({ type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: function () {
      if (panel) { cerrar(); return; }
      panel = h('div', { class: 'popover' + (alinearDerecha ? ' derecha' : ''), role: 'menu' }, construir(cerrar));
      cont.appendChild(panel); btn.setAttribute('aria-expanded', 'true');
      doc.addEventListener('mousedown', fuera, true); doc.addEventListener('keydown', esc);
      var f = panel.querySelector('button, input'); if (f) f.focus();
    } }, attrsBoton), contenidoBoton);
    cont = h('div', { class: 'pop-wrap' }, btn);
    return cont;
  }

  function menuAbrirSesion(cerrar) {
    var h = App.ui.h, s = App.store.state, abiertas = sesiones().map(clave);
    function item(tipo, ent, rol) {
      var ya = abiertas.indexOf(tipo + ':' + ent.id) >= 0;
      return h('button', { type: 'button', role: 'menuitem', class: 'pop-item' + (ya ? ' ya' : ''), onclick: function () { cerrar(); abrirSesion(tipo, ent.id); } },
        h('span', { class: 'pop-ico', 'aria-hidden': 'true' }, ICONO[rol]),
        h('span', null, ent.nombre + (ent.apellidos ? ' ' + ent.apellidos : ''), h('span', { class: 'pop-sub' }, ya ? '✓ ya abierta' : (tipo === 'cliente' ? ent.correo : ent.email))));
    }
    var grupos = ['Gerente', 'PersonalMostrador', 'OperarioObrador', 'Repartidor'].map(function (rol) {
      var us = s.usuarios.filter(function (u) { return u.activo && u.rol === rol; });
      return us.length ? [h('div', { class: 'pop-title' }, ROL_LABEL[rol]), us.map(function (u) { return item('personal', u, rol); })] : null;
    });
    var cls = s.clientes.filter(function (c) { return c.activo; });
    return [
      h('button', { type: 'button', role: 'menuitem', class: 'pop-item destacado', onclick: function () { cerrar(); nuevaSesionConCorreo(); } },
        h('span', { class: 'pop-ico', 'aria-hidden': 'true' }, '🔑'), h('span', null, 'Iniciar sesión con correo y contraseña', h('span', { class: 'pop-sub' }, 'acceso real (CU-01 / CU-06)'))),
      h('div', { class: 'pop-hint' }, 'Acceso rápido para la demo (sin contraseña)'),
      h('div', { class: 'pop-scroll' }, grupos, h('div', { class: 'pop-title' }, 'Clientes'), cls.map(function (c) { return item('cliente', c, 'Cliente'); })),
      h('div', { class: 'pop-sep' }),
      h('button', { type: 'button', role: 'menuitem', class: 'pop-item', onclick: function () { cerrar(); root.open(location.href.split('#')[0] + '#/', '_blank'); } },
        h('span', { class: 'pop-ico', 'aria-hidden': 'true' }, '⧉'), h('span', null, 'Abrir otra ventana', h('span', { class: 'pop-sub' }, 'para ver dos sesiones a la vez, lado a lado')))
    ];
  }

  function menuSimulacion(cerrar) {
    var h = App.ui.h, s = App.store.state;
    function toggle(label, desc, key, onOff) {
      return h('label', { class: 'pop-toggle' + (s.sim[key] ? ' on' : '') }, h('input', { type: 'checkbox', checked: s.sim[key], onchange: function (e) {
        s.sim[key] = e.target.checked; App.store.save(); if (onOff) onOff(e.target.checked); cerrar(); render();
      } }), h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', null, h('strong', null, label), h('span', { class: 'pop-sub' }, desc)));
    }
    return [
      h('div', { class: 'pop-title' }, 'Simular fallos'),
      toggle('API de WhatsApp caída', 'Los avisos quedan «pendientes de reenvío»', 'apiCaida', function (on) { App.ui.toast(on ? 'Simulando caída de la API de WhatsApp.' : 'API de WhatsApp operativa.', on ? 'warn' : 'ok'); }),
      toggle('Obrador sin conexión', 'La calculadora de masas sigue funcionando (RNF-02)', 'obradorOffline', function (on) {
        if (!on) { var n = App.GestorProduccion.sincronizar(); App.ui.toast('Obrador conectado.' + (n ? ' ' + n + ' cálculo(s) sincronizados.' : ''), 'ok'); }
        else App.ui.toast('Obrador sin conexión.', 'warn');
      }),
      h('div', { class: 'pop-sep' }),
      h('button', { type: 'button', role: 'menuitem', class: 'pop-item', onclick: function () {
        cerrar();
        App.ui.confirm('Se borrarán todos los cambios y se restaurarán los datos de ejemplo. Las sesiones abiertas se mantienen. ¿Continuar?', function () {
          App.store.reset(); App.ui.toast('Datos de la demo restaurados.'); var r = rolActual(); go(r ? HOME[r] : 'login');
        }, 'Reiniciar', true);
      } }, h('span', { class: 'pop-ico', 'aria-hidden': 'true' }, '↺'), h('span', null, 'Reiniciar datos de ejemplo')),
      h('button', { type: 'button', role: 'menuitem', class: 'pop-item', onclick: function () { cerrar(); s.ui.demoBar = false; App.store.save(); render(); } },
        h('span', { class: 'pop-ico', 'aria-hidden': 'true' }, '▴'), h('span', null, 'Ocultar esta barra', h('span', { class: 'pop-sub' }, 'para presentar la app sin herramientas de demo')))
    ];
  }

  function demoBar() {
    var h = App.ui.h, s = App.store.state, activa = clave(s.sesion);
    var nuevas = s.notificaciones.filter(function (n) { return n.id > (s.ui.waVistas || 0); }).length;
    var pendWa = s.notificaciones.filter(function (n) { return n.estado === 'pendiente de reenvío'; }).length;
    var simOn = [s.sim.apiCaida ? 'API caída' : null, s.sim.obradorOffline ? 'Obrador offline' : null].filter(Boolean);
    var tabs = sesiones().map(function (x) {
      var inf = infoSesion(x), k = clave(x), act = k === activa, p = pendientes(x);
      return h('div', { class: 'ses-tab' + (act ? ' activa' : '') },
        h('button', { type: 'button', role: 'tab', class: 'ses-btn', 'aria-selected': String(act), title: ROL_LABEL[inf.rol] + ' · ' + inf.nombre + (p && p.n ? ' — ' + p.txt : ''),
          onclick: function () { if (!act) abrirSesion(x.tipo, x.id); } },
          h('span', { class: 'ses-ico', 'aria-hidden': 'true' }, ICONO[inf.rol]),
          h('span', { class: 'ses-txt' }, h('span', { class: 'ses-nombre' }, inf.nombre.split(' ')[0]), h('span', { class: 'ses-rol' }, CORTO[inf.rol])),
          p && p.n && !act ? h('span', { class: 'ses-badge' + (p.wa ? ' wa' : ''), 'aria-label': p.txt }, (p.wa ? '💬 ' : '') + p.n) : null),
        h('button', { type: 'button', class: 'ses-x', 'aria-label': 'Cerrar sesión de ' + inf.nombre, title: 'Cerrar sesión', onclick: function () { cerrarSesion(x); } }, '×'));
    });
    var nueva = !s.sesion ? h('div', { class: 'ses-tab activa' }, h('span', { class: 'ses-btn', role: 'tab', 'aria-selected': 'true' },
      h('span', { class: 'ses-ico', 'aria-hidden': 'true' }, '🔑'), h('span', { class: 'ses-txt' }, h('span', { class: 'ses-nombre' }, 'Nueva sesión'), h('span', { class: 'ses-rol' }, 'sin iniciar')))) : null;
    return h('div', { class: 'demo-bar', role: 'toolbar', 'aria-label': 'Sesiones abiertas (modo demostración)' },
      h('span', { class: 'demo-tag', title: 'Herramientas de demostración' }, 'DEMO'),
      h('div', { class: 'ses-tabs', role: 'tablist', 'aria-label': 'Sesiones abiertas' }, tabs, nueva),
      desplegable([h('span', { 'aria-hidden': 'true' }, '+'), h('span', { class: 'demo-btn-txt' }, ' Abrir sesión')], { class: 'ses-mas', title: 'Abrir otra sesión' }, menuAbrirSesion),
      h('span', { class: 'demo-spacer' }),
      h('button', { type: 'button', class: 'demo-btn wa', onclick: abrirWhatsApp, title: 'Mensajes enviados por la API de WhatsApp (simulada)' }, '💬', h('span', { class: 'demo-btn-txt' }, ' WhatsApp'),
        nuevas ? h('span', { class: 'pill' }, nuevas) : null, pendWa ? h('span', { class: 'pill pill-warn', title: 'Pendientes de reenvío' }, '⟳' + pendWa) : null),
      desplegable(['⚙', h('span', { class: 'demo-btn-txt' }, ' Simulación'), simOn.length ? h('span', { class: 'pill pill-rojo' }, simOn.join(' · ')) : null],
        { class: 'demo-btn', title: 'Simular fallos, reiniciar datos u ocultar la barra' }, menuSimulacion, true));
  }

  /* ───── Panel WhatsApp simulado ───── */
  function abrirWhatsApp() {
    var h = App.ui.h, s = App.store.state;
    var filtro = { q: '' };
    var cerrarPanel;
    function lista() {
      var ns = s.notificaciones.slice().reverse().filter(function (n) { return !filtro.q || n.destinatario === filtro.q; });
      return ns.length ? ns.map(function (n) {
        return h('div', { class: 'wa-msg' + (n.estado !== 'enviada' ? ' wa-pend' : '') },
          h('div', { class: 'wa-meta' }, h('strong', null, n.destinatario), ' · ', n.telefonoDestino, ' · ', h('span', { class: 'wa-tipo' }, n.tipo)),
          h('div', { class: 'wa-text' }, n.mensaje),
          h('div', { class: 'wa-foot' }, App.ui.fecha(n.fechaEnvio), ' ', n.estado === 'enviada' ? h('span', { class: 'wa-check', title: 'Enviada' }, '✓✓') : App.ui.badge(n.estado)));
      }) : h('p', { class: 'muted' }, 'No hay mensajes.');
    }
    var cont = h('div', { class: 'wa-list' }, lista());
    var dests = [];
    s.notificaciones.forEach(function (n) { if (dests.indexOf(n.destinatario) < 0) dests.push(n.destinatario); });
    var pend = s.notificaciones.filter(function (n) { return n.estado !== 'enviada'; }).length;
    var panel = h('aside', { class: 'wa-panel', role: 'dialog', 'aria-label': 'Mensajes de WhatsApp' },
      h('div', { class: 'wa-head' },
        h('div', null, h('strong', null, '💬 API WhatsApp (simulada)'), h('div', { class: 'small' }, s.sim.apiCaida ? '🔴 Sin conexión con la API' : '🟢 Conectada')),
        App.ui.btn('✕', function () { cerrarPanel(); }, 'btn-icon', { 'aria-label': 'Cerrar' })),
      h('div', { class: 'wa-tools' },
        h('select', { 'aria-label': 'Filtrar por destinatario', onchange: function (e) { filtro.q = e.target.value; cont.innerHTML = ''; [].concat(lista()).forEach(function (x) { cont.appendChild(x); }); } },
          h('option', { value: '' }, 'Todos los destinatarios'), dests.map(function (d) { return h('option', { value: d }, d); })),
        pend ? App.ui.btn('⟳ Reenviar pendientes (' + pend + ')', function () {
          var n = App.GestorNotificaciones.reenviarPendientes();
          App.ui.toast(n ? n + ' notificación(es) reenviadas.' : 'La API sigue sin responder: no se ha podido reenviar.', n ? 'ok' : 'error');
          cerrarPanel(); render(); abrirWhatsApp();
        }, 'btn-sm btn-pri') : null),
      cont);
    var ov = h('div', { class: 'wa-overlay', onmousedown: function (e) { if (e.target === ov) cerrarPanel(); } }, panel);
    cerrarPanel = function () { ov.remove(); };
    doc.body.appendChild(ov);
    s.ui.waVistas = s.notificaciones.reduce(function (m, n) { return Math.max(m, n.id); }, 0);
    App.store.save();
    var bar = doc.querySelector('.demo-bar'); if (bar) bar.replaceWith(demoBar());
  }

  /* ───── Layout ───── */
  function menu(rol, activo) {
    var h = App.ui.h;
    var porGrupo = {};
    orden.forEach(function (p) {
      var r = rutas[p];
      if (!r.menu || !r.roles || r.roles.indexOf(rol) < 0) return;
      (porGrupo[r.grupo] = porGrupo[r.grupo] || []).push(r);
    });
    return h('nav', { class: 'sidebar', 'aria-label': 'Menú principal' },
      GRUPOS.filter(function (g) { return porGrupo[g]; }).map(function (g) {
        return h('div', { class: 'nav-group' }, h('div', { class: 'nav-title' }, g),
          porGrupo[g].map(function (r) {
            var t = typeof r.menu === 'string' ? r.menu : r.titulo;
            return h('a', { href: '#/' + r.path, class: 'nav-link' + (r.path === activo ? ' activo' : ''), 'aria-current': r.path === activo ? 'page' : null },
              h('span', { class: 'nav-ico', 'aria-hidden': 'true' }, r.icono || '•'), h('span', null, t),
              r.cus ? h('span', { class: 'nav-cu' }, (typeof r.cus === 'function' ? r.cus(rol) : r.cus).map(function (c) { return 'CU-' + c; }).join(' · ')) : null);
          }));
      }));
  }

  function render() {
    var h = App.ui.h, s = App.store.state;
    var app = doc.getElementById('app');
    var cur = actual(), rol = rolActual();
    if (s.sesion && !rol) { s.sesion = null; App.store.save(); }
    if (s.sesion) {
      registrarSesion(s.sesion);
      if (rol === 'Cliente') { s.ui.waVistoPor = s.ui.waVistoPor || {}; s.ui.waVistoPor[clave(s.sesion)] = s.notificaciones.reduce(function (m, n) { return Math.max(m, n.id); }, 0); }
    }
    var path = cur.path;
    if (!path) path = rol ? HOME[rol] : 'login';
    if (!rol && !(rutas[path] && rutas[path].publica)) path = 'login';
    if (rol && rutas[path] && rutas[path].publica && rutas[path].soloAnonimo) path = HOME[rol];

    app.innerHTML = '';
    var barra = s.ui.demoBar ? demoBar() : h('button', { type: 'button', class: 'demo-mini', onclick: function () { s.ui.demoBar = true; App.store.save(); render(); }, title: 'Mostrar barra de demostración' }, '▾ Sesiones (demo)');
    app.appendChild(barra);
    if (!App.store.persistente) app.appendChild(h('div', { class: 'aviso aviso-warn banda' }, 'El navegador no permite guardar datos: la demo funciona, pero los cambios se perderán al recargar.'));

    var r = rutas[path], contenido;
    if (!r) contenido = App.ui.page('Página no encontrada', null, null, App.ui.aviso('La ruta «' + path + '» no existe.', 'warn'), App.ui.btn('Ir al inicio', function () { go(''); }, 'btn-pri'));
    else if (!puede(path, rol)) contenido = App.ui.page('Acceso no autorizado', null, null,
      h('div', { class: 'no-auth' }, h('div', { class: 'no-auth-ico', 'aria-hidden': 'true' }, '🔒'),
        h('p', null, 'El rol ', h('strong', null, ROL_LABEL[rol] || 'anónimo'), ' no tiene permiso para «' + r.titulo + '».'),
        h('p', { class: 'muted' }, 'Roles autorizados: ' + r.roles.map(function (x) { return ROL_LABEL[x]; }).join(', ') + '.'),
        App.ui.btn('Volver a mi inicio', function () { go(HOME[rol]); }, 'btn-pri')));
    else {
      try { contenido = r.render(cur.params, rol); }
      catch (e) { if (root.console) console.error(e); contenido = App.ui.aviso('Error al mostrar la pantalla: ' + e.message, 'error'); }
    }

    if (!rol) { app.appendChild(h('main', { class: 'publico', id: 'main' }, contenido)); doc.title = (r ? r.titulo + ' · ' : '') + 'Panadería H.Nos Calvo'; return; }

    var cuenta = h('div', { class: 'user-box' },
      h('div', { class: 'user-info' }, h('strong', null, nombreActual()), h('span', { class: 'user-rol' }, ROL_LABEL[rol])),
      App.ui.btn('Cerrar sesión', function () { cerrarSesion(s.sesion); }, 'btn-sec btn-sm'));
    app.appendChild(h('header', { class: 'topbar' },
      h('button', { type: 'button', class: 'btn-icon menu-toggle', 'aria-label': 'Abrir menú', onclick: function () { doc.body.classList.toggle('menu-abierto'); } }, '☰'),
      h('a', { href: '#/' + HOME[rol], class: 'brand' }, h('span', { class: 'brand-logo', 'aria-hidden': 'true' }, '🥖'), h('span', null, h('strong', null, 'H.Nos Calvo'), h('small', null, rol === 'Cliente' ? 'Tienda online' : 'Gestión interna'))),
      h('span', { class: 'spacer' }), cuenta));
    app.appendChild(h('div', { class: 'layout' }, menu(rol, path), h('main', { class: 'main', id: 'main' }, contenido)));
    doc.body.classList.remove('menu-abierto');
    doc.title = (r ? r.titulo + ' · ' : '') + 'H.Nos Calvo';
  }

  App.router = { register: register, go: go, render: render, rolActual: rolActual, HOME: HOME, ROL_LABEL: ROL_LABEL, rutas: rutas, orden: orden, cambiarActor: cambiarActor, abrirSesion: abrirSesion, cerrarSesion: cerrarSesion, abrirWhatsApp: abrirWhatsApp };
})(window);
