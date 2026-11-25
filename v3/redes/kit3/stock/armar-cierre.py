# Arma el cierre del kit 3.0 como capa transparente (1080 x 1920, 30 cuadros por segundo, 1,5 s) para ponerla ENCIMA de los últimos 1,5 s de un video hecho fuera del kit
# (videos virales, reels a mano). Copia exacta de kit/kit.js (líneas 264-268) y kit/kit.css (#cierre): cortina de papel que sube desde abajo (0,4 s, power3.inOut), la firma
# «Radar Balcarce» que sube y aparece (desde 0,25 s, 0,5 s, power4.out), la raya que crece hasta 560 px (desde 0,45 s, 0,45 s, power3.out) y radarbalcarce.com (desde 0,6 s, 0,35 s).
# Si cambia el cierre en kit.js o kit.css, se cambia acá también: una prueba (kit3.test.mjs, «el cierre de los virales…») falla si no coinciden.
#   python v3/redes/kit3/stock/armar-cierre.py <carpeta de salida>      → deja cierre-capa.mov (PNG con transparencia)
import os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
FUENTES = os.path.join(AQUI, '..', '..', '..', '..', 'reels', 'marca', 'fuentes')
W, H, FPS, DUR = 1080, 1920, 30, 1.5
PAPEL, TINTA, ROJO = (250, 248, 243, 255), (20, 22, 26, 255), (199, 56, 28, 255)
serif = ImageFont.truetype(os.path.join(FUENTES, 'SourceSerif4-900.ttf'), 150)
inter = ImageFont.truetype(os.path.join(FUENTES, 'Inter-600.ttf'), 46)

def p3_inout(t): return 4 * t ** 3 if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2
def p4_out(t): return 1 - (1 - t) ** 4
def p3_out(t): return 1 - (1 - t) ** 3
def p1_out(t): return 1 - (1 - t) ** 2
def tramo(t, desde, dura, ease): return ease(min(1, max(0, (t - desde) / dura)))

# Columna centrada como el flex de #cierre: firma (150, interlineado 1), raya 6 con márgenes 34/30, dirección (46, interlineado normal ~1,2).
alto = 150 + 34 + 6 + 30 + round(46 * 1.2)
y0 = (H - alto) / 2
d0 = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
w_radar, w_esp, w_balc = d0.textlength('Radar', font=serif), d0.textlength(' ', font=serif), d0.textlength('Balcarce', font=serif)
x_firma = (W - (w_radar + w_esp + w_balc)) / 2
w_url = d0.textlength('radarbalcarce.com', font=inter)

def cuadro(t):
    papel = Image.new('RGBA', (W, H), PAPEL)
    capa = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    a_f = tramo(t, 0.25, 0.5, p4_out)
    if a_f > 0:
        f = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(f)
        y = y0 + 50 * (1 - a_f)
        d.text((x_firma, y), 'Radar', font=serif, fill=TINTA, anchor='lt')
        d.text((x_firma + w_radar + w_esp, y), 'Balcarce', font=serif, fill=ROJO, anchor='lt')
        f.putalpha(f.getchannel('A').point(lambda v: int(v * a_f))); capa = Image.alpha_composite(capa, f)
    ancho_raya = 560 * tramo(t, 0.45, 0.45, p3_out)
    if ancho_raya > 0:
        ImageDraw.Draw(capa).rectangle(((W - ancho_raya) / 2, y0 + 184, (W + ancho_raya) / 2, y0 + 190), fill=TINTA)
    a_u = tramo(t, 0.6, 0.35, p1_out)
    if a_u > 0:
        u = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(u).text(((W - w_url) / 2, y0 + 220 + 16 * (1 - a_u)), 'radarbalcarce.com', font=inter, fill=TINTA, anchor='lt')
        u.putalpha(u.getchannel('A').point(lambda v: int(v * a_u))); capa = Image.alpha_composite(capa, u)
    hoja = Image.alpha_composite(papel, capa)
    # la cortina: se ve de abajo hacia arriba (clip-path inset(100% → 0% 0 0 0))
    visible = H * tramo(t, 0, 0.4, p3_inout)
    mascara = Image.new('L', (W, H), 0)
    if visible > 0: ImageDraw.Draw(mascara).rectangle((0, H - visible, W, H), fill=255)
    hoja.putalpha(mascara)
    return hoja

if __name__ == '__main__':
    salida = sys.argv[1] if len(sys.argv) > 1 else '.'
    tmp = os.path.join(salida, 'cierre-cuadros'); os.makedirs(tmp, exist_ok=True)
    n = round(DUR * FPS)
    for i in range(n): cuadro(i / FPS).save(os.path.join(tmp, f'c{i:03d}.png'))
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(FPS), '-i', os.path.join(tmp, 'c%03d.png'), '-c:v', 'png', os.path.join(salida, 'cierre-capa.mov')], check=True)
    print(os.path.join(salida, 'cierre-capa.mov'))
