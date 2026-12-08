'use strict';

// ==================================================
// NEXALVO CRM
// VINCULACIÓN DE SOLICITUDES CON EMPRESAS
// ==================================================

const express = require('express');

function createVinculacionesRouter({ pool, auth, csrf }) {

  const router = express.Router();

  router.use(auth);

  function validarId(value) {
    const id = Number(value);

    return Number.isSafeInteger(id) && id > 0
      ? id
      : null;
  }

  // ==================================================
  // VINCULAR O DESVINCULAR SOLICITUD
  // ==================================================

  router.patch(
    '/solicitudes/:id/empresa',
    csrf,
    async (req, res) => {

      const solicitudId = validarId(req.params.id);

      if (!solicitudId) {
        return res.status(400).json({
          error: 'Identificador de solicitud inválido.'
        });
      }

      const empresaId = req.body?.empresa_id === null
        ? null
        : validarId(req.body?.empresa_id);

      if (
        req.body?.empresa_id !== null &&
        !empresaId
      ) {
        return res.status(400).json({
          error: 'Selecciona una empresa válida.'
        });
      }

      try {

        // Verificar que la empresa exista.
        if (empresaId !== null) {

          const empresa = await pool.query(
            'SELECT id FROM empresas WHERE id = $1',
            [empresaId]
          );

          if (!empresa.rowCount) {
            return res.status(404).json({
              error: 'La empresa seleccionada no existe.'
            });
          }

        }

        // Actualizar exclusivamente la relación empresarial.
        const result = await pool.query(`
          UPDATE solicitudes
          SET
            empresa_id = $1,
            updated_at = NOW()
          WHERE id = $2
          RETURNING id, empresa_id
        `, [
          empresaId,
          solicitudId
        ]);

        if (!result.rowCount) {
          return res.status(404).json({
            error: 'Solicitud no encontrada.'
          });
        }

        return res.json({
          ok: true,
          solicitud_id: result.rows[0].id,
          empresa_id: result.rows[0].empresa_id
        });

      } catch (error) {

        console.error(
          'Solicitud empresa link error:',
          error.message
        );

        return res.status(503).json({
          error: 'No se pudo actualizar la vinculación.'
        });

      }

    }
  );

  return router;
}

module.exports = {
  createVinculacionesRouter
};
