# Arma un reel vertical (1080 x 1920, 30 cuadros por segundo) con videos de afuera y NUESTRA marca, sin audio nuevo (la voz y los subtítulos se suman después).
# Reglas (v3/redes/kit3/stock/LEEME.md): el video a pantalla completa y sin recortar lo que importa (si es horizontal va entero sobre su propio fondo desenfocado),
# línea roja fina redondeada y cápsula crema con radarbalcarce.com (dos colores) cruzando la línea de abajo, sin firma arriba, y el cierre real del kit (cierre-capa.mov).
#   (AUDIO=original conserva el sonido del video original en el reel (el viral desde link, v3/redes/viral/); sin eso sale mudo y la voz se suma después)
#   (MODO=llena python armar-viral.py ... para que llene la pantalla; CUADRO=1 recorta del centro un cuadrado, 0.8 un 4:5, etc.: para videos muy anchos de cine 2,39:1, que si no quedan en una tira finita)
#   python armar-viral.py <salida.mp4> <cierre-capa.mov> <video@inicio+duracion> [<video@inicio+duracion> ...]
# Ejemplo: python armar-viral.py reel.mp4 D:/BalcarDev/RadarMedia/stock-kit3/cierre-capa.mov bruto/a.mp4@0+6.4 bruto/b.mp4@150+4.5
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont, ImageFilter

AQUI = os.path.dirname(os.path.abspath(__file__))
FUENTES = os.path.join(AQUI, '..', '..', '..', '..', 'reels', 'marca', 'fuentes')
W, H, FPS = 1080, 1920, 30
LLENA = os.environ.get('MODO') == 'llena'  # llena = el video ocupa toda la pantalla (recorta los costados de uno horizontal); si no, entero sobre su fondo desenfocado
AUDIO = os.environ.get('AUDIO') == 'original'  # conserva el audio del video original (si lo tiene)
CUADRO = os.environ.get('CUADRO')  # relación ancho/alto del recorte central del video antes de ponerlo sobre el fondo (por defecto, sin recorte)
# RECORTE: un filtro crop de ffmpeg ya armado y revisado por v3/redes/viral/recorte.mjs (para sacar el logo de otro medio, 27/11/2026): «centro» o «ancho:alto:x:y». Vacío = sin recorte.
RECORTE = os.environ.get('RECORTE', '').strip()
ROJO, BLANCO = (199, 56, 28, 255), (255, 255, 255, 255)
NEGRO, CREMA, GRIS = (20, 22, 26, 255), (250, 248, 243, 255), (107, 111, 108, 255)

def marco(ruta):
    # Diseño elegido por Hernán (24/11/2026): línea roja fina de esquinas redondeadas (como la del reel del Scaloni, pero redonda) y, cruzando la línea abajo,
    # una cápsula crema con la dirección en dos colores (radar negro, balcarce rojo, .com gris). Sin firma arriba. Arriba (150 px) y abajo quedan libres de la interfaz de Instagram.
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    fu = ImageFont.truetype(os.path.join(FUENTES, 'Inter-700.ttf'), 34)
    d.rounded_rectangle((40, 150, W - 40, 1700), radius=44, outline=ROJO, width=6)
    trozos = [('radar', NEGRO), ('balcarce', ROJO), ('.com', GRIS)]
    w = sum(d.textlength(t, font=fu) for t, _ in trozos) + 100; h = 84; x0 = (W - w) / 2; caja = (x0, 1700 - h / 2, x0 + w, 1700 + h / 2)
    sombra = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sombra).rounded_rectangle(caja, radius=h / 2, fill=(0, 0, 0, 120))
    img.alpha_composite(sombra.filter(ImageFilter.GaussianBlur(14))); d = ImageDraw.Draw(img)
    d.rounded_rectangle(caja, radius=h / 2, fill=CREMA, outline=ROJO, width=3)
    x = x0 + 50
    for t, c in trozos: d.text((x, 1700), t, font=fu, fill=c, anchor='lm'); x += d.textlength(t, font=fu)
    img.save(ruta)

def tramo(i, spec, tmp):
    ruta, resto = spec.rsplit('@', 1); ini, dur = resto.split('+')
    salida = os.path.join(tmp, f't{i}.mp4')
    pre = f',{RECORTE}' if RECORTE.startswith('crop=') else ''  # el recorte va primero: lo que se saca (el logo) no aparece ni en el fondo desenfocado
    if LLENA:
        filtro = f'[0:v]fps={FPS}{pre},scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,format=yuv420p'
    else:
        filtro = (f'[0:v]fps={FPS}{pre}' + (f',crop=ih*{CUADRO}:ih' if CUADRO else '') + ',split[a][b];'
                  f'[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=40:6,eq=brightness=-0.12[f];'
                  f'[b]scale={W}:{H}:force_original_aspect_ratio=decrease[v];[f][v]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p')
    sonido = ['-map', '0:a:0?', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2'] if AUDIO else ['-an']
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', ini, '-t', dur, '-i', ruta, '-filter_complex', filtro + '[vo]', '-map', '[vo]', *sonido, '-r', str(FPS), '-c:v', 'libx264', '-crf', '18', salida], check=True)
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
                  f'[2:v]setpts=PTS+{t_cierre}/TB[c];[m][c]overlay=0:0:eof_action=pass,format=yuv420p[vo]')
        # Con AUDIO=original el sonido sigue hasta el final del video y se apaga en el cierre (apad: silencio en el segundo estirado).
        sonido = ['-map', '0:a:0?', '-af', f'apad,afade=t=out:st={max(0, total - 0.8):.3f}:d=0.8', '-c:a', 'aac', '-b:a', '160k'] if AUDIO else ['-an']
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', unido, '-loop', '1', '-i', png, '-i', cierre, '-filter_complex', filtro, '-map', '[vo]', *sonido, '-t', f'{largo:.3f}',
                        '-c:v', 'libx264', '-crf', '18', '-movflags', '+faststart', salida], check=True)
    print(salida)
