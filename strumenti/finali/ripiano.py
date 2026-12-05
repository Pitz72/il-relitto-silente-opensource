"""Il seme sul ripiano («Vivi», 43-le-scene-dei-finali.md §5: «Lo appoggio sul ripiano, proprio davanti alla
poltrona, in un punto dove mi cadrà l'occhio ogni volta»). Il ripiano è quello della plancia (`s_01_b`): la mensola
d'acciaio sulla parete a sinistra dell'oblò, davanti alla poltrona, con le sue due staffe avvitate.

    blender --background --factory-startup --python strumenti/finali/ripiano.py -- [--prova] [--campioni N]

Due immagini con la stessa macchina e lo stesso rumore: il seme spento e il seme acceso. Il battito lo fa la scena,
dal vivo, posando la seconda sulla prima (come nel palmo). `--prova` ne rende una sola, piccola, accesa.
Nessuna immagine generata: geometria, materiali e luce sono scritti qui.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mano as M  # noqa: E402

ARG = M.ARG
PROVA = "--prova" in ARG
CAMPIONI = int(ARG[ARG.index("--campioni") + 1]) if "--campioni" in ARG else (64 if PROVA else 384)

# il ripiano: il piano di sopra sta a quota zero; la parete è dietro
PIANO = dict(x=(-0.19, 0.19), y=(-0.050, 0.058), spesso=0.009)
PARETE_Y = 0.060
# il seme, poggiato sul piano, un poco di traverso
SEME_QUI = (0.012, -0.012, 0.0101)


def scatola(nome, centro, misure, smusso=0.0, coll=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = nome
    o.scale = misure
    o.location = centro
    if smusso:
        b = o.modifiers.new("smusso", "BEVEL")
        b.width, b.segments = smusso, 5
    if coll:
        M.sposta(o, coll)
    return o


def acciaio(nome, chiaro=0.40, rug=0.40):
    """L'acciaio nudo del ripiano e delle staffe: spazzolato per il lungo, consumato."""
    mat = bpy.data.materials.new(nome)
    n, l = M.nodi(mat)
    bsdf = n["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (chiaro, chiaro * 1.03, chiaro * 1.07, 1)
    bsdf.inputs["Metallic"].default_value = 1.0
    coord = n.new("ShaderNodeTexCoord")
    # la spazzolatura: righe fitte per il lungo, appena mosse
    stira = n.new("ShaderNodeMapping")
    stira.inputs["Scale"].default_value = (60.0, 5000.0, 5000.0)
    l.new(coord.outputs["Object"], stira.inputs["Vector"])
    righe = n.new("ShaderNodeTexNoise")
    righe.inputs["Scale"].default_value, righe.inputs["Detail"].default_value = 1.0, 3.0
    l.new(stira.outputs["Vector"], righe.inputs["Vector"])
    # le chiazze dell'uso
    chiazze = n.new("ShaderNodeTexNoise")
    chiazze.inputs["Scale"].default_value, chiazze.inputs["Detail"].default_value = 420.0, 6.0
    l.new(coord.outputs["Object"], chiazze.inputs["Vector"])
    somma = n.new("ShaderNodeMath")
    somma.operation = "ADD"
    l.new(righe.outputs["Fac"], somma.inputs[0])
    l.new(chiazze.outputs["Fac"], somma.inputs[1])
    r = n.new("ShaderNodeMapRange")
    r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = 0.6, 1.4
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = rug * 0.90, min(1.0, rug * 1.12)
    l.new(somma.outputs[0], r.inputs["Value"])
    l.new(r.outputs[0], bsdf.inputs["Roughness"])
    b = n.new("ShaderNodeBump")
    b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = 0.03, 0.0002
    l.new(righe.outputs["Fac"], b.inputs["Height"])
    l.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def vernice_della_parete():
    """La parete della plancia: lamiera verniciata grigio-azzurra, opaca, con le strisciate e le ammaccature di
    un anno di lavoro (i colori sono quelli di `s_01_b`)."""
    mat = bpy.data.materials.new("parete")
    n, l = M.nodi(mat)
    bsdf = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")
    grande = n.new("ShaderNodeTexNoise")
    grande.inputs["Scale"].default_value, grande.inputs["Detail"].default_value = 5.0, 9.0
    grande.inputs["Roughness"].default_value = 0.62
    l.new(coord.outputs["Object"], grande.inputs["Vector"])
    rampa = n.new("ShaderNodeValToRGB")
    el = rampa.color_ramp.elements
    el[0].position, el[0].color = 0.30, (0.030, 0.045, 0.060, 1)
    el[1].position, el[1].color = 0.74, (0.075, 0.105, 0.135, 1)
    l.new(grande.outputs["Fac"], rampa.inputs["Fac"])
    l.new(rampa.outputs["Color"], bsdf.inputs["Base Color"])
    # le strisciate: rumore tirato in orizzontale, nella ruvidezza e nel rilievo
    stira = n.new("ShaderNodeMapping")
    stira.inputs["Scale"].default_value = (9.0, 1.0, 160.0)
    stira.inputs["Rotation"].default_value = (0.0, math.radians(7), 0.0)
    l.new(coord.outputs["Object"], stira.inputs["Vector"])
    graffi = n.new("ShaderNodeTexNoise")
    graffi.inputs["Scale"].default_value, graffi.inputs["Detail"].default_value = 3.0, 5.0
    l.new(stira.outputs["Vector"], graffi.inputs["Vector"])
    r = n.new("ShaderNodeMapRange")
    r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = 0.35, 0.75
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = 0.50, 0.62
    l.new(graffi.outputs["Fac"], r.inputs["Value"])
    l.new(r.outputs[0], bsdf.inputs["Roughness"])
    fine = n.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value = 260.0, 4.0
    l.new(coord.outputs["Object"], fine.inputs["Vector"])
    misto = n.new("ShaderNodeMath")
    misto.operation = "ADD"
    l.new(graffi.outputs["Fac"], misto.inputs[0])
    l.new(fine.outputs["Fac"], misto.inputs[1])
    b = n.new("ShaderNodeBump")
    b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = 0.07, 0.0006
    l.new(misto.outputs[0], b.inputs["Height"])
    l.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def vite(nome, dove, coll, mat):
    """Una vite a testa tonda con il taglio, contro la parete (l'asse guarda chi sta davanti)."""
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0043, depth=0.0024, vertices=32, location=dove, rotation=(math.radians(90), 0, 0))
    o = bpy.context.active_object
    o.name = nome
    b = o.modifiers.new("smusso", "BEVEL")
    b.width, b.segments = 0.0008, 3
    o.data.materials.append(mat)
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    M.sposta(o, coll)
    t = scatola(nome + "-taglio", (dove[0], dove[1] - 0.0012, dove[2]), (0.0070, 0.0010, 0.0008), 0.0, coll)
    t.rotation_euler = (0, math.radians(31 if "a" in nome else -18), 0)
    t.data.materials.append(M.materiale_semplice(nome + "-buio", (0.004, 0.004, 0.004, 1), 0.9))


def cavo(nome, punti, raggio, colore, coll):
    c = bpy.data.curves.new(nome, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", raggio, 4
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(punti) - 1)
    for p, q in zip(s.bezier_points, punti):
        p.co = q
        p.handle_left_type = p.handle_right_type = "AUTO"
    o = bpy.data.objects.new(nome, c)
    coll.objects.link(o)
    o.data.materials.append(M.materiale_semplice(nome, colore, 0.55, 0.0, 0.2, 400))
    return o


def allestisci(misura):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene
    print("[ripiano] scheda:", M.gpu(sc))
    coll = bpy.data.collections.new("ripiano")
    sc.collection.children.link(coll)

    # la parete
    p = scatola("parete", (0.0, PARETE_Y + 0.01, 0.10), (2.4, 0.02, 1.6), 0.0, coll)
    p.data.materials.append(vernice_della_parete())
    # il piano: una barra d'acciaio piatta, con gli spigoli consumati
    (x0, x1), (y0, y1), sp = PIANO["x"], PIANO["y"], PIANO["spesso"]
    piano = scatola("piano", ((x0 + x1) / 2, (y0 + y1) / 2, -sp / 2), (x1 - x0, y1 - y0, sp), 0.0022, coll)
    ferro = acciaio("acciaio")
    piano.data.materials.append(ferro)
    viti = acciaio("viti", 0.22, 0.46)
    # le due staffe che lo tengono alla parete: una piastra che sale sul muro e un labbro che morde il piano
    scuro = acciaio("staffa", 0.26, 0.50)
    for i, x in enumerate((-0.105, 0.118)):
        s = scatola(f"staffa-{i}", (x, PARETE_Y - 0.0035, 0.018), (0.034, 0.007, 0.076), 0.0016, coll)
        s.data.materials.append(scuro)
        lab = scatola(f"labbro-{i}", (x, PARETE_Y - 0.020, 0.0035), (0.034, 0.040, 0.007), 0.0016, coll)
        lab.data.materials.append(scuro)
        vite(f"vite-{i}a", (x, PARETE_Y - 0.0085, 0.040), coll, viti)
        vite(f"vite-{i}b", (x - 0.001, PARETE_Y - 0.0085, 0.019), coll, viti)
    # la barra dei cavi, sopra, e due cavi che scendono dietro il ripiano
    barra = scatola("barra", (0.03, PARETE_Y - 0.004, 0.118), (0.46, 0.008, 0.022), 0.0018, coll)
    barra.data.materials.append(scuro)
    cavo("cavo-a", [(-0.20, PARETE_Y - 0.006, 0.30), (-0.17, PARETE_Y - 0.013, 0.135), (-0.150, PARETE_Y - 0.007, 0.060), (-0.158, PARETE_Y - 0.005, -0.12)],
         0.0030, (0.012, 0.012, 0.014, 1), coll)
    cavo("cavo-b", [(-0.215, PARETE_Y - 0.005, 0.30), (-0.19, PARETE_Y - 0.011, 0.14), (-0.172, PARETE_Y - 0.006, 0.05), (-0.176, PARETE_Y - 0.005, -0.12)],
         0.0022, (0.10, 0.045, 0.020, 1), coll)

    # il seme
    M.SEME["centro"] = SEME_QUI
    seme = M.seme(bpy.data.collections.new("seme"), False)
    sc.collection.children.link(seme.users_collection[0])
    seme.rotation_euler = (math.radians(3), math.radians(-4), math.radians(64))
    centro = Vector(SEME_QUI)
    verdi = [bpy.data.objects["cuore"]]
    rx, ry, rz = M.SEME["raggi"]
    # la luce verde sul piano e sulla parete: un alone solo, senza ombra, appena sopra il seme (i piccoli fari che nel
    # palmo toccavano le dita qui farebbero due macchie sulla lamiera)
    alone = M.luce("alone", "POINT", centro + Vector((0.0, -0.002, 0.016)), centro, (0.30, 1.0, 0.52), 0.055, 0.014)
    alone.data.use_shadow = False
    verdi.append(alone)

    # la luce: il soffitto freddo, da sopra e da davanti; il taglio ambra di striscio, da destra, lungo la parete
    M.luce("soffitto", "AREA", (-0.16, -0.42, 0.52), centro, (0.50, 0.68, 1.0), 1.25, 0.42)
    M.luce("console", "AREA", (-0.55, -0.30, 0.02), centro, (0.42, 0.62, 0.85), 0.30, 0.30)
    M.luce("taglio", "AREA", (0.52, -0.06, 0.075), (0.0, 0.02, 0.012), (1.0, 0.60, 0.28), 3.2, 0.10)
    mondo = bpy.data.worlds.new("plancia")
    mondo.use_nodes = True
    mondo.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0025, 0.0032, 0.0050, 1)
    sc.world = mondo

    # la macchina: da davanti a sinistra, poco sopra il piano; il seme piccolo, a destra del centro
    cam = bpy.data.cameras.new("macchina")
    cam.lens, cam.sensor_width = 55, 36
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 3.2
    cam.dof.aperture_blades = 7
    mc = bpy.data.objects.new("macchina", cam)
    sc.collection.objects.link(mc)
    guarda = centro + Vector((-0.036, 0.0, 0.020))
    mc.location = centro + Vector((-0.185, -0.355, 0.112))
    mc.rotation_euler = (guarda - mc.location).to_track_quat("-Z", "Y").to_euler()
    cam.dof.focus_distance = (centro - mc.location).length - 0.006
    cam.clip_start = 0.01
    sc.camera = mc

    sc.render.resolution_x, sc.render.resolution_y = misura
    sc.cycles.samples = CAMPIONI
    sc.cycles.seed = 1972
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = "PNG"
    M.USCITA.mkdir(parents=True, exist_ok=True)
    return dict(scena=sc, seme=seme, verdi=verdi)


def acceso(q, si):
    for o in q["verdi"]:
        o.hide_render = not si
    q["seme"].data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.85 if si else 0.0


def rendi(q, nome, profondita="8"):
    q["scena"].render.image_settings.color_depth = profondita
    q["scena"].render.filepath = str(M.USCITA / nome)
    bpy.ops.render.render(write_still=True)


def main():
    if PROVA:
        q = allestisci((1280, 536))
        acceso(q, "--spento" not in ARG)
        rendi(q, "ripiano-prova.png")
        return
    q = allestisci((2400, 1004))
    acceso(q, False)
    rendi(q, "ripiano-spento.png", "16")
    acceso(q, True)
    rendi(q, "ripiano-acceso.png", "16")
    print("FINITO")


main()
