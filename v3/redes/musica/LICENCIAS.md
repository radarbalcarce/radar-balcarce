# Música de fondo del kit 3.0 (20/11/2026)

Temas propios de la marca, generados con ACE-Step (modelo de música abierto; ficha: uso comercial de lo generado permitido) y guardados en `D:\BalcarDev\MarcaPersonal\musica\temas-v1\`.
Acá hay un recorte de 30 s (desde el segundo 8), normalizado a -23 LUFS (dos pasadas, lineal) y pasado a mp3 de 128 kbps. **No es música de terceros** y no tiene derechos de nadie más.
La Biblioteca de audio de YouTube NO se usa para redes (su licencia fuera de YouTube no está verificada, `MarcaPersonal/musica/biblioteca/LICENCIAS.md`).
Nadie escuchó los temas completos con oídos: se eligieron por la evaluación con Gemini (`analisis/evaluacion.json`: sin voces, sin defectos, no compiten con la voz). Antes de prender, que Hernán los escuche.

| Archivo | Tema de origen | Pieza |
|---|---|---|
| `ambiente-foco.mp3` | `02_ambiente_foco_s29` (synthwave suave, constante) | las cuatro convocatorias de Participá (el mismo tema para toda la serie: se reconoce) |

Se prende con `MUSICA_3_0: si` en `.github/workflows/v3-piezas.yml` (junto a `KIT_3_0: si`); sin esa línea no suena nada.

## Biblioteca de los virales (10/12/2026)

Recortes de 96 s (desde el segundo 6) de los mismos temas propios de `temas-v1/`, a -23 LUFS y mp3 de 96 kbps, en `biblioteca/`. Las categorías y el uso están en `biblioteca.mjs`.
La categoría sale de lo que suena de verdad (la evaluación con Gemini), no del nombre con que se pidió cada tema. Nadie los escuchó enteros con oídos: Hernán los escucha antes de usarlos en serio.
Falta una categoría de **tensión** (policiales, accidentes): ninguno de los 16 temas sirve; hay que generarla con el cuaderno de Colab (`MarcaPersonal/musica/Hache_musica_propia_v2.ipynb`).

| Archivo | Tema de origen | Cómo suena (evaluación) |
|---|---|---|
| `calma-1.mp3` | `01_lofi_calmo_s29` | synthwave / chillwave suave (9/10 de fondo) |
| `calma-2.mp3` | `04_chillhop_curioso_s29` | electrónica ambiental |
| `emotivo-1.mp3` | `02_ambiente_foco_s11` | electrónica ambiental, pop melancólico |
| `campo-1.mp3` | `05_piano_reflexivo_s11` | folk acústico campestre: guitarra y acordeón |
| `elegante-1.mp3` | `03_guitarra_calida_s29` | smooth jazz, pop instrumental |
| `elegante-2.mp3` | `06_jazz_trio_s29` | smooth jazz / fusión |
| `energia-1.mp3` | `08_electronica_tecno_suave_s11` | synthwave retro pop, 128 BPM |
| `energia-2.mp3` | `03_guitarra_calida_s11` | rock instrumental melódico |
