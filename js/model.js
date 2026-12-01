/* Model: reglas de negocio puras (sin estado). Diagramas de estados v2 de Pedido y LineaStock. */
(function (root) {
  'use strict';
  var App = root.App = root.App || {};

  var ESTADOS_PEDIDO = ['Pendiente', 'En preparación', 'Listo', 'En reparto', 'Pendiente de reprogramar', 'Entregado', 'Cancelado'];
  var CAPACIDAD_AMASADORA_KG = 120;

  function r2(x) { return Math.round(x * 100) / 100; }

  /** Métodos válidos desde el estado actual del pedido (fuente única de verdad para la UI y los gestores). */
  function transiciones(p) {
    switch (p.estado) {
      case 'Pendiente': return ['modificarPedido', 'iniciarPreparacion', 'cancelarPedido'];
      case 'En preparación': return ['marcarListo', 'cancelarPedido'];
      case 'Listo': return [p.entregaADomicilio ? 'iniciarRuta' : 'entregarEnTienda', 'cancelarPedido'];
      case 'En reparto': return ['marcarPedidoEntregado', 'clienteAusente', 'cancelarPedido'];
      case 'Pendiente de reprogramar': return ['reprogramarEntrega', 'cancelarPedido'];
      default: return [];
    }
  }
  function puede(p, metodo) { return transiciones(p).indexOf(metodo) >= 0; }

  function estadoLinea(cantidad, stockMinimo) {
    if (cantidad <= 0) return 'Agotado';
    if (cantidad <= stockMinimo) return 'Stock bajo';
    return 'Disponible';
  }

  function calcularTotal(lineas) {
    var base = 0, iva = 0;
    lineas.forEach(function (l) {
      var b = l.cantidad * l.precioUnitario;
      base += b; iva += b * (l.iva || 0) / 100;
    });
    base = r2(base); iva = r2(iva);
    return { base: base, iva: iva, total: r2(base + iva) };
  }

  function parseNum(v) {
    if (typeof v === 'number') return v;
    var s = String(v == null ? '' : v).trim().replace(',', '.');
    if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
    return parseFloat(s);
  }

  function validarTelefono(t) { return /^[6789]\d{8}$/.test(String(t || '').replace(/\s/g, '')); }

  /** PedidoOnline.validarDatos / validaciones de PedidoManual. ahora: 'YYYY-MM-DDTHH:MM'. */
  function validarPedido(d, ahora) {
    var c = {};
    if (!validarTelefono(d.telefono)) c.telefono = 'Teléfono no válido (9 dígitos).';
    if (!d.fechaEntrega) c.fechaEntrega = 'Indica la fecha y hora de entrega.';
    else if (d.fechaEntrega <= ahora) c.fechaEntrega = 'La fecha de entrega debe ser futura.';
    if (d.entregaADomicilio && !String(d.direccionEntrega || '').trim()) c.direccionEntrega = 'La dirección es obligatoria para entrega a domicilio.';
    if (!d.lineas || !d.lineas.length) c.lineas = 'El pedido no tiene productos.';
    else if (d.lineas.some(function (l) { return !(l.cantidad > 0) || Math.floor(l.cantidad) !== l.cantidad; })) c.lineas = 'Las cantidades deben ser enteros mayores que 0.';
    return { ok: Object.keys(c).length === 0, campos: c };
  }

  /**
   * CalculoMasa.calcularGramos + calcularTandas (fórmula del prototipo).
   * Ingrediente 1 = harina (base 100 %), 2 = agua (hidratación), 4 = levadura (corregida por temperatura).
   */
  function calcularMasa(tipo, ingredientes, o) {
    var nombre = function (id) { var g = ingredientes.filter(function (x) { return x.id === id; })[0]; return g ? g.nombre : 'Ingrediente ' + id; };
    var pesoTotal, piezas;
    if (o.piezas > 0) { piezas = Math.round(o.piezas); pesoTotal = piezas * tipo.pesoPorPieza / (1 - tipo.mermaCoccion); }
    else { pesoTotal = o.pesoKg; piezas = Math.floor(pesoTotal * (1 - tipo.mermaCoccion) / tipo.pesoPorPieza + 1e-9); }
    var hidr = tipo.hidratacion - 0.005 * ((o.humedad - 60) / 10);
    var factorLev = Math.min(1.5, Math.max(0.5, 1 - 0.03 * (o.temperatura - 24)));
    var otros = tipo.ingredientes.map(function (i) {
      return { id: i.idIngrediente, p: i.idIngrediente === 4 ? i.porcentaje * factorLev : i.porcentaje };
    });
    var suma = 1 + hidr + otros.reduce(function (a, i) { return a + i.p; }, 0);
    var harinaKg = pesoTotal / suma;
    var gramos = {};
    gramos[nombre(1)] = Math.round(harinaKg * 1000);
    gramos[nombre(2)] = Math.round(harinaKg * hidr * 1000);
    otros.forEach(function (i) { gramos[nombre(i.id)] = Math.round(harinaKg * i.p * 1000); });
    return {
      pesoTotal: r2(pesoTotal), numeroPiezas: piezas, numeroTandas: Math.max(1, Math.ceil(r2(pesoTotal) / CAPACIDAD_AMASADORA_KG)),
      hidratacionAjustada: r2(hidr * 100) / 100, factorLevadura: r2(factorLev), gramos: gramos
    };
  }

  App.model = {
    ESTADOS_PEDIDO: ESTADOS_PEDIDO, CAPACIDAD_AMASADORA_KG: CAPACIDAD_AMASADORA_KG,
    transiciones: transiciones, puede: puede, estadoLinea: estadoLinea, calcularTotal: calcularTotal,
    parseNum: parseNum, validarTelefono: validarTelefono, validarPedido: validarPedido, calcularMasa: calcularMasa, r2: r2
  };
})(typeof window !== 'undefined' ? window : this);
