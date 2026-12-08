'use strict';

// ======================================================
// NEXALVO CRM
// MODULO 14 + MODULO 16
// COTIZACIONES Y CONFIGURACION DE PDF
//
// GET   /solicitudes/:id
// POST  /
// PATCH /:id/estado
// PATCH /:id/pdf-config
//
// Protegido mediante autenticacion y CSRF.
// ======================================================

const express = require('express');

const {
  calcularCotizacion
} = require('../services/calculadoraCotizaciones');


const ESTADOS = [
  'borrador',
  'enviada',
  'aceptada',
  'rechazada',
  'cancelada'
];

// ======================================================
// VALIDACIONES
// ======================================================

function validarId(value) {
  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0
    ? id
    : null;
}

function validarTexto(value, maximo, requerido = false) {
  if (value === undefined || value === null) {
    if (requerido) {
      throw new Error('Falta un campo obligatorio.');
    }

    return '';
  }

  if (typeof value !== 'string') {
    throw new Error('Un campo de texto no es valido.');
  }

  const resultado = value.trim();

  if (requerido && !resultado) {
    throw new Error('Un campo obligatorio esta vacio.');
  }

  if (resultado.length > maximo) {
    throw new Error(
      `El texto supera el limite de ${maximo} caracteres.`
    );
  }

  return resultado;
}

function validarFecha(value) {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return null;
  }

  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw new Error(
      'La fecha debe tener el formato AAAA-MM-DD.'
    );
  }

  const fecha = new Date(`${value}T00:00:00Z`);

  if (
    !Number.isFinite(fecha.getTime()) ||
    fecha.toISOString().slice(0, 10) !== value
  ) {
    throw new Error('La fecha no es valida.');
  }

  return value;
}

function validarEntero(value, minimo, maximo, campo) {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < minimo ||
    value > maximo
  ) {
    throw new Error(
      `${campo} debe estar entre ${minimo} y ${maximo}.`
    );
  }

  return value;
}

function validarBooleano(value, campo) {
  if (typeof value !== 'boolean') {
    throw new Error(
      `${campo} debe ser verdadero o falso.`
    );
  }

  return value;
}

// ======================================================
// VALIDAR NUEVA COTIZACION
// ======================================================

function validarNuevaCotizacion(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    throw new Error('Datos de cotizacion invalidos.');
  }

  const solicitud_id = validarId(body.solicitud_id);

  if (!solicitud_id) {
    throw new Error('Solicitud invalida.');
  }

  const importe = body.importe;

  if (
    typeof importe !== 'number' ||
    !Number.isFinite(importe) ||
    importe < 0 ||
    importe > 9999999999.99 ||
    Math.abs(
      importe * 100 - Math.round(importe * 100)
    ) > 0.00001
  ) {
    throw new Error(
      'El importe debe ser un numero valido ' +
      'con hasta dos decimales.'
    );
  }

  const moneda = validarTexto(
    body.moneda ?? 'MXN',
    3,
    true
  );

  if (!['MXN', 'USD'].includes(moneda)) {
    throw new Error('Moneda invalida.');
  }

  const fecha_emision = validarFecha(
    body.fecha_emision
  );

  const fecha_vencimiento = validarFecha(
    body.fecha_vencimiento
  );

  if (
    fecha_emision &&
    fecha_vencimiento &&
    fecha_vencimiento < fecha_emision
  ) {
    throw new Error(
      'La fecha de vencimiento no puede ser ' +
      'anterior a la fecha de emision.'
    );
  }

  return {
    solicitud_id,
    importe,
    moneda,
    fecha_emision,
    fecha_vencimiento,

    descripcion: validarTexto(
      body.descripcion,
      4000
    ),

    condiciones: validarTexto(
      body.condiciones,
      4000
    ),

    observaciones_internas: validarTexto(
      body.observaciones_internas,
      4000
    )
  };
}

// ======================================================
// VALIDAR CONFIGURACION DEL PDF
// ======================================================

function validarConfiguracionPDF(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    throw new Error(
      'La configuracion del PDF no es valida.'
    );
  }

  const tipo = validarTexto(
    body.tipo,
    120,
    true
  );

  const modulos = validarEntero(
    body.modulos,
    1,
    12,
    'El numero de modulos'
  );

  const horas_por_modulo = validarEntero(
    body.horas_por_modulo,
    1,
    80,
    'Las horas por modulo'
  );

  const incluir_fotos = validarBooleano(
    body.incluir_fotos,
    'Incluir fotografias'
  );

  const incluir_dc3 = validarBooleano(
    body.incluir_dc3,
    'Incluir DC-3'
  );

  const precio_final_confirmado = validarBooleano(
    body.precio_final_confirmado,
    'Confirmacion del precio'
  );

  // Modulos seleccionados.
  // Ejemplo:
  // [
  //   "Allen-Bradley - Basico",
  //   "Siemens - Intermedio",
  //   "Mitsubishi - Avanzado"
  // ]

  const seleccion = body.modulos_seleccionados ?? [];

  if (
    !Array.isArray(seleccion) ||
    seleccion.length > 12
  ) {
    throw new Error(
      'La lista de modulos seleccionados es invalida.'
    );
  }

  const modulos_seleccionados = seleccion.map(
    item => validarTexto(item, 95, true)
  );

  if (
    modulos_seleccionados.length > 0 &&
    modulos_seleccionados.length !== modulos
  ) {
    throw new Error(
      'El numero de modulos seleccionados ' +
      'debe coincidir con la cantidad contratada.'
    );
  }

  // Catalogo tecnico opcional.
  // Para PLC, si no se proporciona un catalogo,
  // el generador utilizara los 12 modulos base.

  const catalogoOriginal = body.catalogo_modulos ?? [];

  if (
    !Array.isArray(catalogoOriginal) ||
    catalogoOriginal.length > 12
  ) {
    throw new Error(
      'El catalogo puede contener hasta 12 modulos.'
    );
  }

  const catalogo_modulos = catalogoOriginal.map(
    item => {
      if (
        !item ||
        typeof item !== 'object' ||
        Array.isArray(item)
      ) {
        throw new Error(
          'Una entrada del catalogo es invalida.'
        );
      }

      return {
        marca: validarTexto(
          item.marca,
          28,
          true
        ),

        nivel: validarTexto(
          item.nivel,
          22,
          true
        ),

        tema: validarTexto(
          item.tema,
          105,
          true
        )
      };
    }
  );

  const metodologia = validarTexto(
    body.metodologia,
    570
  );

  const experiencia_referencia = validarTexto(
    body.experiencia_referencia,
    190
  );

  // Solo se guardan campos expresamente permitidos.
  // Nunca se incluyen comisiones o costos internos.

  return {
    precio_final_confirmado,

    datos_pdf: {
      tipo,
      modulos,
      horas_por_modulo,
      modulos_seleccionados,
      incluir_fotos,
      incluir_dc3,
      catalogo_modulos,
      metodologia,
      experiencia_referencia
    }
  };
}

// ======================================================
// CREAR ROUTER
// ======================================================

function createCotizacionesRouter({
  pool,
  auth,
  csrf
}) {
  const router = express.Router();

  router.use(auth);

  // ====================================================
  // GET - HISTORIAL DE COTIZACIONES
  // ====================================================

  router.get('/solicitudes/:id', async (req, res) => {
    const solicitudId = validarId(req.params.id);

    if (!solicitudId) {
      return res.status(400).json({
        error: 'Solicitud invalida.'
      });
    }

    try {
      const result = await pool.query(`
        SELECT
          id,
          solicitud_id,
          version,
          importe,
          moneda,
          estado,
          fecha_emision,
          fecha_vencimiento,
          descripcion,
          condiciones,
          observaciones_internas,
          precio_final_confirmado,
          datos_pdf,
          created_at,
          updated_at

        FROM cotizaciones

        WHERE solicitud_id = $1

        ORDER BY version DESC
      `, [solicitudId]);

      return res.json({
        items: result.rows
      });

    } catch (error) {
      console.error(
        'Cotizaciones list error:',
        error.message
      );

      return res.status(503).json({
        error:
          'No se pudo consultar el historial ' +
          'de cotizaciones.'
      });
    }
  });

  // ====================================================
  // POST - CREAR NUEVA VERSION
  // ====================================================

  router.post('/', csrf, async (req, res) => {
    let data;

    try {
      data = validarNuevaCotizacion(req.body);

    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query('BEGIN');

      // Bloqueamos la solicitud para evitar
      // versiones duplicadas simultaneas.

      const solicitud = await client.query(`
        SELECT id
        FROM solicitudes
        WHERE id = $1
        FOR UPDATE
      `, [data.solicitud_id]);

      if (!solicitud.rowCount) {
        await client.query('ROLLBACK');

        return res.status(404).json({
          error: 'La solicitud no existe.'
        });
      }

      const versionResult = await client.query(`
        SELECT
          COALESCE(MAX(version), 0) + 1 AS version

        FROM cotizaciones

        WHERE solicitud_id = $1
      `, [data.solicitud_id]);

      const version = Number(
        versionResult.rows[0].version
      );

      const result = await client.query(`
        INSERT INTO cotizaciones (
          solicitud_id,
          version,
          importe,
          moneda,
          estado,
          fecha_emision,
          fecha_vencimiento,
          descripcion,
          condiciones,
          observaciones_internas,
          precio_final_confirmado,
          datos_pdf
        )

        VALUES (
          $1, $2, $3, $4,
          'borrador',
          COALESCE($5::date, CURRENT_DATE),
          $6::date,
          $7, $8, $9,
          FALSE,
          '{}'::jsonb
        )

        RETURNING
          id,
          version,
          estado,
          precio_final_confirmado
      `, [
        data.solicitud_id,
        version,
        data.importe,
        data.moneda,
        data.fecha_emision,
        data.fecha_vencimiento,
        data.descripcion,
        data.condiciones,
        data.observaciones_internas
      ]);

      await client.query('COMMIT');

      return res.status(201).json({
        ok: true,
        ...result.rows[0]
      });

    } catch (error) {
      if (client) {
        await client.query('ROLLBACK').catch(() => {});
      }

      console.error(
        'Cotizaciones create error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo crear la cotizacion.'
      });

    } finally {
      if (client) {
        client.release();
      }
    }
  });

  // ====================================================
  // PATCH - ACTUALIZAR ESTADO
  // ====================================================

  router.patch('/:id/estado', csrf, async (req, res) => {
    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Cotizacion invalida.'
      });
    }

    const estado = req.body?.estado;

    if (
      typeof estado !== 'string' ||
      !ESTADOS.includes(estado)
    ) {
      return res.status(400).json({
        error: 'Estado invalido.'
      });
    }

    try {
      const result = await pool.query(`
        UPDATE cotizaciones

        SET
          estado = $1,
          updated_at = NOW()

        WHERE id = $2

        RETURNING id, estado
      `, [estado, id]);

      if (!result.rowCount) {
        return res.status(404).json({
          error: 'Cotizacion no encontrada.'
        });
      }

      return res.json({
        ok: true,
        ...result.rows[0]
      });

    } catch (error) {
      console.error(
        'Cotizaciones status error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo actualizar el estado.'
      });
    }
  });

  // ====================================================
  // PATCH - CONFIGURAR PDF
  // ====================================================


  // ====================================================
  // NEXALVO_CALCULO_AUTOMATICO_V1
  // Calcular y aplicar estimaciones internas
  // ====================================================

  async function obtenerBaseCalculo(id) {
    const resultado = await pool.query(`
      SELECT
        c.id,
        c.estado,
        s.participants
      FROM cotizaciones c
      INNER JOIN solicitudes s
        ON s.id = c.solicitud_id
      WHERE c.id = $1
    `, [id]);

    return resultado.rows[0] || null;
  }

  async function procesarCalculo(req, res, aplicar) {
    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Cotizacion invalida.'
      });
    }

    try {
      const cotizacion = await obtenerBaseCalculo(id);

      if (!cotizacion) {
        return res.status(404).json({
          error: 'Cotizacion no encontrada.'
        });
      }

      if (cotizacion.estado !== 'borrador') {
        return res.status(409).json({
          error:
            'Solo se pueden calcular y aplicar precios ' +
            'a cotizaciones en borrador.'
        });
      }

      const calculo = calcularCotizacion({
        tipo: req.body.tipo,
        modulos: req.body.modulos,
        horas_por_modulo: req.body.horas_por_modulo,
        participantes: cotizacion.participants,
        tarifa_participante_extra:
          req.body.tarifa_participante_extra,
        traslado: req.body.traslado ?? 0,
        otros_gastos: req.body.otros_gastos ?? 0,
        recargo_porcentaje:
          req.body.recargo_porcentaje ?? 0,
        descuento_porcentaje:
          req.body.descuento_porcentaje ?? 0
      });

      if (!aplicar) {
        return res.json({
          ok: true,
          calculo
        });
      }

      // El importe se calcula nuevamente en el
      // servidor. No se acepta un total del navegador.
      // La confirmacion de IVA queda desactivada.

      const resultado = await pool.query(`
        UPDATE cotizaciones
        SET
          importe = $2,
          moneda = 'MXN',
          precio_final_confirmado = FALSE,
          updated_at = NOW()
        WHERE id = $1
          AND estado = 'borrador'
        RETURNING
          id,
          importe,
          moneda,
          precio_final_confirmado
      `, [id, calculo.total]);

      if (!resultado.rowCount) {
        return res.status(409).json({
          error: 'La cotizacion ya no esta en borrador.'
        });
      }

      return res.json({
        ok: true,
        calculo,
        cotizacion: resultado.rows[0],
        mensaje:
          'Precio sugerido aplicado. ' +
          'Falta confirmar el importe final con IVA.'
      });

    } catch (error) {
      if (
        error.message.includes('debe') ||
        error.message.includes('Falta configurar') ||
        error.message.includes('porcentajes')
      ) {
        return res.status(400).json({
          error: error.message
        });
      }

      console.error(
        'Calculo de cotizacion:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo procesar el calculo.'
      });
    }
  }

  router.post(
    '/:id/calcular-precio',
    csrf,
    (req, res) => procesarCalculo(req, res, false)
  );

  router.post(
    '/:id/aplicar-precio',
    csrf,
    (req, res) => procesarCalculo(req, res, true)
  );


  // =============================================
  // NEXALVO_AJUSTE_IVA_V1
  // Precio especial antes o despues de IVA
  // =============================================

  router.post(
    '/:id/ajustar-iva',
    csrf,
    async (req, res) => {
      const id = validarId(req.params.id);

      if (!id) {
        return res.status(400).json({
          error: 'Cotizacion invalida.'
        });
      }

      const body = req.body || {};
      const importe = Number(body.importe);

      if (
        body.importe === '' ||
        body.importe === null ||
        body.importe === undefined ||
        !Number.isFinite(importe) ||
        importe <= 0 ||
        importe > 1000000000 ||
        Math.abs(
          importe * 100 -
          Math.round(importe * 100)
        ) > 0.00001
      ) {
        return res.status(400).json({
          error: 'Introduce un importe positivo con maximo dos decimales.'
        });
      }

      if (typeof body.iva_incluido !== 'boolean') {
        return res.status(400).json({
          error: 'Indica si el importe incluye IVA.'
        });
      }

      if (typeof body.aplicar !== 'boolean') {
        return res.status(400).json({
          error: 'Indica si deseas aplicar el importe.'
        });
      }

      const centavos = Math.round(importe * 100);

      let subtotalC;
      let ivaC;
      let totalC;

      if (body.iva_incluido) {
        totalC = centavos;
        subtotalC = Math.round(totalC / 1.16);
        ivaC = totalC - subtotalC;
      } else {
        subtotalC = centavos;
        ivaC = Math.round(subtotalC * 0.16);
        totalC = subtotalC + ivaC;
      }

      const resumen = {
        subtotal: subtotalC / 100,
        iva: ivaC / 100,
        total: totalC / 100,
        tasa_iva: 0.16
      };

      try {
        const existente = await pool.query(`
          SELECT id, estado, moneda
          FROM cotizaciones
          WHERE id = $1
        `, [id]);

        if (!existente.rowCount) {
          return res.status(404).json({
            error: 'Cotizacion no encontrada.'
          });
        }

        const cotizacion = existente.rows[0];

        if (cotizacion.estado !== 'borrador') {
          return res.status(409).json({
            error: 'Solo puedes ajustar cotizaciones en borrador.'
          });
        }

        if (!body.aplicar) {
          return res.json({
            ok: true,
            moneda: cotizacion.moneda,
            calculo: resumen
          });
        }

        const actualizado = await pool.query(`
          UPDATE cotizaciones
          SET
            importe = $2,
            precio_final_confirmado = FALSE,
            updated_at = NOW()
          WHERE id = $1
            AND estado = 'borrador'
          RETURNING
            id,
            importe,
            moneda,
            precio_final_confirmado
        `, [id, resumen.total]);

        if (!actualizado.rowCount) {
          return res.status(409).json({
            error: 'La cotizacion ya no esta en borrador.'
          });
        }

        return res.json({
          ok: true,
          calculo: resumen,
          cotizacion: actualizado.rows[0],
          mensaje:
            'Importe guardado con IVA. Falta confirmacion final.'
        });

      } catch (error) {
        console.error(
          'Error al ajustar IVA:',
          error.message
        );

        return res.status(503).json({
          error: 'No se pudo ajustar el IVA.'
        });
      }
    }
  );

  router.patch(
    '/:id/pdf-config',
    csrf,
    async (req, res) => {
      const id = validarId(req.params.id);

      if (!id) {
        return res.status(400).json({
          error: 'Cotizacion invalida.'
        });
      }

      let configuracion;

      try {
        configuracion = validarConfiguracionPDF(
          req.body
        );

      } catch (error) {
        return res.status(400).json({
          error: error.message
        });
      }

      try {
        // Solo modificamos cotizaciones en borrador.
        // Asi evitamos alterar los datos del PDF
        // de una propuesta ya enviada o aceptada.

        const result = await pool.query(`
          UPDATE cotizaciones

          SET
            datos_pdf = $2::jsonb,
            precio_final_confirmado = $3,
            updated_at = NOW()

          WHERE id = $1
            AND estado = 'borrador'

          RETURNING
            id,
            version,
            estado,
            precio_final_confirmado,
            datos_pdf
        `, [
          id,
          JSON.stringify(
            configuracion.datos_pdf
          ),
          configuracion.precio_final_confirmado
        ]);

        if (!result.rowCount) {
          const existente = await pool.query(`
            SELECT estado
            FROM cotizaciones
            WHERE id = $1
          `, [id]);

          if (!existente.rowCount) {
            return res.status(404).json({
              error: 'Cotizacion no encontrada.'
            });
          }

          return res.status(409).json({
            error:
              'Solo puedes modificar la configuracion ' +
              'de una cotizacion en borrador.'
          });
        }

        return res.json({
          ok: true,
          cotizacion: result.rows[0]
        });

      } catch (error) {
        console.error(
          'Cotizaciones PDF config error:',
          error.message
        );

        return res.status(503).json({
          error:
            'No se pudo guardar la configuracion ' +
            'del PDF.'
        });
      }
    }
  );

  return router;
}

module.exports = {
  createCotizacionesRouter
};
