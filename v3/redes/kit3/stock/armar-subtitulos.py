# Subtítulos copiados del kit (kit.css #subs/.sg/.sw y kit.js): caja left 60 top 1090 ancho 880 alto 216, grupo abajo y centrado, Inter 700 88 (76 si >15 letras),
# palabra visible desde que se dice, resaltada en rojo mientras se dice, el grupo entra con y 22→0 y escala 0,94→1 (back.out 2.2, 0,15 s).
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","..","..","reels","marca","fuentes")+os.sep
W,H,FPS=1080,1920,30
P=json.load(open("grupos.json",encoding="utf8"))
DUR=float(sys.argv[1]) if len(sys.argv)>1 else 25.1; FIN=DUR-1.5
BASE=float(sys.argv[2]) if len(sys.argv)>2 else 1306  # borde de abajo de los carteles (1306 = el del kit; más abajo sobre un video a pantalla completa)  # python armar-subtitulos.py <duración total del video> (deja los cuadros en ./sf/)
os.makedirs("sf",exist_ok=True)
grupos={}
for i,p in enumerate(P): grupos.setdefault(p["g"],[]).append(i)
gk=sorted(grupos)
def backout(t,s=2.2): t-=1; return t*t*((s+1)*t+s)+1
ven=[]
for gi,g in enumerate(gk):
    idx=grupos[g]; first=P[idx[0]]; last=P[idx[-1]]
    nxt=P[grupos[gk[gi+1]][0]]["a"] if gi+1<len(gk) else 1e9
    a=max(first["a"]-0.04,0); b=min(last["b"]+0.1,nxt-0.07,FIN)
    chars=sum(len(P[i]["w"]) for i in idx)
    ven.append((a,b,idx,88 if chars<=15 else 76))
fuentes={s:ImageFont.truetype(F+"Inter-700.ttf",s) for s in (88,76)}
def dibujar(t):
    im=Image.new("RGBA",(W,H),(0,0,0,0))
    for a,b,idx,tam in ven:
        if not (a<=t<b): continue
        fo=fuentes[tam]; d0=ImageDraw.Draw(im)
        lh=round(tam*1.08); padx,padb=16,6
        ws=[(i,d0.textlength(P[i]["w"],font=fo)+2*padx) for i in idx]
        lineas=[[]];ancho=0
        for i,w in ws:
            if lineas[-1] and ancho+12+w>880: lineas.append([]);ancho=0
            ancho+= (12 if lineas[-1] else 0)+w; lineas[-1].append((i,w))
        alto=len(lineas)*(lh+padb)+(len(lineas)-1)*2
        k=backout(min(1,(t-a)/0.15)); dy=22*(1-k); sc=0.94+0.06*k
        capa=Image.new("RGBA",(W,H),(0,0,0,0)); dr=ImageDraw.Draw(capa)
        sh=Image.new("RGBA",(W,H),(0,0,0,0)); ds=ImageDraw.Draw(sh)
        y=BASE-alto
        for ln in lineas:
            tot=sum(w for _,w in ln)+12*(len(ln)-1); x=60+(880-tot)/2
            for i,w in ln:
                p=P[i]
                if t>=p["a"]:
                    activo= t<max(p["b"],p["a"]+0.05)
                    if activo:
                        dr.rounded_rectangle((x,y,x+w,y+lh+padb),radius=16,fill=(199,56,28,255))
                    else:
                        ds.text((x+padx,y+lh/2+3),p["w"],font=fo,fill=(0,0,0,190),anchor="lm")
                    dr.text((x+padx,y+lh/2),p["w"],font=fo,fill=(255,255,255,255),anchor="lm")
                x+=w+12
            y+=lh+padb+2
        capa=Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(7)),capa)
        if k<1:
            cx,cy=500,BASE-alto/2
            nw,nh=int(W*sc),int(H*sc); c2=capa.resize((nw,nh))
            capa=Image.new("RGBA",(W,H),(0,0,0,0)); capa.paste(c2,(int(cx-cx*sc),int(cy-cy*sc+dy)),c2)
        im=Image.alpha_composite(im,capa)
    return im
vacio=None
for n in range(int(DUR*FPS)):
    t=n/FPS; img=dibujar(t); img.save(f"sf/s{n:04d}.png")
print("ok")
