'use strict';

// ==================================================
// NEXALVO CRM - GESTIÓN DE EMPRESAS
// ==================================================

const express = require('express');

function createEmpresasRouter({ pool, auth, csrf }) {

  const router = express.Router();

  // Todas las rutas requieren sesión administrativa
  router.use(auth);

  // ==================================================
  // VALIDACIONES
  // ==================================================

  const estados = ['prospecto', 'cliente', 'inactivo'];

  function texto(value, max) {
    if (value === null || value === undefined) return '';
    if (typeof value !== 'string') return '';
    return value.trim().slice(0, max + 1);
  }

  function validarEmpresa(body) {

    const empresa = {
      nombre_comercial: texto(body.nombre_comercial, 150),
      razon_social: texto(body.razon_social, 200),
      rfc: texto(body.rfc, 13).toUpperCase(),
      sector: texto(body.sector, 100),
      telefono: texto(body.telefono, 30),
      direccion: texto(body.direccion, 250),
      sitio_web: texto(body.sitio_web, 200),
      estado: texto(body.estado, 30),
      observaciones: texto(body.observaciones, 4000)
    };

    if (
      !empresa.nombre_comercial ||
      empresa.nombre_comercial.length > 150
    ) {
      throw new Error('El nombre comercial es obligatorio.');
    }

    if (!estados.includes(empresa.estado)) {
      throw new Error('Estado comercial inválido.');
    }

    if (
      empresa.razon_social.length > 200 ||
      empresa.rfc.length > 13 ||
      empresa.sector.length > 100 ||
      empresa.telefono.length > 30 ||
      empresa.direccion.length > 250 ||
      empresa.sitio_web.length > 200 ||
      empresa.observaciones.length > 4000
    ) {
      throw new Error('Uno de los campos excede su longitud permitida.');
    }

    // RFC opcional; validación básica de estructura
    if (
      empresa.rfc &&
      !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(empresa.rfc)
    ) {
      throw new Error('El RFC no tiene un formato válido.');
    }

    return empresa;
  }

  function validarId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  // ==================================================
  // GET - CONSULTAR EMPRESAS
  // ==================================================

  router.get('/', async (req, res) => {

    try {

      const result = await pool.query(`
        SELECT
          e.id,
          e.nombre_comercial,
          e.razon_social,
          e.rfc,
          e.sector,
          e.telefono,
          e.direccion,
          e.sitio_web,
          e.estado,
          e.observaciones,
          e.created_at,
          e.updated_at,
          COUNT(DISTINCT s.id)::int AS total_solicitudes
        FROM empresas e
        LEFT JOIN solicitudes s
          ON s.empresa_id = e.id
        GROUP BY e.id
        ORDER BY e.nombre_comercial ASC
        LIMIT 300
      `);

      return res.json({
        items: result.rows
      });

    } catch (error) {

      console.error('Empresas list error:', error.message);

      return res.status(503).json({
        error: 'No se pudieron consultar las empresas.'
      });

    }

  });

  // ==================================================
  // GET - EXPEDIENTE DE UNA EMPRESA
  // ==================================================

  router.get('/:id', async (req, res) => {

    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Identificador inválido.'
      });
    }

    try {

      const empresa = await pool.query(
        'SELECT * FROM empresas WHERE id = $1',
        [id]
      );

      if (!empresa.rowCount) {
        return res.status(404).json({
          error: 'Empresa no encontrada.'
        });
      }

      const contactos = await pool.query(`
        SELECT *
        FROM contactos
        WHERE empresa_id = $1
        ORDER BY principal DESC, nombre ASC
      `, [id]);

      const solicitudes = await pool.query(`
        SELECT
          id,
          company,
          person,
          email,
          course,
          participants,
          status,
          amount,
          created_at
        FROM solicitudes
        WHERE empresa_id = $1
        ORDER BY created_at DESC
      `, [id]);

      const capacitaciones = await pool.query(`
        SELECT
          c.id,
          c.solicitud_id,
          c.fecha,
          c.hora_inicio,
          c.hora_fin,
          c.instructor,
          c.estado
        FROM capacitaciones c
        INNER JOIN solicitudes s
          ON s.id = c.solicitud_id
        WHERE s.empresa_id = $1
        ORDER BY c.fecha DESC
      `, [id]);

      return res.json({
        empresa: empresa.rows[0],
        contactos: contactos.rows,
        solicitudes: solicitudes.rows,
        capacitaciones: capacitaciones.rows
      });

    } catch (error) {

      console.error('Empresa detail error:', error.message);

      return res.status(503).json({
        error: 'No se pudo consultar el expediente.'
      });

    }

  });

  // ==================================================
  // POST - REGISTRAR EMPRESA
  // ==================================================

  router.post('/', csrf, async (req, res) => {

    let data;

    try {
      data = validarEmpresa(req.body || {});
    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    try {

      const result = await pool.query(`
        INSERT INTO empresas (
          nombre_comercial,
          razon_social,
          rfc,
          sector,
          telefono,
          direccion,
          sitio_web,
          estado,
          observaciones
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING id
      `, [
        data.nombre_comercial,
        data.razon_social || null,
        data.rfc || null,
        data.sector || null,
        data.telefono || null,
        data.direccion || null,
        data.sitio_web || null,
        data.estado,
        data.observaciones
      ]);

      return res.status(201).json({
        ok: true,
        id: result.rows[0].id
      });

    } catch (error) {

      console.error('Empresa create error:', error.message);

      return res.status(503).json({
        error: 'No se pudo registrar la empresa.'
      });

    }

  });

  // ==================================================
  // PATCH - ACTUALIZAR EMPRESA
  // ==================================================

  router.patch('/:id', csrf, async (req, res) => {

    const id = validarId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Identificador inválido.'
      });
    }

    let data;

    try {
      data = validarEmpresa(req.body || {});
    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    try {

      const result = await pool.query(`
        UPDATE empresas
        SET
          nombre_comercial = $1,
          razon_social = $2,
          rfc = $3,
          sector = $4,
          telefono = $5,
          direccion = $6,
          sitio_web = $7,
          estado = $8,
          observaciones = $9,
          updated_at = NOW()
        WHERE id = $10
        RETURNING id
      `, [
        data.nombre_comercial,
        data.razon_social || null,
        data.rfc || null,
        data.sector || null,
        data.telefono || null,
        data.direccion || null,
        data.sitio_web || null,
        data.estado,
        data.observaciones,
        id
      ]);

      if (!result.rowCount) {
        return res.status(404).json({
          error: 'Empresa no encontrada.'
        });
      }

      return res.json({
        ok: true,
        id
      });

    } catch (error) {

      console.error('Empresa update error:', error.message);

      return res.status(503).json({
        error: 'No se pudo actualizar la empresa.'
      });

    }

  });

  return router;
}

module.exports = {
  createEmpresasRouter
};
