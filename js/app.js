/* Arranque de la aplicación. */
(function (App) {
  'use strict';
  App.store.load();
  // Sincronizar entre pestañas abiertas (p. ej. una por actor)
  window.addEventListener('storage', function (e) { if (e.key === 'calvo-demo-v1') { App.store.load(); App.router.render(); } });
  window.addEventListener('hashchange', App.router.render);
  App.router.render();
})(window.App);
