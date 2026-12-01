/* Obrador: CU-28 calcular masa (offline), CU-29 modificar tipo de masa, CU-30 producción diaria. */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router, V = App.vistas;
  var ultimo = null;
  var entradas = { idTipoMasa: '1', modo: 'piezas', piezas: '200', pesoKg: '', temperatura: '22', humedad: '65' };
  var pct = function (x) { return ui.num(x * 100, 1) + ' %'; };
  var g2 = function (g) { return g >= 1000 ? ui.num(g / 1000, 2) + ' kg' : ui.num(g, 0) + ' g'; };

  R.register('obrador/calculadora', { roles: ['OperarioObrador'], titulo: 'Calculadora de masas', grupo: 'Obrador', menu: 'Calculadora de masas', icono: '🧮', cus: ['28'], render: function () {
    var s = App.store.state;
    var off = s.sim.obradorOffline;
    var tipos = App.GestorProduccion.listarTiposMasa();
    var pendSync = s.calculos.filter(function (c) { return !c.sincronizado; }).length;
    var f = ui.form({ fields: [
      { name: 'idTipoMasa', label: 'Tipo de masa', type: 'select', required: true, options: tipos.map(function (t) { return [t.id, t.nombre]; }), value: entradas.idTipoMasa },
      { name: 'modo', label: 'Calcular por', type: 'select', options: [['piezas', 'Número de piezas'], ['peso', 'Peso total de masa (kg)']], value: entradas.modo,
        onchange: function (v, api) { api.input('piezas').disabled = v !== 'piezas'; api.input('pesoKg').disabled = v === 'piezas'; } },
      { name: 'piezas', label: 'Nº de piezas', inputmode: 'numeric', value: entradas.piezas, attrs: entradas.modo !== 'piezas' ? { disabled: true } : {} },
      { name: 'pesoKg', label: 'Peso objetivo (kg)', inputmode: 'decimal', value: entradas.pesoKg, attrs: entradas.modo === 'piezas' ? { disabled: true } : {} },
      { name: 'temperatura', label: 'Temperatura ambiente (°C)', required: true, inputmode: 'decimal', value: entradas.temperatura },
      { name: 'humedad', label: 'Humedad relativa (%)', required: true, inputmode: 'decimal', value: entradas.humedad }],
      submitLabel: '🧮 Calcular',
      onSubmit: function (v, api) {
        entradas = v;
        try {
          ultimo = App.GestorProduccion.calcularMasa(v.idTipoMasa, { piezas: v.modo === 'piezas' ? v.piezas : '', pesoKg: v.modo === 'peso' ? v.pesoKg : '', temperatura: v.temperatura, humedad: v.humedad });
          R.render();
        } catch (e) {
          if (e.name === 'ErrorNegocio') { var c = e.campos || {}; if (c.cantidad) c[v.modo === 'piezas' ? 'piezas' : 'pesoKg'] = c.cantidad; api.setErrors(c, e.message); ui.toast(e.message, 'error'); } else throw e;
        }
      } });

    var res = null;
    if (ultimo) {
      var t = App.store.byId('tiposMasa', ultimo.idTipoMasa);
      res = ui.card('Resultado · ' + t.nombre,
        h('div', { class: 'kpis' },
          ui.kpi('Masa total', ui.num(ultimo.pesoTotal) + ' kg', 'incluye merma ' + pct(t.mermaCoccion), 'azul'),
          ui.kpi('Piezas', ultimo.numeroPiezas, ui.num(t.pesoPorPieza * 1000, 0) + ' g/pieza cocida', 'gris'),
          ui.kpi('Tandas de amasado', ultimo.numeroTandas, 'amasadora ' + App.model.CAPACIDAD_AMASADORA_KG + ' kg', 'ambar'),
          ui.kpi('Hidratación ajustada', pct(ultimo.hidratacionAjustada), 'levadura ×' + ui.num(ultimo.factorLevadura), 'verde')),
        h('table', { class: 'table table-mini' },
          h('thead', null, h('tr', null, h('th', null, 'Ingrediente'), h('th', { class: 'num' }, 'Total'), h('th', { class: 'num' }, 'Por tanda'))),
          h('tbody', null, Object.keys(ultimo.gramosPorIngrediente).map(function (k) {
            var g = ultimo.gramosPorIngrediente[k];
            return h('tr', null, h('td', null, k), h('td', { class: 'num' }, h('strong', null, g2(g))), h('td', { class: 'num' }, g2(g / ultimo.numeroTandas)));
          }))),
        ultimo.avisosStock === null ? ui.aviso('📴 Sin conexión: se ha omitido la comprobación de stock. El cálculo se sincronizará al recuperar la red (RNF-02).', 'warn')
          : ultimo.avisosStock.length ? ui.aviso('⚠️ Stock insuficiente de ingredientes: ' + ultimo.avisosStock.join(' · '), 'warn')
            : ui.aviso('✔ Hay stock suficiente de todos los ingredientes.', 'ok'),
        h('div', { class: 'form-actions' },
          ui.btn('Descartar', function () { ultimo = null; R.render(); }, 'btn-sec'),
          ultimo.confirmado ? ui.badge('Confirmado', 'verde') : ui.btn('✔ Confirmar producción', function () {
            ui.run(function () { App.GestorProduccion.confirmarProduccion(ultimo); ultimo = null; }, off ? 'Producción guardada en el dispositivo; pendiente de sincronizar.' : 'Producción añadida a la producción diaria (CU-30).');
          }, 'btn-pri')));
    }
    return ui.page('Calculadora de masas', ['28'], null,
      off ? ui.aviso('📴 Modo sin conexión: la calculadora funciona con los tipos de masa guardados en la tableta.', 'warn') : null,
      pendSync && !off ? ui.aviso(pendSync + ' cálculo(s) pendientes de sincronizar.', 'info') : null,
      h('div', { class: 'grid-2 grid-calc' }, ui.card('Datos de la masa', f,
        h('details', { class: 'small muted formula' }, h('summary', null, 'Fórmula del prototipo'),
          h('ul', null,
            h('li', null, 'Masa = piezas × peso por pieza ÷ (1 − merma de cocción)'),
            h('li', null, 'Hidratación −0,5 puntos por cada 10 % de humedad sobre el 60 % (y + por debajo)'),
            h('li', null, 'Levadura × (1 − 0,03 × (T − 24 °C)), entre ×0,5 y ×1,5'),
            h('li', null, 'Harina = masa ÷ (1 + hidratación + Σ % resto); resto = harina × %'),
            h('li', null, 'Tandas = masa ÷ ' + App.model.CAPACIDAD_AMASADORA_KG + ' kg (redondeo hacia arriba)')))),
        res || ui.card('Resultado', h('p', { class: 'muted' }, 'Introduce los datos y pulsa «Calcular».'))));
  } });

  function editarTipo(t) {
    var ings = App.store.state.ingredientes.filter(function (i) { return i.id > 2; });
    ui.modal('Modificar tipo de masa: ' + t.nombre, function (cerrar) {
      var porc = {}; t.ingredientes.forEach(function (i) { porc[i.idIngrediente] = i.porcentaje; });
      var fields = [
        { name: 'descripcion', label: 'Descripción', full: true, value: t.descripcion },
        { name: 'hidratacion', label: 'Hidratación (% sobre harina)', required: true, inputmode: 'decimal', value: ui.num(t.hidratacion * 100, 1) },
        { name: 'pesoPorPieza', label: 'Peso por pieza cocida (g)', required: true, inputmode: 'decimal', value: ui.num(t.pesoPorPieza * 1000, 0) },
        { name: 'mermaCoccion', label: 'Merma de cocción (%)', required: true, inputmode: 'decimal', value: ui.num(t.mermaCoccion * 100, 1) },
        { name: 'tiempoFermentacionMin', label: 'Fermentación (min)', inputmode: 'numeric', value: t.tiempoFermentacionMin },
        { type: 'section', label: 'Ingredientes (% sobre harina; 0 = no lleva)' }];
      ings.forEach(function (i) { fields.push({ name: 'ing' + i.id, label: i.nombre + ' (%)', inputmode: 'decimal', value: porc[i.id] ? ui.num(porc[i.id] * 100, 2) : '0' }); });
      return h('div', null, h('p', { class: 'muted small' }, 'CU-29 · Los cambios se usan en los siguientes cálculos (también en modo sin conexión).'),
        ui.form({ fields: fields, submitLabel: 'Guardar', onCancel: cerrar,
          onSubmit: function (v, api) {
            var P = App.model.parseNum;
            var ingr = ings.map(function (i) { return { idIngrediente: i.id, porcentaje: P(v['ing' + i.id] || '0') / 100 }; });
            var r = ui.run(function () {
              return App.GestorProduccion.modificarTipoMasa(t.id, P(v.hidratacion) / 100, P(v.pesoPorPieza) / 1000, P(v.mermaCoccion) / 100,
                { descripcion: v.descripcion, tiempoFermentacionMin: v.tiempoFermentacionMin, ingredientes: ingr });
            }, 'Tipo de masa actualizado (CU-29).', api);
            if (r) cerrar();
          } }));
    }, { ancho: true });
  }

  R.register('obrador/masas', { roles: ['OperarioObrador'], titulo: 'Tipos de masa', grupo: 'Obrador', menu: 'Tipos de masa', icono: '📒', cus: ['29'], render: function () {
    var ingr = function (id) { return App.store.byId('ingredientes', id).nombre; };
    return ui.page('Tipos de masa (recetario)', ['29'], null,
      h('div', { class: 'grid-cards' }, App.GestorProduccion.listarTiposMasa().map(function (t) {
        return ui.card(t.nombre, h('p', { class: 'muted small' }, t.descripcion),
          ui.dl([['Hidratación', pct(t.hidratacion)], ['Peso por pieza', ui.num(t.pesoPorPieza * 1000, 0) + ' g'], ['Merma de cocción', pct(t.mermaCoccion)], ['Fermentación', t.tiempoFermentacionMin + ' min'],
            ['Ingredientes', 'Harina 100 % · Agua ' + pct(t.hidratacion) + ' · ' + t.ingredientes.map(function (i) { return ingr(i.idIngrediente) + ' ' + pct(i.porcentaje); }).join(' · ')]]),
          h('div', { class: 'form-actions' }, ui.btn('Modificar', function () { editarTipo(t); }, 'btn-sec btn-sm')));
      })));
  } });

  R.register('obrador/produccion', { roles: ['OperarioObrador', 'Gerente'], titulo: 'Producción diaria', grupo: 'Obrador', menu: 'Producción diaria', icono: '📈', cus: ['30'], render: function (params) {
    var fecha = params.fecha || App.hoy();
    var p = App.GestorProduccion.consultarProduccionDiaria(fecha);
    var tipo = function (id) { var t = App.store.byId('tiposMasa', id); return t ? t.nombre : '—'; };
    return ui.page('Producción diaria', ['30'], h('label', { class: 'inline-field' }, 'Fecha ', h('input', { type: 'date', value: fecha, onchange: function (e) { R.go('obrador/produccion?fecha=' + e.target.value); } })),
      h('div', { class: 'kpis' }, ui.kpi('Cálculos confirmados', p.calculos.length, null, 'gris'), ui.kpi('Piezas previstas', ui.num(p.totalPiezas, 0), null, 'azul'), ui.kpi('Masa total', ui.num(p.masaTotalKg) + ' kg', null, 'ambar')),
      ui.card('Detalle de la producción del ' + ui.fecha(fecha), ui.table({ id: 'produccion', rows: p.calculos, empty: 'No hay producción confirmada en esta fecha.',
        onRow: function (c) {
          ui.modal('Cálculo · ' + tipo(c.idTipoMasa), h('div', null, ui.dl([['Hora', ui.fecha(c.fecha)], ['Piezas', c.numeroPiezas], ['Masa', ui.num(c.pesoTotal) + ' kg'], ['Tandas', c.numeroTandas], ['Temperatura / humedad', c.temperaturaAmbiente + ' °C / ' + c.humedadRelativa + ' %']]),
            h('table', { class: 'table table-mini' }, h('tbody', null, Object.keys(c.gramosPorIngrediente).map(function (k) { return h('tr', null, h('td', null, k), h('td', { class: 'num' }, g2(c.gramosPorIngrediente[k]))); })))));
        },
        columns: [
          { label: 'Hora', render: function (c) { return c.fecha.slice(11, 16); } },
          { label: 'Tipo de masa', render: function (c) { return h('strong', null, tipo(c.idTipoMasa)); } },
          { label: 'Piezas', cls: 'num', key: 'numeroPiezas' },
          { label: 'Masa (kg)', cls: 'num', render: function (c) { return ui.num(c.pesoTotal); } },
          { label: 'Tandas', cls: 'num', key: 'numeroTandas' },
          { label: 'T / HR', render: function (c) { return c.temperaturaAmbiente + ' °C / ' + c.humedadRelativa + ' %'; } },
          { label: 'Operario', render: function (c) { return c.idUsuario ? V.usuario(c.idUsuario).nombre : '—'; } },
          { label: 'Sincronizado', render: function (c) { return c.sincronizado ? ui.badge('Sí') : ui.badge('Pendiente', 'ambar'); } }] })));
  } });
})(window.App);
