-- =====================================================
-- NEXALVO CRM
-- MODULO 16 - COTIZADOR PDF CORPORATIVO
-- FOTOGRAFIAS OPCIONALES POR COTIZACION
-- =====================================================

BEGIN;

-- Confirmacion del importe final con IVA incluido.

ALTER TABLE cotizaciones
ADD COLUMN IF NOT EXISTS
precio_final_confirmado BOOLEAN NOT NULL DEFAULT FALSE;


-- Configuracion personalizada de cada PDF.
-- Ejemplo:
-- {
--   "tipo": "PLC",
--   "modulos": 3,
--   "horas_por_modulo": 18,
--   "incluir_fotos": false
-- }

ALTER TABLE cotizaciones
ADD COLUMN IF NOT EXISTS
datos_pdf JSONB NOT NULL DEFAULT '{}'::jsonb;


-- Fotografias privadas asociadas a cada cotizacion.
-- Los archivos se guardaran en PostgreSQL.

CREATE TABLE IF NOT EXISTS cotizacion_fotos (

    id BIGSERIAL PRIMARY KEY,

    cotizacion_id BIGINT NOT NULL
        REFERENCES cotizaciones(id)
        ON DELETE CASCADE,

    orden SMALLINT NOT NULL
        CHECK (orden BETWEEN 1 AND 4),

    nombre_original VARCHAR(180) NOT NULL
        DEFAULT 'Fotografia de capacitacion',

    contenido BYTEA NOT NULL,

    mime_type VARCHAR(40) NOT NULL
        DEFAULT 'image/jpeg',

    creado_en TIMESTAMPTZ NOT NULL
        DEFAULT NOW(),

    CONSTRAINT cotizacion_fotos_mime_valido
        CHECK (mime_type = 'image/jpeg'),

    CONSTRAINT cotizacion_fotos_tamano_valido
        CHECK (
            OCTET_LENGTH(contenido) <= 2000000
        ),

    CONSTRAINT cotizacion_fotos_orden_unico
        UNIQUE (cotizacion_id, orden)

);

CREATE INDEX IF NOT EXISTS cotizacion_fotos_cotizacion_idx
ON cotizacion_fotos(cotizacion_id);

COMMIT;
