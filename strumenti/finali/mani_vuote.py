"""Le immagini di «Mani vuote» (progettazione/43-le-scene-dei-finali.md, §24).

    blender --background --python strumenti/finali/mani_vuote.py -- [mani] [palmo] [casco] [film] [--prova] [--campioni 192]

Apre il progetto della mano di «Vivi» (`Downloads/TEST 3D/mano_seme_plancia3d.blend`, di `mano_plancia3d.py`) e non lo
risalva. Il guanto è quello, rifatto con le sue stesse funzioni perché si possa muovere; il seme non c'è.
  mani    i due guanti, i palmi in su, aperti: il destro è quello di «Vivi», il sinistro il suo specchio
  film    gli stessi guanti che si aprono piano, da mezzi chiusi (`FOTOGRAMMI`), sul fondo dell'immagine ferma
  palmo   la stessa inquadratura del seme nel palmo di «Vivi», con il palmo vuoto
  casco   il casco di William (quello dell'airlock) posato sul ripiano della console: la cifra dell'aria sul bordo della
          visiera la scrive la scena, perché è quella della partita
Escono in `app/public/finali/mani-vuote/`; con `--prova` piccole, in `strumenti/finali/uscita/mani-vuote/`.
"""
import math
import subprocess
import sys
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Vector

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import mano_plancia3d as M  # noqa: E402

TEST3D = Path.home() / "Downloads" / "TEST 3D"
SRC = TEST3D / "mano_seme_plancia3d.blend"
AIRLOCK = TEST3D / "airlock_camera_compensazione.blend"
TMP = QUI / "uscita" / "mani-vuote"
A = QUI.parents[1] / "app" / "public" / "finali" / "mani-vuote"

ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PROVA = "--prova" in ARG
CAMPIONI = int(ARG[ARG.index("--campioni") + 1]) if "--campioni" in ARG else (40 if PROVA else 192)
W, H = (1200, 502) if PROVA else (2400, 1004)
FOTOGRAMMI = 48
#: da quanto sono chiuse le mani quando la scena comincia (0 il pugno, 1 aperte)
DA = 0.60

# la poltrona è girata di quaranta gradi verso il radar: avanti e destra, per chi ci è seduto
GIRO = math.radians(-40.0)
AVANTI = Vector((-math.sin(GIRO), math.cos(GIRO), 0.0))
DESTRA = Vector((math.cos(GIRO), math.sin(GIRO), 0.0))
POLTRONA = Vector((-0.61, -1.14, 0.0))


def rendi(sc, nome):
    f = TMP / f"{nome}.png"
    sc.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    print("[mani] reso", f, flush=True)
    return f


def webp(png, nome, q=88):
    if PROVA:
        return
    A.mkdir(parents=True, exist_ok=True)
    M.converti_webp(png, A / f"{nome}.webp", q)
    print("[mani] salvato", A / f"{nome}.webp", flush=True)


def camera(sc, nome, dove, guarda, mm, f, fuoco):
    d = bpy.data.cameras.new(nome)
    d.lens, d.sensor_width, d.clip_start, d.clip_end = mm, 36.0, 0.01, 30.0
    d.dof.use_dof, d.dof.aperture_fstop, d.dof.aperture_blades = True, f, 9
    o = bpy.data.objects.new(nome, d)
    o.location = dove
    o.rotation_euler = (guarda - dove).to_track_quat("-Z", "Y").to_euler()
    d.dof.focus_distance = (fuoco - dove).length
    sc.collection.objects.link(o)
    return o


def guanto(sc, nome, specchio=False):
    c = bpy.data.collections.new(nome)
    sc.collection.children.link(c)
    g = M.costruisci_gruppo_mano(c)
    for o in (g["seme"], g["luce_seme"]):
        o.hide_render = True
    if specchio:
        g["root"].scale = (-1.0, 1.0, 1.0)
    g["coll"] = c
    return g


def apri(g, u):
    mt = g["scheletro"].matrici(u)
    for p in g["parti"]:
        p.posa(mt)


def mostra(g, si):
    for o in g["coll"].objects:
        if o not in (g["seme"], g["luce_seme"]):
            o.hide_render = not si


def luce(dove, guarda, watt, lato, colore):
    l = bpy.data.lights.new("Luce_Mani_Vuote", "AREA")
    l.shape, l.size, l.energy, l.color = "DISK", lato, watt, colore
    o = bpy.data.objects.new("Luce_Mani_Vuote", l)
    o.location = dove
    o.rotation_euler = (guarda - dove).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def le_due_mani(sc, dx, sx, key):
    centro = POLTRONA + AVANTI * 0.47 + Vector((0, 0, 0.955))
    for g, lato in ((dx, 1), (sx, -1)):
        g["root"].location = centro + DESTRA * (0.118 * lato) - AVANTI * 0.05
        g["root"].rotation_euler = Euler((math.radians(20.0), math.radians(-13.0 * lato), GIRO + math.radians(9.0 * lato)), "XYZ")
    key.location = centro + AVANTI * 0.40 + Vector((0, 0, 0.36))
    key.rotation_euler = (centro - key.location).to_track_quat("-Z", "Y").to_euler()
    # lo schienale della poltrona sta dietro chi guarda: non deve coprire la camera
    for o in bpy.data.objects:
        if o.name.startswith("Poltrona") and "Bracciolo" not in o.name:
            o.hide_render = True
    return camera(sc, "Camera_Mani", centro - AVANTI * 0.50 + Vector((0, 0, 0.235)), centro + AVANTI * 0.10 + Vector((0, 0, 0.030)), 32.0, 3.6, centro + Vector((0, 0, 0.02)))


def il_casco(sc):
    with bpy.data.libraries.load(str(AIRLOCK)) as (da, a):
        a.objects = [n for n in da.objects if n.startswith("Casco_1_Anteriore")]
    root = None
    for o in a.objects:
        sc.collection.objects.link(o)
        if o.name.endswith("_Root"):
            root = o
    # le due sfere del modello sono di poche facce: da vicino si lisciano, e la giunta fra la calotta e la visiera la
    # copre la sua guarnizione (la curva dove le due superfici si incontrano, cercata raggio per raggio)
    for o in a.objects:
        if o.type == "MESH" and o.name.endswith(("_Visiera", "_Calotta", "_AnelloBase")):
            m = o.modifiers.new("liscio", "SUBSURF")
            m.levels = m.render_levels = 3
    cv, rv = np.array((0, 0.038, 0.145)), np.array((0.1488, 0.1581, 0.1302)) * 0.993
    cc, rc = np.array((0, 0, 0.14)), np.array((0.165, 0.1782, 0.1683)) * 0.993
    giunta = []
    for k in range(120):
        f, lo, hi = math.tau * k / 120, 0.2, math.pi / 2 + 0.3
        for _ in range(40):
            t = (lo + hi) / 2
            q = cv + rv * np.array((math.sin(t) * math.cos(f), math.cos(t), math.sin(t) * math.sin(f)))
            if (((q - cc) / rc) ** 2).sum() > 1:
                lo = t
            else:
                hi = t
        giunta.append(q)
    cu = bpy.data.curves.new("Casco_1_Anteriore_Guarnizione", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", 0.0044, 6
    sp = cu.splines.new("POLY")
    sp.points.add(len(giunta) - 1)
    for pt, q in zip(sp.points, giunta):
        pt.co = (*q, 1)
    sp.use_cyclic_u = True
    cu.materials.append(bpy.data.materials["Mat_Rubber_Dark"])
    g = bpy.data.objects.new("Casco_1_Anteriore_Guarnizione", cu)
    g.parent = root
    sc.collection.objects.link(g)
    # nella visiera si specchia la plancia: senza la poltrona vuota (lì c'è lui) e senza le luci che non sono lampade
    for o in bpy.data.objects:
        if o.name.startswith("Poltrona") or (o.type == "LIGHT" and "Plafoniera" not in o.name):
            o.visible_glossy = False
    return root


def pixel(f, w, h):
    img = bpy.data.images.load(str(f), check_existing=False)
    if tuple(img.size) != (w, h):
        img.scale(w, h)
    x = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(x)
    bpy.data.images.remove(img)
    return x.reshape(h, w, 4)[:, :, :3].copy()


def film(sc, dx, sx):
    """Le mani che si aprono: si rende solo il loro rettangolo, posato sul fondo dell'immagine ferma (così la plancia non
    sfarfalla)."""
    w, h = 1920, 804
    fondo = pixel(TMP / "mani.png", w, h)
    x0, x1, y1 = 0.12, 0.90, 0.86
    r = sc.render
    r.resolution_x, r.resolution_y = w, h
    r.use_border, r.use_crop_to_border = True, False
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 0.0, y1
    sc.cycles.samples = 56
    xx, yy = np.arange(w)[None, :], np.arange(h)[:, None]
    orlo = lambda d: np.clip(d / 18.0, 0.0, 1.0)  # noqa: E731
    mask = (orlo(xx - x0 * w - 2) * orlo(x1 * w - 2 - xx) * orlo(y1 * h - 2 - yy))[:, :, None]
    (A / "mani").mkdir(parents=True, exist_ok=True)
    for n in range(FOTOGRAMMI):
        # la sinistra un poco dopo la destra: due mani non si aprono mai insieme
        for g, ritardo in ((dx, 0.0), (sx, 0.09)):
            apri(g, DA + (1 - DA) * float(M.morbido((n / (FOTOGRAMMI - 1) - ritardo) / 0.91)))
        f = TMP / "_fotogramma.png"
        sc.render.filepath = str(f)
        bpy.ops.render.render(write_still=True)
        img = fondo * (1 - mask) + pixel(f, w, h) * mask
        crudo = np.clip(img[::-1] * 255.0 + 0.5, 0, 255).astype(np.uint8).tobytes()
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-i", "-",
                        "-c:v", "libwebp", "-quality", "82", str(A / "mani" / f"{n:03d}.webp")], input=crudo, check=True)
        if n % 12 == 0:
            print(f"[mani] fotogramma {n + 1}/{FOTOGRAMMI}", flush=True)


def main():
    TMP.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(SRC))
    sc = bpy.context.scene
    print("[mani] scheda:", M.attiva_gpu(sc), flush=True)
    vecchia = bpy.data.collections["09_Mano_Seme_Finale"]
    cam_mano, key = bpy.data.objects["Camera_Mano_Plancia3D"], bpy.data.objects["Luce_Console_Su_Mano"]
    posto, giro = bpy.data.objects["Mano_Root"].location.copy(), bpy.data.objects["Mano_Root"].rotation_euler.copy()
    for o in vecchia.objects:
        if o is not key:
            o.hide_render = True
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    sc.cycles.samples = CAMPIONI
    key0 = (key.location.copy(), key.rotation_euler.copy(), key.data.energy)

    if "casco" in ARG:
        root = il_casco(sc)
        root.location = Vector((0.25, -0.425, 0.858))
        occhio = Vector((-0.14, -1.28, 1.10))
        verso = occhio - root.location
        # la visiera è dalla parte di +y: verso chi guarda, un poco di tre quarti
        root.rotation_euler = Euler((math.radians(-5), 0, math.atan2(-verso.x, verso.y) + math.radians(12)), "XYZ")
        bpy.context.view_layer.update()
        vis = bpy.data.objects["Casco_1_Anteriore_Visiera"]
        c = vis.matrix_world.translation.copy()
        key.location = c + Vector((-0.42, -0.10, 0.40))
        key.rotation_euler = (c - key.location).to_track_quat("-Z", "Y").to_euler()
        sc.camera = camera(sc, "Camera_Casco", occhio, c + Vector((0.07, 0.0, -0.012)), 50.0, 3.6, c + verso.normalized() * 0.14)
        # dove la scena scrive la cifra: quattro punti sulla visiera (azimut e altezza in gradi, dal suo centro)
        bpy.context.view_layer.update()
        quad = []
        for az, el in ((24, -14), (-24, -14), (-24, -27), (24, -27)):
            a, e = math.radians(az), math.radians(el)
            q = world_to_camera_view(sc, sc.camera, vis.matrix_world @ Vector((-math.sin(a) * math.cos(e) * 0.1488, math.cos(a) * math.cos(e) * 0.1581, math.sin(e) * 0.1302)))
            quad.append((round(q.x, 4), round(1 - q.y, 4)))
        print("[mani] CIFRA", quad, flush=True)
        webp(rendi(sc, "casco"), "casco")
        for o in bpy.data.objects:
            if o.name.startswith("Casco_1_Anteriore"):
                o.hide_render = True
        key.location, key.rotation_euler, key.data.energy = key0

    if "palmo" in ARG:
        g = guanto(sc, "Palmo")
        g["root"].location, g["root"].rotation_euler = posto, giro
        apri(g, 1.0)
        sc.camera = cam_mano
        webp(rendi(sc, "palmo"), "palmo")
        mostra(g, False)

    if "mani" in ARG or "film" in ARG:
        dx, sx = guanto(sc, "Destra"), guanto(sc, "Sinistra", specchio=True)
        sc.camera = le_due_mani(sc, dx, sx, key)
        bpy.context.view_layer.update()
        schermo = next(o for o in bpy.data.objects if o.type == "MESH" and any(m and m.name == "Mat_Screen_DiagGreen" for m in o.data.materials))
        for cam in (cam_mano, sc.camera):
            print("[mani] RADAR", schermo.name, cam.name, [tuple(round(v, 4) for v in (lambda q: (q.x, 1 - q.y))(world_to_camera_view(sc, cam, schermo.matrix_world @ v.co))) for v in schermo.data.vertices][:8], flush=True)
        if "mani" in ARG:
            apri(dx, 1.0)
            apri(sx, 1.0)
            webp(rendi(sc, "mani"), "mani")
            if PROVA:
                apri(dx, DA)
                apri(sx, DA)
                rendi(sc, "mani-da")
        if "film" in ARG:
            film(sc, dx, sx)


main()
