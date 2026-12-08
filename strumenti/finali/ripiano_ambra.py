"""La luce ambra del reattore sul ripiano, per «La prima nota» (progettazione/43-le-scene-dei-finali.md, §19).

    blender --background --python strumenti/finali/ripiano_ambra.py -- [--prova] [--campioni 192] [--watt 18] [--posto x,y,z]

È la stessa inquadratura del seme sul ripiano di «Vivi» (`mano_plancia3d.py`): apre il progetto che quello strumento ha
salvato (`Downloads/TEST 3D/mano_seme_plancia3d.blend`) e non lo risalva. Accende in più la luce che lo schermo del
reattore manda dalla parete di destra, e rende il quadro due volte, senza e con quella luce, con il seme spento. Nel
gioco va solo la differenza fra i due (`app/public/finali/prima-nota/ripiano-ambra.webp`: la luce su fondo nero), che la
scena somma all'immagine che c'è già, quanta ne serve: così l'ambra e il verde vanno ognuno per conto suo.
"""
import subprocess
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

QUI = Path(__file__).resolve().parent
RADICE = QUI.parents[1]
SRC = Path.home() / "Downloads" / "TEST 3D" / "mano_seme_plancia3d.blend"
TMP = QUI / "uscita" / "mano3d"
A = RADICE / "app" / "public" / "finali" / "prima-nota"

ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opzione(nome, senza):
    return type(senza)(ARG[ARG.index(nome) + 1]) if nome in ARG else senza


PROVA = "--prova" in ARG
CAMPIONI = opzione("--campioni", 48 if PROVA else 192)
WATT = opzione("--watt", 18.0)
POSTO = tuple(float(x) for x in opzione("--posto", "1.10,-0.40,1.15").split(","))
W, H = (1200, 502) if PROVA else (2400, 1004)


def gpu(sc):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "CUDA"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type != "CPU"
    sc.cycles.device = "GPU"


def rendi(sc, nome):
    f = TMP / nome
    sc.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(str(f), check_existing=False)
    x = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(x)
    return x.reshape(H, W, 4)


def main():
    bpy.ops.wm.open_mainfile(filepath=str(SRC))
    sc = bpy.context.scene
    gpu(sc)
    seme = bpy.data.objects["Seme_Sul_Ripiano"]
    camera = bpy.data.objects["Camera_Ripiano_Plancia3D"]
    for coll in seme.users_collection:
        for o in coll.objects:
            if o not in (seme, camera) and o.name != "Luce_Console_Su_Mano":
                o.hide_render = True
    seme.hide_render = False
    nt = seme.data.materials[0].node_tree
    nt.nodes["Seme_Emission_Gain"].inputs[1].default_value = 0.0
    nt.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.05
    sc.camera = camera
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.resolution_percentage = 100
    sc.cycles.samples = CAMPIONI

    # lo schermo del reattore, rivolto verso il seme: la parete di destra, un poco più avanti e più in basso del vero,
    # perché la luce strisci sul metallo del ripiano (dal suo posto vero finisce quasi tutta sul telaio del radar)
    ld = bpy.data.lights.new("Luce_Schermo_Reattore", "AREA")
    ld.shape, ld.size, ld.size_y = "RECTANGLE", 0.30, 0.24
    ld.energy, ld.color = WATT, (1.0, 0.46, 0.10)
    lo = bpy.data.objects.new("Luce_Schermo_Reattore", ld)
    lo.location = Vector(POSTO)
    lo.rotation_euler = (seme.location - lo.location).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(lo)

    lo.hide_render = True
    senza = rendi(sc, "ambra-senza.png")
    lo.hide_render = False
    con = rendi(sc, "ambra-con.png")
    luce = np.clip(con - senza - 0.004, 0, 1)
    luce[..., 3] = 1
    out = bpy.data.images.new("luce", W, H, alpha=False)
    out.pixels.foreach_set(luce.astype(np.float32).ravel())
    out.filepath_raw, out.file_format = str(TMP / "ripiano-ambra.png"), "PNG"
    out.save()
    print(f"[ambra] media {luce[..., :3].mean():.4f}, massimo {luce[..., :3].max():.3f}", flush=True)
    if not PROVA:
        A.mkdir(parents=True, exist_ok=True)
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(TMP / "ripiano-ambra.png"), "-c:v", "libwebp",
                        "-quality", "88", "-compression_level", "6", str(A / "ripiano-ambra.webp")], check=True)
        print("[ambra] salvato", A / "ripiano-ambra.webp", flush=True)


main()
