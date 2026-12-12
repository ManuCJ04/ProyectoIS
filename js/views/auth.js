/* Acceso: CU-01, CU-02, CU-03, CU-06, CU-07 (registro web). */
(function (App) {
  'use strict';
  var ui = App.ui, h = ui.h, R = App.router;

  /** Credenciales generadas desde los datos (siempre existen). Pulsar una fila rellena el formulario. */
  function credenciales(formApi) {
    var s = App.store.state;
    var filas = s.usuarios.filter(function (u) { return u.activo; }).map(function (u) { return [R.ROL_LABEL[u.rol], u.email, u.nombre]; })
      .concat(s.clientes.filter(function (c) { return c.activo; }).map(function (c) { return ['Cliente', c.correo, c.nombre]; }));
    return h('details', { class: 'cred' }, h('summary', null, '🔑 Credenciales de prueba (contraseña: demo1234)'),
      h('p', { class: 'muted small' }, 'Pulsa una fila para rellenar el formulario.'),
      h('table', { class: 'table table-mini' }, h('thead', null, h('tr', null, h('th', null, 'Rol'), h('th', null, 'Correo'), h('th', null, 'Nombre'))),
        h('tbody', null, filas.map(function (c) {
          return h('tr', { class: 'clickable', title: 'Usar estas credenciales', onclick: function () {
            formApi.input('correo').value = c[1]; formApi.input('contrasena').value = 'demo1234'; formApi.input('contrasena').focus();
          } }, h('td', null, c[0]), h('td', null, h('code', null, c[1])), h('td', null, c[2]));
        }))));
  }

  R.register('login', { publica: true, soloAnonimo: true, titulo: 'Acceso', render: function () {
    var aviso = h('div', { class: 'hint login-tipo', 'aria-live': 'polite' });
    var f = ui.form({ fields: [
        { name: 'correo', label: 'Correo electrónico', type: 'email', required: true, full: true, autocomplete: 'username', placeholder: 'tu@correo.es',
          hint: 'Clientes: el correo con el que te registraste. Personal: tu correo @' + App.Acceso.DOMINIO + '.' },
        { name: 'contrasena', label: 'Contraseña', type: 'password', required: true, full: true, autocomplete: 'current-password' }],
      submitLabel: 'Entrar',
      onSubmit: function (v, api) {
        ui.run(function () { var a = App.Acceso.iniciarSesion(v.correo, v.contrasena); R.go(R.HOME[a.rol]); return a; },
          function (a) { return a.tipo === 'personal' ? 'Hola, ' + a.nombre + ' (CU-01 · acceso del personal).' : 'Bienvenida/o, ' + a.nombre + ' (CU-06 · cliente web).'; }, api);
      } });
    var correo = f.api.input('correo');
    correo.addEventListener('input', function () {
      var v = correo.value.trim();
      aviso.textContent = !/@.+\./.test(v) ? '' : App.Acceso.esPersonal(v) ? '🧑‍🍳 Acceso del personal (CU-01)' : '🛒 Acceso de cliente a la tienda (CU-06)';
    });
    correo.parentNode.insertBefore(aviso, correo.nextSibling);
    return h('div', { class: 'login-wrap' },
      h('div', { class: 'login-hero' },
        h('div', { class: 'hero-logo', 'aria-hidden': 'true' }, '🥖'),
        h('h1', null, 'Panadería Bollería', h('br'), 'H.Nos Calvo S.L.'),
        h('p', null, 'Pan y dulces artesanos desde Peñalsordo (Badajoz).'),
        h('ul', { class: 'hero-list' }, h('li', null, 'Pedidos online con aviso por WhatsApp'), h('li', null, 'Reparto a domicilio cada mañana'), h('li', null, 'Recogida en tienda de 06:00 a 15:00'))),
      h('div', { class: 'login-card card' },
        h('h2', { class: 'card-title' }, 'Iniciar sesión'),
        h('p', { class: 'muted small' }, 'CU-01 / CU-06 · El sistema detecta por el dominio del correo si eres personal o cliente.'),
        f,
        h('div', { class: 'login-links' },
          h('a', { href: '#/registro' }, '¿Eres cliente y no tienes cuenta? Regístrate'), h('br'),
          h('a', { href: '#/recuperar' }, '¿Has olvidado tu contraseña?'), ' · ', h('a', { href: '#/ayuda' }, 'Ayuda y manual'), ' · ', h('a', { href: '#/docs/usuario' }, 'Documentación')),
        credenciales(f.api)));
  } });

  R.register('registro', { publica: true, soloAnonimo: true, titulo: 'Registro de cliente', render: function () {
    return h('div', { class: 'login-wrap single' }, h('div', { class: 'card login-card' },
      h('h2', { class: 'card-title' }, 'Crear cuenta de cliente'), h('p', { class: 'muted small' }, 'CU-07 · Registrar cliente'),
      ui.form({ fields: [
        { name: 'nombre', label: 'Nombre y apellidos', required: true },
        { name: 'dni', label: 'DNI / NIE', required: true, placeholder: '12345678A' },
        { name: 'telefono', label: 'Teléfono (WhatsApp)', type: 'tel', required: true, placeholder: '600123456', hint: 'Recibirás aquí los avisos de tus pedidos.' },
        { name: 'correo', label: 'Correo electrónico', type: 'email', required: true },
        { name: 'direccion', label: 'Dirección de entrega habitual', full: true },
        { name: 'contrasena', label: 'Contraseña', type: 'password', required: true, hint: 'Mínimo 6 caracteres.' },
        { name: 'rgpd', label: 'Acepto la política de privacidad (RGPD / LOPD-GDD)', type: 'checkbox', full: true }],
        submitLabel: 'Crear cuenta', onCancel: function () { R.go('login'); },
        onSubmit: function (v, api) {
          if (!v.rgpd) { api.setErrors({ rgpd: 'Debes aceptar la política de privacidad.' }, 'Falta aceptar la política de privacidad.'); return; }
          ui.run(function () { var c = App.GestorClientes.añadirCliente(v, true); App.store.state.sesion = { tipo: 'cliente', id: c.id }; App.store.save(); R.go('tienda'); return c; }, 'Cuenta creada. ¡Bienvenida/o!', api);
        } })));
  } });

  R.register('recuperar', { publica: true, soloAnonimo: true, titulo: 'Recuperar contraseña', render: function () {
    return h('div', { class: 'login-wrap single' }, h('div', { class: 'card login-card' },
      h('h2', { class: 'card-title' }, 'Recuperar contraseña'), h('p', { class: 'muted small' }, 'CU-03 · Recuperar / cambiar contraseña'),
      h('p', null, 'Te enviaremos un enlace por WhatsApp al teléfono asociado a tu cuenta.'),
      ui.form({ fields: [{ name: 'correo', label: 'Correo electrónico', type: 'email', required: true, full: true }],
        submitLabel: 'Enviar enlace', onCancel: function () { R.go('login'); },
        onSubmit: function (v, api) { ui.run(function () { App.Acceso.recuperarContrasena(v.correo); R.go('login'); }, 'Enlace enviado por WhatsApp al teléfono de tu cuenta.', api); } })));
  } });

  R.register('perfil', { roles: ['Gerente', 'PersonalMostrador', 'OperarioObrador', 'Repartidor'], titulo: 'Mi perfil', grupo: 'Mi cuenta', menu: 'Mi perfil y contraseña', icono: '👤', cus: ['03'], render: function () {
    var u = App.GestorUsuarios.actual();
    return ui.page('Mi perfil', ['02', '03'], null,
      h('div', { class: 'grid-2' },
        ui.card('Mis datos', ui.dl([['Nombre', u.nombre + ' ' + (u.apellidos || '')], ['Correo (acceso)', u.email], ['Usuario', u.nombreUsuario], ['Rol', R.ROL_LABEL[u.rol]], ['Teléfono', u.telefono],
          u.turno ? ['Turno', u.turno] : null, u.vehiculo ? ['Vehículo', u.vehiculo] : null])),
        ui.card('Cambiar contraseña', ui.form({ fields: [
          { name: 'actual', label: 'Contraseña actual', type: 'password', required: true, full: true },
          { name: 'nueva', label: 'Nueva contraseña', type: 'password', required: true, full: true, hint: 'Mínimo 6 caracteres.' },
          { name: 'repetir', label: 'Repite la nueva contraseña', type: 'password', required: true, full: true }],
          submitLabel: 'Cambiar contraseña',
          onSubmit: function (v, api) {
            if (v.nueva !== v.repetir) { api.setErrors({ repetir: 'No coincide.' }, 'Las contraseñas no coinciden.'); return; }
            ui.run(function () { App.GestorUsuarios.cambiarContrasena(u.id, v.actual, v.nueva); }, 'Contraseña actualizada.', api);
          } }))));
  } });
})(window.App);
