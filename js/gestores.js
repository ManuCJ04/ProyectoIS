/* Clases gestoras (Entrega 6). Son las únicas que modifican el estado; las vistas solo las invocan. */
(function (root) {
  'use strict';
  var App = root.App = root.App || {};
  var M = function () { return App.model; };
  var S = function () { return App.store.state; };
  var err = function (m, c) { return App.err(m, c); };
  var save = function () { App.store.save(); };
  var byId = function (c, id) { return App.store.byId(c, id); };
  var r2 = function (x) { return Math.round(x * 100) / 100; };
  var txt = function (v) { return String(v == null ? '' : v).trim(); };
  var fechaCorta = function (f) { var d = String(f).slice(0, 10).split('-'); return d[2] + '/' + d[1] + ' a las ' + String(f).slice(11, 16); };
  var ROLES = ['Gerente', 'PersonalMostrador', 'Repartidor', 'OperarioObrador'];
  var DOMINIO = 'hnoscalvo.es';

  /* ───────────── Acceso único: el dominio del correo decide personal / cliente ───────────── */
  var Acceso = {
    DOMINIO: DOMINIO,
    esPersonal: function (correo) { return new RegExp('@' + DOMINIO.replace('.', '\\.') + '$', 'i').test(txt(correo)); },
    /** CU-01 (personal) o CU-06 (cliente) según el dominio. Devuelve {tipo, rol, id, nombre}. */
    iniciarSesion: function (correo, contrasena) {
      correo = txt(correo);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) err('Introduce un correo electrónico válido.', { correo: 'Correo no válido.' });
      if (this.esPersonal(correo)) {
        var u = GestorUsuarios.iniciarSesion(correo, contrasena);
        return { tipo: 'personal', rol: u.rol, id: u.id, nombre: u.nombre };
      }
      var c = GestorClientes.iniciarSesionCliente(correo, contrasena);
      return { tipo: 'cliente', rol: 'Cliente', id: c.id, nombre: c.nombre };
    },
    /** CU-03: envía por WhatsApp un enlace de restablecimiento al teléfono asociado al correo. */
    recuperarContrasena: function (correo) {
      if (this.esPersonal(correo)) return GestorUsuarios.recuperarContrasena(correo);
      var c = S().clientes.filter(function (x) { return x.activo && x.correo.toLowerCase() === txt(correo).toLowerCase(); })[0];
      if (!c) err('No hay ninguna cuenta activa con ese correo.', { correo: 'Correo no encontrado.' });
      GestorNotificaciones.notificar('Recuperar contraseña', c.nombre, c.telefono, '🔑 Enlace para restablecer tu contraseña: https://hnoscalvo.es/reset/' + Math.random().toString(36).slice(2, 8), null, 'cliente:' + c.id);
      save();
      return true;
    }
  };

  /* ───────────── ApiWhatsApp (sistema externo simulado) ───────────── */
  var ApiWhatsApp = {
    comprobarConexion: function () { return !S().sim.apiCaida; },
    enviarMensaje: function (telefono, mensaje) { return this.comprobarConexion() && !!telefono && !!mensaje; }
  };

  /* ───────────── GestorNotificaciones ─────────────
     Cada Notificacion tiene un destino («para»): 'cliente:<id>', 'personal:<id>' o 'gerencia'
     (los mensajes a gerencia llegan a todos los gerentes activos). */
  var GestorNotificaciones = {
    notificar: function (tipo, destinatario, telefono, mensaje, idPedido, para) {
      var n = { id: App.store.nextId('notificaciones'), tipo: tipo, destinatario: destinatario, telefonoDestino: telefono,
        mensaje: mensaje, fechaEnvio: App.ahora(), estado: 'pendiente de reenvío', idPedido: idPedido || null, para: para || null };
      if (ApiWhatsApp.enviarMensaje(telefono, mensaje)) n.estado = 'enviada';
      S().notificaciones.push(n);
      return n.estado === 'enviada';
    },
    _cliente: function (p) { return byId('clientes', p.idCliente) || { nombre: 'Cliente', telefono: p.telefono }; },
    _alCliente: function (p, tipo, mensaje) {
      var c = this._cliente(p);
      return this.notificar(tipo, c.nombre, p.telefono, mensaje, p.id, 'cliente:' + p.idCliente);
    },
    /** Aviso al grupo de gerencia (lo reciben todos los gerentes activos). */
    notificarGerencia: function (tipo, mensaje, idPedido) {
      var gs = S().usuarios.filter(function (u) { return u.rol === 'Gerente' && u.activo; });
      return this.notificar(tipo, 'Gerencia', gs.length ? gs[0].telefono : '645906494', mensaje, idPedido, 'gerencia');
    },
    _resumen: function (p) {
      return p.lineas.map(function (l) { var pr = byId('productos', l.idProducto); return l.cantidad + '× ' + (pr ? pr.nombre : '?'); }).join(', ');
    },
    enviarConfirmacionPedido: function (codigo) {
      var p = GestorPedidos._get(codigo), c = this._cliente(p);
      var f = fechaCorta(p.fechaEntrega);
      return this._alCliente(p, 'Confirmación',
        'Hola ' + c.nombre.split(' ')[0] + ', tu pedido ' + p.codigo + ' ha sido confirmado (' + App.ui_money(p.total) + '). ' +
        (p.entregaADomicilio ? 'Entrega a domicilio el ' : 'Recogida en tienda el ') + f + '. — Panadería H.Nos Calvo');
    },
    notificarNuevoPedido: function (p) {
      var c = this._cliente(p), canal = p.tipo === 'online' ? 'web' : (p.canalOrigen || 'mostrador').toLowerCase();
      return this.notificarGerencia('Nuevo pedido', '🆕 Nuevo pedido ' + p.codigo + ' (' + canal + ') de ' + c.nombre + ': ' + this._resumen(p) +
        '. Total ' + App.ui_money(p.total) + '. ' + (p.entregaADomicilio ? 'Domicilio' : 'Recogida') + ' el ' + fechaCorta(p.fechaEntrega) + '.', p.id);
    },
    notificarEnReparto: function (p) {
      return this._alCliente(p, 'En reparto', '🚚 Tu pedido ' + p.codigo + ' ha salido en reparto. ¡Llegamos en breve!');
    },
    notificarEntrega: function (idPedido) {
      var p = GestorPedidos._get(idPedido), c = this._cliente(p);
      var r = p.idRuta ? byId('rutas', p.idRuta) : null, rep = r ? byId('usuarios', r.idRepartidor) : null;
      var ok = this._alCliente(p, 'Entregado', '✅ Tu pedido ' + p.codigo + ' ha sido entregado. ¡Gracias por confiar en H.Nos Calvo!');
      this.notificarGerencia('Entrega', '✅ ' + p.codigo + ' entregado' + (rep ? ' por ' + rep.nombre : '') + ' a ' + c.nombre + ' (' + (p.cobro || 'sin cobro') + ', ' + App.ui_money(p.total) + ').', p.id);
      return ok;
    },
    notificarEntregaEnTienda: function (p) {
      var c = this._cliente(p);
      this._alCliente(p, 'Entregado', '✅ Has recogido tu pedido ' + p.codigo + '. ¡Gracias por confiar en H.Nos Calvo!');
      return this.notificarGerencia('Entrega', '🏪 ' + p.codigo + ' recogido en tienda por ' + c.nombre + ' (' + p.cobro + ', ' + App.ui_money(p.total) + ').', p.id);
    },
    notificarAusencia: function (p, motivo) {
      var c = this._cliente(p);
      this._alCliente(p, 'Cliente ausente', 'Hemos intentado entregar tu pedido ' + p.codigo + ' y no ha sido posible. Te contactaremos para reprogramarlo.');
      return this.notificarGerencia('No entregado', '⚠️ ' + p.codigo + ' no entregado a ' + c.nombre + ' (' + (motivo || 'cliente ausente') + '). Queda pendiente de reprogramar.', p.id);
    },
    notificarListoRecogida: function (p) {
      return this._alCliente(p, 'Listo para recoger', '🥖 Tu pedido ' + p.codigo + ' ya está listo para recoger en tienda (C/ Salao, 3).');
    },
    notificarCancelacion: function (p) {
      var c = this._cliente(p);
      this._alCliente(p, 'Cancelación', 'Tu pedido ' + p.codigo + ' ha sido cancelado.');
      return this.notificarGerencia('Cancelación', '❌ Pedido ' + p.codigo + ' de ' + c.nombre + ' cancelado (' + App.ui_money(p.total) + ').', p.id);
    },
    notificarFinRuta: function (r) {
      var rep = byId('usuarios', r.idRepartidor);
      var e = r.puntos.filter(function (x) { return x.estado === 'entregado'; }).length;
      return this.notificarGerencia('Fin de ruta', '🏁 Ruta #' + r.id + ' finalizada por ' + (rep ? rep.nombre : '?') + ': ' + e + '/' + r.puntos.length + ' entregados.', null);
    },
    enviarAlertaStock: function (idLinea) {
      var l = byId('lineasStock', idLinea);
      return this.notificarGerencia('Alerta stock', '⚠️ Stock bajo: ' + GestorStock.nombreArticulo(l) + ' (' + l.cantidad + ' ' + l.unidad + ', mínimo ' + l.stockMinimo + ' ' + l.unidad + ').', null);
    },
    reenviarPendientes: function () {
      var n = 0;
      S().notificaciones.forEach(function (x) {
        if (x.estado === 'pendiente de reenvío' && ApiWhatsApp.enviarMensaje(x.telefonoDestino, x.mensaje)) { x.estado = 'enviada'; x.fechaEnvio = App.ahora(); n++; }
      });
      save();
      return n;
    },
    /** Mensajes que recibe una sesión {tipo,id} en su WhatsApp. */
    bandeja: function (ses) {
      if (!ses) return [];
      var ger = false;
      if (ses.tipo === 'personal') { var u = byId('usuarios', ses.id); ger = !!u && u.rol === 'Gerente'; }
      var mia = ses.tipo + ':' + ses.id;
      return S().notificaciones.filter(function (n) { return n.para === mia || (ger && n.para === 'gerencia'); });
    },
    _clave: function (ses) { return ses.tipo + ':' + ses.id; },
    noLeidas: function (ses) {
      var visto = ((S().ui.waVistoPor || {})[this._clave(ses)]) || 0;
      return this.bandeja(ses).filter(function (n) { return n.id > visto; });
    },
    marcarLeidas: function (ses) {
      var ui = S().ui; ui.waVistoPor = ui.waVistoPor || {};
      ui.waVistoPor[this._clave(ses)] = S().notificaciones.reduce(function (m, n) { return Math.max(m, n.id); }, 0);
      save();
    }
  };

  /* ───────────── GestorUsuarios ───────────── */
  var GestorUsuarios = {
    actual: function () { var s = S().sesion; return s && s.tipo === 'personal' ? byId('usuarios', s.id) : null; },
    /** Acepta el correo corporativo (o el nombre de usuario). */
    iniciarSesion: function (identificador, contrasena) {
      var id = txt(identificador).toLowerCase();
      var u = S().usuarios.filter(function (x) { return x.nombreUsuario.toLowerCase() === id || (x.email || '').toLowerCase() === id; })[0];
      if (!u || u.contrasena !== contrasena) err('Usuario o contraseña incorrectos.');
      if (!u.activo) err('El usuario está desactivado. Contacta con la gerencia.');
      S().sesion = { tipo: 'personal', id: u.id }; save();
      return u;
    },
    cerrarSesion: function () { S().sesion = null; save(); },
    recuperarContrasena: function (identificador) {
      var id = txt(identificador).toLowerCase();
      var u = S().usuarios.filter(function (x) { return x.nombreUsuario.toLowerCase() === id || (x.email || '').toLowerCase() === id; })[0];
      if (!u || !u.activo) err('No hay ninguna cuenta activa con ese correo.', { correo: 'Correo no encontrado.' });
      GestorNotificaciones.notificar('Recuperar contraseña', u.nombre, u.telefono, '🔑 Enlace para restablecer tu contraseña: https://hnoscalvo.es/reset/' + Math.random().toString(36).slice(2, 8), null, 'personal:' + u.id);
      save();
      return true;
    },
    cambiarContrasena: function (idUsuario, actual, nueva) {
      var u = byId('usuarios', idUsuario);
      if (u.contrasena !== actual) err('La contraseña actual no es correcta.', { actual: 'Incorrecta.' });
      if (txt(nueva).length < 6) err('La nueva contraseña debe tener al menos 6 caracteres.', { nueva: 'Mínimo 6 caracteres.' });
      u.contrasena = nueva; save();
      return true;
    },
    _validar: function (d, idExcluir) {
      var c = {};
      if (!txt(d.nombre)) c.nombre = 'Obligatorio.';
      if (!/^[a-z0-9._-]{3,}$/i.test(txt(d.nombreUsuario))) c.nombreUsuario = 'Mínimo 3 caracteres (letras, números, . _ -).';
      else if (S().usuarios.some(function (u) { return u.id !== idExcluir && u.nombreUsuario.toLowerCase() === txt(d.nombreUsuario).toLowerCase(); }))
        c.nombreUsuario = 'Ya existe un usuario con ese nombre.';
      if (!M().validarTelefono(d.telefono)) c.telefono = 'Teléfono no válido.';
      var email = txt(d.email).toLowerCase();
      if (!Acceso.esPersonal(email) || !/^[^\s@]+@/.test(email)) c.email = 'El correo del personal debe ser @' + DOMINIO + ' (se usa para iniciar sesión).';
      else if (S().usuarios.some(function (u) { return u.id !== idExcluir && (u.email || '').toLowerCase() === email; })) c.email = 'Ya existe un empleado con ese correo.';
      if (Object.keys(c).length) err(c.nombreUsuario === 'Ya existe un usuario con ese nombre.' ? 'Ya existe un usuario con ese nombre de usuario.'
        : c.email && !c.nombre && !c.nombreUsuario && !c.telefono ? c.email : 'Revisa los campos marcados.', c);
    },
    _gerentesActivos: function () { return S().usuarios.filter(function (u) { return u.rol === 'Gerente' && u.activo; }); },
    añadirUsuario: function (d) {
      this._validar(d, null);
      if (ROLES.indexOf(d.rol) < 0) err('Rol no válido.', { rol: 'Selecciona un rol.' });
      if (txt(d.contrasenaTemporal).length < 6) err('La contraseña temporal debe tener al menos 6 caracteres.', { contrasenaTemporal: 'Mínimo 6 caracteres.' });
      var u = { id: App.store.nextId('usuarios'), nombre: txt(d.nombre), apellidos: txt(d.apellidos), nombreUsuario: txt(d.nombreUsuario),
        contrasena: d.contrasenaTemporal, telefono: txt(d.telefono), email: txt(d.email), rol: d.rol, activo: true };
      if (d.rol === 'Repartidor') { u.vehiculo = txt(d.vehiculo) || 'Sin asignar'; u.disponible = true; }
      if (d.rol === 'PersonalMostrador' || d.rol === 'OperarioObrador') u.turno = d.turno || (d.rol === 'OperarioObrador' ? 'Noche' : 'Mañana');
      S().usuarios.push(u); save();
      return u;
    },
    modificarUsuarioYRol: function (id, datos, rol) {
      var u = byId('usuarios', id);
      var d = Object.assign({}, u, datos || {});
      this._validar(d, u.id);
      rol = rol || u.rol;
      if (u.rol === 'Gerente' && rol !== 'Gerente' && u.activo && this._gerentesActivos().length <= 1)
        err('No se puede quitar el rol al último gerente activo.');
      ['nombre', 'apellidos', 'nombreUsuario', 'telefono', 'email', 'vehiculo', 'turno'].forEach(function (k) { if (datos && datos[k] !== undefined) u[k] = txt(datos[k]); });
      u.rol = rol;
      if (rol === 'Repartidor' && u.disponible === undefined) { u.disponible = true; u.vehiculo = u.vehiculo || 'Sin asignar'; }
      save();
      return true;
    },
    eliminarUsuario: function (id) {
      var u = byId('usuarios', id);
      if (u.rol === 'Gerente' && u.activo && this._gerentesActivos().length <= 1) err('No se puede desactivar al último gerente activo.');
      u.activo = false; save();
      return true;
    },
    reactivarUsuario: function (id) { byId('usuarios', id).activo = true; save(); return true; }
  };

  /* ───────────── GestorClientes ───────────── */
  var GestorClientes = {
    actual: function () { var s = S().sesion; return s && s.tipo === 'cliente' ? byId('clientes', s.id) : null; },
    iniciarSesionCliente: function (correo, contrasena) {
      var c = S().clientes.filter(function (x) { return x.correo.toLowerCase() === txt(correo).toLowerCase(); })[0];
      if (!c || c.contrasena !== contrasena) err('Correo o contraseña incorrectos.');
      if (!c.activo) err('Esta cuenta está dada de baja.');
      S().sesion = { tipo: 'cliente', id: c.id }; save();
      return c;
    },
    _validar: function (d, idExcluir, exigirPass) {
      var c = {};
      if (!txt(d.nombre)) c.nombre = 'Obligatorio.';
      if (!/^([0-9]{8}[A-Z]|[A-Z][0-9]{8}|[XYZ][0-9]{7}[A-Z])$/i.test(txt(d.dni))) c.dni = 'DNI/NIE/CIF no válido.';
      if (!M().validarTelefono(d.telefono)) c.telefono = 'Teléfono no válido (9 dígitos).';
      if (!/^\S+@\S+\.\S+$/.test(txt(d.correo))) c.correo = 'Correo no válido.';
      else if (Acceso.esPersonal(d.correo)) c.correo = 'El dominio @' + DOMINIO + ' está reservado al personal de la panadería.';
      else if (S().clientes.some(function (x) { return x.id !== idExcluir && x.correo.toLowerCase() === txt(d.correo).toLowerCase(); })) c.correo = 'Ya hay un cliente con ese correo.';
      if (exigirPass && txt(d.contrasena).length < 6) c.contrasena = 'Mínimo 6 caracteres.';
      if (Object.keys(c).length) err(c.correo && /reservado/.test(c.correo) ? c.correo : 'Revisa los campos marcados.', c);
    },
    añadirCliente: function (d, desdeWeb) {
      this._validar(d, null, !!desdeWeb);
      var c = { id: App.store.nextId('clientes'), nombre: txt(d.nombre), dni: txt(d.dni).toUpperCase(), telefono: txt(d.telefono),
        direccion: txt(d.direccion), correo: txt(d.correo), contrasena: d.contrasena || 'demo1234', activo: true };
      S().clientes.push(c); save();
      return c;
    },
    modificarCliente: function (id, d) {
      var c = byId('clientes', id);
      this._validar(Object.assign({}, c, d), c.id, false);
      ['nombre', 'dni', 'telefono', 'direccion', 'correo'].forEach(function (k) { if (d[k] !== undefined) c[k] = txt(d[k]); });
      if (d.contrasena) c.contrasena = d.contrasena;
      save();
      return true;
    },
    eliminarCliente: function (id) {
      var activos = S().pedidos.filter(function (p) { return p.idCliente === Number(id) && ['Entregado', 'Cancelado'].indexOf(p.estado) < 0; });
      if (activos.length) err('El cliente tiene ' + activos.length + ' pedido(s) en curso. Cancélalos o espera a su entrega.');
      var c = byId('clientes', id); c.activo = false;
      if (S().sesion && S().sesion.tipo === 'cliente' && S().sesion.id === c.id) S().sesion = null;
      save();
      return true;
    },
    reactivarCliente: function (id) { byId('clientes', id).activo = true; save(); },
    consultarCliente: function (dni) { return S().clientes.filter(function (c) { return c.dni.toUpperCase() === txt(dni).toUpperCase(); })[0] || null; },
    consultarPedidos: function (idCliente) {
      return S().pedidos.filter(function (p) { return p.idCliente === Number(idCliente); }).sort(function (a, b) { return b.id - a.id; });
    }
  };

  /* ───────────── GestorProductos ───────────── */
  var GestorProductos = {
    precioVigente: function (idProducto) {
      return S().precios.filter(function (p) { return p.idProducto === Number(idProducto) && p.vigente; })[0] || null;
    },
    lineaStock: function (idProducto) {
      return S().lineasStock.filter(function (l) { return l.tipo === 'producto' && l.idArticulo === Number(idProducto); })[0] || null;
    },
    consultarCatalogo: function (soloVenta) {
      var self = this;
      return S().productos.filter(function (p) { return !soloVenta || p.disponible; }).map(function (p) {
        var pr = self.precioVigente(p.id), l = self.lineaStock(p.id);
        return Object.assign({}, p, { precio: pr ? pr.importe : 0, precioConIva: pr ? r2(pr.importe * (1 + p.iva / 100)) : 0,
          stock: l ? l.cantidad : 0, estadoStock: l ? l.estado : 'Agotado' });
      });
    },
    seleccionarProducto: function (id) { return byId('productos', id); },
    validarDatos: function (nombre, descripcion, categoria, iva, idExcluir) {
      var c = {}, ivaN = M().parseNum(iva);
      if (!txt(nombre)) c.nombre = 'El nombre es obligatorio.';
      else if (S().productos.some(function (p) { return p.id !== idExcluir && p.nombre.toLowerCase() === txt(nombre).toLowerCase(); })) c.nombre = 'Ya existe un producto con ese nombre.';
      if (!txt(categoria)) c.categoria = 'Selecciona una categoría.';
      if (isNaN(ivaN) || ivaN < 0 || ivaN > 100) c.iva = 'IVA no válido (0–100).';
      return { ok: Object.keys(c).length === 0, campos: c };
    },
    _check: function (v) {
      if (!v.ok) err(v.campos.nombre === 'Ya existe un producto con ese nombre.' ? 'Ya existe un producto con ese nombre.' : 'Datos no válidos: revisa los campos marcados.', v.campos);
    },
    añadirProducto: function (d) {
      this._check(this.validarDatos(d.nombre, d.descripcion, d.categoria, d.iva, null));
      var imp = M().parseNum(d.importe), min = M().parseNum(d.stockMinimo == null || d.stockMinimo === '' ? 5 : d.stockMinimo);
      if (!(imp > 0)) err('El precio debe ser mayor que 0.', { importe: 'Precio no válido.' });
      var p = { id: App.store.nextId('productos'), nombre: txt(d.nombre), descripcion: txt(d.descripcion), categoria: txt(d.categoria),
        unidadVenta: txt(d.unidadVenta) || 'unidad', alergenos: txt(d.alergenos), iva: M().parseNum(d.iva), disponible: true };
      S().productos.push(p);
      S().precios.push({ id: App.store.nextId('precios'), idProducto: p.id, importe: r2(imp), fechaInicio: App.hoy(), fechaFin: null, vigente: true });
      // LineaStock.darDeAltaArticulo(): estado Creado, cantidad 0
      S().lineasStock.push({ id: App.store.nextId('lineasStock'), tipo: 'producto', idArticulo: p.id, cantidad: 0, stockMinimo: isNaN(min) ? 5 : min, unidad: 'ud', estado: 'Creado', ultimaActualizacion: App.ahora() });
      save();
      return p;
    },
    modificarProducto: function (id, nombre, descripcion, categoria, iva, extra) {
      var p = byId('productos', id);
      this._check(this.validarDatos(nombre, descripcion, categoria, iva, p.id));
      p.nombre = txt(nombre); p.descripcion = txt(descripcion); p.categoria = txt(categoria); p.iva = M().parseNum(iva);
      if (extra) {
        if (extra.alergenos !== undefined) p.alergenos = txt(extra.alergenos);
        if (extra.unidadVenta !== undefined) p.unidadVenta = txt(extra.unidadVenta);
        if (extra.disponible !== undefined) p.disponible = !!extra.disponible;
      }
      save();
      return true;
    },
    añadirPrecio: function (idProducto, importe) {
      var imp = M().parseNum(importe);
      if (!(imp > 0)) err('El precio debe ser un número mayor que 0.', { importe: 'Precio no válido.' });
      var hoy = App.hoy();
      S().precios.forEach(function (x) { if (x.idProducto === Number(idProducto) && x.vigente) { x.vigente = false; x.fechaFin = hoy; } });
      var pr = { id: App.store.nextId('precios'), idProducto: Number(idProducto), importe: r2(imp), fechaInicio: hoy, fechaFin: null, vigente: true };
      S().precios.push(pr); save();
      return pr;
    },
    modificarPrecio: function (idProducto, importe) { return this.añadirPrecio(idProducto, importe); },
    historialPrecios: function (idProducto) {
      return S().precios.filter(function (x) { return x.idProducto === Number(idProducto); }).sort(function (a, b) { return b.id - a.id; });
    }
  };

  /* ───────────── GestorStock ───────────── */
  var GestorStock = {
    nombreArticulo: function (l) {
      var a = l.tipo === 'producto' ? byId('productos', l.idArticulo) : byId('ingredientes', l.idArticulo);
      return a ? a.nombre : '?';
    },
    listarStock: function (tipo) {
      var self = this;
      return S().lineasStock.filter(function (l) { return !tipo || l.tipo === tipo; })
        .map(function (l) { return Object.assign({ articulo: self.nombreArticulo(l) }, l); });
    },
    consultarStock: function (idLinea) { return byId('lineasStock', idLinea); },
    listarStockBajo: function () { return this.listarStock().filter(function (l) { return l.estado === 'Stock bajo' || l.estado === 'Agotado'; }); },
    /** Aplica una nueva cantidad y recalcula el estado (diagrama LineaStock v2). Alerta solo al ENTRAR en Stock bajo. */
    _aplicar: function (l, nueva) {
      var antes = l.estado;
      l.cantidad = r2(nueva);
      l.estado = M().estadoLinea(l.cantidad, l.stockMinimo);
      l.ultimaActualizacion = App.ahora();
      if (l.estado === 'Stock bajo' && antes !== 'Stock bajo') GestorNotificaciones.enviarAlertaStock(l.id);
      // Diagrama LineaStock: «/ marcar no disponible» al pasar a Agotado y «/ marcar disponible» al pasar a Disponible
      if (l.tipo === 'producto' && l.estado !== antes) {
        var prod = byId('productos', l.idArticulo);
        if (prod && l.estado === 'Agotado') prod.disponible = false;
        else if (prod && l.estado === 'Disponible' && (antes === 'Agotado' || antes === 'Creado')) prod.disponible = true;
      }
    },
    registrarEntrada: function (idLinea, cantidad) { var l = byId('lineasStock', idLinea); this._aplicar(l, l.cantidad + cantidad); },
    descontarStock: function (idLinea, cantidad) {
      var l = byId('lineasStock', idLinea);
      if (!l || cantidad > l.cantidad) return false;
      this._aplicar(l, l.cantidad - cantidad); save();
      return true;
    },
    registrarMercancia: function (idProveedor, numeroAlbaran, fecha, lineas, observaciones) {
      var c = {};
      var prov = byId('proveedores', idProveedor);
      if (!prov) c.idProveedor = 'Selecciona un proveedor.';
      if (!txt(numeroAlbaran)) c.numero = 'Indica el número de albarán.';
      if (!fecha) c.fecha = 'Indica la fecha de recepción.';
      if (Object.keys(c).length) err('Revisa los campos marcados.', c);
      // Albaran.esDuplicado(): clave compuesta número + proveedor
      var dup = S().albaranes.some(function (a) { return a.idProveedor === Number(idProveedor) && a.numero.toLowerCase() === txt(numeroAlbaran).toLowerCase(); });
      if (dup) err('Albarán duplicado: ya existe el albarán ' + txt(numeroAlbaran) + ' de ' + prov.nombre + '.', { numero: 'Duplicado para este proveedor.' });
      if (!lineas || !lineas.length) err('Añade al menos una línea de artículo.', { lineas: 'Sin líneas.' });
      var limpias = lineas.map(function (l) {
        var cant = M().parseNum(l.cantidad), pre = M().parseNum(l.precio);
        if (!byId('lineasStock', l.idLineaStock)) err('Artículo no encontrado.', { lineas: 'Artículo no encontrado.' });
        if (!(cant > 0)) err('Las cantidades deben ser mayores que 0.', { lineas: 'Cantidad <= 0.' });
        if (isNaN(pre) || pre < 0) err('Precio de compra no válido.', { lineas: 'Precio no válido.' });
        return { idLineaStock: Number(l.idLineaStock), cantidad: cant, precio: pre };
      });
      var total = r2(limpias.reduce(function (a, l) { return a + l.cantidad * l.precio; }, 0));
      var a = { id: App.store.nextId('albaranes'), numero: txt(numeroAlbaran), idProveedor: Number(idProveedor), fecha: fecha, observaciones: txt(observaciones), lineas: limpias, total: total };
      S().albaranes.push(a);
      var self = this;
      limpias.forEach(function (l) { self.registrarEntrada(l.idLineaStock, l.cantidad); });
      save();
      return a;
    },
    ajustarStock: function (idLinea, nuevaCantidad, motivo) {
      var n = M().parseNum(nuevaCantidad);
      if (isNaN(n) || n < 0) err('La cantidad debe ser un número mayor o igual que 0.', { nuevaCantidad: 'Valor >= 0.' });
      if (!txt(motivo)) err('Selecciona el motivo del ajuste.', { motivo: 'Obligatorio.' });
      var l = byId('lineasStock', idLinea);
      var u = GestorUsuarios.actual();
      S().ajustes.push({ id: App.store.nextId('ajustes'), fecha: App.ahora(), idLineaStock: l.id, anterior: l.cantidad, nueva: r2(n), motivo: motivo, idUsuario: u ? u.id : null });
      this._aplicar(l, n); save();
      return true;
    },
    modificarStockMinimo: function (idLinea, minimo) {
      var n = M().parseNum(minimo);
      if (isNaN(n) || n < 0) err('Stock mínimo no válido.', { stockMinimo: 'Valor >= 0.' });
      var l = byId('lineasStock', idLinea); l.stockMinimo = n;
      if (l.estado !== 'Creado') this._aplicar(l, l.cantidad);
      save();
    },
    consultarHistorialCompras: function (idProveedor) {
      return S().albaranes.filter(function (a) { return !idProveedor || a.idProveedor === Number(idProveedor); }).sort(function (a, b) { return b.fecha < a.fecha ? -1 : 1; });
    },
    _validarProv: function (d, idExcluir) {
      var c = {};
      if (!txt(d.nombre)) c.nombre = 'Obligatorio.';
      if (!/^[A-Z][0-9]{8}$|^[0-9]{8}[A-Z]$/i.test(txt(d.nifCif))) c.nifCif = 'NIF/CIF no válido.';
      else if (S().proveedores.some(function (p) { return p.id !== idExcluir && p.nifCif.toUpperCase() === txt(d.nifCif).toUpperCase(); })) c.nifCif = 'Ya existe un proveedor con ese CIF.';
      if (!/^[6789]\d{8}$/.test(txt(d.telefono))) c.telefono = 'Teléfono no válido.';
      if (d.correo && !/^\S+@\S+\.\S+$/.test(txt(d.correo))) c.correo = 'Correo no válido.';
      if (Object.keys(c).length) err('Revisa los campos marcados.', c);
    },
    añadirProveedor: function (d) {
      this._validarProv(d, null);
      var p = { id: App.store.nextId('proveedores'), nombre: txt(d.nombre), nifCif: txt(d.nifCif).toUpperCase(), telefono: txt(d.telefono), correo: txt(d.correo), activo: true };
      S().proveedores.push(p); save();
      return p;
    },
    modificarProveedor: function (id, d) {
      var p = byId('proveedores', id);
      this._validarProv(Object.assign({}, p, d), p.id);
      ['nombre', 'nifCif', 'telefono', 'correo'].forEach(function (k) { if (d[k] !== undefined) p[k] = txt(d[k]); });
      if (d.activo !== undefined) p.activo = !!d.activo;
      save();
      return true;
    }
  };

  /* ───────────── GestorPedidos ───────────── */
  var GestorPedidos = {
    _get: function (ref) {
      var p = typeof ref === 'number' || /^\d+$/.test(String(ref)) ? byId('pedidos', ref)
        : S().pedidos.filter(function (x) { return x.codigo.toUpperCase() === txt(ref).toUpperCase(); })[0];
      if (!p) err('Pedido no encontrado: ' + ref);
      return p;
    },
    _exigir: function (p, metodo) {
      if (!M().puede(p, metodo)) err('El pedido ' + p.codigo + ' está en estado «' + p.estado + '»; esta acción ya no es posible. Actualiza la vista.');
    },
    _cambiarEstado: function (p, estado, nota) {
      p.estado = estado;
      p.historial.push({ fecha: App.ahora(), estado: estado, nota: nota || '' });
    },
    /** Comprueba cada línea contra LineaStock del producto. */
    comprobarDisponibilidad: function (lineas) {
      var falt = [];
      lineas.forEach(function (l) {
        var prod = byId('productos', l.idProducto), ls = GestorProductos.lineaStock(l.idProducto);
        var disp = ls ? ls.cantidad : 0;
        if (!prod || !prod.disponible || l.cantidad > disp) falt.push({ idProducto: l.idProducto, nombre: prod ? prod.nombre : '?', solicitado: l.cantidad, disponible: prod && prod.disponible ? disp : 0 });
      });
      return { ok: falt.length === 0, faltantes: falt };
    },
    _lineas: function (lineas) {
      return lineas.map(function (l) {
        var prod = byId('productos', l.idProducto), pr = GestorProductos.precioVigente(l.idProducto);
        if (!prod || !pr) err('Producto no encontrado.');
        return { idProducto: prod.id, cantidad: Number(l.cantidad), precioUnitario: pr.importe, iva: prod.iva, notas: txt(l.notas) };
      });
    },
    _validar: function (lineas, d) {
      var v = M().validarPedido({ telefono: d.telefono, fechaEntrega: d.fechaEntrega, entregaADomicilio: d.entregaADomicilio, direccionEntrega: d.direccionEntrega, lineas: lineas }, App.ahora());
      if (!v.ok) err('Datos no válidos: revisa los campos marcados.', v.campos);
      var disp = this.comprobarDisponibilidad(lineas);
      if (!disp.ok) err('Stock insuficiente para: ' + disp.faltantes.map(function (f) { return f.nombre + ' (pides ' + f.solicitado + ', hay ' + f.disponible + ')'; }).join('; ') + '.', { lineas: 'Ajusta las cantidades.' });
    },
    _crear: function (tipo, idCliente, lineasIn, d, extra) {
      var cli = byId('clientes', idCliente);
      if (!cli || !cli.activo) err('Cliente no válido.', { idCliente: 'Selecciona un cliente.' });
      var lineas = (lineasIn || []).filter(function (l) { return l && l.idProducto; }).map(function (l) { return { idProducto: Number(l.idProducto), cantidad: Number(l.cantidad), notas: l.notas }; });
      this._validar(lineas, d);
      var ls = this._lineas(lineas);
      var id = App.store.nextId('pedidos');
      var p = Object.assign({
        id: id, codigo: 'PED-' + ('000' + id).slice(-4), tipo: tipo, idCliente: cli.id, fechaCreacion: App.ahora(), fechaEntrega: d.fechaEntrega,
        entregaADomicilio: !!d.entregaADomicilio, direccionEntrega: d.entregaADomicilio ? txt(d.direccionEntrega) : '', telefono: txt(d.telefono),
        estado: 'Pendiente', lineas: ls, total: M().calcularTotal(ls).total, stockDescontado: false, observaciones: txt(d.observaciones),
        idRuta: null, cobro: null, canalOrigen: null, idPersonal: null, metodoPago: null, historial: [{ fecha: App.ahora(), estado: 'Pendiente', nota: 'Pedido confirmado' }]
      }, extra || {});
      S().pedidos.push(p);
      GestorNotificaciones.enviarConfirmacionPedido(p.codigo);
      GestorNotificaciones.notificarNuevoPedido(p);
      save();
      return p;
    },
    realizarPedidoOnline: function (idCliente, lineas, datosEntrega) {
      return this._crear('online', idCliente, lineas, datosEntrega, { metodoPago: datosEntrega.metodoPago || 'Pago en la entrega' });
    },
    registrarPedidoManual: function (idCliente, lineas, datosEntrega, canalOrigen, idPersonal) {
      if (['Teléfono', 'WhatsApp', 'Mostrador'].indexOf(canalOrigen) < 0) err('Selecciona el canal de recepción.', { canalOrigen: 'Obligatorio.' });
      return this._crear('manual', idCliente, lineas, datosEntrega, { canalOrigen: canalOrigen, idPersonal: idPersonal || null });
    },
    consultarEstadoPedido: function (codigo) { return this._get(codigo).estado; },
    modificarPedido: function (codigo, cambios) {
      var p = this._get(codigo);
      this._exigir(p, 'modificarPedido');
      var d = {
        telefono: cambios.telefono !== undefined ? cambios.telefono : p.telefono,
        fechaEntrega: cambios.fechaEntrega !== undefined ? cambios.fechaEntrega : p.fechaEntrega,
        entregaADomicilio: cambios.entregaADomicilio !== undefined ? cambios.entregaADomicilio : p.entregaADomicilio,
        direccionEntrega: cambios.direccionEntrega !== undefined ? cambios.direccionEntrega : p.direccionEntrega
      };
      var lineas = (cambios.lineas || p.lineas).filter(function (l) { return l && l.idProducto; }).map(function (l) { return { idProducto: Number(l.idProducto), cantidad: Number(l.cantidad), notas: l.notas }; });
      this._validar(lineas, d);
      p.lineas = this._lineas(lineas);
      p.total = M().calcularTotal(p.lineas).total;
      p.telefono = txt(d.telefono); p.fechaEntrega = d.fechaEntrega; p.entregaADomicilio = !!d.entregaADomicilio;
      p.direccionEntrega = d.entregaADomicilio ? txt(d.direccionEntrega) : '';
      if (cambios.observaciones !== undefined) p.observaciones = txt(cambios.observaciones);
      p.historial.push({ fecha: App.ahora(), estado: p.estado, nota: 'Pedido modificado' });
      save();
      return true;
    },
    cancelarPedido: function (codigo, motivo) {
      var p = this._get(codigo);
      this._exigir(p, 'cancelarPedido');
      if (p.stockDescontado) {
        p.lineas.forEach(function (l) { var ls = GestorProductos.lineaStock(l.idProducto); if (ls) GestorStock.registrarEntrada(ls.id, l.cantidad); });
        p.stockDescontado = false;
      }
      if (p.idRuta) {
        var r = byId('rutas', p.idRuta);
        if (r) {
          if (r.estado === 'planificada') { r.puntos = r.puntos.filter(function (x) { return x.idPedido !== p.id; }); r.puntos.forEach(function (x, i) { x.orden = i + 1; }); }
          else r.puntos.forEach(function (x) { if (x.idPedido === p.id && x.estado === 'pendiente') { x.estado = 'no entregado'; x.motivo = 'Pedido cancelado'; } });
        }
        p.idRuta = null;
      }
      this._cambiarEstado(p, 'Cancelado', txt(motivo) || 'Cancelado');
      GestorNotificaciones.notificarCancelacion(p);
      save();
      return true;
    },
    /** Unidades de un producto comprometidas por pedidos «En preparación» que aún no han actualizado el stock. */
    _reservado: function (idProducto, excluir) {
      return S().pedidos.filter(function (q) { return q.estado === 'En preparación' && !q.stockDescontado && q !== excluir; })
        .reduce(function (t, q) { return t + q.lineas.filter(function (l) { return l.idProducto === idProducto; }).reduce(function (a, l) { return a + l.cantidad; }, 0); }, 0);
    },
    /** Diagrama de Pedido: iniciarPreparacion() [hay stock disponible]. Solo comprueba; el stock se actualiza al marcar listo. */
    iniciarPreparacion: function (codigo) {
      var p = this._get(codigo), self = this;
      this._exigir(p, 'iniciarPreparacion');
      var falt = p.lineas.filter(function (l) {
        var ls = GestorProductos.lineaStock(l.idProducto);
        return !ls || ls.cantidad - self._reservado(l.idProducto, p) < l.cantidad;
      }).map(function (l) {
        var ls = GestorProductos.lineaStock(l.idProducto), libre = ls ? r2(ls.cantidad - self._reservado(l.idProducto, p)) : 0;
        return byId('productos', l.idProducto).nombre + ' (pide ' + l.cantidad + ', libres ' + Math.max(0, libre) + ')';
      });
      if (falt.length) err('No hay stock disponible para preparar: ' + falt.join('; ') + '.');
      var u = GestorUsuarios.actual();
      this._cambiarEstado(p, 'En preparación', u ? 'Iniciado por ' + u.nombre : '');
      save();
      return true;
    },
    /** Diagrama de Pedido: marcarListo() / actualizar stock. */
    marcarListo: function (codigo) {
      var p = this._get(codigo);
      this._exigir(p, 'marcarListo');
      if (!p.stockDescontado) {
        var disp = this.comprobarDisponibilidad(p.lineas.map(function (l) { return { idProducto: l.idProducto, cantidad: l.cantidad }; }));
        var sinStock = disp.faltantes.filter(function (f) { var ls = GestorProductos.lineaStock(f.idProducto); return !ls || ls.cantidad < f.solicitado; });
        if (sinStock.length) err('No se puede actualizar el stock: ' + sinStock.map(function (f) { return f.nombre + ' (faltan ' + r2(f.solicitado - f.disponible) + ')'; }).join('; ') + '. Registra la producción o un ajuste de stock.');
        p.lineas.forEach(function (l) { GestorStock.descontarStock(GestorProductos.lineaStock(l.idProducto).id, l.cantidad); });
        p.stockDescontado = true;
      }
      this._cambiarEstado(p, 'Listo', p.entregaADomicilio ? 'A la espera de ruta de reparto' : 'Avisado para recogida en tienda');
      if (!p.entregaADomicilio) GestorNotificaciones.notificarListoRecogida(p);
      save();
    },
    entregarEnTienda: function (codigo, cobro) {
      var p = this._get(codigo);
      this._exigir(p, 'entregarEnTienda');
      p.cobro = cobro || 'Efectivo';
      this._cambiarEstado(p, 'Entregado', 'Recogido en tienda (' + p.cobro + ')');
      GestorNotificaciones.notificarEntregaEnTienda(p);
      save();
    },
    reprogramarEntrega: function (codigo, nuevaFecha) {
      var p = this._get(codigo);
      this._exigir(p, 'reprogramarEntrega');
      if (nuevaFecha) {
        if (nuevaFecha <= App.ahora()) err('La nueva fecha debe ser futura.', { fechaEntrega: 'Fecha pasada.' });
        p.fechaEntrega = nuevaFecha;
      }
      p.idRuta = null;
      this._cambiarEstado(p, 'Listo', 'Reprogramado' + (nuevaFecha ? ' para ' + nuevaFecha.replace('T', ' ') : ''));
      save();
    },
    listarPorEstado: function (estado) { return S().pedidos.filter(function (p) { return !estado || p.estado === estado; }); }
  };

  /* ───────────── GestorReparto ───────────── */
  var GestorReparto = {
    pedidosPlanificables: function () { return S().pedidos.filter(function (p) { return p.estado === 'Listo' && p.entregaADomicilio && !p.idRuta; }); },
    repartidoresDisponibles: function () { return S().usuarios.filter(function (u) { return u.rol === 'Repartidor' && u.activo && u.disponible; }); },
    planificarRuta: function (fecha, idRepartidor, idsPedidos, zona, horaSalida) {
      if (!idsPedidos || !idsPedidos.length) err('Selecciona al menos un pedido: no se crean rutas vacías.', { pedidos: 'Sin pedidos.' });
      var rep = byId('usuarios', idRepartidor);
      if (!rep || rep.rol !== 'Repartidor' || !rep.activo || !rep.disponible) err('El repartidor seleccionado no está disponible.', { idRepartidor: 'No disponible.' });
      if (!fecha) err('Indica la fecha de la ruta.', { fecha: 'Obligatorio.' });
      var plan = this.pedidosPlanificables().map(function (p) { return p.id; });
      idsPedidos.forEach(function (id) { if (plan.indexOf(Number(id)) < 0) err('El pedido ' + GestorPedidos._get(id).codigo + ' ya no está listo o ya tiene ruta.'); });
      horaSalida = horaSalida || '09:00';
      var h = horaSalida.split(':').map(Number);
      var r = { id: App.store.nextId('rutas'), fecha: fecha, horaSalida: horaSalida, zona: txt(zona) || 'General', idRepartidor: rep.id, estado: 'planificada', puntos: [] };
      idsPedidos.forEach(function (id, i) {
        var p = byId('pedidos', id), min = h[0] * 60 + h[1] + 15 * (i + 1);
        p.idRuta = r.id;
        r.puntos.push({ idPedido: p.id, orden: i + 1, direccion: p.direccionEntrega, horaEstimada: ('0' + Math.floor(min / 60) % 24).slice(-2) + ':' + ('0' + min % 60).slice(-2), estado: 'pendiente', motivo: '' });
      });
      S().rutas.push(r); save();
      return r;
    },
    quitarPedidoDeRuta: function (idRuta, idPedido) {
      var r = byId('rutas', idRuta);
      if (r.estado !== 'planificada') err('Solo se pueden quitar pedidos de rutas planificadas.');
      r.puntos = r.puntos.filter(function (x) { return x.idPedido !== Number(idPedido); });
      r.puntos.forEach(function (x, i) { x.orden = i + 1; });
      byId('pedidos', idPedido).idRuta = null;
      if (!r.puntos.length) S().rutas = S().rutas.filter(function (x) { return x !== r; });
      save();
    },
    consultarRutaAsignada: function (idRepartidor) {
      var rs = S().rutas.filter(function (r) { return r.idRepartidor === Number(idRepartidor) && r.estado !== 'finalizada'; });
      return rs.filter(function (r) { return r.estado === 'en curso'; })[0] || rs[0] || null;
    },
    iniciarRuta: function (idRuta) {
      var r = byId('rutas', idRuta);
      if (r.estado !== 'planificada') err('La ruta ya está ' + r.estado + '.');
      if (!r.puntos.length) err('La ruta no tiene paradas.');
      r.estado = 'en curso';
      r.puntos.forEach(function (pt) {
        var p = byId('pedidos', pt.idPedido);
        GestorPedidos._exigir(p, 'iniciarRuta');
        GestorPedidos._cambiarEstado(p, 'En reparto', 'Salida de ruta ' + r.zona);
        GestorNotificaciones.notificarEnReparto(p);
      });
      save();
    },
    _punto: function (idPedido) {
      var p = GestorPedidos._get(idPedido), r = p.idRuta ? byId('rutas', p.idRuta) : null;
      var pt = r ? r.puntos.filter(function (x) { return x.idPedido === p.id; })[0] : null;
      return { p: p, r: r, pt: pt };
    },
    marcarPedidoEntregado: function (idPedido, cobro) {
      var o = this._punto(idPedido);
      GestorPedidos._exigir(o.p, 'marcarPedidoEntregado');
      if (o.pt) o.pt.estado = 'entregado';
      o.p.cobro = cobro || 'Sin cobro (pagado)';
      GestorPedidos._cambiarEstado(o.p, 'Entregado', 'Entregado a domicilio (' + o.p.cobro + ')');
      GestorNotificaciones.notificarEntrega(o.p.id);
      save();
      return true;
    },
    registrarClienteAusente: function (idPedido, motivo) {
      var o = this._punto(idPedido);
      GestorPedidos._exigir(o.p, 'clienteAusente');
      if (o.pt) { o.pt.estado = 'no entregado'; o.pt.motivo = txt(motivo) || 'Cliente ausente'; }
      GestorPedidos._cambiarEstado(o.p, 'Pendiente de reprogramar', txt(motivo) || 'Cliente ausente');
      GestorNotificaciones.notificarAusencia(o.p, txt(motivo));
      save();
    },
    finalizarRuta: function (idRuta) {
      var r = byId('rutas', idRuta);
      if (r.estado !== 'en curso') err('Solo se puede finalizar una ruta en curso.');
      var pend = r.puntos.filter(function (x) { return x.estado === 'pendiente'; }).length;
      if (pend) err('Quedan ' + pend + ' parada(s) sin resolver.');
      r.estado = 'finalizada'; r.horaFin = App.ahora().slice(11);
      GestorNotificaciones.notificarFinRuta(r);
      save();
    },
    actualizarDisponibilidad: function (idRepartidor, disponible) {
      var r = this.consultarRutaAsignada(idRepartidor);
      if (disponible && r && r.estado === 'en curso') err('Tienes una ruta en curso; finalízala antes de marcarte disponible.');
      byId('usuarios', idRepartidor).disponible = !!disponible; save();
    }
  };

  /* ───────────── GestorProduccion ───────────── */
  var GestorProduccion = {
    listarTiposMasa: function () { return S().tiposMasa; },
    calcularMasa: function (idTipoMasa, o) {
      var t = byId('tiposMasa', idTipoMasa), c = {};
      if (!t) c.idTipoMasa = 'Selecciona un tipo de masa.';
      var piezas = M().parseNum(o.piezas), peso = M().parseNum(o.pesoKg), temp = M().parseNum(o.temperatura), hum = M().parseNum(o.humedad);
      if (!(piezas > 0) && !(peso > 0)) c.cantidad = 'Indica nº de piezas o peso (> 0).';
      if (isNaN(temp) || temp < -5 || temp > 45) c.temperatura = 'Temperatura entre -5 y 45 °C.';
      if (isNaN(hum) || hum < 0 || hum > 100) c.humedad = 'Humedad entre 0 y 100 %.';
      if (Object.keys(c).length) err('Revisa los campos marcados.', c);
      var res = M().calcularMasa(t, S().ingredientes, { piezas: piezas > 0 ? piezas : 0, pesoKg: peso, temperatura: temp, humedad: hum });
      var offline = S().sim.obradorOffline;
      var calc = { id: null, fecha: App.ahora(), idTipoMasa: t.id, numeroPiezas: res.numeroPiezas, pesoTotal: res.pesoTotal, numeroTandas: res.numeroTandas,
        temperaturaAmbiente: temp, humedadRelativa: hum, hidratacionAjustada: res.hidratacionAjustada, factorLevadura: res.factorLevadura,
        gramosPorIngrediente: res.gramos, confirmado: false, sincronizado: !offline, avisosStock: offline ? null : this.comprobarStock(res.gramos) };
      return calc;
    },
    /** CalculoMasa.comprobarStock(): compara con LineaStock de ingredientes (solo con conexión). */
    comprobarStock: function (gramos) {
      var avisos = [];
      Object.keys(gramos).forEach(function (nombre) {
        var ing = S().ingredientes.filter(function (i) { return i.nombre === nombre; })[0];
        var l = ing && S().lineasStock.filter(function (x) { return x.tipo === 'ingrediente' && x.idArticulo === ing.id; })[0];
        if (l && gramos[nombre] / 1000 > l.cantidad) avisos.push(nombre + ': necesitas ' + r2(gramos[nombre] / 1000) + ' ' + l.unidad + ' y hay ' + l.cantidad + ' ' + l.unidad);
      });
      return avisos;
    },
    confirmarProduccion: function (calc) {
      if (calc.confirmado) err('Este cálculo ya está confirmado.');
      calc.id = App.store.nextId('calculos');
      calc.confirmado = true;
      calc.sincronizado = !S().sim.obradorOffline;
      var u = GestorUsuarios.actual(); calc.idUsuario = u ? u.id : null;
      S().calculos.push(calc); save();
      return calc;
    },
    sincronizar: function () {
      if (S().sim.obradorOffline) return 0;
      var n = 0;
      S().calculos.forEach(function (c) { if (!c.sincronizado) { c.sincronizado = true; n++; } });
      if (n) save();
      return n;
    },
    modificarTipoMasa: function (id, hidratacion, pesoPorPieza, mermaCoccion, extra) {
      var t = byId('tiposMasa', id), c = {};
      var h = M().parseNum(hidratacion), pp = M().parseNum(pesoPorPieza), me = M().parseNum(mermaCoccion);
      if (isNaN(h) || h <= 0 || h > 1.2) c.hidratacion = 'Entre 1 y 120 %.';
      if (!(pp > 0)) c.pesoPorPieza = 'Mayor que 0.';
      if (isNaN(me) || me < 0 || me >= 0.5) c.mermaCoccion = 'Entre 0 y 49 %.';
      var ingr = extra && extra.ingredientes;
      if (ingr && ingr.some(function (i) { return isNaN(i.porcentaje) || i.porcentaje < 0 || i.porcentaje > 1; })) c.ingredientes = 'Porcentajes entre 0 y 100 %.';
      if (Object.keys(c).length) err('Revisa los campos marcados.', c);
      t.hidratacion = h; t.pesoPorPieza = pp; t.mermaCoccion = me;
      if (extra) {
        if (extra.descripcion !== undefined) t.descripcion = txt(extra.descripcion);
        if (extra.tiempoFermentacionMin !== undefined) t.tiempoFermentacionMin = Number(extra.tiempoFermentacionMin) || t.tiempoFermentacionMin;
        if (ingr) t.ingredientes = ingr.filter(function (i) { return i.porcentaje > 0; });
      }
      save();
      return true;
    },
    consultarProduccionDiaria: function (fecha) {
      var cs = S().calculos.filter(function (c) { return c.confirmado && c.fecha.slice(0, 10) === fecha; });
      return { fecha: fecha, calculos: cs, totalPiezas: cs.reduce(function (a, c) { return a + c.numeroPiezas; }, 0),
        masaTotalKg: r2(cs.reduce(function (a, c) { return a + c.pesoTotal; }, 0)) };
    }
  };

  App.ui_money = function (n) { return (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' €'; };
  App.ROLES = ROLES;
  App.Acceso = Acceso;
  App.ApiWhatsApp = ApiWhatsApp;
  App.GestorNotificaciones = GestorNotificaciones;
  App.GestorUsuarios = GestorUsuarios;
  App.GestorClientes = GestorClientes;
  App.GestorProductos = GestorProductos;
  App.GestorStock = GestorStock;
  App.GestorPedidos = GestorPedidos;
  App.GestorReparto = GestorReparto;
  App.GestorProduccion = GestorProduccion;
})(typeof window !== 'undefined' ? window : this);
