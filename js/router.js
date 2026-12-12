/* Router por hash con control de acceso por rol + layout (barra demo, cabecera, menú lateral, panel WhatsApp). */
(function (root) {
  'use strict';
  var App = root.App = root.App || {};
  var doc = root.document;
  var rutas = {};
  var orden = [];

  var ROL_LABEL = { Cliente: 'Cliente', Gerente: 'Gerente', PersonalMostrador: 'Personal de mostrador', OperarioObrador: 'Operario de obrador', Repartidor: 'Repartidor' };
  var HOME = { Cliente: 'tienda', Gerente: 'inicio', PersonalMostrador: 'pedidos', OperarioObrador: 'obrador/calculadora', Repartidor: 'mi-ruta' };
  var GRUPOS = ['Inicio', 'Tienda', 'Pedidos', 'Clientes', 'Catálogo y precios', 'Stock y compras', 'Reparto', 'Obrador', 'Administración', 'Mi cuenta', 'Ayuda', 'Documentación'];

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
    ocultarPreview();
    var av = doc.querySelector('#ses-avisos [data-ses="' + clave(x) + '"]'); if (av) av.remove();
    s.sesion = x; registrarSesion(x); App.store.save();
    go(HOME[inf.rol]);
    avisoWhatsApp(x);
  }
  /** Al entrar en una sesión con WhatsApp sin leer, aviso como en el móvil (pulsar abre su bandeja). */
  function avisoWhatsApp(x) {
    doc.querySelectorAll('.wa-toast').forEach(function (t) { t.remove(); });
    var nl = App.GestorNotificaciones.noLeidas(x);
    if (!nl.length) return;
    var u = nl[nl.length - 1];
    var t = App.ui.h('button', { type: 'button', class: 'wa-toast', onclick: function () { t.remove(); abrirWhatsApp('mio'); } },
      App.ui.h('span', { class: 'wa-toast-ico', 'aria-hidden': 'true' }, '💬'),
      App.ui.h('span', null, App.ui.h('strong', null, 'WhatsApp · ' + nl.length + ' nuevo' + (nl.length > 1 ? 's' : '')), App.ui.h('span', { class: 'wa-toast-txt' }, u.mensaje)));
    var cont = doc.getElementById('toasts'); cont.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 6000);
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

  /** Lo que tiene pendiente cada actor (con detalle) y sus WhatsApp sin leer.
      Cambia cuando actúan los demás: así se ve la interacción entre sesiones. */
  function pendientes(x) {
    var s = App.store.state, inf = infoSesion(x);
    if (!inf) return null;
    var items = [], txt = '';
    var cli = function (p) { var c = App.store.byId('clientes', p.idCliente); return c ? c.nombre : ''; };
    switch (inf.rol) {
      case 'Cliente':
        s.pedidos.forEach(function (q) { if (q.idCliente === inf.ent.id && q.estado === 'Listo' && !q.entregaADomicilio) items.push(q.codigo + ' listo para recoger en tienda'); });
        txt = 'pedido(s) listos para recoger'; break;
      case 'PersonalMostrador':
        s.pedidos.forEach(function (q) {
          if (q.estado === 'Pendiente') items.push(q.codigo + ' por preparar · ' + cli(q));
          else if (q.estado === 'Pendiente de reprogramar') items.push(q.codigo + ' por reprogramar · ' + cli(q));
          else if (q.estado === 'Listo' && !q.entregaADomicilio) items.push(q.codigo + ' para entregar en tienda · ' + cli(q));
        });
        txt = 'pedido(s) por preparar, reprogramar o entregar en tienda'; break;
      case 'OperarioObrador':
        s.pedidos.forEach(function (q) {
          if (q.estado === 'En preparación') items.push(q.codigo + ' en preparación: ' + q.lineas.map(function (l) { var pr = App.store.byId('productos', l.idProducto); return l.cantidad + '× ' + (pr ? pr.nombre : '?'); }).join(', '));
        });
        txt = 'pedido(s) en preparación'; break;
      case 'Repartidor':
        var r = App.GestorReparto.consultarRutaAsignada(inf.ent.id);
        if (r && r.estado === 'planificada') items.push('Ruta #' + r.id + ' (' + r.zona + ') planificada: pendiente de iniciar');
        if (r) r.puntos.forEach(function (pt) { if (pt.estado === 'pendiente') { var q = App.store.byId('pedidos', pt.idPedido); items.push('Parada ' + pt.orden + ' · ' + q.codigo + ' · ' + cli(q)); } });
        txt = 'tarea(s) de reparto'; break;
      case 'Gerente':
        App.GestorReparto.pedidosPlanificables().forEach(function (q) { items.push(q.codigo + ' listo sin ruta · ' + cli(q)); });
        App.GestorStock.listarStockBajo().forEach(function (l) { items.push(l.estado + ': ' + l.articulo); });
        txt = 'aviso(s): pedidos sin ruta y alertas de stock'; break;
    }
    var nl = App.GestorNotificaciones.noLeidas(x);
    return { n: items.length, items: items, txt: items.length + ' ' + txt, wa: nl.length, waMsgs: nl };
  }

  /* ───── Avisos en directo y vista previa de cada pestaña ───── */
  var previo = null;          // recuento anterior por sesión, para detectar lo nuevo
  var avisoTimer = {};
  var destello = {};         // hasta cuándo parpadea cada pestaña (sobrevive a los redibujados)
  function detectarNovedades(lista, activa) {
    var nuevas = [], actual = {};
    lista.forEach(function (o) {
      var k = clave(o.x), ant = previo && previo[k];
      actual[k] = { n: o.p.n, wa: o.p.wa, items: o.p.items };
      if (!ant || k === activa) return;
      if (o.p.wa > ant.wa) nuevas.push({ x: o.x, inf: o.inf, wa: true, texto: o.p.waMsgs[o.p.waMsgs.length - 1].mensaje });
      else if (o.p.n > ant.n) {
        var nuevo = o.p.items.filter(function (i) { return ant.items.indexOf(i) < 0; })[0] || o.p.txt;
        nuevas.push({ x: o.x, inf: o.inf, wa: false, texto: nuevo });
      }
    });
    previo = actual;
    nuevas.forEach(function (a) { destello[clave(a.x)] = Date.now() + 3200; });
    return nuevas;
  }
  function mostrarAvisos(nuevas) {
    if (!nuevas.length) return;
    var h = App.ui.h, cont = doc.getElementById('ses-avisos');
    if (!cont) { cont = h('div', { id: 'ses-avisos', 'aria-live': 'polite' }); doc.body.appendChild(cont); }
    var bar = doc.querySelector('.demo-bar');
    cont.style.top = ((bar ? bar.getBoundingClientRect().bottom : 0) + 8) + 'px';
    nuevas.forEach(function (a) {
      var k = clave(a.x);
      var prev = cont.querySelector('[data-ses="' + k + '"]'); if (prev) prev.remove();
      var el = h('button', { type: 'button', class: 'ses-aviso' + (a.wa ? ' wa' : ''), 'data-ses': k, title: 'Ir a la sesión de ' + a.inf.nombre,
        onclick: function () { el.remove(); abrirSesion(a.x.tipo, a.x.id); if (a.wa) setTimeout(function () { abrirWhatsApp('mio'); }, 0); } },
        h('span', { class: 'ses-aviso-ico', 'aria-hidden': 'true' }, a.wa ? '💬' : '📋'),
        h('span', { class: 'ses-aviso-cuerpo' },
          h('strong', null, ICONO[a.inf.rol] + ' ' + a.inf.nombre + ' · ' + CORTO[a.inf.rol]),
          h('span', { class: 'ses-aviso-txt' }, (a.wa ? 'WhatsApp: ' : 'Nueva tarea: ') + a.texto)),
        h('span', { class: 'ses-aviso-ir', 'aria-hidden': 'true' }, 'Ir →'));
      cont.appendChild(el);
      while (cont.children.length > 3) cont.firstChild.remove();
      clearTimeout(avisoTimer[k]);
      avisoTimer[k] = setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 350); }, 7000);
    });
  }

  var previewEl = null, previewTimer = null;
  function ocultarPreview() { clearTimeout(previewTimer); if (previewEl) { previewEl.remove(); previewEl = null; } }
  function programarOcultar() { clearTimeout(previewTimer); previewTimer = setTimeout(ocultarPreview, 220); }
  function mostrarPreview(tabEl, x, act) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      ocultarPreview();
      var h = App.ui.h, inf = infoSesion(x), p = pendientes(x);
      if (!inf) return;
      var MAX = 5;
      var el = h('div', { class: 'ses-preview', role: 'tooltip', onmouseenter: function () { clearTimeout(previewTimer); }, onmouseleave: programarOcultar },
        h('div', { class: 'ses-prev-head' }, h('span', { 'aria-hidden': 'true' }, ICONO[inf.rol]), h('span', null, h('strong', null, inf.nombre), h('span', { class: 'pop-sub' }, ROL_LABEL[inf.rol] + (act ? ' · sesión activa' : '')))),
        h('div', { class: 'ses-prev-sec' }, h('div', { class: 'ses-prev-tit' }, '📋 Pendiente', h('span', { class: 'ses-prev-n' }, p.n)),
          p.n ? h('ul', null, p.items.slice(0, MAX).map(function (i) { return h('li', null, i); }), p.n > MAX ? h('li', { class: 'muted' }, 'y ' + (p.n - MAX) + ' más…') : null)
            : h('p', { class: 'muted small' }, 'Nada pendiente.')),
        h('div', { class: 'ses-prev-sec' }, h('div', { class: 'ses-prev-tit' }, '💬 WhatsApp sin leer', h('span', { class: 'ses-prev-n wa' }, p.wa)),
          p.wa ? p.waMsgs.slice(-3).reverse().map(function (m) { return h('div', { class: 'ses-prev-wa' }, h('span', { class: 'muted small' }, m.tipo + ' · ' + App.ui.fecha(m.fechaEnvio)), h('div', null, m.mensaje)); })
            : h('p', { class: 'muted small' }, 'Ningún mensaje nuevo.')),
        h('div', { class: 'ses-prev-acc' },
          act ? (p.wa ? App.ui.btn('💬 Abrir Mi WhatsApp', function () { ocultarPreview(); abrirWhatsApp('mio'); }, 'btn-pri btn-sm') : null)
            : App.ui.btn('Ir a esta sesión →', function () { ocultarPreview(); abrirSesion(x.tipo, x.id); }, 'btn-pri btn-sm')));
      doc.body.appendChild(el);
      previewEl = el;
      var r = tabEl.getBoundingClientRect(), w = el.offsetWidth;
      el.style.top = (r.bottom + 6) + 'px';
      el.style.left = Math.max(8, Math.min(r.left, root.innerWidth - w - 8)) + 'px';
    }, 250);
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
      h('div', { class: 'pop-title' }, 'API de WhatsApp'),
      (function () {
        var pend = s.notificaciones.filter(function (n) { return n.estado === 'pendiente de reenvío'; }).length;
        return h('button', { type: 'button', role: 'menuitem', class: 'pop-item', onclick: function () { cerrar(); abrirWhatsApp('registro'); } },
          h('span', { class: 'pop-ico', 'aria-hidden': 'true' }, '📋'),
          h('span', null, 'Registro de envíos', h('span', { class: 'pop-sub' }, s.notificaciones.length + ' mensajes enviados a todos los usuarios' + (pend ? ' · ' + pend + ' pendiente(s) de reenvío' : ''))));
      })(),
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
          App.store.reset(); previo = null; App.ui.toast('Datos de la demo restaurados.'); var r = rolActual(); go(r ? HOME[r] : 'login');
        }, 'Reiniciar', true);
      } }, h('span', { class: 'pop-ico', 'aria-hidden': 'true' }, '↺'), h('span', null, 'Reiniciar datos de ejemplo')),
      h('button', { type: 'button', role: 'menuitem', class: 'pop-item', onclick: function () { cerrar(); s.ui.demoBar = false; App.store.save(); render(); } },
        h('span', { class: 'pop-ico', 'aria-hidden': 'true' }, '▴'), h('span', null, 'Ocultar esta barra', h('span', { class: 'pop-sub' }, 'para presentar la app sin herramientas de demo')))
    ];
  }

  function demoBar() {
    var h = App.ui.h, s = App.store.state, activa = clave(s.sesion);
    var pendWa = s.notificaciones.filter(function (n) { return n.estado === 'pendiente de reenvío'; }).length;
    var simOn = [s.sim.apiCaida ? 'API caída' : null, s.sim.obradorOffline ? 'Obrador offline' : null].filter(Boolean);
    var lista = sesiones().map(function (x) { return { x: x, inf: infoSesion(x), p: pendientes(x) }; });
    var nuevas = detectarNovedades(lista, activa);
    var tabs = lista.map(function (o) {
      var x = o.x, inf = o.inf, p = o.p, k = clave(x), act = k === activa;
      var resumen = ROL_LABEL[inf.rol] + ' · ' + inf.nombre + ' — ' + p.txt + (p.wa ? ', ' + p.wa + ' WhatsApp sin leer' : '');
      var tab = h('div', { class: 'ses-tab' + (act ? ' activa' : '') + ((destello[k] || 0) > Date.now() ? ' novedad' : '') },
        h('button', { type: 'button', role: 'tab', class: 'ses-btn', 'aria-selected': String(act), 'aria-label': resumen,
          onclick: function () { ocultarPreview(); if (act) { if (p.wa) abrirWhatsApp('mio'); } else abrirSesion(x.tipo, x.id); },
          onfocus: function () { mostrarPreview(tab, x, act); }, onblur: programarOcultar,
          onkeydown: function (e) { if (e.key === 'Escape') ocultarPreview(); } },
          h('span', { class: 'ses-ico', 'aria-hidden': 'true' }, ICONO[inf.rol]),
          h('span', { class: 'ses-txt' }, h('span', { class: 'ses-nombre' }, x.tipo === 'cliente' ? inf.nombre.split(' ').slice(0, 2).join(' ') : inf.nombre), h('span', { class: 'ses-rol' }, CORTO[inf.rol])),
          p.n ? h('span', { class: 'ses-badge tareas', 'aria-hidden': 'true' }, '📋 ' + p.n) : null,
          p.wa ? h('span', { class: 'ses-badge wa', 'aria-hidden': 'true' }, '💬 ' + p.wa) : null),
        h('button', { type: 'button', class: 'ses-x', 'aria-label': 'Cerrar sesión de ' + inf.nombre, title: 'Cerrar sesión', onclick: function () { ocultarPreview(); cerrarSesion(x); } }, '×'));
      tab.addEventListener('mouseenter', function () { mostrarPreview(tab, x, act); });
      tab.addEventListener('mouseleave', programarOcultar);
      return tab;
    });
    if (nuevas.length) setTimeout(function () { mostrarAvisos(nuevas); }, 0);
    var nueva = !s.sesion ? h('div', { class: 'ses-tab activa' }, h('span', { class: 'ses-btn', role: 'tab', 'aria-selected': 'true' },
      h('span', { class: 'ses-ico', 'aria-hidden': 'true' }, '🔑'), h('span', { class: 'ses-txt' }, h('span', { class: 'ses-nombre' }, 'Nueva sesión'), h('span', { class: 'ses-rol' }, 'sin iniciar')))) : null;
    return h('div', { class: 'demo-bar', role: 'toolbar', 'aria-label': 'Sesiones abiertas (modo demostración)' },
      h('span', { class: 'demo-tag', title: 'Herramientas de demostración' }, 'DEMO'),
      h('div', { class: 'ses-tabs', role: 'tablist', 'aria-label': 'Sesiones abiertas' }, tabs, nueva),
      desplegable([h('span', { 'aria-hidden': 'true' }, '+'), h('span', { class: 'demo-btn-txt' }, ' Abrir sesión')], { class: 'ses-mas', title: 'Abrir otra sesión' }, menuAbrirSesion),
      h('span', { class: 'demo-spacer' }),
      h('button', { type: 'button', class: 'demo-btn', title: 'Empezar el día en limpio: sin pedidos, rutas, WhatsApp ni producción', onclick: function () {
        App.ui.confirm('Se borrarán todos los pedidos, rutas, mensajes de WhatsApp y la producción del día, como si la panadería acabara de abrir. Se conservan el catálogo, el stock, los clientes, los empleados y las sesiones abiertas.', function () {
          App.store.limpiarDia(); previo = null;
          doc.querySelectorAll('#ses-avisos > *, .wa-toast').forEach(function (e) { e.remove(); });
          App.ui.toast('Día nuevo: panadería abierta y sin pedidos.');
          var r = rolActual(); go(r ? HOME[r] : 'login');
        }, 'Empezar día nuevo', true);
      } }, '🧹', h('span', { class: 'demo-btn-txt' }, ' Día nuevo')),
      desplegable(['⚙', h('span', { class: 'demo-btn-txt' }, ' Simulación'), simOn.length ? h('span', { class: 'pill pill-rojo' }, simOn.join(' · ')) : null,
          pendWa ? h('span', { class: 'pill pill-warn', title: pendWa + ' WhatsApp pendientes de reenvío' }, '⟳ ' + pendWa) : null],
        { class: 'demo-btn', title: 'Simular fallos, reiniciar datos u ocultar la barra' }, menuSimulacion, true));
  }

  /* ───── Panel WhatsApp simulado ─────
     «Mi WhatsApp»: la bandeja de la sesión activa (lo que le llega a esa persona).
     «Registro de la API»: todos los mensajes enviados, con su estado y reenvío. */
  function abrirWhatsApp(vista) {
    var h = App.ui.h, s = App.store.state, N = App.GestorNotificaciones;
    var ses = s.sesion && infoSesion(s.sesion) ? s.sesion : null;
    vista = vista === 'registro' || !ses ? 'registro' : 'mio';
    var noLeidas = ses ? N.noLeidas(ses).map(function (n) { return n.id; }) : [];
    var cerrarPanel;
    var filtro = { q: '' };

    function burbuja(n, entrante) {
      return h('div', { class: 'wa-msg' + (entrante ? ' entrante' : '') + (n.estado !== 'enviada' ? ' wa-pend' : '') + (noLeidas.indexOf(n.id) >= 0 ? ' nuevo' : '') },
        h('div', { class: 'wa-meta' }, entrante ? null : [h('strong', null, n.destinatario), ' · ', n.telefonoDestino, ' · '], h('span', { class: 'wa-tipo' }, n.tipo),
          noLeidas.indexOf(n.id) >= 0 ? h('span', { class: 'wa-nuevo' }, 'nuevo') : null),
        h('div', { class: 'wa-text' }, n.mensaje),
        h('div', { class: 'wa-foot' }, App.ui.fecha(n.fechaEnvio), ' ', n.estado === 'enviada' ? h('span', { class: 'wa-check', title: 'Enviada' }, '✓✓') : App.ui.badge(n.estado)));
    }
    var cuerpo;
    if (vista === 'mio') {
      var inf = infoSesion(ses), bandeja = N.bandeja(ses);
      cuerpo = h('div', { class: 'wa-list wa-chat' },
        h('div', { class: 'wa-chat-info' }, '🔒 Mensajes de «Panadería H.Nos Calvo» recibidos en el WhatsApp de ' + (inf.rol === 'Gerente' ? inf.nombre + ' (grupo Gerencia)' : inf.nombre) + '.'),
        bandeja.length ? bandeja.map(function (n) { return burbuja(n, true); }) : h('p', { class: 'muted wa-vacio' }, 'Todavía no ha recibido ningún mensaje.'));
      N.marcarLeidas(ses);
    } else {
      var lista = function () {
        var ns = s.notificaciones.slice().reverse().filter(function (n) { return !filtro.q || n.destinatario === filtro.q; });
        return ns.length ? ns.map(function (n) { return burbuja(n, false); }) : [h('p', { class: 'muted' }, 'No hay mensajes.')];
      };
      var dests = [];
      s.notificaciones.forEach(function (n) { if (dests.indexOf(n.destinatario) < 0) dests.push(n.destinatario); });
      var pend = s.notificaciones.filter(function (n) { return n.estado !== 'enviada'; }).length;
      var cont = h('div', { class: 'wa-list' }, lista());
      cuerpo = h('div', { class: 'wa-registro' },
        h('div', { class: 'wa-tools' },
          h('select', { 'aria-label': 'Filtrar por destinatario', onchange: function (e) { filtro.q = e.target.value; cont.innerHTML = ''; lista().forEach(function (x) { cont.appendChild(x); }); } },
            h('option', { value: '' }, 'Todos los destinatarios'), dests.map(function (d) { return h('option', { value: d }, d); })),
          pend ? App.ui.btn('⟳ Reenviar pendientes (' + pend + ')', function () {
            var n = N.reenviarPendientes();
            App.ui.toast(n ? n + ' notificación(es) reenviadas.' : 'La API sigue sin responder: no se ha podido reenviar.', n ? 'ok' : 'error');
            cerrarPanel(); render(); abrirWhatsApp('registro');
          }, 'btn-sm btn-pri') : null),
        cont);
      s.ui.waVistas = s.notificaciones.reduce(function (m, n) { return Math.max(m, n.id); }, 0);
      App.store.save();
    }
    var infoMio = vista === 'mio' ? infoSesion(ses) : null;
    var titulo = infoMio ? 'WhatsApp de ' + infoMio.nombre : 'Registro de la API de WhatsApp';
    var subtitulo = infoMio ? (infoMio.rol === 'Gerente' ? 'Grupo «Gerencia» · ' : '') + (infoMio.ent.telefono || '') : 'Todos los mensajes enviados (simulado)';
    var panel = h('aside', { class: 'wa-panel', role: 'dialog', 'aria-label': 'WhatsApp' },
      h('div', { class: 'wa-head' },
        h('div', null, h('strong', null, (infoMio ? '💬 ' : '📋 ') + titulo), h('div', { class: 'small' }, subtitulo + (infoMio ? '' : ' · ' + (s.sim.apiCaida ? '🔴 API sin conexión' : '🟢 API conectada')))),
        App.ui.btn('✕', function () { cerrarPanel(); }, 'btn-icon', { 'aria-label': 'Cerrar' })),
      cuerpo);
    var ov = h('div', { class: 'wa-overlay', onmousedown: function (e) { if (e.target === ov) cerrarPanel(); } }, panel);
    cerrarPanel = function () { ov.remove(); };
    doc.body.appendChild(ov);
    if (vista === 'mio') { var l = panel.querySelector('.wa-chat'); l.scrollTop = l.scrollHeight; }
    render();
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

  /** Aviso del gerente: pedidos a domicilio listos y sin ruta → lleva a «Planificar ruta» (CU-24). */
  function avisoReparto() {
    var h = App.ui.h, ps = App.GestorReparto.pedidosPlanificables();
    if (!ps.length) return null;
    var n = ps.length, titulo = n + (n === 1 ? ' pedido listo' : ' pedidos listos') + ' para organizar el reparto';
    var cli = function (p) { var c = App.store.byId('clientes', p.idCliente); return c ? c.nombre : ''; };
    var det = ps.slice(0, 3).map(function (p) { return p.codigo + ' · ' + cli(p); }).join('  ·  ') + (n > 3 ? '  y ' + (n - 3) + ' más' : '');
    return h('button', { type: 'button', class: 'seg-aviso', onclick: function () { go('rutas'); }, 'aria-label': titulo + '. Ver más' },
      h('span', { class: 'seg-aviso-ico', 'aria-hidden': 'true' }, '🚚', h('span', { class: 'seg-aviso-latido' })),
      h('span', { class: 'seg-aviso-cuerpo' },
        h('strong', { class: 'seg-aviso-tit' }, titulo),
        h('span', { class: 'seg-aviso-det' }, det)),
      h('span', { class: 'seg-aviso-ir' }, 'Ver más →'));
  }

  /** Aviso del repartidor: libre o cuántos pedidos le quedan para finalizar el reparto → lleva a «Mi ruta». */
  function avisoRepartidor(enMiRuta) {
    var h = App.ui.h, u = App.GestorUsuarios.actual();
    if (!u) return null;
    var r = App.GestorReparto.consultarRutaAsignada(u.id), tono = '', ico = '🚚', titulo, det;
    if (!r) {
      tono = ' seg-aviso-ok'; ico = '✅'; titulo = 'Actualmente estás libre';
      det = 'Sin ruta asignada · ' + (u.disponible ? 'marcado como disponible' : 'marcado como no disponible');
    } else {
      var pend = r.puntos.filter(function (x) { return x.estado === 'pendiente'; });
      var sig = pend[0] && App.store.byId('pedidos', pend[0].idPedido), c = sig && App.store.byId('clientes', sig.idCliente);
      if (!pend.length) { tono = ' seg-aviso-ok'; ico = '🏁'; titulo = 'Todas las entregas resueltas'; det = 'Finaliza la ruta #' + r.id + ' para quedar libre'; }
      else {
        titulo = pend.length + (pend.length === 1 ? ' pedido a entregar' : ' pedidos a entregar') + ' para finalizar el reparto';
        det = 'Ruta #' + r.id + ' · ' + r.zona + ' · ' + (r.estado === 'planificada' ? 'pendiente de iniciar (salida ' + r.horaSalida + ')'
          : 'próxima parada: ' + pend[0].horaEstimada + ' · ' + (c ? c.nombre : sig ? sig.codigo : ''));
      }
    }
    var cuerpo = [h('span', { class: 'seg-aviso-ico', 'aria-hidden': 'true' }, ico, r ? h('span', { class: 'seg-aviso-latido' }) : null),
      h('span', { class: 'seg-aviso-cuerpo' }, h('strong', { class: 'seg-aviso-tit' }, titulo), h('span', { class: 'seg-aviso-det' }, det))];
    if (enMiRuta) return h('div', { class: 'seg-aviso seg-aviso-fijo' + tono, role: 'status' }, cuerpo);
    return h('button', { type: 'button', class: 'seg-aviso' + tono, onclick: function () { go('mi-ruta'); }, 'aria-label': titulo + '. Ver más' },
      cuerpo, h('span', { class: 'seg-aviso-ir' }, 'Ver más →'));
  }

  function render() {
    var h = App.ui.h, s = App.store.state;
    var app = doc.getElementById('app');
    var cur = actual(), rol = rolActual();
    if (s.sesion && !rol) { s.sesion = null; App.store.save(); }
    if (s.sesion) {
      registrarSesion(s.sesion);
    }
    var path = cur.path;
    if (!path) path = rol ? HOME[rol] : 'login';
    if (!rol && !(rutas[path] && rutas[path].publica)) path = 'login';
    if (rol && rutas[path] && rutas[path].publica && rutas[path].soloAnonimo) path = HOME[rol];

    ocultarPreview();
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

    var sinLeer = App.GestorNotificaciones.noLeidas(s.sesion).length;
    var cuenta = h('div', { class: 'user-box' },
      h('button', { type: 'button', class: 'btn btn-sec btn-sm mi-wa' + (sinLeer ? ' con-nuevos' : ''), onclick: function () { abrirWhatsApp('mio'); },
        title: 'Mensajes recibidos en el WhatsApp de ' + nombreActual(), 'aria-label': 'Mi WhatsApp' + (sinLeer ? ', ' + sinLeer + ' sin leer' : '') },
        '💬', h('span', { class: 'mi-wa-txt' }, ' Mi WhatsApp'), sinLeer ? h('span', { class: 'pill' }, sinLeer) : null),
      h('div', { class: 'user-info' }, h('strong', null, nombreActual()), h('span', { class: 'user-rol' }, ROL_LABEL[rol])),
      App.ui.btn('Cerrar sesión', function () { cerrarSesion(s.sesion); }, 'btn-sec btn-sm'));
    app.appendChild(h('header', { class: 'topbar' },
      h('button', { type: 'button', class: 'btn-icon menu-toggle', 'aria-label': 'Abrir menú', onclick: function () { doc.body.classList.toggle('menu-abierto'); } }, '☰'),
      h('a', { href: '#/' + HOME[rol], class: 'brand' }, h('span', { class: 'brand-logo', 'aria-hidden': 'true' }, '🥖'), h('span', null, h('strong', null, 'H.Nos Calvo'), h('small', null, rol === 'Cliente' ? 'Tienda online' : 'Gestión interna'))),
      h('span', { class: 'spacer' }), cuenta));
    app.appendChild(h('div', { class: 'layout' }, menu(rol, path), h('main', { class: 'main', id: 'main' }, rol === 'Gerente' && path !== 'rutas' ? avisoReparto() : rol === 'Repartidor' ? avisoRepartidor(path === 'mi-ruta') : null, contenido)));
    doc.body.classList.remove('menu-abierto');
    doc.title = (r ? r.titulo + ' · ' : '') + 'H.Nos Calvo';
  }

  App.router = { register: register, go: go, render: render, rolActual: rolActual, HOME: HOME, ROL_LABEL: ROL_LABEL, rutas: rutas, orden: orden, cambiarActor: cambiarActor, abrirSesion: abrirSesion, cerrarSesion: cerrarSesion, abrirWhatsApp: abrirWhatsApp };
})(window);
