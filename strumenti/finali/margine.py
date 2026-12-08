"""Il quadrante del margine di «La stiva piena» (progettazione/43-le-scene-dei-finali.md, §25).

    blender --background --python strumenti/finali/margine.py -- [--prova] [--campioni 256]

Apre la plancia dell'autore (`Downloads/TEST 3D/mano_seme_plancia3d.blend`) e non la risalva. Dei tre quadranti della
console quello in mezzo diventa il quadrante del margine: lo stesso vetro e la stessa ghiera, con la sua scala («quanta
aria, quanto reattore, quanti giorni»), rossa, ambra, verde. La lancetta non c'è: si muove, e la disegna la scena, nel
piano che questo strumento stampa (`LANCETTA`).
Esce in `app/public/finali/stiva-piena/margine.webp`; con `--prova` piccola, in `strumenti/finali/uscita/stiva-piena/`.
"""
import math
import subprocess
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import mano_plancia3d as M  # noqa: E402

SRC = Path.home() / "Downloads" / "TEST 3D" / "mano_seme_plancia3d.blend"
TMP = QUI / "uscita" / "stiva-piena"
A = QUI.parents[1] / "app" / "public" / "finali" / "stiva-piena"
ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PROVA = "--prova" in ARG
CAMPIONI = int(ARG[ARG.index("--campioni") + 1]) if "--campioni" in ARG else (64 if PROVA else 320)
W, H = (1200, 502) if PROVA else (2400, 1004)

#: la scala, disegnata dal Python di sistema (quello di Blender non ha Pillow): la faccia è quella degli altri due
#: quadranti, da 225 gradi (in basso a sinistra) a -45, in senso orario; il rosso fino a 0,30, l'ambra fino a 0,56
SCALA = r'''
import math, os, sys
import matplotlib
from PIL import Image, ImageDraw, ImageFilter, ImageFont
N = 2048
c = N / 2
carattere = os.path.join(matplotlib.get_data_path(), "fonts/ttf/DejaVuSansMono-Bold.ttf")
im = Image.new("RGB", (N, N), (218, 214, 202))
d = ImageDraw.Draw(im)
for i in range(400, 0, -1):
    r = i / 400
    v = 1 - 0.26 * r ** 3
    d.ellipse([c - r * 1000, c - r * 1000, c + r * 1000, c + r * 1000], fill=(int(219 * v), int(215 * v), int(203 * v)))
def punto(u, r):
    a = math.radians(225 - 270 * u)
    return c + math.cos(a) * r, c - math.sin(a) * r
def fascia(da, a, colore):
    q = [punto(da + (a - da) * k / 60, 850) for k in range(61)] + [punto(a - (a - da) * k / 60, 735) for k in range(61)]
    d.polygon(q, fill=colore)
fascia(0.0, 0.297, (176, 38, 28))
fascia(0.303, 0.557, (205, 138, 30))
fascia(0.563, 1.0, (46, 124, 62))
for k in range(41):
    u, grande = k / 40, k % 10 == 0
    (x0, y0), (x1, y1) = punto(u, 862), punto(u, 660 if grande else 722)
    d.line([x0, y0, x1, y1], fill=(28, 28, 30), width=26 if grande else 10)
def scrivi(t, y, corpo, colore=(34, 34, 36)):
    f = ImageFont.truetype(carattere, corpo)
    d.text((c, y), t, font=f, fill=colore, anchor="mm")
scrivi("MARGINE", c + 430, 148)
scrivi("ARIA  REATTORE  GIORNI", c + 560, 50, (84, 82, 78))
im.filter(ImageFilter.GaussianBlur(0.8)).save(sys.argv[1])
'''


def scala():
    f = TMP / "margine-scala.png"
    TMP.mkdir(parents=True, exist_ok=True)
    subprocess.run(["python", "-c", SCALA, str(f)], check=True)
    return f


def main():
    bpy.ops.wm.open_mainfile(filepath=str(SRC))
    sc = bpy.context.scene
    print("[margine] scheda:", M.attiva_gpu(sc), flush=True)
    sc.cycles.samples = CAMPIONI
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    sc.render.image_settings.file_format = "PNG"
    # la plancia di notte: le sue luci abbassate, perché la scala non si bruci. La mano e il seme non ci sono
    for l in bpy.data.lights:
        l.energy *= 0.22
    for o in bpy.data.objects:
        if any(c.name.startswith("09_Mano") for c in o.users_collection):
            o.hide_render = True
    for n in ("Manometro_Lancetta_1", "Manometro_Perno_1"):
        bpy.data.objects[n].hide_render = True
    q = bpy.data.objects["Manometro_Quadrante_1"]
    m = bpy.data.materials["Mat_Gauge_Dial"].copy()
    next(n for n in m.node_tree.nodes if n.type == "TEX_IMAGE").image = bpy.data.images.load(str(scala()))
    q.data = q.data.copy()
    q.data.materials[0] = m
    # nel modello le tre scale sono stampate capovolte: da vicino si leggono
    for i in range(3):
        d = bpy.data.objects[f"Manometro_Quadrante_{i}"]
        d.data = d.data.copy()
        for v in d.data.uv_layers.active.data:
            v.uv.y = 1.0 - v.uv.y

    bpy.context.view_layer.update()
    c = q.matrix_world.translation.copy()
    ghiera = bpy.data.objects["Manometro_Ghiera_1"].matrix_world.to_3x3()
    destra, su, fuori = ((ghiera @ Vector(v)).normalized() for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
    print("[margine] assi", destra, su, fuori, flush=True)
    occhio = c + (fuori * 0.90 - su * 0.40 - destra * 0.13).normalized() * 0.60
    d = bpy.data.cameras.new("Camera_Margine")
    d.lens, d.sensor_width, d.clip_start = 60.0, 36.0, 0.01
    d.dof.use_dof, d.dof.aperture_fstop, d.dof.aperture_blades = True, 5.0, 9
    d.dof.focus_distance = (c - occhio).length
    cam = bpy.data.objects.new(d.name, d)
    cam.location = occhio
    cam.rotation_euler = (c - occhio).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    l = bpy.data.lights.new("Luce_Margine", "AREA")
    l.shape, l.size, l.energy, l.color = "DISK", 0.16, 0.45, (1.0, 0.90, 0.76)
    lo = bpy.data.objects.new(l.name, l)
    lo.location = c - destra * 0.46 + su * 0.34 + fuori * 0.40
    lo.rotation_euler = (c - lo.location).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(lo)
    bpy.context.view_layer.update()
    # il piano della lancetta, sei millimetri sopra la scala: i quattro vertici del quadrato che la contiene (come `CIFRA`)
    piano = c + fuori * 0.006
    quad = [world_to_camera_view(sc, cam, piano + destra * (0.047 * x) + su * (0.047 * y)) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    print("[margine] LANCETTA", [[round(p.x, 4), round(1 - p.y, 4)] for p in quad], flush=True)
    f = TMP / "margine.png"
    sc.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    if not PROVA:
        A.mkdir(parents=True, exist_ok=True)
        M.converti_webp(f, A / "margine.webp", 88)
    print("[margine] reso", f, flush=True)


main()
