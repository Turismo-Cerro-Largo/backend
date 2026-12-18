CREATE SCHEMA IF NOT EXISTS cl360_privado;
REVOKE ALL ON SCHEMA cl360_privado FROM PUBLIC;

CREATE TABLE IF NOT EXISTS cl360_privado.limites (
    clave text PRIMARY KEY,
    intentos integer NOT NULL CHECK (intentos > 0),
    vence timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS limites_vence_idx ON cl360_privado.limites (vence);
