const P = (estado, dom, extra) => Object.assign({ estado, entregaADomicilio: dom, stockDescontado: false }, extra || {});

test('model: transiciones de Pedido según el diagrama de estados v2', () => {
  const m = app().model;
  assert.deepStrictEqual([...m.transiciones(P('Pendiente', true))].sort(), ['cancelarPedido', 'iniciarPreparacion', 'modificarPedido']);
  assert.deepStrictEqual([...m.transiciones(P('En preparación', true))].sort(), ['cancelarPedido', 'marcarListo']);
  assert.deepStrictEqual([...m.transiciones(P('Listo', true))].sort(), ['cancelarPedido', 'iniciarRuta']);
  assert.deepStrictEqual([...m.transiciones(P('Listo', false))].sort(), ['cancelarPedido', 'entregarEnTienda']);
  assert.deepStrictEqual([...m.transiciones(P('En reparto', true))].sort(), ['cancelarPedido', 'clienteAusente', 'marcarPedidoEntregado']);
  assert.deepStrictEqual([...m.transiciones(P('Pendiente de reprogramar', true))].sort(), ['cancelarPedido', 'reprogramarEntrega']);
  assert.deepStrictEqual([...m.transiciones(P('Entregado', true))], []);
  assert.deepStrictEqual([...m.transiciones(P('Cancelado', true))], []);
});

test('model: estado de LineaStock en los límites', () => {
  const m = app().model;
  assert.strictEqual(m.estadoLinea(0, 5), 'Agotado');
  assert.strictEqual(m.estadoLinea(5, 5), 'Stock bajo');
  assert.strictEqual(m.estadoLinea(0.5, 5), 'Stock bajo');
  assert.strictEqual(m.estadoLinea(5.01, 5), 'Disponible');
});

test('model: calcularTotal con IVA por línea', () => {
  const m = app().model;
  const r = m.calcularTotal([{ cantidad: 2, precioUnitario: 1.2, iva: 4 }, { cantidad: 1, precioUnitario: 4.5, iva: 10 }]);
  assert.strictEqual(r.base, 6.9);
  assert.strictEqual(r.iva, 0.55);
  assert.strictEqual(r.total, 7.45);
});

test('model: validarPedido detecta teléfono, fecha pasada, cantidades y dirección', () => {
  const m = app().model;
  const ahora = '2026-12-01T10:00';
  const ok = m.validarPedido({ telefono: '600111222', fechaEntrega: '2026-12-02T09:00', entregaADomicilio: true, direccionEntrega: 'C/ Real 1', lineas: [{ cantidad: 1 }] }, ahora);
  assert.strictEqual(ok.ok, true);
  const mal = m.validarPedido({ telefono: '12', fechaEntrega: '2026-11-30T09:00', entregaADomicilio: true, direccionEntrega: '  ', lineas: [{ cantidad: 0 }] }, ahora);
  assert.strictEqual(mal.ok, false);
  ['telefono', 'fechaEntrega', 'direccionEntrega', 'lineas'].forEach(c => assert.ok(mal.campos[c], 'sin error en ' + c));
  const vacia = m.validarPedido({ telefono: '600111222', fechaEntrega: '', entregaADomicilio: false, lineas: [] }, ahora);
  assert.ok(vacia.campos.fechaEntrega && vacia.campos.lineas);
});

test('model: parseNum acepta coma decimal', () => {
  const m = app().model;
  assert.strictEqual(m.parseNum('1,5'), 1.5);
  assert.strictEqual(m.parseNum(' 2.25 '), 2.25);
  assert.ok(Number.isNaN(m.parseNum('')));
  assert.ok(Number.isNaN(m.parseNum('abc')));
});

test('model: calcularMasa (peso, tandas, corrección de temperatura y humedad)', () => {
  const m = app().model;
  const ings = [{ id: 1, nombre: 'Harina de trigo' }, { id: 2, nombre: 'Agua' }, { id: 3, nombre: 'Sal' }, { id: 4, nombre: 'Levadura fresca' }];
  const tipo = { hidratacion: 0.6, pesoPorPieza: 0.5, mermaCoccion: 0.1, ingredientes: [{ idIngrediente: 3, porcentaje: 0.02 }, { idIngrediente: 4, porcentaje: 0.02 }] };
  const base = m.calcularMasa(tipo, ings, { piezas: 100, temperatura: 24, humedad: 60 });
  assert.strictEqual(base.pesoTotal, 55.56);
  assert.strictEqual(base.numeroTandas, 1);
  assert.strictEqual(base.numeroPiezas, 100);
  const sum = Object.values(base.gramos).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 55556) < 5, 'la suma de gramos ≈ peso total, fue ' + sum);
  const caliente = m.calcularMasa(tipo, ings, { piezas: 100, temperatura: 30, humedad: 60 });
  const ratioLev = (caliente.gramos['Levadura fresca'] / caliente.gramos['Harina de trigo']) / (base.gramos['Levadura fresca'] / base.gramos['Harina de trigo']);
  assert.ok(Math.abs(ratioLev - 0.82) < 0.001, 'levadura ×0,82, fue ' + ratioLev);
  const humeda = m.calcularMasa(tipo, ings, { piezas: 100, temperatura: 24, humedad: 80 });
  assert.ok(Math.abs(humeda.gramos['Agua'] / humeda.gramos['Harina de trigo'] - 0.59) < 0.001);
  const porPeso = m.calcularMasa(tipo, ings, { pesoKg: 250, temperatura: 24, humedad: 60 });
  assert.strictEqual(porPeso.numeroTandas, 3);
  assert.strictEqual(porPeso.numeroPiezas, 450);
});
