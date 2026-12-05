-- Lo que las redes suman a la base del núcleo (se aplica DESPUÉS de v3/nucleo/db/schema.sql y v3/sitio/db/schema-sitio.sql). Todo con IF NOT EXISTS.
-- Una fila por intento de publicar una nota en una red. No se toca ninguna tabla de otro módulo.

CREATE TABLE IF NOT EXISTS publicaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  red TEXT NOT NULL,              -- 'facebook' | 'instagram'
  nota_id TEXT NOT NULL,
  seccion TEXT,                   -- la sección de la nota (para el tope por sección)
  tipo TEXT,                      -- 'local' | 'nacional'
  cuando TEXT NOT NULL,           -- ISO UTC del intento
  dia TEXT NOT NULL,              -- AAAA-MM-DD en Balcarce
  estado TEXT NOT NULL,           -- 'enviando' (salió el pedido a Meta), 'ok', 'simulado', 'error'
  simulado INTEGER NOT NULL DEFAULT 0,  -- 1 = REDES_ACTIVAS en «no»: no se llamó a Meta
  id_meta TEXT,                   -- el id que devolvió Meta
  error TEXT,                     -- sin el token; con el código de Meta entre corchetes si lo hay
  texto TEXT                      -- el texto del posteo
);
CREATE INDEX IF NOT EXISTS idx_publicaciones_dia ON publicaciones (dia, red);
CREATE INDEX IF NOT EXISTS idx_publicaciones_nota ON publicaciones (nota_id);
-- Una nota sale una sola vez por red y por modo: dos vueltas que se pisan no la publican dos veces. Los intentos con error no cuentan.
CREATE UNIQUE INDEX IF NOT EXISTS uq_publicaciones_nota ON publicaciones (red, nota_id, simulado) WHERE estado IN ('enviando', 'ok', 'simulado');

-- Las piezas de video del día (clima, repaso, farmacia, efeméride, Participá). Una fila por intento de armar una pieza: el Worker decide qué toca y la reserva ('en-curso');
-- el programa que dibuja (GitHub Actions, v3-piezas.yml) la arma con la voz y cuenta cómo salió. Con REDES_ACTIVAS en «no» queda en 'lista' (armada y guardada, NO publicada).
CREATE TABLE IF NOT EXISTS piezas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pieza TEXT NOT NULL,            -- el id de la tabla de piezas del día (clima-manana, noticia1…)
  dia TEXT NOT NULL,              -- AAAA-MM-DD en Balcarce
  hora TEXT,                      -- la hora programada (HH:MM)
  bloque TEXT,                    -- manana | tarde | noche (para quién saluda)
  simulado INTEGER NOT NULL DEFAULT 1,   -- 1 = ensayo: se arma y se guarda, no se publica
  estado TEXT NOT NULL,           -- 'en-curso' | 'lista' (ensayo) | 'publicada' | 'error' | 'sin-datos' | 'sin-cupo' | 'rehecha' (la que se volvió a armar a mano con `rehacer`)
  creada TEXT NOT NULL,           -- ISO UTC: cuándo se reservó
  actualizada TEXT NOT NULL,
  voz_usada INTEGER NOT NULL DEFAULT 0,  -- audios que gastó (0 si salió de la memoria de voces)
  huella TEXT,                    -- resumen del guion + datos (la misma entrada, el mismo video)
  duracion REAL,                  -- segundos del video
  guion TEXT,                     -- lo que dijo la voz
  texto TEXT,                     -- el texto del posteo (el de Facebook)
  archivos TEXT,                  -- JSON: nombres de los archivos que dejó (artefacto de la corrida o R2)
  acciones TEXT,                  -- JSON: [{ red, tipo, estado: 'simulada' | 'ok' | 'error', id?, error? }]
  notas TEXT,                     -- JSON: ids de las notas del repaso (para no repetir en el repaso siguiente)
  auspicio TEXT,                  -- JSON: { comercio, cuenta } del clima auspiciado
  error TEXT
);
CREATE INDEX IF NOT EXISTS idx_piezas_dia ON piezas (dia, simulado);
-- Una pieza sale una sola vez por día y por modo: dos corridas que se pisan no la arman dos veces. Los intentos con error o sin datos no cuentan.
CREATE UNIQUE INDEX IF NOT EXISTS uq_piezas_dia ON piezas (pieza, dia, simulado) WHERE estado IN ('en-curso', 'lista', 'publicada');

-- Las estadísticas diarias (v3/redes/estadisticas.mjs): una fila por día y métrica; medir de nuevo el mismo día actualiza la fila.
CREATE TABLE IF NOT EXISTS estadisticas (
  dia TEXT NOT NULL,              -- AAAA-MM-DD en Balcarce
  metrica TEXT NOT NULL,          -- visitas, paginas_vistas, fb_alcance, fb_impresiones, fb_seguidores, ig_*, notas_publicadas, piezas_publicadas, posteos_publicados
  valor REAL NOT NULL,
  actualizada TEXT NOT NULL,      -- ISO UTC de la última medición
  PRIMARY KEY (dia, metrica)
);

-- Cómo le fue a cada publicación de Facebook e Instagram (reels, historias y posteos; también lo subido a mano, los virales y el institucional), y de TikTok, YouTube y X si Buffer lo da.
-- La llena v3/redes/medir-publicaciones.mjs desde el workflow de estadísticas (21:07), que lista lo publicado directamente en Meta: no hace falta anotar nada al publicar.
-- Las historias se miden antes de que venzan (Meta da sus números sólo 24 h); los reels y posteos se vuelven a medir 7 días (el total acumulado: la fila se actualiza).
CREATE TABLE IF NOT EXISTS metricas_publicaciones (
  red TEXT NOT NULL,              -- facebook | instagram | tiktok | youtube | x
  id TEXT NOT NULL,               -- el id de la red (el video, el posteo o la historia; en Buffer, el del posteo de Buffer)
  formato TEXT NOT NULL,          -- reel | historia | posteo | video
  tipo TEXT,                      -- qué pieza es (repaso de la mañana, clima, nota propia…) o «a mano, viral u otro»
  pieza TEXT,                     -- el id de la tabla piezas, si salió de ahí
  publicada TEXT NOT NULL,        -- ISO UTC
  dia TEXT NOT NULL,              -- AAAA-MM-DD en Balcarce, del día en que se publicó
  enlace TEXT,
  metricas TEXT NOT NULL,         -- JSON { reproducciones, alcance, me_gusta, … } (nombres en METRICAS_META de comparar-formatos.mjs)
  medida TEXT NOT NULL,           -- ISO UTC de la última medición
  PRIMARY KEY (red, id)
);
CREATE INDEX IF NOT EXISTS idx_metricas_publicaciones_dia ON metricas_publicaciones (dia, red, formato);

-- Publicaciones programadas (v3/redes/programadas.mjs, Hernán 5/12/2026): a su hora, el Worker publica el borrador de una nota propia y/o pide el reel a mano (v3-reel-a-mano.yml).
-- Reemplaza al Programador de tareas de la PC. Se cargan con `node v3/redes/scripts/programar.mjs`.
CREATE TABLE IF NOT EXISTS programadas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cuando TEXT NOT NULL,           -- ISO UTC: a partir de cuándo sale
  nota_id TEXT,                   -- el borrador a publicar (vacío = sólo el reel)
  pieza TEXT,                     -- la carpeta de v3/redes/piezas/reels-a-mano (vacío = sólo la nota)
  estado TEXT NOT NULL DEFAULT 'pendiente',  -- 'pendiente' | 'nota-publicada' (falta pedir el reel) | 'hecha' | 'error' | 'vencida'
  intentos INTEGER NOT NULL DEFAULT 0,
  detalle TEXT,                   -- el último error o lo que se hizo
  creada TEXT NOT NULL,
  actualizada TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_programadas_estado ON programadas (estado, cuando);

-- El token de Threads vigente (v3/redes/threads-token.mjs, 20/11/2026): UNA fila (id = 1). El token va CIFRADO (AES-GCM, clave derivada de TELEGRAM_TOKEN): un respaldo de la base nunca lo lleva en claro.
CREATE TABLE IF NOT EXISTS threads_token (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  token_cifrado TEXT NOT NULL,
  actualizado TEXT NOT NULL,      -- ISO UTC de la última vez que se guardó (carga o renovación)
  vence TEXT,                     -- ISO UTC; vacío = no se sabe (se carga a mano: lo dice la primera renovación)
  fallos_seguidos INTEGER NOT NULL DEFAULT 0,
  ultimo_error TEXT,              -- sin el token
  ultimo_intento TEXT
);
