'use strict';

// ==================================================
// NEXALVO CRM
// MODULO 13 - SEGUIMIENTO COMERCIAL
// ==================================================

const express = require('express');

function createSeguimientoRouter({ pool, auth, csrf }) {

  const router = express.Router();

  // Proteger todas las rutas.
  router.use(auth);

  const tipos = [
    'llamada',
    'correo',
    'reunion',
    'visita',
    'whatsapp',
    'otro'
  ];

  const estados = [
    'pendiente',
    'completada',
    'cancelada'
  ];

  // ==================================================
  // VALIDACIONES
  // ==================================================

  function validarId(value) {
    const id = Number(value);

    return Number.isSafeInteger(id) && id > 0
      ? id
      : null;
  }

  function texto(value, max, obligatorio = false) {

    if (value === null || value === undefined) {
      value = '';
    }

    if (typeof value !== 'string') {
      throw new Error('Los campos de texto son inválidos.');
    }

    const result = value.trim();

    if (result.length > max) {
      throw new Error(
        `Un campo excede el máximo de ${max} caracteres.`
      );
    }

    if (obligatorio && !result) {
      throw new Error('Faltan campos obligatorios.');
    }

    return result;
  }

  function validarFecha(value) {

    if (value === null || value === undefined || value === '') {
      return null;
    }

    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    ) {
      throw new Error(
        'La fecha debe incluir hora y zona horaria.'
      );
    }

    const fecha = new Date(value);

    if (!Number.isFinite(fecha.getTime())) {
      throw new Error('Fecha inválida.');
    }

    return fecha.toISOString();
  }

  function validarActividad(body) {

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new Error('Datos inválidos.');
    }

    const solicitud_id = validarId(body.solicitud_id);

    if (!solicitud_id) {
      throw new Error('Selecciona una solicitud válida.');
    }

    const tipo = texto(body.tipo, 30, true);
    const estado = texto(body.estado, 30, true);

    if (!tipos.includes(tipo)) {
      throw new Error('Tipo de actividad inválido.');
    }

    if (!estados.includes(estado)) {
      throw new Error('Estado de actividad inválido.');
    }

    return {
      solicitud_id,
      tipo,
      descripcion: texto(body.descripcion, 4000, true),
      resultado: texto(body.resultado, 4000),
      responsable: texto(body.responsable, 120, true),
      fecha_actividad: validarFecha(body.fecha_actividad),
      proximo_seguimiento: validarFecha(body.proximo_seguimiento),
      estado
    };
  }

  // ==================================================
  // GET - ACTIVIDADES PENDIENTES
  // ==================================================

  router.get('/pendientes', async (req, res) => {

    try {

      const result = await pool.query(`
        SELECT
          a.id,
          a.solicitud_id,
          s.company,
          s.course,
          a.tipo,
          a.descripcion,
          a.responsable,
          a.proximo_seguimiento,
          a.estado,
          (
            a.proximo_seguimiento IS NOT NULL
            AND a.proximo_seguimiento < NOW()
          ) AS vencida
        FROM actividades_comerciales a
        INNER JOIN solicitudes s
          ON s.id = a.solicitud_id
        WHERE a.estado = 'pendiente'
        ORDER BY
          a.proximo_seguimiento ASC NULLS LAST,
          a.created_at DESC
        LIMIT 200
      `);

      return res.json({
        items: result.rows
      });

    } catch (error) {

      console.error(
        'Seguimiento pending error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudieron consultar los pendientes.'
      });

    }

  });

  // ==================================================
  // GET - HISTORIAL POR SOLICITUD
  // ==================================================


  // ==================================================
  // GET - ACTIVIDADES COMPLETADAS
  // ==================================================

  router.get('/completadas', async (req, res) => {

    try {

      const result = await pool.query(`
        SELECT
          a.id,
          a.solicitud_id,
          s.company,
          s.course,
          a.tipo,
          a.descripcion,
          a.resultado,
          a.responsable,
          a.fecha_actividad,
          a.proximo_seguimiento,
          a.estado,
          a.updated_at
        FROM actividades_comerciales a
        INNER JOIN solicitudes s
          ON s.id = a.solicitud_id
        WHERE a.estado = 'completada'
        ORDER BY a.updated_at DESC, a.id DESC
        LIMIT 200
      `);

      return res.json({
        items: result.rows
      });

    } catch (error) {

      console.error(
        'Seguimiento completed error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudieron consultar las actividades completadas.'
      });

    }

  });

  router.get('/solicitudes/:id', async (req, res) => {

    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Solicitud inválida.'
      });
    }

    try {

      const result = await pool.query(`
        SELECT *
        FROM actividades_comerciales
        WHERE solicitud_id = $1
        ORDER BY fecha_actividad DESC, id DESC
        LIMIT 300
      `, [id]);

      return res.json({
        items: result.rows
      });

    } catch (error) {

      console.error(
        'Seguimiento list error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo consultar el historial.'
      });

    }

  });

  // ==================================================
  // POST - CREAR ACTIVIDAD
  // ==================================================

  router.post('/', csrf, async (req, res) => {

    let data;

    try {
      data = validarActividad(req.body);
    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    try {

      const result = await pool.query(`
        INSERT INTO actividades_comerciales (
          solicitud_id,
          tipo,
          descripcion,
          resultado,
          responsable,
          fecha_actividad,
          proximo_seguimiento,
          estado
        )
        VALUES (
          $1, $2, $3, $4, $5,
          COALESCE($6::timestamptz, NOW()),
          $7, $8
        )
        RETURNING id
      `, [
        data.solicitud_id,
        data.tipo,
        data.descripcion,
        data.resultado,
        data.responsable,
        data.fecha_actividad,
        data.proximo_seguimiento,
        data.estado
      ]);

      return res.status(201).json({
        ok: true,
        id: result.rows[0].id
      });

    } catch (error) {

      if (error.code === '23503') {
        return res.status(404).json({
          error: 'La solicitud indicada no existe.'
        });
      }

      console.error(
        'Seguimiento create error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo registrar la actividad.'
      });

    }

  });

  // ==================================================
  // PATCH - ACTUALIZAR ACTIVIDAD
  // ==================================================

  router.patch('/:id', csrf, async (req, res) => {

    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Actividad inválida.'
      });
    }

    let data;

    try {
      data = validarActividad(req.body);
    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    try {

      const result = await pool.query(`
        UPDATE actividades_comerciales
        SET
          tipo = $1,
          descripcion = $2,
          resultado = $3,
          responsable = $4,
          proximo_seguimiento = $5,
          estado = $6,
          updated_at = NOW()
        WHERE id = $7
          AND solicitud_id = $8
        RETURNING id
      `, [
        data.tipo,
        data.descripcion,
        data.resultado,
        data.responsable,
        data.proximo_seguimiento,
        data.estado,
        id,
        data.solicitud_id
      ]);

      if (!result.rowCount) {
        return res.status(404).json({
          error: 'Actividad no encontrada en esta solicitud.'
        });
      }

      return res.json({
        ok: true,
        id: result.rows[0].id
      });

    } catch (error) {

      console.error(
        'Seguimiento update error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo actualizar la actividad.'
      });

    }

  });

  return router;
}

module.exports = {
  createSeguimientoRouter
};
