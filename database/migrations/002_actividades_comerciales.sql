-- ==================================================
-- NEXALVO CRM
-- MÓDULO 13 - SEGUIMIENTO COMERCIAL
-- ==================================================

BEGIN;

CREATE TABLE IF NOT EXISTS actividades_comerciales (

    id BIGSERIAL PRIMARY KEY,

    solicitud_id BIGINT NOT NULL
        REFERENCES solicitudes(id)
        ON DELETE RESTRICT,

    tipo VARCHAR(30) NOT NULL,

    descripcion TEXT NOT NULL,

    resultado TEXT NOT NULL DEFAULT '',

    responsable VARCHAR(120) NOT NULL,

    fecha_actividad TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    proximo_seguimiento TIMESTAMPTZ,

    estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT actividades_tipo_valido
    CHECK (
        tipo IN (
            'llamada',
            'correo',
            'reunion',
            'visita',
            'whatsapp',
            'otro'
        )
    ),

    CONSTRAINT actividades_estado_valido
    CHECK (
        estado IN (
            'pendiente',
            'completada',
            'cancelada'
        )
    ),

    CONSTRAINT actividades_descripcion_valida
    CHECK (
        LENGTH(BTRIM(descripcion)) > 0
    )
);

CREATE INDEX IF NOT EXISTS actividades_solicitud_idx
ON actividades_comerciales (solicitud_id);

CREATE INDEX IF NOT EXISTS actividades_seguimiento_idx
ON actividades_comerciales (proximo_seguimiento)
WHERE estado = 'pendiente';

COMMIT;
