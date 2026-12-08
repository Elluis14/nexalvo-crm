'use strict';

const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL requerido');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'true'
    ? { rejectUnauthorized: true }
    : undefined
});

// ==================================================
// INICIALIZACIÓN DE BASE DE DATOS NEXALVO
// ==================================================

async function init() {

  // Tabla de solicitudes comerciales
  await pool.query(`
    CREATE TABLE IF NOT EXISTS solicitudes (
      id BIGSERIAL PRIMARY KEY,

      company VARCHAR(120) NOT NULL,
      person VARCHAR(100) NOT NULL,
      email VARCHAR(160) NOT NULL,

      course VARCHAR(60) NOT NULL,

      participants INT NOT NULL
        CHECK (participants BETWEEN 1 AND 20),

      location VARCHAR(140) NOT NULL DEFAULT '',
      details VARCHAR(1200) NOT NULL DEFAULT '',

      status VARCHAR(30) NOT NULL DEFAULT 'nuevo',

      amount NUMERIC(12,2),

      internal_notes TEXT NOT NULL DEFAULT '',

      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS solicitudes_status_created
    ON solicitudes(status, created_at DESC)
  `);

  // ==================================================
  // NUEVA TABLA: AGENDA DE CAPACITACIONES
  // ==================================================

  await pool.query(`
    CREATE TABLE IF NOT EXISTS capacitaciones (

      id BIGSERIAL PRIMARY KEY,

      solicitud_id BIGINT NOT NULL
        REFERENCES solicitudes(id)
        ON DELETE RESTRICT,

      fecha DATE NOT NULL,

      hora_inicio TIME NOT NULL,
      hora_fin TIME NOT NULL,

      instructor VARCHAR(120) NOT NULL DEFAULT '',

      ubicacion VARCHAR(200) NOT NULL DEFAULT '',

      modalidad VARCHAR(30) NOT NULL DEFAULT 'presencial',

      estado VARCHAR(30) NOT NULL DEFAULT 'programado',

      observaciones TEXT NOT NULL DEFAULT '',

      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

      CONSTRAINT capacitaciones_horario_valido
        CHECK (hora_fin > hora_inicio),

      CONSTRAINT capacitaciones_modalidad_valida
        CHECK (
          modalidad IN (
            'presencial',
            'virtual',
            'hibrida'
          )
        ),

      CONSTRAINT capacitaciones_estado_valido
        CHECK (
          estado IN (
            'programado',
            'confirmado',
            'realizado',
            'cancelado'
          )
        )
    )
  `);

  // Índice para consultar capacitaciones por fecha
  await pool.query(`
    CREATE INDEX IF NOT EXISTS capacitaciones_fecha_idx
    ON capacitaciones(fecha, hora_inicio)
  `);

  // Índice para buscar capacitaciones de una solicitud
  await pool.query(`
    CREATE INDEX IF NOT EXISTS capacitaciones_solicitud_idx
    ON capacitaciones(solicitud_id)
  `);

}

// ==================================================
// EXPORTACIONES
// ==================================================

module.exports = {
  pool,
  init
};