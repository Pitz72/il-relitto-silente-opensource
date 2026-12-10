"""La telecamera esterna sullo scafo, con la Santa Maria vera (documento 06, §8; documento 38, N5).

    blender --background --factory-startup --python strumenti/viste/scafo_nave.py -- [--prova] [--campioni N] [--da x,y,z] [--guarda x,y,z] [--mm N]

Rende strumenti/viste/uscita/scafo-nave.png (fuori da git); `python strumenti/viste/scafo_nave.py --webp` ne fa
app/public/viste/scafo.webp, la lente del visore quando William è fuori, sullo scafo.

Fino al 10 dicembre 2026 la lente mostrava la Santa Maria di prima del modello (prua.webp, la sigla TSC-1972 sul fianco),
di prua verso la massa (strumenti/viste/scafo.py, tolto quel giorno: è nella storia di git). L'autore, dopo il
confronto: «Sì, mettila». Qui la nave è quella di `strumenti/nave/modello.py`, e sta come la
vuole il progetto: AFFIANCATA al relitto, tutto il fianco destro contro lo scafo nero (N5), con le funi degli arpioni che
partono dalla prua, tese fra le due navi (ingresso.fav). La macchina sta fuori, dal fianco sinistro e un poco più in alto:
il relitto è il muro nero dietro la nave, e il suo bordo, lontano, è dove le stelle finiscono. Il boccaporto, il cavo di
sicurezza e William sono sul fianco destro, fra la nave e il nero: da qui non si vedono, e così l'immagine resta vera
prima del taglio, dopo il taglio e nella fuga.

In metri, nelle misure della nave: x dalla prua (0) alla poppa (80), +y verso il fianco destro, z in alto.
"""
import math
import sys
from pathlib import Path

QUI = Path(__file__).resolve().parent
RADICE = QUI.parents[1]
USCITA = QUI / "uscita"
PNG = USCITA / "scafo-nave.png"
WEBP = RADICE / "app" / "public" / "viste" / "scafo.webp"
ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]


def opzione(nome, senza, tipo=float):
    if nome not in ARG:
        return senza
    v = ARG[ARG.index(nome) + 1]
    return tuple(float(x) for x in v.split(",")) if "," in v else tipo(v)


if "--webp" in ARG:
    # il secondo passo, fuori da Blender: la misura della lente (circa 2,07 : 1) e il formato del gioco
    from PIL import Image
    im = Image.open(PNG).convert("RGB").resize((1280, 620), Image.LANCZOS)
    im.save(WEBP, "WEBP", quality=88, method=6)
    print("scritto", WEBP)
    sys.exit(0)

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

sys.path.insert(0, str(RADICE / "strumenti" / "finali"))
sys.path.insert(0, str(RADICE / "strumenti" / "nave"))
import due_lettere as D  # noqa: E402
import due_lettere_luoghi as L  # noqa: E402
import misure as MN  # noqa: E402
import modello as N  # noqa: E402
import taglierina as T  # noqa: E402

PROVA = "--prova" in ARG
W, H = (640, 310) if PROVA else (2560, 1240)
CAMPIONI = int(opzione("--campioni", 32 if PROVA else 256))

#: Il relitto: un fuso enorme. Vicino alla nave è lo scafo nero della scena di «Due lettere» (appena convesso: un raggio di
#: 450 metri, il punto più vicino a 10,3 dal centro della nave, di fronte al boccaporto); lontano si allunga lungo la nave.
RAGGIO, ALLUNGA = 450.0, 2.2
CENTRO = Vector((73.0, L.SCAFO_NERO + RAGGIO, 2.0))


def muro(x, z):
    """Dove sta lo scafo nero (la y) di fronte al punto (x, z) della nave."""
    dx, dz = (x - CENTRO.x) / ALLUNGA, z - CENTRO.z
    return CENTRO.y - math.sqrt(max(RAGGIO ** 2 - dx * dx - dz * dz, 0.0))


def relitto(sc):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=RAGGIO, location=CENTRO)
    o = bpy.context.active_object
    o.name = "Relitto"
    o.scale.x = ALLUNGA
    bpy.ops.object.shade_smooth()
    # nero davvero: il sole viene da dietro la macchina e lo scafo nero gli sta di fronte, e la madreperla delle pareti
    # (D.mat_parete) lo faceva grigio; qui è opaco, e lo si vede solo perché mangia le stelle
    mat = T.mat_piatto("Mat_Relitto", (0.0035, 0.0035, 0.0042), 0.92)
    mat.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.12
    o.data.materials.append(mat)
    return o


def funi(sc):
    """Le funi degli arpioni: escono dai due tubi sotto il mento della prua e corrono tese, avanti e a destra, fino allo
    scafo nero, dove gli arpioni si sono piantati (ingresso.fav: «corrono tese fra le due navi»)."""
    mat = T.mat_piatto("Mat_Fune", (0.42, 0.43, 0.42), 0.45, 0.6)
    a = MN.ARPIONI
    for lato, (dove_x, dove_z) in ((-1, (-21.0, -6.5)), (1, (-17.0, 1.5))):
        da = Vector((a["x"][0], lato * a["y"][1], a["z"]))
        a_ = Vector((dove_x, muro(dove_x, dove_z) + 0.2, dove_z))
        cu = bpy.data.curves.new(f"Fune_{lato}", "CURVE")
        cu.dimensions, cu.bevel_depth, cu.use_fill_caps = "3D", 0.05, True
        sp = cu.splines.new("POLY")
        sp.points.add(1)
        sp.points[0].co, sp.points[1].co = (*da, 1.0), (*a_, 1.0)
        cu.materials.append(mat)
        sc.collection.objects.link(bpy.data.objects.new(f"Fune_{lato}", cu))


def main():
    USCITA.mkdir(parents=True, exist_ok=True)
    sc = T.scena_vuota(W, H, CAMPIONI)
    N.costruisci()
    L.stelle(sc)
    relitto(sc)
    funi(sc)
    # il sole quasi da dietro la macchina, alto: il dorso e il fianco sinistro si leggono; una schiarita fredda radente
    # sul relitto, perché il suo bordo si stacchi appena dal cielo
    L.luce(sc, "Sole", "SUN", (0, 0, 0), 3.2, (1.0, 0.96, 0.90), 0.4, (0.30, 0.70, -0.65))
    L.luce(sc, "Schiarita", "SUN", (0, 0, 0), 0.35, (0.62, 0.78, 1.0), 2.0, (-0.55, 0.10, -0.83))
    # la luce gialla sopra il boccaporto, fra la nave e il nero (la stessa della scena di «Due lettere»): da qui il
    # boccaporto non si vede, ma il suo chiarore sullo scafo nero, oltre la poppa, dice che la nave gli sta accostata
    L.luce(sc, "Uscita", "POINT", (MN.LUCE_USCITA["x"], 6.75, MN.LUCE_USCITA["z"] - 0.1), 210, (1.0, 0.76, 0.34), 0.10)
    da = Vector(opzione("--da", (-150.0, -80.0, 20.0)))
    guarda = Vector(opzione("--guarda", (56.0, -8.0, 0.0)))
    cam = T.camera(sc, da, guarda, float(opzione("--mm", 60.0)), None, guarda, su="Y")
    # la z della nave è il su del quadro
    cam.rotation_euler = (guarda - da).to_track_quat("-Z", "Y").to_euler()
    cam.data.clip_end = 5000.0
    sc.camera = cam
    sc.render.filepath = str(PNG)
    sc.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)
    print("[scafo_nave] scritto", PNG, flush=True)


main()
