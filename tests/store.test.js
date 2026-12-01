test('store: la semilla tiene usuarios, productos y pedidos en todos los estados', () => {
  const App = app();
  const s = App.store.state;
  assert.strictEqual(s.usuarios.length, 6);
  assert.ok(s.productos.length >= 12);
  const estados = new Set(s.pedidos.map(p => p.estado));
  ['Pendiente', 'En preparación', 'Listo', 'En reparto', 'Pendiente de reprogramar', 'Entregado', 'Cancelado']
    .forEach(e => assert.ok(estados.has(e), 'falta estado ' + e));
  assert.ok(s.lineasStock.some(l => l.tipo === 'ingrediente' && l.estado === 'Stock bajo'));
  assert.ok(s.lineasStock.some(l => l.tipo === 'ingrediente' && l.estado === 'Agotado'));
});

test('store: JSON corrupto o versión distinta vuelve a la semilla', () => {
  const c = nuevoContexto();
  c.localStorage.setItem('calvo-demo-v1', '{no es json');
  c.App.store.load();
  assert.strictEqual(c.App.store.state.version, 3);
  c.localStorage.setItem('calvo-demo-v1', JSON.stringify({ version: 99 }));
  c.App.store.load();
  assert.strictEqual(c.App.store.state.usuarios.length, 6);
});

test('store: los cambios persisten entre cargas', () => {
  const c = nuevoContexto();
  c.App.store.load();
  c.App.store.state.clientes[0].nombre = 'Cambiado';
  c.App.store.save();
  c.App.store.state = null;
  c.App.store.load();
  assert.strictEqual(c.App.store.state.clientes[0].nombre, 'Cambiado');
});
