'use strict';

// ======================================================
// NEXALVO CRM
// MODULO 16 - PDF CORPORATIVO Y FOTOGRAFIAS OPCIONALES
//
// GET    /:id/pdf
// GET    /:id/fotos
// GET    /:id/fotos/:fotoId
// POST   /:id/fotos
// DELETE /:id/fotos/:fotoId
//
// Todas las rutas requieren autenticacion administrativa.
// ======================================================

const express = require('express');
const multer = require('multer');
const sharp = require('sharp');

const {
  escribirCotizacionPDF
} = require('../services/cotizacionPdf');

const LIMITE_SUBIDA = 8 * 1024 * 1024;
const LIMITE_GUARDADO = 2000000;
const MAX_FOTOGRAFIAS = 4;

const TIPOS_PERMITIDOS = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

// ======================================================
// CONFIGURACION DE CARGA
// ======================================================

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: LIMITE_SUBIDA,
    files: 1,
    fields: 5
  },

  fileFilter(req, file, callback) {
    if (!TIPOS_PERMITIDOS.includes(file.mimetype)) {
      return callback(
        new Error(
          'Solo se permiten imagenes JPG, PNG y WebP.'
        )
      );
    }

    callback(null, true);
  }
});

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

function validarId(value) {
  const id = Number(value);

  return (
    Number.isSafeInteger(id) &&
    id > 0
  ) ? id : null;
}

function validarOrden(value) {
  const orden = Number(value);

  return (
    Number.isSafeInteger(orden) &&
    orden >= 1 &&
    orden <= MAX_FOTOGRAFIAS
  ) ? orden : null;
}

function obtenerConfig(cotizacion) {
  const config = cotizacion.datos_pdf;

  return (
    config &&
    typeof config === 'object' &&
    !Array.isArray(config)
  ) ? config : {};
}

async function convertirImagen(buffer) {
  const imagen = sharp(buffer, {
    limitInputPixels: 20000000,
    failOn: 'error'
  });

  const metadata = await imagen.metadata();

  if (!['jpeg', 'png', 'webp'].includes(metadata.format)) {
    throw new Error(
      'El archivo no contiene una imagen compatible.'
    );
  }

  // Normaliza orientacion, dimensiones y formato.
  // No conserva metadatos EXIF.

  for (const calidad of [82, 72, 60, 50]) {
    const resultado = await sharp(buffer, {
      limitInputPixels: 20000000,
      failOn: 'error'
    })
      .rotate()
      .resize({
        width: 1600,
        height: 1400,
        fit: 'inside',
        withoutEnlargement: true
      })
      .flatten({
        background: '#FFFFFF'
      })
      .jpeg({
        quality: calidad,
        mozjpeg: true
      })
      .toBuffer();

    if (resultado.length <= LIMITE_GUARDADO) {
      return resultado;
    }
  }

  throw new Error(
    'No se pudo reducir la fotografia al tamano permitido.'
  );
}

// ======================================================
// CREAR ROUTER
// ======================================================

function createPdfCotizacionesRouter({
  pool,
  auth,
  csrf
}) {
  const router = express.Router();

  router.use(auth);

  // ====================================================
  // GET - DESCARGAR PDF DE UNA COTIZACION
  // ====================================================

  router.get('/:id/pdf', async (req, res) => {
    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'ID de cotizacion invalido.'
      });
    }

    try {
      const result = await pool.query(`
        SELECT
          c.id,
          c.solicitud_id,
          c.version,
          c.importe,
          c.moneda,
          c.estado,
          c.fecha_emision,
          c.fecha_vencimiento,
          c.descripcion,
          c.condiciones,
          c.precio_final_confirmado,
          c.datos_pdf,
          s.company,
          s.person,
          s.course,
          s.participants

        FROM cotizaciones c

        INNER JOIN solicitudes s
          ON s.id = c.solicitud_id

        WHERE c.id = $1
      `, [id]);

      if (!result.rowCount) {
        return res.status(404).json({
          error: 'Cotizacion no encontrada.'
        });
      }

      const cotizacion = result.rows[0];

      if (cotizacion.precio_final_confirmado !== true) {
        return res.status(409).json({
          error:
            'Confirma primero que el importe ' +
            'es el precio final con IVA incluido.'
        });
      }

      if (
        !['borrador', 'enviada', 'aceptada']
          .includes(cotizacion.estado)
      ) {
        return res.status(409).json({
          error:
            'No se permite generar el PDF ' +
            'en el estado actual de la cotizacion.'
        });
      }

      const config = obtenerConfig(cotizacion);

      let fotos = [];

      // Consultamos las fotos solamente cuando
      // el administrador habilito su inclusion.

      if (config.incluir_fotos === true) {
        const resultFotos = await pool.query(`
          SELECT
            id,
            orden,
            nombre_original,
            mime_type,
            contenido
          FROM cotizacion_fotos
          WHERE cotizacion_id = $1
          ORDER BY orden ASC
          LIMIT 4
        `, [id]);

        fotos = resultFotos.rows;
      }

      await escribirCotizacionPDF(
        res,
        cotizacion,
        fotos
      );

    } catch (error) {
      console.error(
        'Error al generar PDF:',
        error.message
      );

      if (!res.headersSent) {
        return res.status(503).json({
          error: 'No se pudo generar la cotizacion PDF.'
        });
      }

      if (!res.destroyed) {
        res.destroy(error);
      }
    }
  });

  // ====================================================
  // GET - LISTAR FOTOGRAFIAS
  // ====================================================

  router.get('/:id/fotos', async (req, res) => {
    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Cotizacion invalida.'
      });
    }

    try {
      const cotizacion = await pool.query(`
        SELECT id
        FROM cotizaciones
        WHERE id = $1
      `, [id]);

      if (!cotizacion.rowCount) {
        return res.status(404).json({
          error: 'Cotizacion no encontrada.'
        });
      }

      const result = await pool.query(`
        SELECT
          id,
          orden,
          nombre_original,
          mime_type,
          creado_en
        FROM cotizacion_fotos
        WHERE cotizacion_id = $1
        ORDER BY orden ASC
      `, [id]);

      return res.json({
        items: result.rows,
        maximo: MAX_FOTOGRAFIAS
      });

    } catch (error) {
      console.error(
        'Error al consultar fotografias:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudieron consultar las fotografias.'
      });
    }
  });

  // ====================================================
  // GET - CONSULTAR UNA FOTOGRAFIA PRIVADA
  // ====================================================

  router.get('/:id/fotos/:fotoId', async (req, res) => {
    const cotizacionId = validarId(req.params.id);
    const fotoId = validarId(req.params.fotoId);

    if (!cotizacionId || !fotoId) {
      return res.status(400).json({
        error: 'Identificador invalido.'
      });
    }

    try {
      const result = await pool.query(`
        SELECT
          contenido,
          mime_type
        FROM cotizacion_fotos
        WHERE id = $1
          AND cotizacion_id = $2
      `, [
        fotoId,
        cotizacionId
      ]);

      if (!result.rowCount) {
        return res.status(404).json({
          error: 'Fotografia no encontrada.'
        });
      }

      const foto = result.rows[0];

      res.set({
        'Content-Type': foto.mime_type,
        'Content-Disposition': 'inline',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
      });

      return res.end(foto.contenido);

    } catch (error) {
      console.error(
        'Error al consultar imagen:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo consultar la fotografia.'
      });
    }
  });

  // ====================================================
  // POST - SUBIR O REEMPLAZAR FOTOGRAFIA
  // ====================================================

  router.post(
    '/:id/fotos',
    csrf,
    (req, res, next) => {
      upload.single('foto')(req, res, error => {
        if (!error) {
          return next();
        }

        const status = error.code === 'LIMIT_FILE_SIZE'
          ? 413
          : 400;

        return res.status(status).json({
          error: error.message
        });
      });
    },
    async (req, res) => {
      const cotizacionId = validarId(req.params.id);

      const orden = validarOrden(
        req.body?.orden
      );

      if (!cotizacionId || !orden) {
        return res.status(400).json({
          error:
            'Debes indicar una cotizacion y ' +
            'una posicion de fotografia entre 1 y 4.'
        });
      }

      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          error: 'Selecciona una fotografia.'
        });
      }

      let contenido;

      try {
        contenido = await convertirImagen(
          req.file.buffer
        );

      } catch (error) {
        return res.status(400).json({
          error: error.message
        });
      }

      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        // Bloqueo para serializar modificaciones
        // de fotos de esta misma cotizacion.

        const cotizacion = await client.query(`
          SELECT id
          FROM cotizaciones
          WHERE id = $1
          FOR UPDATE
        `, [cotizacionId]);

        if (!cotizacion.rowCount) {
          await client.query('ROLLBACK');

          return res.status(404).json({
            error: 'Cotizacion no encontrada.'
          });
        }

        // Cada posicion tiene una sola fotografia.
        // Si ya existe, sera reemplazada.

        const result = await client.query(`
          INSERT INTO cotizacion_fotos (
            cotizacion_id,
            orden,
            nombre_original,
            contenido,
            mime_type
          )
          VALUES ($1, $2, $3, $4, 'image/jpeg')

          ON CONFLICT (cotizacion_id, orden)
          DO UPDATE SET
            nombre_original =
              EXCLUDED.nombre_original,
            contenido =
              EXCLUDED.contenido,
            mime_type =
              EXCLUDED.mime_type,
            creado_en = NOW()

          RETURNING
            id,
            orden,
            nombre_original,
            mime_type
        `, [
          cotizacionId,
          orden,
          String(req.file.originalname || 'Foto')
            .slice(0, 180),
          contenido
        ]);

        await client.query('COMMIT');

        return res.status(201).json({
          ok: true,
          fotografia: result.rows[0]
        });

      } catch (error) {
        await client.query('ROLLBACK');

        console.error(
          'Error al subir fotografia:',
          error.message
        );

        return res.status(503).json({
          error: 'No se pudo guardar la fotografia.'
        });

      } finally {
        client.release();
      }
    }
  );

  // ====================================================
  // DELETE - ELIMINAR FOTOGRAFIA
  // ====================================================

  router.delete(
    '/:id/fotos/:fotoId',
    csrf,
    async (req, res) => {
      const cotizacionId = validarId(req.params.id);
      const fotoId = validarId(req.params.fotoId);

      if (!cotizacionId || !fotoId) {
        return res.status(400).json({
          error: 'Identificador invalido.'
        });
      }

      try {
        const result = await pool.query(`
          DELETE FROM cotizacion_fotos
          WHERE id = $1
            AND cotizacion_id = $2
          RETURNING id
        `, [
          fotoId,
          cotizacionId
        ]);

        if (!result.rowCount) {
          return res.status(404).json({
            error: 'Fotografia no encontrada.'
          });
        }

        return res.json({
          ok: true,
          eliminado: result.rows[0].id
        });

      } catch (error) {
        console.error(
          'Error al eliminar fotografia:',
          error.message
        );

        return res.status(503).json({
          error: 'No se pudo eliminar la fotografia.'
        });
      }
    }
  );

  return router;
}

module.exports = {
  createPdfCotizacionesRouter
};
