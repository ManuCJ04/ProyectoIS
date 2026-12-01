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

test('store: limpiarDia deja la panadería recién abierta (sin pedidos, rutas, WhatsApp ni producción) y conserva el resto', () => {
  const App = app(); const s = App.store.state;
  const productos = s.productos.length, clientes = s.clientes.length, stock = JSON.stringify(s.lineasStock);
  s.ui.sesiones = [{ tipo: 'personal', id: 1 }]; s.sesion = { tipo: 'personal', id: 1 };
  App.store.limpiarDia();
  const t = App.store.state;
  ['pedidos', 'rutas', 'notificaciones', 'calculos', 'ajustes'].forEach(k => assert.strictEqual(t[k].length, 0, k));
  assert.strictEqual(t.productos.length, productos);
  assert.strictEqual(t.clientes.length, clientes);
  assert.strictEqual(JSON.stringify(t.lineasStock), stock);
  assert.ok(t.usuarios.filter(u => u.rol === 'Repartidor').every(u => u.disponible));
  assert.strictEqual(t.ui.sesiones.length, 1, 'conserva las sesiones abiertas');
  assert.strictEqual(JSON.stringify(t.sesion), JSON.stringify({ tipo: 'personal', id: 1 }));
  const p = App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 1, cantidad: 1 }], { fechaEntrega: App.diaRel(1) + 'T09:00', entregaADomicilio: false, telefono: '600111222' });
  assert.strictEqual(p.codigo, 'PED-0001', 'la numeración empieza de nuevo');
});
