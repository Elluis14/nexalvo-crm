-- ===============================================
-- NEXALVO CRM
-- MODULO 14 - COTIZACIONES COMERCIALES
-- ===============================================

BEGIN;

CREATE TABLE IF NOT EXISTS cotizaciones (

    id BIGSERIAL PRIMARY KEY,

    solicitud_id BIGINT NOT NULL
        REFERENCES solicitudes(id)
        ON DELETE RESTRICT,

    version INT NOT NULL DEFAULT 1
        CHECK (version >= 1),

    importe NUMERIC(12,2) NOT NULL
        CHECK (importe >= 0),

    moneda VARCHAR(3) NOT NULL DEFAULT 'MXN',

    estado VARCHAR(20) NOT NULL DEFAULT 'borrador',

    fecha_emision DATE NOT NULL DEFAULT CURRENT_DATE,

    fecha_vencimiento DATE,

    descripcion TEXT NOT NULL DEFAULT '',

    condiciones TEXT NOT NULL DEFAULT '',

    observaciones_internas TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT cotizaciones_estado_valido
    CHECK (
        estado IN (
            'borrador',
            'enviada',
            'aceptada',
            'rechazada',
            'cancelada'
        )
    ),

    CONSTRAINT cotizaciones_moneda_valida
    CHECK (moneda IN ('MXN', 'USD')),

    CONSTRAINT cotizaciones_fechas_validas
    CHECK (
        fecha_vencimiento IS NULL
        OR fecha_vencimiento >= fecha_emision
    ),

    CONSTRAINT cotizaciones_version_unica
    UNIQUE (solicitud_id, version)
);

CREATE INDEX IF NOT EXISTS cotizaciones_solicitud_idx
ON cotizaciones (solicitud_id);

CREATE INDEX IF NOT EXISTS cotizaciones_estado_idx
ON cotizaciones (estado);

COMMIT;
