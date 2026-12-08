'use strict';

// ====================================================
// NEXALVO INDUSTRIAL
// MOTOR DE COTIZACIONES AUTOMATICAS V1
//
// Uso interno del CRM.
// No modifica importes ni cotizaciones guardadas.
// La tarifa base incluye materiales estandar.
// ====================================================

const TARIFA_HORA = 1200;
const PARTICIPANTES_BASE = 12;
const PARTICIPANTES_MAXIMOS = 20;
const IVA = 0.16;

// El cargo del participante 13 al 20 debe obtenerse
// del tarifario aprobado. No se inventa un valor.

function numero(valor, nombre) {
  const n = Number(valor);

  if (!Number.isFinite(n) || n < 0) {
    throw new Error(
      `${nombre} debe ser un numero valido no negativo.`
    );
  }

  return n;
}

function enteroPositivo(valor, nombre, maximo) {
  const n = Number(valor);

  if (!Number.isSafeInteger(n) ||
      n < 1 ||
      n > maximo) {
    throw new Error(
      `${nombre} debe estar entre 1 y ${maximo}.`
    );
  }

  return n;
}

function centavos(valor) {
  return Math.round((valor + Number.EPSILON) * 100);
}

function pesos(valor) {
  return Math.round(valor) / 100;
}

function calcularCotizacion(datos = {}) {
  const modulos = enteroPositivo(
    datos.modulos ?? 1,
    'Modulos',
    12
  );

  const horasPorModulo = enteroPositivo(
    datos.horas_por_modulo,
    'Horas por modulo',
    80
  );

  const participantes = enteroPositivo(
    datos.participantes,
    'Participantes',
    PARTICIPANTES_MAXIMOS
  );

  const horasTotales = modulos * horasPorModulo;

  const tarifaHora = numero(
    datos.tarifa_hora ?? TARIFA_HORA,
    'Tarifa por hora'
  );

  if (tarifaHora <= 0) {
    throw new Error(
      'La tarifa por hora debe ser mayor que cero.'
    );
  }

  const adicionales = Math.max(
    0,
    participantes - PARTICIPANTES_BASE
  );

  let tarifaParticipanteExtra = 0;

  if (adicionales > 0) {
    if (
      datos.tarifa_participante_extra === undefined ||
      datos.tarifa_participante_extra === null ||
      datos.tarifa_participante_extra === ''
    ) {
      throw new Error(
        'Falta configurar la tarifa aprobada ' +
        'para participantes 13 al 20.'
      );
    }

    tarifaParticipanteExtra = numero(
      datos.tarifa_participante_extra,
      'Tarifa de participante adicional'
    );
  }

  const traslado = numero(
    datos.traslado ?? 0,
    'Traslado'
  );

  const otrosGastos = numero(
    datos.otros_gastos ?? 0,
    'Otros gastos'
  );

  const recargoPorcentaje = numero(
    datos.recargo_porcentaje ?? 0,
    'Recargo porcentual'
  );

  const descuentoPorcentaje = numero(
    datos.descuento_porcentaje ?? 0,
    'Descuento porcentual'
  );

  if (
    recargoPorcentaje > 100 ||
    descuentoPorcentaje > 100
  ) {
    throw new Error(
      'Los porcentajes deben estar entre 0 y 100.'
    );
  }

  // Calculos en centavos para controlar redondeo.

  const capacitacionC = centavos(
    horasTotales * tarifaHora
  );

  const adicionalesC = centavos(
    adicionales * tarifaParticipanteExtra
  );

  const trasladoC = centavos(traslado);
  const otrosC = centavos(otrosGastos);

  const baseC =
    capacitacionC +
    adicionalesC +
    trasladoC +
    otrosC;

  const recargoC = Math.round(
    baseC * recargoPorcentaje / 100
  );

  const descuentoC = Math.round(
    (baseC + recargoC) *
    descuentoPorcentaje / 100
  );

  const subtotalC =
    baseC + recargoC - descuentoC;

  const ivaC = Math.round(subtotalC * IVA);

  const totalC = subtotalC + ivaC;

  // Manuales: referencia de costos internos.
  // No se agregan otra vez al precio comercial,
  // porque la tarifa base incluye material estandar.

  const costoManualesC = centavos(
    participantes * 50
  );

  return {
    moneda: 'MXN',
    tipo: String(datos.tipo || 'Capacitacion industrial'),
    modulos,
    horas_por_modulo: horasPorModulo,
    horas_totales: horasTotales,
    participantes,

    participantes_base: Math.min(
      participantes,
      PARTICIPANTES_BASE
    ),

    participantes_adicionales: adicionales,

    desglose_interno: {
      tarifa_hora: tarifaHora,
      tarifa_participante_extra:
        tarifaParticipanteExtra,
      capacitacion: pesos(capacitacionC),
      adicionales: pesos(adicionalesC),
      traslado: pesos(trasladoC),
      otros_gastos: pesos(otrosC),
      recargo: pesos(recargoC),
      descuento: pesos(descuentoC),
      costo_referencia_manuales:
        pesos(costoManualesC)
    },

    subtotal: pesos(subtotalC),
    iva: pesos(ivaC),
    total: pesos(totalC),

    precio_final_confirmado: false,
    requiere_aprobacion: true,

    mensaje:
      'Estimacion interna. El administrador ' +
      'debe aprobar el precio antes de emitir el PDF.'
  };
}

module.exports = {
  calcularCotizacion,
  TARIFA_HORA,
  PARTICIPANTES_BASE,
  PARTICIPANTES_MAXIMOS,
  IVA
};
