/* Store: estado global, persistencia en localStorage y datos semilla. */
(function (root) {
  'use strict';
  var App = root.App = root.App || {};
  var KEY = 'calvo-demo-v1';
  var VERSION = 3;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  App.hoy = function () { return fmtDate(new Date()); };
  App.diaRel = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return fmtDate(d); };
  App.ahora = function () { var d = new Date(); return fmtDate(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  function ErrorNegocio(msg, campos) {
    this.name = 'ErrorNegocio'; this.message = msg; this.campos = campos || null;
  }
  ErrorNegocio.prototype = Object.create(Error.prototype);
  App.ErrorNegocio = ErrorNegocio;
  App.err = function (msg, campos) { throw new ErrorNegocio(msg, campos); };

  function seed() {
    var hoy = App.hoy(), ayer = App.diaRel(-1), manana = App.diaRel(1), haceMes = App.diaRel(-40);
    var s = {
      version: VERSION, seq: {},
      sim: { apiCaida: false, obradorOffline: false },
      sesion: null, ui: { demoBar: true, sesiones: [], waVistoPor: {} },
      usuarios: [
        { id: 1, nombre: 'José Luis', apellidos: 'Calvo', nombreUsuario: 'joseluis', contrasena: 'demo1234', telefono: '645906494', email: 'joseluis@hnoscalvo.es', rol: 'Gerente', activo: true },
        { id: 2, nombre: 'Julia', apellidos: 'Fernández', nombreUsuario: 'julia', contrasena: 'demo1234', telefono: '645906495', email: 'julia@hnoscalvo.es', rol: 'Gerente', activo: true },
        { id: 3, nombre: 'Ana', apellidos: 'Ruiz', nombreUsuario: 'ana.mostrador', contrasena: 'demo1234', telefono: '611200300', email: 'ana@hnoscalvo.es', rol: 'PersonalMostrador', activo: true, turno: 'Mañana' },
        { id: 4, nombre: 'Pedro', apellidos: 'Sánchez', nombreUsuario: 'obrador', contrasena: 'demo1234', telefono: '611200301', email: 'pedro@hnoscalvo.es', rol: 'OperarioObrador', activo: true, turno: 'Noche' },
        { id: 5, nombre: 'José Francisco', apellidos: 'Calvo', nombreUsuario: 'josefrancisco', contrasena: 'demo1234', telefono: '611200302', email: 'jfrancisco@hnoscalvo.es', rol: 'Repartidor', activo: true, vehiculo: 'Furgoneta Citroën Berlingo', disponible: false },
        { id: 6, nombre: 'Luis', apellidos: 'Gómez', nombreUsuario: 'repartidor2', contrasena: 'demo1234', telefono: '611200303', email: 'luis@hnoscalvo.es', rol: 'Repartidor', activo: true, vehiculo: 'Furgoneta Renault Kangoo', disponible: true }
      ],
      clientes: [
        { id: 1, nombre: 'María López', dni: '08812345A', telefono: '600111222', direccion: 'C/ Real 12, Peñalsordo', correo: 'maria@demo.es', contrasena: 'demo1234', activo: true },
        { id: 2, nombre: 'Bar El Cruce', dni: 'B06555111', telefono: '600333444', direccion: 'Av. de Extremadura 5, Peñalsordo', correo: 'bar@demo.es', contrasena: 'demo1234', activo: true },
        { id: 3, nombre: 'Antonio Pérez', dni: '08898765B', telefono: '600555666', direccion: 'C/ Iglesia 3, Capilla', correo: 'antonio@demo.es', contrasena: 'demo1234', activo: true },
        { id: 4, nombre: 'Carmen Díaz', dni: '08876543C', telefono: '600777888', direccion: 'C/ Nueva 8, Zarza-Capilla', correo: 'carmen@demo.es', contrasena: 'demo1234', activo: true }
      ],
      productos: [], precios: [], ingredientes: [], lineasStock: [],
      proveedores: [
        { id: 1, nombre: 'Harinera del Guadiana S.L.', nifCif: 'B06111111', telefono: '924111222', correo: 'pedidos@harineraguadiana.es', activo: true },
        { id: 2, nombre: 'Levaduras Extremeñas S.A.', nifCif: 'A06222222', telefono: '924333444', correo: 'ventas@levadurasext.es', activo: true },
        { id: 3, nombre: 'Distribuciones La Serena S.L.', nifCif: 'B06333333', telefono: '924555666', correo: 'info@dlaserena.es', activo: true }
      ],
      albaranes: [], ajustes: [], pedidos: [], rutas: [], notificaciones: [],
      tiposMasa: [], calculos: []
    };

    var prods = [
      ['Pan candeal', 'Pieza de 500 g de miga prieta, elaborado a la manera tradicional.', 'Pan', 'unidad', 'Gluten', 4, 1.20, 40],
      ['Pan de pueblo', 'Hogaza de 1 kg con masa madre y corteza gruesa.', 'Pan', 'unidad', 'Gluten', 4, 2.40, 25],
      ['Barra de pan', 'Barra de 250 g, crujiente.', 'Pan', 'unidad', 'Gluten', 4, 0.90, 60],
      ['Torta de aceite', 'Torta de 400 g con aceite de oliva.', 'Pan', 'unidad', 'Gluten', 4, 1.80, 18],
      ['Pan integral', 'Pieza de 500 g de harina integral.', 'Pan', 'unidad', 'Gluten', 4, 1.60, 12],
      ['Magdalenas (docena)', 'Magdalenas caseras de aceite.', 'Bollería', 'docena', 'Gluten, huevo, leche', 10, 4.50, 15],
      ['Perrunillas (½ kg)', 'Dulce tradicional extremeño de manteca.', 'Dulces tradicionales', '½ kg', 'Gluten, huevo', 10, 6.00, 10],
      ['Roscas fritas (½ kg)', 'Roscas fritas de anís.', 'Dulces tradicionales', '½ kg', 'Gluten, huevo', 10, 5.50, 8],
      ['Bizcocho casero', 'Bizcocho de 800 g.', 'Bollería', 'unidad', 'Gluten, huevo, leche', 10, 7.00, 6],
      ['Hojaldres (½ kg)', 'Hojaldres de manteca.', 'Bollería', '½ kg', 'Gluten', 10, 6.50, 3],
      ['Flores fritas (docena)', 'Flores de sartén con miel.', 'Dulces tradicionales', 'docena', 'Gluten, huevo, leche', 10, 5.00, 0],
      ['Rosquillas de anís (½ kg)', 'Rosquillas al horno.', 'Dulces tradicionales', '½ kg', 'Gluten, huevo', 10, 5.00, 9]
    ];
    var mins = [10, 6, 15, 5, 4, 4, 3, 3, 2, 5, 3, 3];
    prods.forEach(function (p, i) {
      var id = i + 1;
      s.productos.push({ id: id, nombre: p[0], descripcion: p[1], categoria: p[2], unidadVenta: p[3], alergenos: p[4], iva: p[5], disponible: true });
      s.precios.push({ id: id * 2 - 1, idProducto: id, importe: Math.round(p[6] * 0.95 * 100) / 100, fechaInicio: haceMes, fechaFin: App.diaRel(-10), vigente: false });
      s.precios.push({ id: id * 2, idProducto: id, importe: p[6], fechaInicio: App.diaRel(-9), fechaFin: null, vigente: true });
      s.lineasStock.push({ id: id, tipo: 'producto', idArticulo: id, cantidad: p[7], stockMinimo: mins[i], unidad: 'ud', estado: '', ultimaActualizacion: App.ahora() });
    });

    var ings = [
      ['Harina de trigo', 'kg', 'Gluten', 350, 100],
      ['Agua', 'l', '', null, null],
      ['Sal', 'kg', '', 25, 5],
      ['Levadura fresca', 'kg', '', 3, 4],
      ['Azúcar', 'kg', '', 60, 20],
      ['Aceite de oliva', 'l', '', 40, 10],
      ['Huevos', 'ud', 'Huevo', 0, 60],
      ['Manteca de cerdo', 'kg', '', 15, 5]
    ];
    ings.forEach(function (g, i) {
      var id = i + 1;
      s.ingredientes.push({ id: id, nombre: g[0], unidadMedida: g[1], alergenos: g[2] });
      if (g[3] !== null) {
        s.lineasStock.push({ id: 100 + id, tipo: 'ingrediente', idArticulo: id, cantidad: g[3], stockMinimo: g[4], unidad: g[1], estado: '', ultimaActualizacion: App.ahora() });
      }
    });
    s.lineasStock.forEach(function (l) {
      l.estado = l.cantidad === 0 ? 'Agotado' : (l.cantidad <= l.stockMinimo ? 'Stock bajo' : 'Disponible');
      if (l.tipo === 'producto' && l.estado === 'Agotado') s.productos[l.idArticulo - 1].disponible = false;
    });

    s.albaranes.push({ id: 1, numero: 'ALB-2026-0412', idProveedor: 1, fecha: App.diaRel(-6), observaciones: '', lineas: [{ idLineaStock: 101, cantidad: 200, precio: 0.55 }], total: 110 });
    s.albaranes.push({ id: 2, numero: 'DLS-1180', idProveedor: 3, fecha: App.diaRel(-3), observaciones: 'Entrega de mañana', lineas: [{ idLineaStock: 105, cantidad: 50, precio: 0.95 }, { idLineaStock: 106, cantidad: 20, precio: 4.2 }], total: 131.5 });

    s.tiposMasa = [
      { id: 1, nombre: 'Pan candeal', descripcion: 'Masa dura tradicional, refinada.', hidratacion: 0.58, pesoPorPieza: 0.5, mermaCoccion: 0.12, tiempoFermentacionMin: 90,
        ingredientes: [{ idIngrediente: 3, porcentaje: 0.02 }, { idIngrediente: 4, porcentaje: 0.015 }] },
      { id: 2, nombre: 'Torta de aceite', descripcion: 'Masa hidratada con aceite de oliva.', hidratacion: 0.65, pesoPorPieza: 0.4, mermaCoccion: 0.10, tiempoFermentacionMin: 120,
        ingredientes: [{ idIngrediente: 3, porcentaje: 0.022 }, { idIngrediente: 4, porcentaje: 0.012 }, { idIngrediente: 6, porcentaje: 0.08 }] },
      { id: 3, nombre: 'Masa de bollería', descripcion: 'Masa enriquecida para bollos y hojaldres.', hidratacion: 0.30, pesoPorPieza: 0.06, mermaCoccion: 0.08, tiempoFermentacionMin: 150,
        ingredientes: [{ idIngrediente: 5, porcentaje: 0.25 }, { idIngrediente: 8, porcentaje: 0.15 }, { idIngrediente: 4, porcentaje: 0.03 }, { idIngrediente: 3, porcentaje: 0.01 }] }
    ];

    function linea(idProducto, cantidad) {
      var pr = s.precios.filter(function (x) { return x.idProducto === idProducto && x.vigente; })[0];
      var prod = s.productos[idProducto - 1];
      return { idProducto: idProducto, cantidad: cantidad, precioUnitario: pr.importe, iva: prod.iva, notas: '' };
    }
    function tot(lineas) {
      var t = 0; lineas.forEach(function (l) { t += l.cantidad * l.precioUnitario * (1 + l.iva / 100); });
      return Math.round(t * 100) / 100;
    }
    var n = 0;
    function ped(o) {
      n++;
      var cli = s.clientes[o.idCliente - 1];
      var p = {
        id: n, codigo: 'PED-' + ('000' + n).slice(-4), tipo: o.tipo, idCliente: o.idCliente,
        fechaCreacion: o.creado || (ayer + 'T19:30'), fechaEntrega: o.entrega,
        entregaADomicilio: !!o.dom, direccionEntrega: o.dom ? cli.direccion : '', telefono: cli.telefono,
        estado: o.estado, lineas: o.lineas, total: tot(o.lineas), stockDescontado: !!o.desc,
        observaciones: o.obs || '', idRuta: o.idRuta || null, cobro: null,
        canalOrigen: o.canal || null, idPersonal: o.tipo === 'manual' ? 3 : null,
        metodoPago: o.tipo === 'online' ? 'Pago en la entrega' : null,
        historial: [{ fecha: o.creado || (ayer + 'T19:30'), estado: 'Pendiente', nota: 'Pedido confirmado' }]
      };
      if (o.estado !== 'Pendiente') p.historial.push({ fecha: App.ahora(), estado: o.estado, nota: '' });
      s.pedidos.push(p);
      return p;
    }
    ped({ tipo: 'online', idCliente: 1, entrega: manana + 'T09:00', dom: true, estado: 'Pendiente', lineas: [linea(1, 2), linea(6, 1)] });
    ped({ tipo: 'manual', canal: 'WhatsApp', idCliente: 2, entrega: manana + 'T07:30', dom: true, estado: 'Pendiente', lineas: [linea(3, 20), linea(2, 4)], obs: 'Dejar en la puerta trasera' });
    ped({ tipo: 'manual', canal: 'Teléfono', idCliente: 3, entrega: hoy + 'T12:00', dom: false, estado: 'En preparación', lineas: [linea(9, 1)] });
    ped({ tipo: 'online', idCliente: 4, entrega: hoy + 'T11:00', dom: true, estado: 'Listo', desc: true, lineas: [linea(7, 1), linea(1, 2)] });
    ped({ tipo: 'manual', canal: 'Teléfono', idCliente: 3, entrega: hoy + 'T11:30', dom: true, estado: 'Listo', desc: true, lineas: [linea(2, 1), linea(4, 2)] });
    ped({ tipo: 'online', idCliente: 1, entrega: hoy + 'T13:00', dom: false, estado: 'Listo', desc: true, lineas: [linea(12, 1)] });
    ped({ tipo: 'manual', canal: 'WhatsApp', idCliente: 2, entrega: hoy + 'T08:30', dom: true, estado: 'En reparto', desc: true, idRuta: 1, lineas: [linea(3, 15), linea(4, 3)] });
    ped({ tipo: 'online', idCliente: 4, entrega: hoy + 'T08:45', dom: true, estado: 'Pendiente de reprogramar', desc: true, lineas: [linea(5, 2)] });
    ped({ tipo: 'online', idCliente: 1, entrega: ayer + 'T09:00', dom: true, estado: 'Entregado', desc: true, creado: App.diaRel(-2) + 'T18:00', lineas: [linea(1, 1), linea(8, 1)] });
    ped({ tipo: 'online', idCliente: 3, entrega: ayer + 'T10:00', dom: false, estado: 'Cancelado', creado: App.diaRel(-2) + 'T20:15', lineas: [linea(10, 1)] });
    s.pedidos[8].cobro = 'Efectivo';

    s.rutas.push({ id: 1, fecha: hoy, horaSalida: '08:00', zona: 'Peñalsordo / Zarza-Capilla', idRepartidor: 5, estado: 'en curso',
      puntos: [
        { idPedido: 8, orden: 1, direccion: s.pedidos[7].direccionEntrega, horaEstimada: '08:15', estado: 'no entregado', motivo: 'Cliente ausente' },
        { idPedido: 7, orden: 2, direccion: s.pedidos[6].direccionEntrega, horaEstimada: '08:30', estado: 'pendiente', motivo: '' }
      ] });

    var nid = 0;
    function noti(tipo, dest, tel, msg, estado, idPedido, fecha, para) {
      s.notificaciones.push({ id: ++nid, tipo: tipo, destinatario: dest, telefonoDestino: tel, mensaje: msg, fechaEnvio: fecha || App.ahora(), estado: estado, idPedido: idPedido || null, para: para });
    }
    noti('Confirmación', 'María López', '600111222', 'Hola María, tu pedido PED-0001 ha sido confirmado. Entrega: ' + manana + ' 09:00. ¡Gracias! — Panadería H.Nos Calvo', 'enviada', 1, ayer + 'T19:31', 'cliente:1');
    noti('Nuevo pedido', 'Gerencia', '645906494', '🆕 Nuevo pedido PED-0001 (web) de María López: 2× Pan candeal, 1× Magdalenas (docena). Total 7,45 €. Domicilio el ' + manana + ' a las 09:00.', 'enviada', 1, ayer + 'T19:31', 'gerencia');
    noti('Confirmación', 'Bar El Cruce', '600333444', 'Hola, tu pedido PED-0002 ha sido registrado. Entrega: ' + manana + ' 07:30. — Panadería H.Nos Calvo', 'enviada', 2, ayer + 'T19:40', 'cliente:2');
    noti('Nuevo pedido', 'Gerencia', '645906494', '🆕 Nuevo pedido PED-0002 (whatsapp) de Bar El Cruce: 20× Barra de pan, 4× Pan de pueblo. Domicilio el ' + manana + ' a las 07:30.', 'enviada', 2, ayer + 'T19:40', 'gerencia');
    noti('En reparto', 'Bar El Cruce', '600333444', 'Tu pedido PED-0007 ha salido en reparto. Llegada estimada 08:30.', 'enviada', 7, hoy + 'T08:00', 'cliente:2');
    noti('Cliente ausente', 'Carmen Díaz', '600777888', 'Hemos intentado entregar tu pedido PED-0008 y no estabas. Te llamaremos para reprogramarlo.', 'enviada', 8, hoy + 'T08:16', 'cliente:4');
    noti('No entregado', 'Gerencia', '645906494', '⚠️ PED-0008 no entregado a Carmen Díaz (cliente ausente). Queda pendiente de reprogramar.', 'enviada', 8, hoy + 'T08:16', 'gerencia');
    noti('Alerta stock', 'Gerencia', '645906494', '⚠️ Stock bajo: Levadura fresca (3 kg, mínimo 4 kg).', 'pendiente de reenvío', null, hoy + 'T06:10', 'gerencia');

    s.calculos.push({ id: 1, fecha: hoy + 'T00:30', idTipoMasa: 1, numeroPiezas: 200, pesoTotal: 113.64, numeroTandas: 1, temperaturaAmbiente: 22, humedadRelativa: 65,
      gramosPorIngrediente: { 'Harina de trigo': 70476, 'Agua': 40703, 'Sal': 1410, 'Levadura fresca': 1120 }, confirmado: true, sincronizado: true, avisosStock: [], idUsuario: 4 });

    s.seq = { usuarios: 6, clientes: 4, productos: 12, precios: 24, ingredientes: 8, lineasStock: 200, proveedores: 3, albaranes: 2, ajustes: 0, pedidos: n, rutas: 1, notificaciones: nid, tiposMasa: 3, calculos: 1 };
    return s;
  }

  var memoria = false;
  function storage() {
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  /* La sesión activa es propia de cada ventana (sessionStorage): así se pueden tener
     dos ventanas lado a lado con actores distintos sobre los mismos datos. */
  var SKEY = 'calvo-sesion-activa';
  function sesionVentana() {
    try { var v = root.sessionStorage && root.sessionStorage.getItem(SKEY); return v === null || v === undefined ? undefined : JSON.parse(v); }
    catch (e) { return undefined; }
  }
  function guardarSesionVentana(s) {
    try { if (root.sessionStorage) root.sessionStorage.setItem(SKEY, JSON.stringify(s || null)); } catch (e) { /* sin sessionStorage */ }
  }
  var store = {
    state: null,
    persistente: true,
    seed: seed,
    load: function () {
      var raw = null, ls = storage();
      try { raw = ls ? ls.getItem(KEY) : null; } catch (e) { memoria = true; }
      var st = null;
      if (raw) { try { st = JSON.parse(raw); } catch (e) { st = null; } }
      if (!st || st.version !== VERSION || !Array.isArray(st.pedidos)) { st = seed(); this.state = st; this.save(); }
      else this.state = st;
      var sv = sesionVentana();
      if (sv !== undefined) this.state.sesion = sv;
      this.state.ui.sesiones = this.state.ui.sesiones || [];
      this.persistente = !memoria && !!ls;
      return this.state;
    },
    save: function () {
      var ls = storage();
      try { if (ls) ls.setItem(KEY, JSON.stringify(this.state)); else memoria = true; }
      catch (e) { memoria = true; }
      guardarSesionVentana(this.state.sesion);
      this.persistente = !memoria && !!ls;
      if (typeof this.onChange === 'function') this.onChange();
    },
    /** Restaura los datos de ejemplo conservando las sesiones abiertas (los ids de la semilla son estables). */
    /** «Día nuevo»: la panadería recién abierta. Borra pedidos, rutas, WhatsApp, producción y ajustes;
        conserva catálogo, stock, clientes, empleados, proveedores, recetas y las sesiones abiertas. */
    limpiarDia: function () {
      var s = this.state;
      s.pedidos = []; s.rutas = []; s.notificaciones = []; s.calculos = []; s.ajustes = [];
      ['pedidos', 'rutas', 'notificaciones', 'calculos', 'ajustes'].forEach(function (k) { s.seq[k] = 0; });
      s.usuarios.forEach(function (u) { if (u.rol === 'Repartidor') u.disponible = true; });
      s.ui.waVistoPor = {}; s.ui.waVistas = 0; s.ui.carritos = {};
      this.save();
      return s;
    },
    reset: function () {
      var prev = this.state;
      this.state = seed();
      if (prev && prev.ui) { this.state.ui.demoBar = prev.ui.demoBar; this.state.ui.sesiones = prev.ui.sesiones || []; this.state.sesion = prev.sesion; }
      this.save();
      return this.state;
    },
    nextId: function (entity) { var s = this.state.seq; s[entity] = (s[entity] || 0) + 1; return s[entity]; },
    byId: function (col, id) { id = Number(id); var a = this.state[col]; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  };
  App.store = store;
})(typeof window !== 'undefined' ? window : this);
