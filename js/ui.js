/* UI: componentes homogéneos (formularios, tablas, badges, modales, toasts). */
(function (root) {
  'use strict';
  var App = root.App = root.App || {};
  var doc = root.document;

  function h(tag, attrs) {
    var el = doc.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(c.nodeType ? c : doc.createTextNode(String(c)));
  }

  var COLOR = {
    'Pendiente': 'gris', 'Creado': 'gris', 'planificada': 'gris', 'pendiente': 'gris',
    'En preparación': 'azul', 'En reparto': 'azul', 'en curso': 'azul',
    'Listo': 'ambar', 'Stock bajo': 'ambar', 'Pendiente de reprogramar': 'ambar', 'pendiente de reenvío': 'ambar', 'no entregado': 'ambar',
    'Entregado': 'verde', 'Disponible': 'verde', 'enviada': 'verde', 'finalizada': 'verde', 'entregado': 'verde', 'Activo': 'verde', 'Sí': 'verde',
    'Cancelado': 'rojo', 'Agotado': 'rojo', 'Inactivo': 'rojo', 'No': 'rojo'
  };
  function badge(estado, color) { return h('span', { class: 'badge badge-' + (color || COLOR[estado] || 'gris') }, estado); }
  function cu() { return Array.prototype.slice.call(arguments).map(function (c) { return h('span', { class: 'cu-chip', title: 'Caso de uso ' + c }, 'CU-' + c); }); }

  function money(n) { return App.ui_money(n || 0); }
  function fecha(s) {
    if (!s) return '—';
    var d = s.slice(0, 10).split('-'), t = s.length > 10 ? ' ' + s.slice(11, 16) : '';
    return d[2] + '/' + d[1] + '/' + d[0] + t;
  }
  function num(n, dec) { return Number(n).toLocaleString('es-ES', { maximumFractionDigits: dec == null ? 2 : dec }); }

  function btn(label, onclick, cls, attrs) {
    return h('button', Object.assign({ type: 'button', class: 'btn ' + (cls || ''), onclick: onclick }, attrs || {}), label);
  }

  /* ───── Toast / modal / confirm ───── */
  function toast(msg, tipo) {
    var cont = doc.getElementById('toasts');
    var t = h('div', { class: 'toast toast-' + (tipo || 'ok'), role: 'status' }, msg);
    cont.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 3600);
    setTimeout(function () { t.remove(); }, 4100);
  }
  function modal(titulo, contenido, opts) {
    opts = opts || {};
    var cerrar = function () { ov.remove(); doc.removeEventListener('keydown', esc); };
    var esc = function (e) { if (e.key === 'Escape') cerrar(); };
    var box = h('div', { class: 'modal ' + (opts.ancho ? 'modal-ancho' : ''), role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'modal-head' }, h('h3', null, titulo), btn('✕', cerrar, 'btn-icon', { 'aria-label': 'Cerrar' })),
      h('div', { class: 'modal-body' }, typeof contenido === 'function' ? contenido(cerrar) : contenido));
    var ov = h('div', { class: 'overlay', onmousedown: function (e) { if (e.target === ov) cerrar(); } }, box);
    doc.body.appendChild(ov);
    doc.addEventListener('keydown', esc);
    var f = box.querySelector('input, select, textarea'); if (f) setTimeout(function () { f.focus(); }, 30);
    return cerrar;
  }
  function confirmar(msg, onOk, okLabel, peligro) {
    modal('Confirmar', function (cerrar) {
      return h('div', null, h('p', null, msg), h('div', { class: 'form-actions' },
        btn('Cancelar', cerrar, 'btn-sec'),
        btn(okLabel || 'Confirmar', function () { cerrar(); onOk(); }, peligro ? 'btn-peligro' : 'btn-pri')));
    });
  }

  /** Ejecuta una operación de negocio: errores → toast (+ campos del form); éxito → toast y re-render. */
  function run(fn, okMsg, formApi) {
    try {
      var r = fn();
      if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg, 'ok');
      App.router.render();
      return r;
    } catch (e) {
      if (e && e.name === 'ErrorNegocio') {
        if (formApi) formApi.setErrors(e.campos || {}, e.message);
        toast(e.message, 'error');
      } else { toast('Error inesperado: ' + (e && e.message), 'error'); if (root.console) console.error(e); }
      return undefined;
    }
  }

  /* ───── Formulario homogéneo ─────
     def: { fields:[{name,label,type,options,required,value,hint,full,attrs,step,min,placeholder}], submitLabel, onSubmit(values, api), onCancel, cancelLabel } */
  function form(def) {
    var inputs = {};
    var errBox = h('div', { class: 'form-error', role: 'alert', hidden: true });
    var grid = h('div', { class: 'form-grid' });
    (def.fields || []).forEach(function (f) {
      if (f.type === 'section') { grid.appendChild(h('h4', { class: 'form-section full' }, f.label)); return; }
      if (f.type === 'custom') { grid.appendChild(h('div', { class: 'field ' + (f.full ? 'full' : ''), 'data-field': f.name }, f.label ? h('label', null, f.label) : null, f.node, h('div', { class: 'field-err' }))); return; }
      var id = 'f-' + f.name + '-' + Math.random().toString(36).slice(2, 6);
      var inp;
      if (f.type === 'select') {
        inp = h('select', { id: id, name: f.name },
          f.placeholder ? h('option', { value: '' }, f.placeholder) : null,
          (f.options || []).map(function (o) {
            var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
            return h('option', { value: v, selected: String(f.value) === String(v) }, l);
          }));
      } else if (f.type === 'textarea') {
        inp = h('textarea', { id: id, name: f.name, rows: f.rows || 3, placeholder: f.placeholder || '' });
        inp.value = f.value == null ? '' : f.value;
      } else if (f.type === 'checkbox') {
        inp = h('input', { id: id, name: f.name, type: 'checkbox', checked: !!f.value });
      } else {
        inp = h('input', Object.assign({ id: id, name: f.name, type: f.type || 'text', placeholder: f.placeholder || '', step: f.step, min: f.min, max: f.max, inputmode: f.inputmode, autocomplete: f.autocomplete || 'off' }, f.attrs || {}));
        inp.value = f.value == null ? '' : f.value;
      }
      if (f.onchange) inp.addEventListener('change', function () { f.onchange(inp.type === 'checkbox' ? inp.checked : inp.value, api); });
      inputs[f.name] = inp;
      var lab = h('label', { for: id }, f.label, f.required ? h('span', { class: 'req', 'aria-hidden': 'true' }, ' *') : null);
      var wrap = f.type === 'checkbox'
        ? h('div', { class: 'field field-check ' + (f.full ? 'full' : ''), 'data-field': f.name }, h('label', { class: 'check', for: id }, inp, ' ', f.label), h('div', { class: 'field-err' }))
        : h('div', { class: 'field ' + (f.full ? 'full' : ''), 'data-field': f.name }, lab, inp, f.hint ? h('div', { class: 'hint' }, f.hint) : null, h('div', { class: 'field-err' }));
      grid.appendChild(wrap);
    });
    var api = {
      values: function () {
        var v = {};
        Object.keys(inputs).forEach(function (k) { var i = inputs[k]; v[k] = i.type === 'checkbox' ? i.checked : i.value; });
        return v;
      },
      input: function (n) { return inputs[n]; },
      setErrors: function (campos, msg) {
        el.querySelectorAll('.field').forEach(function (w) { w.classList.remove('has-err'); w.querySelector('.field-err').textContent = ''; });
        var first = null;
        Object.keys(campos || {}).forEach(function (k) {
          var w = el.querySelector('[data-field="' + k + '"]');
          if (w) { w.classList.add('has-err'); w.querySelector('.field-err').textContent = campos[k]; first = first || w; }
        });
        errBox.hidden = !msg; errBox.textContent = msg || '';
        if (first) { var i = first.querySelector('input,select,textarea'); if (i) i.focus(); }
      },
      clear: function () { api.setErrors({}, ''); }
    };
    var req = (def.fields || []).filter(function (f) { return f.required; }).map(function (f) { return f.name; });
    var el = h('form', { class: 'form', novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      var v = api.values(), c = {};
      req.forEach(function (n) { if (inputs[n] && inputs[n].type !== 'checkbox' && !String(v[n]).trim()) c[n] = 'Campo obligatorio.'; });
      if (Object.keys(c).length) { api.setErrors(c, 'Completa los campos obligatorios.'); return; }
      api.clear();
      def.onSubmit(v, api);
    } },
      errBox, grid,
      def.extra || null,
      def.onSubmit ? h('div', { class: 'form-actions' },
        def.onCancel ? btn(def.cancelLabel || 'Cancelar', def.onCancel, 'btn-sec') : null,
        h('button', { type: 'submit', class: 'btn btn-pri' }, def.submitLabel || 'Confirmar')) : null);
    el.api = api;
    return el;
  }

  /* ───── Tabla/listado homogéneo ─────
     def: { columns:[{label, key|render(row), cls}], rows, empty, search(row)->string, filters:[{label, options:[[v,l]], fn(row,v)}], actions(row)->[nodes], onRow(row), id } */
  var filtrosGuardados = {};
  function table(def) {
    var key = def.id || (def.columns || []).map(function (c) { return c.label; }).join('|');
    var st = filtrosGuardados[key] = filtrosGuardados[key] || { q: '', f: {} };
    var body = h('tbody');
    var count = h('span', { class: 'muted small' });
    function pinta() {
      body.innerHTML = '';
      var q = st.q.toLowerCase();
      var rows = def.rows.filter(function (r) {
        if (q && def.search && def.search(r).toLowerCase().indexOf(q) < 0) return false;
        return (def.filters || []).every(function (f, i) { var v = st.f[i]; return !v || f.fn(r, v); });
      });
      count.textContent = rows.length + ' de ' + def.rows.length;
      if (!rows.length) body.appendChild(h('tr', null, h('td', { colspan: def.columns.length + (def.actions ? 1 : 0), class: 'empty' }, def.empty || 'No hay registros.')));
      rows.forEach(function (r) {
        var tr = h('tr', { class: def.onRow ? 'clickable' : '', onclick: def.onRow ? function (e) { if (!e.target.closest('button,a,input,select')) def.onRow(r); } : null },
          def.columns.map(function (c) { return h('td', { class: c.cls || '', 'data-label': c.label }, c.render ? c.render(r) : r[c.key]); }),
          def.actions ? h('td', { class: 'acciones' }, h('div', { class: 'acciones-in' }, def.actions(r))) : null);
        body.appendChild(tr);
      });
    }
    var tools = (def.search || def.filters) ? h('div', { class: 'table-tools' },
      def.search ? h('input', { type: 'search', class: 'search', placeholder: def.searchPlaceholder || 'Buscar…', value: st.q, oninput: function (e) { st.q = e.target.value; pinta(); }, 'aria-label': 'Buscar' }) : null,
      (def.filters || []).map(function (f, i) {
        return h('select', { 'aria-label': f.label, onchange: function (e) { st.f[i] = e.target.value; pinta(); } },
          h('option', { value: '' }, f.label + ': todos'),
          f.options.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return h('option', { value: v, selected: st.f[i] === String(v) }, l); }));
      }), count) : null;
    var t = h('div', { class: 'table-wrap' }, tools,
      h('div', { class: 'table-scroll' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, def.columns.map(function (c) { return h('th', { class: c.cls || '' }, c.label); }), def.actions ? h('th', { class: 'acciones' }, 'Acciones') : null)),
        body)));
    pinta();
    return t;
  }

  function page(titulo, cus, acciones) {
    var contenido = Array.prototype.slice.call(arguments, 3);
    return h('section', { class: 'page' },
      h('div', { class: 'page-head' },
        h('div', null, h('h1', null, titulo), cus && cus.length ? h('div', { class: 'cu-list' }, cu.apply(null, cus)) : null),
        acciones ? h('div', { class: 'page-actions' }, acciones) : null),
      contenido);
  }
  function card(titulo) {
    var c = Array.prototype.slice.call(arguments, 1);
    return h('div', { class: 'card' }, titulo ? h('h2', { class: 'card-title' }, titulo) : null, c);
  }
  function kpi(label, valor, nota, color, onclick) {
    return h(onclick ? 'button' : 'div', { class: 'kpi kpi-' + (color || 'gris'), onclick: onclick, type: onclick ? 'button' : null },
      h('div', { class: 'kpi-val' }, valor), h('div', { class: 'kpi-label' }, label), nota ? h('div', { class: 'kpi-nota' }, nota) : null);
  }
  function dl(pares) {
    return h('dl', { class: 'dl' }, pares.filter(Boolean).map(function (p) { return [h('dt', null, p[0]), h('dd', null, p[1] == null || p[1] === '' ? '—' : p[1])]; }));
  }
  function aviso(texto, tipo) { return h('div', { class: 'aviso aviso-' + (tipo || 'info') }, texto); }

  App.ui = { h: h, badge: badge, cu: cu, money: money, fecha: fecha, num: num, btn: btn, toast: toast, modal: modal, confirm: confirmar,
    run: run, form: form, table: table, page: page, card: card, kpi: kpi, dl: dl, aviso: aviso };
})(window);
