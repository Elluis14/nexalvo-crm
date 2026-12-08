-- ==================================================
-- NEXALVO CRM
-- MÓDULO 12: GESTIÓN DE EMPRESAS Y CONTACTOS
-- ==================================================

BEGIN;

-- EMPRESAS

CREATE TABLE IF NOT EXISTS empresas (

    id BIGSERIAL PRIMARY KEY,

    nombre_comercial VARCHAR(150) NOT NULL,

    razon_social VARCHAR(200),

    rfc VARCHAR(13),

    sector VARCHAR(100),

    telefono VARCHAR(30),

    direccion VARCHAR(250),

    sitio_web VARCHAR(200),

    estado VARCHAR(30) NOT NULL DEFAULT 'prospecto',

    observaciones TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT empresas_estado_valido
    CHECK (
        estado IN (
            'prospecto',
            'cliente',
            'inactivo'
        )
    )
);

-- CONTACTOS

CREATE TABLE IF NOT EXISTS contactos (

    id BIGSERIAL PRIMARY KEY,

    empresa_id BIGINT NOT NULL
        REFERENCES empresas(id)
        ON DELETE RESTRICT,

    nombre VARCHAR(150) NOT NULL,

    puesto VARCHAR(120),

    departamento VARCHAR(100),

    email VARCHAR(160),

    telefono VARCHAR(30),

    principal BOOLEAN NOT NULL DEFAULT FALSE,

    observaciones TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ÍNDICES

CREATE INDEX IF NOT EXISTS empresas_nombre_idx
ON empresas (LOWER(nombre_comercial));

CREATE INDEX IF NOT EXISTS contactos_empresa_idx
ON contactos (empresa_id);

-- RELACIONAR SOLICITUDES CON EMPRESAS

ALTER TABLE solicitudes
ADD COLUMN IF NOT EXISTS empresa_id BIGINT;

-- La relación se agrega únicamente si todavía no existe.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'solicitudes_empresa_fk'
          AND conrelid = 'solicitudes'::regclass
    ) THEN
        ALTER TABLE solicitudes
        ADD CONSTRAINT solicitudes_empresa_fk
        FOREIGN KEY (empresa_id)
        REFERENCES empresas(id)
        ON DELETE RESTRICT;
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS solicitudes_empresa_idx
ON solicitudes (empresa_id);

COMMIT;
