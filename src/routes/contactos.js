'use strict';

// ==================================================
// NEXALVO CRM - CONTACTOS EMPRESARIALES
// ==================================================

const express = require('express');

function createContactosRouter({ pool, auth, csrf }) {

  const router = express.Router();

  router.use(auth);

  function texto(value, max) {
    if (value == null) return '';

    if (typeof value !== 'string') {
      throw new Error('Los campos deben contener texto.');
    }

    const result = value.trim();

    if (result.length > max) {
      throw new Error(`Un campo excede ${max} caracteres.`);
    }

    return result;
  }

  function validarId(value) {
    const id = Number(value);

    return Number.isSafeInteger(id) && id > 0
      ? id
      : null;
  }

  function validarContacto(body) {

    if (!body || typeof body !== 'object') {
      throw new Error('Datos inválidos.');
    }

    const empresa_id = validarId(body.empresa_id);

    if (!empresa_id) {
      throw new Error('Selecciona una empresa válida.');
    }

    const nombre = texto(body.nombre, 150);

    if (!nombre) {
      throw new Error('El nombre del contacto es obligatorio.');
    }

    const email = texto(body.email, 160);

    if (
      email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      throw new Error('Correo electrónico inválido.');
    }

    if (
      body.principal !== undefined &&
      typeof body.principal !== 'boolean'
    ) {
      throw new Error('El campo principal debe ser booleano.');
    }

    return {
      empresa_id,
      nombre,
      puesto: texto(body.puesto, 120),
      departamento: texto(body.departamento, 100),
      email,
      telefono: texto(body.telefono, 30),
      principal: body.principal === true,
      observaciones: texto(body.observaciones, 4000)
    };
  }

  // ==================================================
  // CONSULTAR CONTACTOS DE UNA EMPRESA
  // ==================================================

  router.get('/empresa/:empresaId', async (req, res) => {

    const empresaId = validarId(req.params.empresaId);

    if (!empresaId) {
      return res.status(400).json({
        error: 'Empresa inválida.'
      });
    }

    try {

      const result = await pool.query(`
        SELECT *
        FROM contactos
        WHERE empresa_id = $1
        ORDER BY principal DESC, nombre ASC
      `, [empresaId]);

      return res.json({
        items: result.rows
      });

    } catch (error) {

      console.error('Contactos list error:', error.message);

      return res.status(503).json({
        error: 'No se pudieron consultar los contactos.'
      });

    }

  });

  // ==================================================
  // CREAR CONTACTO
  // ==================================================

  router.post('/', csrf, async (req, res) => {

    let data;

    try {
      data = validarContacto(req.body);
    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    const client = await pool.connect();

    try {

      await client.query('BEGIN');

      // Bloquear la empresa mientras se asigna el contacto.
      const empresa = await client.query(
        'SELECT id FROM empresas WHERE id = $1 FOR UPDATE',
        [data.empresa_id]
      );

      if (!empresa.rowCount) {
        await client.query('ROLLBACK');

        return res.status(404).json({
          error: 'La empresa no existe.'
        });
      }

      if (data.principal) {
        await client.query(`
          UPDATE contactos
          SET principal = FALSE, updated_at = NOW()
          WHERE empresa_id = $1 AND principal = TRUE
        `, [data.empresa_id]);
      }

      const result = await client.query(`
        INSERT INTO contactos (
          empresa_id,
          nombre,
          puesto,
          departamento,
          email,
          telefono,
          principal,
          observaciones
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        RETURNING id
      `, [
        data.empresa_id,
        data.nombre,
        data.puesto || null,
        data.departamento || null,
        data.email || null,
        data.telefono || null,
        data.principal,
        data.observaciones
      ]);

      await client.query('COMMIT');

      return res.status(201).json({
        ok: true,
        id: result.rows[0].id
      });

    } catch (error) {

      await client.query('ROLLBACK');

      console.error('Contact create error:', error.message);

      return res.status(503).json({
        error: 'No se pudo registrar el contacto.'
      });

    } finally {
      client.release();
    }

  });

  // ==================================================
  // ACTUALIZAR CONTACTO
  // ==================================================

  router.patch('/:id', csrf, async (req, res) => {

    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Contacto inválido.'
      });
    }

    let data;

    try {
      data = validarContacto(req.body);
    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    const client = await pool.connect();

    try {

      await client.query('BEGIN');

      const actual = await client.query(
        'SELECT empresa_id FROM contactos WHERE id = $1',
        [id]
      );

      if (!actual.rowCount) {
        await client.query('ROLLBACK');

        return res.status(404).json({
          error: 'Contacto no encontrado.'
        });
      }

      // Primera versión: impedir mover contactos entre empresas.
      if (Number(actual.rows[0].empresa_id) !== data.empresa_id) {
        await client.query('ROLLBACK');

        return res.status(400).json({
          error: 'No se permite cambiar la empresa del contacto.'
        });
      }

      await client.query(
        'SELECT id FROM empresas WHERE id = $1 FOR UPDATE',
        [data.empresa_id]
      );

      if (data.principal) {
        await client.query(`
          UPDATE contactos
          SET principal = FALSE, updated_at = NOW()
          WHERE empresa_id = $1
            AND id <> $2
            AND principal = TRUE
        `, [data.empresa_id, id]);
      }

      const result = await client.query(`
        UPDATE contactos
        SET
          nombre = $1,
          puesto = $2,
          departamento = $3,
          email = $4,
          telefono = $5,
          principal = $6,
          observaciones = $7,
          updated_at = NOW()
        WHERE id = $8
          AND empresa_id = $9
        RETURNING id
      `, [
        data.nombre,
        data.puesto || null,
        data.departamento || null,
        data.email || null,
        data.telefono || null,
        data.principal,
        data.observaciones,
        id,
        data.empresa_id
      ]);

      if (!result.rowCount) {
        await client.query('ROLLBACK');

        return res.status(404).json({
          error: 'Contacto no encontrado.'
        });
      }

      await client.query('COMMIT');

      return res.json({
        ok: true,
        id
      });

    } catch (error) {

      await client.query('ROLLBACK');

      console.error('Contact update error:', error.message);

      return res.status(503).json({
        error: 'No se pudo actualizar el contacto.'
      });

    } finally {
      client.release();
    }

  });

  return router;
}

module.exports = {
  createContactosRouter
};
