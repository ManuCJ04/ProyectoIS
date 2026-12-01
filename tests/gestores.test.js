const lanza = (fn, re) => assert.throws(fn, e => e.name === 'ErrorNegocio' && (!re || re.test(e.message)), 'debía lanzar ErrorNegocio ' + (re || ''));
const futuro = App => App.diaRel(2) + 'T10:00';
const entrega = (App, extra) => Object.assign({ fechaEntrega: futuro(App), entregaADomicilio: true, direccionEntrega: 'C/ Real 12', telefono: '600111222' }, extra || {});

test('CU-10: pedido online válido → Pendiente, código y confirmación WhatsApp enviada', () => {
  const App = app(); const s = App.store.state;
  const n0 = s.notificaciones.length;
  const p = App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 1, cantidad: 2 }], entrega(App));
  assert.strictEqual(p.estado, 'Pendiente');
  assert.match(p.codigo, /^PED-\d{4}$/);
  assert.strictEqual(p.total, 2.5);
  const alCliente = s.notificaciones.slice(n0).filter(n => n.para === 'cliente:1');
  assert.strictEqual(alCliente.length, 1);
  assert.strictEqual(alCliente[0].estado, 'enviada');
});

test('CU-10: stock insuficiente y datos inválidos no crean pedido', () => {
  const App = app(); const n0 = App.store.state.pedidos.length;
  lanza(() => App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 11, cantidad: 1 }], entrega(App)), /stock/i);
  lanza(() => App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 1, cantidad: 1 }], entrega(App, { telefono: '1' })));
  assert.strictEqual(App.store.state.pedidos.length, n0);
});

test('CU-10: API WhatsApp caída → pedido guardado y notificación pendiente de reenvío; reenviar la envía', () => {
  const App = app(); const s = App.store.state;
  s.sim.apiCaida = true;
  const p = App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 1, cantidad: 1 }], entrega(App));
  assert.ok(s.pedidos.includes(p));
  const nt = s.notificaciones[s.notificaciones.length - 1];
  assert.strictEqual(nt.estado, 'pendiente de reenvío');
  s.sim.apiCaida = false;
  assert.ok(App.GestorNotificaciones.reenviarPendientes() >= 1);
  assert.strictEqual(nt.estado, 'enviada');
});

test('Diagrama de Pedido: iniciarPreparacion [hay stock] no descuenta; marcarListo / actualizar stock; cancelar libera solo si se descontó', () => {
  const App = app(); const s = App.store.state;
  const linea = s.lineasStock.find(l => l.tipo === 'producto' && l.idArticulo === 1);
  const antes = linea.cantidad;
  const p = App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 1, cantidad: 3 }], entrega(App));
  App.GestorPedidos.iniciarPreparacion(p.codigo);
  assert.strictEqual(linea.cantidad, antes, 'iniciar preparación solo comprueba el stock');
  assert.strictEqual(p.stockDescontado, false);
  const q = App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 1, cantidad: 1 }], entrega(App));
  App.GestorPedidos.iniciarPreparacion(q.codigo);
  App.GestorPedidos.cancelarPedido(q.codigo);
  assert.strictEqual(linea.cantidad, antes, 'cancelar en preparación no devuelve nada');
  App.GestorPedidos.marcarListo(p.codigo);
  assert.strictEqual(linea.cantidad, antes - 3, 'marcar listo actualiza el stock');
  assert.strictEqual(p.stockDescontado, true);
  const ruta = App.GestorReparto.planificarRuta(App.hoy(), 6, [p.id], 'Peñalsordo', '09:00');
  App.GestorPedidos.cancelarPedido(p.codigo);
  assert.strictEqual(p.estado, 'Cancelado');
  assert.strictEqual(linea.cantidad, antes);
  assert.strictEqual(ruta.puntos.length, 0);
});

test('Acción sobre un pedido cuyo estado ya cambió → ErrorNegocio', () => {
  const App = app();
  const p = App.store.state.pedidos.find(x => x.estado === 'Entregado');
  lanza(() => App.GestorPedidos.cancelarPedido(p.codigo), /estado/);
  lanza(() => App.GestorPedidos.marcarListo('PED-0001'), /estado/);
});

test('CU-21: albarán registra entradas; duplicado y cantidad <= 0 se rechazan', () => {
  const App = app(); const s = App.store.state;
  const lev = s.lineasStock.find(l => l.id === 104);
  assert.strictEqual(lev.estado, 'Stock bajo');
  const a = App.GestorStock.registrarMercancia(2, 'LEV-777', App.hoy(), [{ idLineaStock: 104, cantidad: 10, precio: 3 }], '');
  assert.strictEqual(a.total, 30);
  assert.strictEqual(lev.cantidad, 13);
  assert.strictEqual(lev.estado, 'Disponible');
  lanza(() => App.GestorStock.registrarMercancia(2, 'lev-777', App.hoy(), [{ idLineaStock: 104, cantidad: 1, precio: 3 }]), /duplicado/i);
  lanza(() => App.GestorStock.registrarMercancia(2, 'LEV-778', App.hoy(), [{ idLineaStock: 104, cantidad: 0, precio: 3 }]));
});

test('CU-22: ajuste negativo rechazado; alerta de stock solo al ENTRAR en Stock bajo', () => {
  const App = app(); const s = App.store.state;
  const harina = s.lineasStock.find(l => l.id === 101);
  lanza(() => App.GestorStock.ajustarStock(101, -1, 'merma'));
  const alertas = () => s.notificaciones.filter(n => n.tipo === 'Alerta stock').length;
  const a0 = alertas();
  App.GestorStock.ajustarStock(101, 90, 'merma');
  assert.strictEqual(harina.estado, 'Stock bajo');
  assert.strictEqual(alertas(), a0 + 1);
  App.GestorStock.ajustarStock(101, 80, 'rotura');
  assert.strictEqual(alertas(), a0 + 1);
  App.GestorStock.ajustarStock(101, 0, 'error de conteo');
  assert.strictEqual(harina.estado, 'Agotado');
  assert.strictEqual(s.ajustes.length, 3);
});

test('CU-24: sin pedidos o sin repartidor disponible no se crea ruta', () => {
  const App = app();
  lanza(() => App.GestorReparto.planificarRuta(App.hoy(), 6, [], 'Z', '09:00'), /vac/i);
  lanza(() => App.GestorReparto.planificarRuta(App.hoy(), 5, [4], 'Z', '09:00'), /disponible/i);
  const r = App.GestorReparto.planificarRuta(App.hoy(), 6, [5, 4], 'Capilla', '09:00');
  assert.strictEqual(r.estado, 'planificada');
  assert.deepStrictEqual(r.puntos.map(p => p.idPedido + ':' + p.orden).join(','), '5:1,4:2');
});

test('CU-25/26/27: iniciar ruta, entregar, ausente → reprogramar, finalizar', () => {
  const App = app(); const s = App.store.state;
  const r = App.GestorReparto.planificarRuta(App.hoy(), 6, [4, 5], 'Capilla', '09:00');
  lanza(() => App.GestorReparto.finalizarRuta(r.id));
  App.GestorReparto.iniciarRuta(r.id);
  assert.strictEqual(App.store.byId('pedidos', 4).estado, 'En reparto');
  App.GestorReparto.marcarPedidoEntregado(4, 'Efectivo');
  assert.strictEqual(App.store.byId('pedidos', 4).estado, 'Entregado');
  App.GestorReparto.registrarClienteAusente(5, 'No abre nadie');
  assert.strictEqual(App.store.byId('pedidos', 5).estado, 'Pendiente de reprogramar');
  App.GestorReparto.finalizarRuta(r.id);
  assert.strictEqual(r.estado, 'finalizada');
  App.GestorReparto.actualizarDisponibilidad(6, true);
  assert.strictEqual(App.store.byId('usuarios', 6).disponible, true);
  App.GestorPedidos.reprogramarEntrega('PED-0005');
  assert.strictEqual(App.store.byId('pedidos', 5).estado, 'Listo');
  assert.ok(App.GestorReparto.pedidosPlanificables().some(p => p.id === 5));
  assert.ok(s.notificaciones.some(n => n.tipo === 'Entregado' && n.idPedido === 4));
});

test('CU-04/05: nombreUsuario duplicado y último gerente activo', () => {
  const App = app();
  lanza(() => App.GestorUsuarios.añadirUsuario({ nombre: 'X', nombreUsuario: 'julia', telefono: '600000000', rol: 'Repartidor', contrasenaTemporal: 'temp123' }), /existe/i);
  const u = App.GestorUsuarios.añadirUsuario({ nombre: 'Nuevo', nombreUsuario: 'nuevo', email: 'nuevo@hnoscalvo.es', telefono: '600000000', rol: 'PersonalMostrador', contrasenaTemporal: 'temp123' });
  assert.strictEqual(App.GestorUsuarios.iniciarSesion('nuevo', 'temp123').id, u.id);
  App.GestorUsuarios.eliminarUsuario(2);
  lanza(() => App.GestorUsuarios.eliminarUsuario(1), /gerente/i);
  lanza(() => App.GestorUsuarios.modificarUsuarioYRol(1, {}, 'Repartidor'), /gerente/i);
  lanza(() => App.GestorUsuarios.iniciarSesion('julia', 'demo1234'), /desactivad/i);
});

test('CU-28: cálculo offline omite comprobación de stock y queda pendiente de sincronizar', () => {
  const App = app(); const s = App.store.state;
  const on = App.GestorProduccion.calcularMasa(1, { piezas: 1000, temperatura: 22, humedad: 65 });
  assert.ok(Array.isArray(on.avisosStock) && on.avisosStock.some(a => /Levadura/.test(a)));
  s.sim.obradorOffline = true;
  const off = App.GestorProduccion.calcularMasa(1, { piezas: 100, temperatura: 22, humedad: 65 });
  assert.strictEqual(off.avisosStock, null);
  App.GestorProduccion.confirmarProduccion(off);
  assert.strictEqual(off.sincronizado, false);
  s.sim.obradorOffline = false;
  assert.strictEqual(App.GestorProduccion.sincronizar(), 1);
  const prod = App.GestorProduccion.consultarProduccionDiaria(App.hoy());
  assert.strictEqual(prod.totalPiezas, 300);
});

test('CU-18: validarDatos rechaza nombre vacío, duplicado e IVA negativo', () => {
  const App = app(); const G = App.GestorProductos;
  lanza(() => G.modificarProducto(1, '', 'd', 'Pan', 4));
  lanza(() => G.modificarProducto(1, 'Barra de pan', 'd', 'Pan', 4), /existe/i);
  lanza(() => G.modificarProducto(1, 'Pan candeal', 'd', 'Pan', -1));
  G.modificarProducto(1, 'Pan candeal grande', 'nuevo', 'Pan', 4);
  assert.strictEqual(App.store.byId('productos', 1).nombre, 'Pan candeal grande');
  const pr = G.modificarPrecio(1, '1,35');
  assert.strictEqual(G.precioVigente(1).importe, 1.35);
  assert.strictEqual(App.store.state.precios.filter(p => p.idProducto === 1 && p.vigente).length, 1);
});

test('Acceso único: el dominio @hnoscalvo.es decide si es personal o cliente', () => {
  const App = app();
  assert.strictEqual(App.Acceso.esPersonal('Ana@HNOSCALVO.es'), true);
  assert.strictEqual(App.Acceso.esPersonal('maria@demo.es'), false);
  const a = App.Acceso.iniciarSesion('ana@hnoscalvo.es', 'demo1234');
  assert.strictEqual(a.tipo, 'personal');
  assert.strictEqual(a.rol, 'PersonalMostrador');
  const c = App.Acceso.iniciarSesion(' maria@demo.es ', 'demo1234');
  assert.strictEqual(c.tipo, 'cliente');
  assert.strictEqual(c.rol, 'Cliente');
  lanza(() => App.Acceso.iniciarSesion('ana@hnoscalvo.es', 'mala'), /incorrect/i);
  lanza(() => App.Acceso.iniciarSesion('nadie@hnoscalvo.es', 'demo1234'), /incorrect/i);
  lanza(() => App.Acceso.iniciarSesion('joseluis', 'demo1234'), /correo/i);
});

test('Dominio del personal: obligatorio en altas de empleados y prohibido para clientes', () => {
  const App = app();
  const base = { nombre: 'X', nombreUsuario: 'xx1', telefono: '600000000', rol: 'Repartidor', contrasenaTemporal: 'temp123' };
  lanza(() => App.GestorUsuarios.añadirUsuario(Object.assign({}, base, { email: 'x@gmail.com' })), /hnoscalvo/i);
  lanza(() => App.GestorUsuarios.añadirUsuario(Object.assign({}, base, { email: 'julia@hnoscalvo.es' })), /correo/i);
  const u = App.GestorUsuarios.añadirUsuario(Object.assign({}, base, { email: 'xx1@hnoscalvo.es' }));
  assert.strictEqual(App.Acceso.iniciarSesion('xx1@hnoscalvo.es', 'temp123').id, u.id);
  lanza(() => App.GestorClientes.añadirCliente({ nombre: 'P', dni: '12345678Z', telefono: '600000001', correo: 'p@hnoscalvo.es', contrasena: 'abcdef' }, true), /personal/i);
});

test('WhatsApp a gerencia: pedido nuevo, entrega, ausencia, cancelación y fin de ruta', () => {
  const App = app(); const s = App.store.state;
  const G = () => s.notificaciones.filter(n => n.para === 'gerencia');
  const g0 = G().length;
  const p = App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 1, cantidad: 2 }], entrega(App));
  const nuevo = G()[G().length - 1];
  assert.strictEqual(G().length, g0 + 1);
  assert.match(nuevo.mensaje, new RegExp(p.codigo));
  assert.match(nuevo.mensaje, /María López/);
  const conf = s.notificaciones.filter(n => n.idPedido === p.id && n.para === 'cliente:1');
  assert.strictEqual(conf.length, 1, 'el cliente recibe su confirmación');
  App.GestorPedidos.registrarPedidoManual(2, [{ idProducto: 3, cantidad: 1 }], entrega(App), 'Teléfono', 3);
  assert.strictEqual(G().length, g0 + 2);
  App.GestorReparto.marcarPedidoEntregado(7, 'Efectivo');
  assert.match(G()[G().length - 1].mensaje, /PED-0007.*entregado/i);
  App.GestorPedidos.entregarEnTienda('PED-0006', 'Tarjeta');
  assert.match(G()[G().length - 1].mensaje, /PED-0006/);
  App.GestorReparto.finalizarRuta(1);
  assert.match(G()[G().length - 1].mensaje, /Ruta #1 finalizada/);
  App.GestorPedidos.cancelarPedido(p.codigo);
  assert.match(G()[G().length - 1].mensaje, /cancelado/i);
});

test('Bandeja de WhatsApp por sesión y no leídos', () => {
  const App = app(); const N = App.GestorNotificaciones;
  const ger = { tipo: 'personal', id: 2 }, cli = { tipo: 'cliente', id: 1 }, mos = { tipo: 'personal', id: 3 };
  assert.ok(N.bandeja(ger).every(n => n.para === 'gerencia'));
  assert.ok(N.bandeja(ger).length >= 1);
  assert.ok(N.bandeja(cli).every(n => n.para === 'cliente:1'));
  assert.strictEqual(N.bandeja(mos).length, 0);
  N.marcarLeidas(ger);
  assert.strictEqual(N.noLeidas(ger).length, 0);
  App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 1, cantidad: 1 }], entrega(App));
  assert.strictEqual(N.noLeidas(ger).length, 1);
  assert.strictEqual(N.noLeidas({ tipo: 'personal', id: 1 }).length >= 1, true, 'cada gerente tiene sus propios no leídos');
  App.GestorUsuarios.recuperarContrasena('ana@hnoscalvo.es');
  assert.strictEqual(N.bandeja(mos).length, 1);
});

test('iniciarPreparacion tiene en cuenta lo reservado por otros pedidos en preparación', () => {
  const App = app(); const s = App.store.state;
  const linea = s.lineasStock.find(l => l.tipo === 'producto' && l.idArticulo === 9);   // Bizcocho: 6 ud, 1 ya en preparación (PED-0003)
  const p = App.GestorPedidos.realizarPedidoOnline(1, [{ idProducto: 9, cantidad: 6 }], entrega(App));
  lanza(() => App.GestorPedidos.iniciarPreparacion(p.codigo), /stock/i);
  assert.strictEqual(p.estado, 'Pendiente');
});

test('Secuencia Notificar al cliente: planificar y finalizar no cambian la disponibilidad; la actualiza el repartidor', () => {
  const App = app(); const luis = App.store.byId('usuarios', 6);
  const r = App.GestorReparto.planificarRuta(App.hoy(), 6, [4], 'Capilla', '09:00');
  assert.strictEqual(luis.disponible, true, 'planificar no la cambia');
  App.GestorReparto.iniciarRuta(r.id);
  App.GestorReparto.actualizarDisponibilidad(6, false);
  App.GestorReparto.marcarPedidoEntregado(4, 'Efectivo');
  App.GestorReparto.finalizarRuta(r.id);
  assert.strictEqual(luis.disponible, false, 'finalizarRuta no la cambia');
  App.GestorReparto.actualizarDisponibilidad(6, true);
  assert.strictEqual(luis.disponible, true);
});

test('Diagrama LineaStock: Agotado marca el producto no disponible y pasar a Disponible lo vuelve a marcar', () => {
  const App = app(); const s = App.store.state;
  const flores = App.store.byId('productos', 11);
  assert.strictEqual(flores.disponible, false, 'semilla: Flores fritas agotado → no disponible');
  App.GestorStock.ajustarStock(11, 10, 'Error de conteo');           // Agotado → Disponible / marcar disponible
  assert.strictEqual(flores.disponible, true);
  App.GestorStock.ajustarStock(11, 0, 'Merma');                       // Disponible → Agotado / marcar no disponible
  assert.strictEqual(flores.disponible, false);
  App.GestorStock.ajustarStock(11, 2, 'Error de conteo');             // Agotado → Stock bajo / solo alerta
  assert.strictEqual(App.store.byId('lineasStock', 11).estado, 'Stock bajo');
  assert.strictEqual(flores.disponible, false, 'el diagrama no marca disponible en Agotado → Stock bajo');
  const ingr = s.lineasStock.find(l => l.tipo === 'ingrediente' && l.idArticulo === 1);
  App.GestorStock.ajustarStock(ingr.id, 0, 'Merma');                  // ingredientes no tienen flag de venta
  assert.strictEqual(ingr.estado, 'Agotado');
});
