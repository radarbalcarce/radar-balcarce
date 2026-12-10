-- Columnas que las notas propias (Telegram, etapa E) suman a la tabla `notas` del núcleo (y `audio` a `virales`, 10/12/2026: música y sonido del viral). Una sentencia por línea: SQLite/D1 no tiene
-- «ADD COLUMN IF NOT EXISTS», así que el workflow corre cada línea por separado y tolera el error «duplicate column name» (ya estaba).
-- Los nombres son los que usa v3/nucleo/CONTRATO.md; si el núcleo las suma en su schema.sql, correr esto de nuevo no rompe nada.
ALTER TABLE notas ADD COLUMN origen TEXT;
ALTER TABLE notas ADD COLUMN slug TEXT;
ALTER TABLE notas ADD COLUMN publicada_en TEXT;
ALTER TABLE notas ADD COLUMN redes TEXT;
ALTER TABLE virales ADD COLUMN audio TEXT;
CREATE INDEX IF NOT EXISTS idx_notas_slug ON notas (slug);
CREATE TABLE IF NOT EXISTS panel_accesos (token TEXT PRIMARY KEY, vence TEXT NOT NULL, usado TEXT);
