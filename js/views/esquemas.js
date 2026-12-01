/* Esquemas animados: flujo de un pedido y compra de stock (para entender la estructura del sistema). */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router;
  var SVGNS = 'http://www.w3.org/2000/svg';

  /* ───────────── Datos de los esquemas ───────────── */
  var CARRILES = {
    cliente: ['🛒', 'Cliente'], sistema: ['⚙️', 'Sistema'], whatsapp: ['💬', 'WhatsApp'], mostrador: ['🧾', 'Mostrador'],
    obrador: ['🥖', 'Obrador'], gerente: ['📊', 'Gerente'], repartidor: ['🚚', 'Repartidor'], proveedor: ['🚛', 'Proveedor'], stock: ['📦', 'LineaStock']
  };

  var PEDIDO = {
    titulo: 'Flujo de un pedido', ficha: '📦', carriles: ['cliente', 'whatsapp', 'mostrador', 'obrador', 'gerente', 'repartidor'],
    estados: ['Pendiente', 'En preparación', 'Listo', 'En reparto', 'Pendiente de reprogramar', 'Entregado'],
    pasos: {
      pedir: { c: 'cliente', t: 'Hace el pedido', cu: '10', m: 'GestorPedidos.realizarPedidoOnline()', e: 'Pendiente', ver: ['Cliente', 'tienda'],
        d: 'El cliente elige productos, modalidad y fecha. El sistema comprueba la disponibilidad, valida los datos y genera el código PED-0001.' },
      confirmar: { c: 'whatsapp', t: 'Confirmación\ny aviso', cu: '10', m: 'GestorNotificaciones.enviarConfirmacionPedido()', e: 'Pendiente',
        d: 'La API envía la confirmación al cliente y avisa a la gerencia del pedido nuevo. Si la API no responde, el pedido se guarda igual y el aviso queda pendiente de reenvío.',
        wa: [['Cliente', '✅ Tu pedido PED-0001 ha sido confirmado (7,45 €).'], ['Gerencia', '🆕 Nuevo pedido PED-0001 (web) de María López.']] },
      preparar: { c: 'mostrador', t: 'Inicia la\npreparación', cu: '15', m: 'GestorPedidos.iniciarPreparacion() [hay stock]', e: 'En preparación', ver: ['PersonalMostrador', 'preparacion'],
        d: 'El mostrador revisa el pedido e inicia la preparación. Solo es posible si hay stock disponible (descontando lo reservado por otros pedidos).' },
      elaborar: { c: 'obrador', t: 'Calcula la masa\ny elabora', cu: '28', m: 'GestorProduccion.calcularMasa()', e: 'En preparación', ver: ['OperarioObrador', 'obrador/calculadora'],
        d: 'El obrador calcula los gramos de cada ingrediente según temperatura y humedad, incluso sin conexión, y elabora los productos.' },
      listo: { c: 'obrador', t: 'Marca el pedido\nlisto', cu: '15', m: 'GestorPedidos.marcarListo() / actualizar stock', e: 'Listo', ver: ['OperarioObrador', 'preparacion'],
        d: 'Al marcar el pedido como listo se descuenta el stock de los productos (diagrama de estados de Pedido).' },
      avisoRecogida: { c: 'whatsapp', t: 'Aviso: listo\npara recoger', cu: '15', m: 'GestorNotificaciones.notificarListoRecogida()', e: 'Listo',
        d: 'Como es para recoger en tienda, el cliente recibe el aviso de que ya puede pasar.', wa: [['Cliente', '🥖 Tu pedido PED-0001 ya está listo para recoger en tienda.']] },
      entregaTienda: { c: 'mostrador', t: 'Entrega en\ntienda y cobra', cu: '15', m: 'GestorPedidos.entregarEnTienda()', e: 'Entregado', ver: ['PersonalMostrador', 'preparacion'],
        d: 'El mostrador entrega el pedido y registra el cobro. El cliente y la gerencia reciben el aviso.', wa: [['Gerencia', '🏪 PED-0001 recogido en tienda por María López (Efectivo).']] },
      ruta: { c: 'gerente', t: 'Planifica\nla ruta', cu: '24', m: 'GestorReparto.planificarRuta()', e: 'Listo', ver: ['Gerente', 'rutas'],
        d: 'El gerente agrupa los pedidos listos para domicilio, ordena las paradas y asigna un repartidor disponible. La ruta queda «planificada».' },
      iniciar: { c: 'repartidor', t: 'Inicia\nla ruta', cu: '25', m: 'GestorReparto.iniciarRuta()', e: 'En reparto', ver: ['Repartidor', 'mi-ruta'],
        d: 'El repartidor inicia su ruta: los pedidos pasan a «En reparto», cada cliente recibe el aviso y el repartidor queda no disponible.',
        wa: [['Cliente', '🚚 Tu pedido PED-0001 ha salido en reparto.']] },
      entregar: { c: 'repartidor', t: 'Confirma\nla entrega', cu: '26', m: 'GestorReparto.marcarPedidoEntregado()', e: 'Entregado', ver: ['Repartidor', 'mi-ruta'],
        d: 'En cada parada confirma la entrega y el cobro. PuntoReparto y Pedido pasan a «Entregado».' },
      avisoEntrega: { c: 'whatsapp', t: 'Aviso de\nentrega', cu: '26', m: 'GestorNotificaciones.notificarEntrega()', e: 'Entregado',
        d: 'Secuencia «Notificar al cliente»: se genera el mensaje, se comprueba la conexión con la API y se envía.',
        wa: [['Cliente', '✅ Tu pedido PED-0001 ha sido entregado.'], ['Gerencia', '✅ PED-0001 entregado por José Francisco (Efectivo).']] },
      finalizar: { c: 'repartidor', t: 'Finaliza la\nruta', cu: '27', m: 'GestorReparto.finalizarRuta()', e: 'Entregado', ver: ['Repartidor', 'mi-ruta'],
        d: 'Con todas las paradas resueltas finaliza la ruta y vuelve a estar disponible. La gerencia recibe el resumen.',
        wa: [['Gerencia', '🏁 Ruta #2 finalizada por José Francisco: 1/1 entregados.']] },
      ausente: { c: 'repartidor', t: 'Cliente\nausente', cu: '26', m: 'GestorReparto.registrarClienteAusente()', e: 'Pendiente de reprogramar', ver: ['Repartidor', 'mi-ruta'],
        d: 'No hay nadie en casa: la parada queda «no entregado» y el pedido pasa a «Pendiente de reprogramar».' },
      avisoAusente: { c: 'whatsapp', t: 'Aviso de\nausencia', cu: '26', m: 'GestorNotificaciones.notificarAusencia()', e: 'Pendiente de reprogramar',
        d: 'El cliente y la gerencia reciben el aviso de que no se pudo entregar.',
        wa: [['Cliente', 'Hemos intentado entregar tu pedido PED-0001 y no ha sido posible.'], ['Gerencia', '⚠️ PED-0001 no entregado (cliente ausente).']] },
      reprogramar: { c: 'mostrador', t: 'Reprograma\nla entrega', cu: '13', m: 'GestorPedidos.reprogramarEntrega()', e: 'Listo', ver: ['PersonalMostrador', 'pedidos'],
        d: 'El mostrador fija una nueva fecha: el pedido sale de la ruta y vuelve a «Listo».' },
      ruta2: { c: 'gerente', t: 'Lo incluye en\notra ruta', cu: '24', m: 'GestorReparto.planificarRuta()', e: 'Listo', ver: ['Gerente', 'rutas'],
        d: 'El pedido vuelve a estar disponible para planificar y el ciclo de reparto se repite.' }
    },
    escenarios: {
      domicilio: ['🚚 A domicilio', ['pedir', 'confirmar', 'preparar', 'elaborar', 'listo', 'ruta', 'iniciar', 'entregar', 'avisoEntrega', 'finalizar']],
      recogida: ['🏪 Recogida en tienda', ['pedir', 'confirmar', 'preparar', 'elaborar', 'listo', 'avisoRecogida', 'entregaTienda']],
      ausente: ['🚪 Cliente ausente', ['pedir', 'confirmar', 'preparar', 'elaborar', 'listo', 'ruta', 'iniciar', 'ausente', 'avisoAusente', 'reprogramar', 'ruta2']]
    }
  };

  var STOCK = {
    titulo: 'Compra de stock', ficha: '🌾', articulo: 'Levadura fresca', unidad: 'kg', minimo: 4, maximo: 16, inicial: 12,
    carriles: ['stock', 'mostrador', 'whatsapp', 'gerente', 'proveedor', 'obrador'],
    estados: ['Disponible', 'Stock bajo', 'Agotado'],
    pasos: {
      consumo: { c: 'stock', t: 'El uso diario\nconsume stock', m: 'LineaStock.descontar()', q: 8, e: 'Disponible',
        d: 'La producción y los pedidos marcados como listos van descontando existencias. Mientras la cantidad supere el mínimo, la línea sigue «Disponible».' },
      merma: { c: 'mostrador', t: 'Ajuste por\nmerma', cu: '22', m: 'GestorStock.ajustarStock()', q: 3.5, e: 'Stock bajo', ver: ['PersonalMostrador', 'stock'],
        d: 'El mostrador registra una merma con su motivo. La cantidad queda por debajo del mínimo (4 kg): la línea pasa a «Stock bajo».' },
      alerta: { c: 'whatsapp', t: 'Alerta al\ngerente', cu: '22', m: 'GestorNotificaciones.enviarAlertaStock()', q: 3.5, e: 'Stock bajo',
        d: 'Al entrar en «Stock bajo» la API avisa a la gerencia (solo al entrar, no en cada movimiento).', wa: [['Gerencia', '⚠️ Stock bajo: Levadura fresca (3,5 kg, mínimo 4 kg).']] },
      agota: { c: 'stock', t: 'Se agota', m: 'LineaStock.descontar() [cantidad = 0]', q: 0, e: 'Agotado',
        d: 'Si se sigue consumiendo, la línea llega a 0 y pasa a «Agotado». En un producto terminado, además deja de mostrarse en la tienda (marcar no disponible).' },
      avisoObrador: { c: 'obrador', t: 'La calculadora\navisa', cu: '28', m: 'CalculoMasa.comprobarStock()', q: 0, e: 'Agotado', ver: ['OperarioObrador', 'obrador/calculadora'],
        d: 'Al calcular una masa, el obrador ve que no hay levadura suficiente. Sin conexión, esta comprobación se omite y se hace al sincronizar.' },
      consulta: { c: 'gerente', t: 'Consulta stock\ny proveedores', cu: '20 · 23', m: 'GestorStock.consultarHistorialCompras()', ver: ['Gerente', 'proveedores'],
        d: 'El gerente revisa el stock bajo y el historial de compras de cada proveedor para decidir qué pedir y a quién.' },
      pedidoProv: { c: 'proveedor', t: 'Pide y recibe\ncon albarán', m: 'fuera del sistema',
        d: 'El pedido al proveedor se hace por teléfono o correo (fuera del sistema). La mercancía llega con su albarán en papel.' },
      albaran: { c: 'mostrador', t: 'Registra el\nalbarán', cu: '21', m: 'GestorStock.registrarMercancia()', ver: ['PersonalMostrador', 'albaran'],
        d: 'El mostrador introduce el proveedor, el nº de albarán y las líneas (10 kg de levadura). El sistema comprueba que no esté duplicado.' },
      duplicado: { c: 'mostrador', t: 'Albarán\nduplicado', cu: '21', m: 'Albaran.esDuplicado() → true', error: true, ver: ['PersonalMostrador', 'albaran'],
        d: 'Ese número de albarán ya estaba registrado para ese proveedor (clave número + proveedor): el sistema lo rechaza y no toca el stock.' },
      corrige: { c: 'mostrador', t: 'Corrige el nº\ny lo registra', cu: '21', m: 'GestorStock.registrarMercancia()', ver: ['PersonalMostrador', 'albaran'],
        d: 'Con el número correcto el albarán se acepta.' },
      entrada: { c: 'stock', t: 'Entrada en\nstock', m: 'LineaStock.registrarEntrada()', q: 13.5, e: 'Disponible',
        d: 'Cada línea del albarán suma su cantidad. La levadura supera el mínimo y vuelve a «Disponible».' },
      obrador: { c: 'obrador', t: 'La producción\nsigue', cu: '28', m: 'GestorProduccion.calcularMasa()', ver: ['OperarioObrador', 'obrador/calculadora'],
        d: 'La calculadora vuelve a encontrar ingredientes suficientes y el obrador confirma la producción.' }
    },
    escenarios: {
      normal: ['🔄 Reposición normal', ['consumo', 'merma', 'alerta', 'consulta', 'pedidoProv', 'albaran', 'entrada', 'obrador'], {}],
      duplicado: ['⛔ Albarán duplicado', ['consumo', 'merma', 'alerta', 'consulta', 'pedidoProv', 'duplicado', 'corrige', 'entrada', 'obrador'], {}],
      agotado: ['⚠️ Se agota', ['consumo', 'merma', 'alerta', 'agota', 'avisoObrador', 'consulta', 'pedidoProv', 'albaran', 'entrada', 'obrador'], { entrada: 10 }]
    }
  };

  /* ───────────── Descripción emergente de cada paso ───────────── */
  var tipEl = null;
  function ocultarTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
  function mostrarTip(g, p, i, total) {
    ocultarTip();
    var c = CARRILES[p.c];
    tipEl = h('div', { class: 'esq-tip' + (p.error ? ' error' : ''), role: 'tooltip' },
      h('div', { class: 'esq-tip-head' }, h('span', { 'aria-hidden': 'true' }, c[0]), h('strong', null, p.t.replace('\n', ' ')), h('span', { class: 'esq-tip-n' }, (i + 1) + '/' + total)),
      h('div', { class: 'esq-tip-meta' }, c[1], p.cu ? ' · CU-' + p.cu.split(' · ').join(', CU-') : '', p.e ? ' · estado: ' + p.e : ''),
      h('p', null, p.d),
      h('code', null, p.m),
      p.wa ? h('div', { class: 'esq-tip-wa' }, '💬 Envía WhatsApp a ' + p.wa.map(function (w) { return w[0]; }).join(' y ')) : null);
    document.body.appendChild(tipEl);
    var r = g.querySelector('rect').getBoundingClientRect(), w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    var top = r.bottom + 8;
    if (top + hh > window.innerHeight - 8) top = Math.max(8, r.top - hh - 8);
    tipEl.style.top = top + 'px';
    tipEl.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8)) + 'px';
  }
  window.addEventListener('scroll', ocultarTip, true);

  /* ───────────── Motor del esquema ───────────── */
  var activo = null;   // { detener() } del esquema en pantalla

  function crearEsquema(DEF, escKey) {
    var esc = DEF.escenarios[escKey], ids = esc[1], extra = esc[2] || {};
    var pasos = ids.map(function (id) { var p = Object.assign({ id: id }, DEF.pasos[id]); if (extra[id] !== undefined) p.q = extra[id]; return p; });
    // cantidad y estado acumulados (para el esquema de stock)
    var q = DEF.inicial, est = 'Disponible';
    pasos.forEach(function (p) { if (p.q !== undefined) q = p.q; p.qa = q; if (p.e) est = p.e; p.ea = est; });

    var LBL = 108, COL = 108, LANE = 62, NW = 98, NH = 46, TOP = 8;
    var carriles = DEF.carriles, W = LBL + pasos.length * COL + 12, H = TOP + carriles.length * LANE + 8;
    var cx = function (i) { return LBL + i * COL + COL / 2; };
    var cy = function (c) { return TOP + carriles.indexOf(c) * LANE + LANE / 2; };
    var S = function (tag, attrs, padre) { var e = document.createElementNS(SVGNS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (padre) padre.appendChild(e); return e; };

    var svg = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'esq-svg', role: 'img', 'aria-label': DEF.titulo + ': ' + esc[0] });
    carriles.forEach(function (c, i) {
      var y = TOP + i * LANE;
      S('rect', { x: 0, y: y, width: W, height: LANE, class: 'esq-carril' + (i % 2 ? ' par' : '') }, svg);
      var t = S('text', { x: 12, y: y + LANE / 2 + 5, class: 'esq-carril-txt' }, svg);
      t.textContent = CARRILES[c][0] + ' ' + CARRILES[c][1];
    });
    S('line', { x1: LBL - 6, y1: TOP, x2: LBL - 6, y2: H - 8, class: 'esq-sep' }, svg);
    var conectores = [], nodos = [];
    pasos.forEach(function (p, i) {
      if (i > 0) {
        var a = pasos[i - 1], x1 = cx(i - 1), y1 = cy(a.c), x2 = cx(i), y2 = cy(p.c), xm = (x1 + x2) / 2;
        var d = y1 === y2 ? 'M' + (x1 + NW / 2) + ' ' + y1 + ' H' + (x2 - NW / 2)
          : 'M' + (x1 + NW / 2) + ' ' + y1 + ' H' + xm + ' V' + y2 + ' H' + (x2 - NW / 2);
        conectores.push(S('path', { d: d, class: 'esq-con', 'marker-end': 'url(#esq-flecha)' }, svg));
        p.ruta = y1 === y2 ? [[x1, y1], [x2, y2]] : [[x1, y1], [xm, y1], [xm, y2], [x2, y2]];
      }
      var g = S('g', { class: 'esq-nodo' + (p.error ? ' error' : ''), tabindex: 0, role: 'button', 'aria-label': 'Paso ' + (i + 1) + ': ' + p.t.replace('\n', ' ') }, svg);
      S('rect', { x: cx(i) - NW / 2, y: cy(p.c) - NH / 2, width: NW, height: NH, rx: 10 }, g);
      var lineas = p.t.split('\n');
      lineas.forEach(function (l, k) {
        var t = S('text', { x: cx(i), y: cy(p.c) + 4 + (k - (lineas.length - 1) / 2) * 13, 'text-anchor': 'middle' }, g);
        t.textContent = l;
      });
      var n = S('text', { x: cx(i) - NW / 2 + 7, y: cy(p.c) - NH / 2 + 11, class: 'esq-num' }, g); n.textContent = i + 1;
      g.addEventListener('click', function () { ocultarTip(); ctl.ir(i, true); });
      g.addEventListener('mouseenter', function () { mostrarTip(g, p, i, pasos.length); });
      g.addEventListener('mouseleave', ocultarTip);
      g.addEventListener('focus', function () { mostrarTip(g, p, i, pasos.length); });
      g.addEventListener('blur', ocultarTip);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctl.ir(i, true); } });
      nodos.push(g);
    });
    var defs = S('defs', {}, svg);
    var mk = S('marker', { id: 'esq-flecha', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    S('path', { d: 'M0 0 L10 5 L0 10 z', class: 'esq-flecha' }, mk);
    var ficha = S('g', { class: 'esq-ficha' }, svg);
    S('circle', { r: 15 }, ficha);
    var ft = S('text', { 'text-anchor': 'middle', y: 6 }, ficha); ft.textContent = DEF.ficha;
    var mover = function (x, y) { ficha.setAttribute('transform', 'translate(' + x + ' ' + (y - NH / 2 - 4) + ')'); };

    /* Panel lateral, estados y controles */
    var panel = h('div', { class: 'esq-panel', 'aria-live': 'polite' });
    var pista = h('div', { class: 'esq-estados' });
    var medidor = DEF === STOCK ? h('div', { class: 'esq-medidor' }) : null;
    var btnPlay = ui.btn('▶ Reproducir', function () { ctl.alternar(); }, 'btn-pri btn-sm');
    var velocidad = 2600;
    var reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var ctl = {
      i: -1, timer: null, anim: null, jugando: false,
      detener: function () { clearTimeout(this.timer); cancelAnimationFrame(this.anim); this.jugando = false; btnPlay.textContent = '▶ Reproducir'; },
      alternar: function () {
        if (this.jugando) { this.detener(); return; }
        if (this.i >= pasos.length - 1) this.ir(0, false);
        this.jugando = true; btnPlay.textContent = '⏸ Pausa';
        this.programar();
      },
      programar: function () {
        var self = this;
        clearTimeout(this.timer);
        this.timer = setTimeout(function () {
          if (!document.body.contains(svg)) { self.detener(); return; }
          if (self.i < pasos.length - 1) { self.ir(self.i + 1, false); self.programar(); }
          else self.detener();
        }, this.i < 0 ? 300 : velocidad);
      },
      ir: function (j, manual) {
        if (manual) this.detener();
        j = Math.max(0, Math.min(pasos.length - 1, j));
        var prev = this.i; this.i = j;
        nodos.forEach(function (n, k) { n.classList.toggle('hecho', k < j); n.classList.toggle('actual', k === j); n.classList.toggle('pend', k > j); });
        conectores.forEach(function (c, k) { c.classList.toggle('hecho', k < j - 1); c.classList.toggle('actual', k === j - 1); });
        var p = pasos[j];
        // animación de la ficha a lo largo del conector
        cancelAnimationFrame(this.anim);
        if (prev === j - 1 && p.ruta && !reducido) {
          var pts = p.ruta, segs = [], tot = 0;
          for (var k = 1; k < pts.length; k++) { var L = Math.abs(pts[k][0] - pts[k - 1][0]) + Math.abs(pts[k][1] - pts[k - 1][1]); segs.push(L); tot += L; }
          var t0 = performance.now(), dur = Math.min(900, velocidad * 0.45), self = this;
          var paso = function (now) {
            var f = Math.min(1, (now - t0) / dur), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2, dist = e * tot, acc = 0;
            for (var s2 = 0; s2 < segs.length; s2++) {
              if (dist <= acc + segs[s2] || s2 === segs.length - 1) {
                var r = segs[s2] ? (dist - acc) / segs[s2] : 1, A = pts[s2], B = pts[s2 + 1];
                mover(A[0] + (B[0] - A[0]) * r, A[1] + (B[1] - A[1]) * r); break;
              }
              acc += segs[s2];
            }
            if (f < 1) self.anim = requestAnimationFrame(paso);
          };
          this.anim = requestAnimationFrame(paso);
        } else mover(cx(j), cy(p.c));
        pintarPanel(p, j);
      }
    };

    function pintarPanel(p, j) {
      var c = CARRILES[p.c];
      panel.innerHTML = '';
      panel.appendChild(h('div', { class: 'esq-paso' }, 'Paso ' + (j + 1) + ' de ' + pasos.length));
      panel.appendChild(h('h3', null, h('span', { 'aria-hidden': 'true' }, c[0] + ' '), p.t.replace('\n', ' ')));
      panel.appendChild(h('div', { class: 'esq-meta' }, h('span', { class: 'esq-actor' }, c[1]), p.cu ? ui.cu.apply(null, p.cu.split(' · ')) : null,
        p.error ? ui.badge('Rechazado', 'rojo') : null));
      panel.appendChild(h('p', null, p.d));
      panel.appendChild(h('code', { class: 'esq-metodo' }, p.m));
      (p.wa || []).forEach(function (w) {
        panel.appendChild(h('div', { class: 'esq-wa' }, h('span', { class: 'esq-wa-dest' }, '💬 a ' + w[0]), h('span', null, w[1])));
      });
      if (p.ver) panel.appendChild(ui.btn('Verlo en la app →', function () { ctl.detener(); R.cambiarActor(p.ver[0]); setTimeout(function () { R.go(p.ver[1]); }, 0); }, 'btn-sec btn-sm'));
      // pista de estados (Pedido o LineaStock)
      pista.innerHTML = '';
      var estadoActual = DEF === STOCK ? p.ea : p.e;
      var visitados = pasos.slice(0, j + 1).map(function (x) { return DEF === STOCK ? x.ea : x.e; });
      pista.appendChild(h('span', { class: 'esq-estados-tit' }, DEF === STOCK ? 'Estado de LineaStock' : 'Estado del Pedido'));
      DEF.estados.forEach(function (e) {
        var cls = e === estadoActual ? ' actual' : visitados.indexOf(e) >= 0 ? ' hecho' : '';
        pista.appendChild(h('span', { class: 'esq-estado' + cls }, ui.badge(e)));
      });
      if (medidor) {
        var pct = Math.min(100, p.qa / DEF.maximo * 100), mpct = DEF.minimo / DEF.maximo * 100;
        var col = p.ea === 'Disponible' ? 'verde' : p.ea === 'Stock bajo' ? 'ambar' : 'rojo';
        if (!medidor.firstChild) {
          medidor.appendChild(h('div', { class: 'esq-med-tit' }));
          medidor.appendChild(h('div', { class: 'esq-med-barra' }, h('span', { class: 'esq-med-fill' }), h('span', { class: 'esq-med-min', style: { left: mpct + '%' } }, h('span', null, 'mínimo ' + DEF.minimo + ' ' + DEF.unidad))));
        }
        medidor.querySelector('.esq-med-tit').innerHTML = '';
        medidor.querySelector('.esq-med-tit').appendChild(h('span', null, h('strong', null, DEF.articulo), ' · ' + ui.num(p.qa, 1) + ' ' + DEF.unidad));
        var fill = medidor.querySelector('.esq-med-fill');
        fill.className = 'esq-med-fill fill-' + col; fill.style.width = pct + '%';
      }
    }

    var vista = h('div', { class: 'esq' },
      h('div', { class: 'esq-controles' },
        h('div', { class: 'chips', role: 'group', 'aria-label': 'Escenario' }, Object.keys(DEF.escenarios).map(function (k) {
          return h('button', { type: 'button', class: 'chip' + (k === escKey ? ' activo' : ''), 'aria-pressed': String(k === escKey), onclick: function () { pintar(DEF, k); } }, DEF.escenarios[k][0]);
        })),
        h('span', { class: 'esq-spacer' }),
        ui.btn('⏮', function () { ctl.ir(0, true); }, 'btn-icon', { title: 'Volver al inicio', 'aria-label': 'Volver al inicio' }),
        ui.btn('◀', function () { ctl.ir(ctl.i - 1, true); }, 'btn-icon', { title: 'Paso anterior', 'aria-label': 'Paso anterior' }),
        btnPlay,
        ui.btn('▶▶', function () { ctl.ir(ctl.i + 1, true); }, 'btn-icon', { title: 'Paso siguiente', 'aria-label': 'Paso siguiente' }),
        h('select', { class: 'esq-vel', 'aria-label': 'Velocidad', onchange: function (e) { velocidad = Number(e.target.value); } },
          [[3800, 'Lento'], [2600, 'Normal'], [1500, 'Rápido']].map(function (o) { return h('option', { value: o[0], selected: o[0] === 2600 }, o[1]); }))),
      h('div', { class: 'esq-cuerpo' },
        h('div', { class: 'esq-lienzo' }, h('div', { class: 'esq-scroll' }, svg), medidor, pista),
        panel));
    vista.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowRight') { ctl.ir(ctl.i + 1, true); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { ctl.ir(ctl.i - 1, true); e.preventDefault(); }
    });
    setTimeout(function () { ctl.ir(0, false); }, 0);
    return { vista: vista, ctl: ctl };
  }

  var cont = null;
  function pintar(DEF, escKey) {
    ocultarTip();
    if (activo) activo.detener();
    var e = crearEsquema(DEF, escKey);
    activo = e.ctl;
    cont.innerHTML = '';
    cont.appendChild(e.vista);
    setTimeout(function () { e.ctl.alternar(); }, 350);
  }

  R.register('esquemas', { publica: true, roles: ['Cliente', 'PersonalMostrador', 'OperarioObrador', 'Repartidor', 'Gerente'], titulo: 'Esquemas del flujo', grupo: 'Ayuda', menu: 'Esquemas del flujo', icono: '🗺️',
    render: function (params, rol) {
      ocultarTip();
      if (activo) activo.detener();
      var flujo = params.flujo === 'stock' ? 'stock' : 'pedidos';
      var DEF = flujo === 'stock' ? STOCK : PEDIDO;
      cont = h('div');
      setTimeout(function () { pintar(DEF, Object.keys(DEF.escenarios)[0]); }, 0);
      return ui.page('Esquemas del flujo', null, !rol ? ui.btn('← Volver al acceso', function () { R.go('login'); }, 'btn-sec') : null,
        h('p', { class: 'muted' }, 'Representación animada de cómo circula la información entre los actores. Cada paso indica su caso de uso y el método del gestor que lo ejecuta. Pulsa un paso para detenerte en él o usa las flechas del teclado.'),
        h('div', { class: 'tabs', role: 'tablist' },
          h('a', { href: '#/esquemas?flujo=pedidos', role: 'tab', class: 'tab' + (flujo === 'pedidos' ? ' activo' : ''), 'aria-selected': String(flujo === 'pedidos') }, '📦 Flujo de un pedido'),
          h('a', { href: '#/esquemas?flujo=stock', role: 'tab', class: 'tab' + (flujo === 'stock' ? ' activo' : ''), 'aria-selected': String(flujo === 'stock') }, '🌾 Compra de stock')),
        ui.card(null, cont));
    } });
})(window.App);
