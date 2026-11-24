# Arma un reel vertical (1080 x 1920, 30 cuadros por segundo) con videos de afuera y NUESTRA marca, sin audio nuevo (la voz y los subtítulos se suman después).
# Reglas (v3/redes/kit3/stock/LEEME.md): el video a pantalla completa y sin recortar lo que importa (si es horizontal va entero sobre su propio fondo desenfocado),
# marco fino rojo, firma blanca chica arriba a la derecha SIN sombra, radarbalcarce.com en la abertura de abajo del marco, y el cierre real del kit (cierre-capa.mov).
#   (MODO=llena python armar-viral.py ... para que llene la pantalla; CUADRO=1 recorta del centro un cuadrado, 0.8 un 4:5, etc.: para videos muy anchos de cine 2,39:1, que si no quedan en una tira finita)
#   python armar-viral.py <salida.mp4> <cierre-capa.mov> <video@inicio+duracion> [<video@inicio+duracion> ...]
# Ejemplo: python armar-viral.py reel.mp4 D:/BalcarDev/RadarMedia/stock-kit3/cierre-capa.mov bruto/a.mp4@0+6.4 bruto/b.mp4@150+4.5
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
FUENTES = os.path.join(AQUI, '..', '..', '..', '..', 'reels', 'marca', 'fuentes')
W, H, FPS = 1080, 1920, 30
LLENA = os.environ.get('MODO') == 'llena'  # llena = el video ocupa toda la pantalla (recorta los costados de uno horizontal); si no, entero sobre su fondo desenfocado
CUADRO = os.environ.get('CUADRO')  # relación ancho/alto del recorte central del video antes de ponerlo sobre el fondo (por defecto, sin recorte)
ROJO, BLANCO = (199, 56, 28, 255), (255, 255, 255, 255)

def marco(ruta):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    firma = ImageFont.truetype(os.path.join(FUENTES, 'SourceSerif4-900.ttf'), 46)
    url = ImageFont.truetype(os.path.join(FUENTES, 'Inter-600.ttf'), 30)
    g, e = 26, 7  # margen del marco y grosor
    wu = d.textlength('radarbalcarce.com', font=url)
    ax0, ax1 = (W - wu) / 2 - 22, (W + wu) / 2 + 22  # la abertura de abajo, para la dirección
    d.rectangle((g, g, W - g, g + e), fill=ROJO); d.rectangle((g, g, g + e, H - g), fill=ROJO); d.rectangle((W - g - e, g, W - g, H - g), fill=ROJO)
    d.rectangle((g, H - g - e, ax0, H - g), fill=ROJO); d.rectangle((ax1, H - g - e, W - g, H - g), fill=ROJO)
    d.text((W / 2, H - g - e / 2), 'radarbalcarce.com', font=url, fill=BLANCO, anchor='mm')
    d.text((W - g - 34, g + 38), 'Radar Balcarce', font=firma, fill=BLANCO, anchor='rt')  # firma entera blanca, sin sombra (manual de marca § 2)
    img.save(ruta)

def tramo(i, spec, tmp):
    ruta, resto = spec.rsplit('@', 1); ini, dur = resto.split('+')
    salida = os.path.join(tmp, f't{i}.mp4')
    if LLENA:
        filtro = f'[0:v]fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,format=yuv420p'
    else:
        filtro = (f'[0:v]fps={FPS}' + (f',crop=ih*{CUADRO}:ih' if CUADRO else '') + ',split[a][b];'
                  f'[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=40:6,eq=brightness=-0.12[f];'
                  f'[b]scale={W}:{H}:force_original_aspect_ratio=decrease[v];[f][v]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', ini, '-t', dur, '-i', ruta, '-filter_complex', filtro, '-an', '-r', str(FPS), '-c:v', 'libx264', '-crf', '18', salida], check=True)
    return salida

if __name__ == '__main__':
    if len(sys.argv) < 4: sys.exit(__doc__)
    salida, cierre, specs = sys.argv[1], sys.argv[2], sys.argv[3:]
    with tempfile.TemporaryDirectory() as tmp:
        partes = [tramo(i, s, tmp) for i, s in enumerate(specs)]
        lista = os.path.join(tmp, 'lista.txt'); open(lista, 'w').write(''.join(f"file '{p.replace(chr(92), '/')}'\n" for p in partes))
        unido = os.path.join(tmp, 'unido.mp4')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', unido], check=True)
        png = os.path.join(tmp, 'marco.png'); marco(png)
        total = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', unido]))
        # El video se estira 1 s con su último cuadro y el cierre del kit (1,5 s) va encima de los últimos 1,5 s, igual que en el kit.
        largo = total + 1.0; t_cierre = largo - 1.5
        filtro = (f'[0:v]tpad=stop_mode=clone:stop_duration=1[v];[v][1:v]overlay=0:0:shortest=0[m];'
                  f'[2:v]setpts=PTS+{t_cierre}/TB[c];[m][c]overlay=0:0:eof_action=pass,format=yuv420p')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', unido, '-loop', '1', '-i', png, '-i', cierre, '-filter_complex', filtro, '-t', f'{largo:.3f}',
                        '-an', '-c:v', 'libx264', '-crf', '18', '-movflags', '+faststart', salida], check=True)
    print(salida)
