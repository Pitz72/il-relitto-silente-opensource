"""Il guanto con il seme: l'anteprima della scena «Il pugno» dei finali (progettazione/43-le-scene-dei-finali.md).

Si lancia dentro Blender, senza finestra:

    blender --background --factory-startup --python strumenti/finali/mano.py -- [--prova] [--campioni N] [--spento]

Costruisce da zero, in metri, il guanto destro della tuta (palmo in su, appena aperto), la manica arancione e
l'anello del polso come le tute della stiva (`app/public/viste/stiva.webp`), il bracciolo della poltrona e il seme
(«Piccolo, scuro, della grandezza di un pugno chiuso»), e lo rende in Cycles con la luce della scena: il verde
viene solo dal seme, il freddo dalla console, il caldo di taglio da dietro (la regola della fotografia, documento 09
§14). Il fondo sono le spie della plancia, sfocate. Scrive `strumenti/finali/uscita/mano-grezza.png`; il
ritocco (bagliore, grana) lo fa `ritocco.py`. Nessuna immagine generata.

Terna della mano: x verso il pollice, y dal polso alle dita, z il palmo (in su).
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

QUI = Path(__file__).resolve().parent
USCITA = QUI / "uscita"

ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PROVA = "--prova" in ARG
SPENTO = "--spento" in ARG
CAMPIONI = int(ARG[ARG.index("--campioni") + 1]) if "--campioni" in ARG else (48 if PROVA else 384)

# --- le dita: dove nascono sul palmo, quanto sono lunghe, quanto si aprono a ventaglio e quanto restano
# piegate (il pugno si è appena aperto: le dita non sono ancora distese) ---
DITA = {
    #          base (x, y)       lunghezza  ventaglio°  pieghe° (tre falangi)  raggio base, punta
    "indice": ((0.031, 0.096), 0.080, 7, (16, 26, 20), 0.0118, 0.0098),
    "medio": ((0.010, 0.101), 0.088, 2, (20, 30, 22), 0.0122, 0.0100),
    "anulare": ((-0.011, 0.098), 0.082, -4, (24, 34, 24), 0.0118, 0.0097),
    "mignolo": ((-0.031, 0.090), 0.066, -11, (30, 38, 26), 0.0106, 0.0090),
}
FALANGI = (0.45, 0.31, 0.24)
# quello che `guanto` lascia a chi lo anima (pugno.py): le catene delle dita, le nocche, i polpastrelli
CATENE, SCHELETRI, POLPASTRELLI = [], {}, []
SEME = dict(centro=(0.002, 0.056, 0.0240), raggi=(0.0115, 0.0185, 0.0102))


def gpu(sc):
    sc.render.engine = "CYCLES"
    pref = bpy.context.preferences.addons["cycles"].preferences
    for tipo in ("OPTIX", "CUDA"):
        try:
            pref.compute_device_type = tipo
            pref.get_devices()
            for d in pref.devices:
                d.use = d.type == tipo
            if any(d.use for d in pref.devices):
                sc.cycles.device = "GPU"
                return tipo
        except Exception:
            pass
    return "CPU"


def oggetto(nome, mesh, coll=None):
    o = bpy.data.objects.new(nome, mesh)
    (coll or bpy.context.scene.collection).objects.link(o)
    return o


def sposta(o, coll):
    for c in list(o.users_collection):
        c.objects.unlink(o)
    coll.objects.link(o)


def valutata(o):
    """La mesh con i modificatori applicati, in coordinate del mondo."""
    dg = bpy.context.evaluated_depsgraph_get()
    m = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    m.transform(o.matrix_world)
    return m


def tubo_a_pelle(nome, punti, raggi):
    """Una catena di punti vestita dal modificatore Pelle (Skin): un dito, il pollice."""
    me = bpy.data.meshes.new(nome)
    me.from_pydata([tuple(p) for p in punti], [(i, i + 1) for i in range(len(punti) - 1)], [])
    o = oggetto(nome, me)
    o.modifiers.new("pelle", "SKIN")
    for i, r in enumerate(raggi):
        o.data.skin_vertices[0].data[i].radius = (r, r)
    o.data.skin_vertices[0].data[0].use_root = True
    s = o.modifiers.new("liscio", "SUBSURF")
    s.levels = 2
    return o


def dito(base, lunghezza, ventaglio, pieghe, r0, r1, alza=0.0, scheletro=None):
    """I punti di un dito: parte dalla base lungo +y (ruotato del ventaglio) e a ogni nocca piega verso il palmo.
    In `scheletro`, se c'è, lascia le tre nocche e il loro asse (per `pugno.py`, che lo chiude e lo apre)."""
    direzione = Vector((0, 1, 0))
    direzione.rotate(Euler((math.radians(alza), 0, math.radians(-ventaglio))))
    asse = direzione.cross(Vector((0, 0, 1))).normalized()  # l'asse delle nocche
    p = Vector((base[0], base[1], 0.004))
    punti, raggi = [p.copy() - direzione * 0.012], [r0 * 1.05]
    punti.append(p.copy())
    raggi.append(r0)
    if scheletro is not None:
        scheletro.update(asse=asse.copy(), nocche=[], lunghezza=lunghezza)
    for k, (quota, piega) in enumerate(zip(FALANGI, pieghe)):
        if scheletro is not None:
            scheletro["nocche"].append(p.copy())
        direzione = Matrix.Rotation(math.radians(piega), 3, asse) @ direzione
        passi = 3
        for j in range(passi):
            p = p + direzione * (lunghezza * quota / passi)
            punti.append(p.copy())
            t = (k + (j + 1) / passi) / 3
            gonfio = 1.10 if j == passi - 1 and k < 2 else (0.95 if j == 1 else 1.0)
            raggi.append((r0 + (r1 - r0) * t) * gonfio)
    return punti, raggi


def guanto(coll):
    parti = []
    # il palmo: una scatola smussata, un poco incavata al centro (la mano è appena aperta)
    bpy.ops.mesh.primitive_cube_add(size=1)
    palmo = bpy.context.active_object
    palmo.scale = (0.088, 0.104, 0.030)
    palmo.location = (0.0, 0.050, 0.001)
    bev = palmo.modifiers.new("smusso", "BEVEL")
    bev.width, bev.segments = 0.012, 5
    parti.append(palmo)
    # il cuscinetto alla base del pollice e quello sotto il mignolo
    for nome, loc, sc in (("tenar", (0.030, 0.030, 0.008), (0.030, 0.042, 0.020)),
                          ("ipotenar", (-0.030, 0.034, 0.006), (0.020, 0.040, 0.016))):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=24, ring_count=12)
        o = bpy.context.active_object
        o.name, o.location, o.scale = nome, loc, sc
        parti.append(o)
    # il manichetto del guanto, fino all'anello del polso
    bpy.ops.mesh.primitive_cylinder_add(radius=1, depth=1, vertices=40)
    polso = bpy.context.active_object
    polso.rotation_euler = (math.radians(90), 0, 0)
    polso.scale = (0.037, 0.028, 0.062)
    polso.location = (0.0, -0.022, 0.000)
    parti.append(polso)
    # le dita e il pollice
    catene = []
    SCHELETRI.clear()
    for nome, (base, lung, vent, pieghe, r0, r1) in DITA.items():
        SCHELETRI[nome] = {}
        pt, rg = dito(base, lung, vent, pieghe, r0, r1, scheletro=SCHELETRI[nome])
        catene.append((nome, pt, rg))
        parti.append(tubo_a_pelle(nome, pt, rg))
    SCHELETRI["pollice"] = {}
    pt, rg = dito((0.040, 0.030), 0.074, 52, (10, 22, 18), 0.0150, 0.0112, alza=12, scheletro=SCHELETRI["pollice"])
    catene.append(("pollice", pt, rg))
    parti.append(tubo_a_pelle("pollice", pt, rg))
    CATENE[:] = catene

    # tutto in una pelle sola: unisco le parti e le rifaccio in voxel, poi liscio
    bm = bmesh.new()
    for o in parti:
        m = valutata(o)
        bm.from_mesh(m)
        bpy.data.meshes.remove(m)
    for o in parti:
        bpy.data.objects.remove(o, do_unlink=True)
    me = bpy.data.meshes.new("guanto")
    bm.to_mesh(me)
    bm.free()
    g = oggetto("guanto", me, coll)
    r = g.modifiers.new("voxel", "REMESH")
    r.mode, r.voxel_size, r.use_smooth_shade = "VOXEL", 0.0017, True
    s = g.modifiers.new("liscia", "SMOOTH")
    s.factor, s.iterations = 0.6, 10
    # le grinze della stoffa
    tex = bpy.data.textures.new("grinze", "CLOUDS")
    tex.noise_scale, tex.noise_depth = 0.007, 4
    d = g.modifiers.new("grinze", "DISPLACE")
    d.texture, d.strength, d.texture_coords = tex, 0.0020, "GLOBAL"
    g.data.materials.append(materiale_guanto())
    POLPASTRELLI[:] = pezzi_di_gomma(coll, catene)
    return g


def pezzi_di_gomma(coll, catene):
    """Quello che fa di una mano un guanto da tuta: i polpastrelli di gomma. La gomma del palmo la fa il
    materiale del guanto."""
    gomma = materiale_semplice("gomma", (0.016, 0.016, 0.017, 1), 0.48, 0.0, 0.6, 900)
    fatti = []
    for nome, pt, rg in catene:
        # il polpastrello: l'ultima falange, un poco più grossa, chiusa in punta
        punta = pt[-3:]
        avanti = (punta[-1] - punta[-2]).normalized()
        r = rg[-1]
        cap = punta + [punta[-1] + avanti * r * k for k in (0.45, 0.8, 0.98)]
        o = tubo_a_pelle(f"polpastrello-{nome}", cap,
                         [x * 1.09 for x in rg[-3:]] + [r * 1.0, r * 0.75, r * 0.32])
        o.data.materials.append(gomma)
        o.modifiers["liscio"].levels = 3
        sposta(o, coll)
        fatti.append(o)
    return fatti


def nodi(mat):
    mat.use_nodes = True
    return mat.node_tree.nodes, mat.node_tree.links


def materiale_guanto():
    """Stoffa grigio scuro sul dorso, gomma più scura e granulosa sul palmo e sui polpastrelli (dove la normale
    guarda in su)."""
    mat = bpy.data.materials.new("guanto")
    n, l = nodi(mat)
    bsdf = n["Principled BSDF"]
    geo = n.new("ShaderNodeNewGeometry")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(geo.outputs["Normal"], sep.inputs[0])
    soglia = n.new("ShaderNodeMapRange")
    soglia.inputs["From Min"].default_value, soglia.inputs["From Max"].default_value = 0.25, 0.65
    l.new(sep.outputs["Z"], soglia.inputs["Value"])
    stoffa, gomma = (0.070, 0.064, 0.058, 1), (0.030, 0.029, 0.028, 1)
    colore = n.new("ShaderNodeMix")
    colore.data_type = "RGBA"
    l.new(soglia.outputs[0], colore.inputs["Factor"])
    colore.inputs[6].default_value, colore.inputs[7].default_value = stoffa, gomma
    # sporco e usura: macchie chiare dove la stoffa si consuma
    usura = n.new("ShaderNodeTexNoise")
    usura.inputs["Scale"].default_value, usura.inputs["Detail"].default_value = 90.0, 6.0
    sporco = n.new("ShaderNodeMix")
    sporco.data_type = "RGBA"
    sporco.blend_type = "MULTIPLY"
    l.new(colore.outputs[2], sporco.inputs[6])
    rampa = n.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].position, rampa.color_ramp.elements[0].color = 0.35, (0.75, 0.72, 0.68, 1)
    rampa.color_ramp.elements[1].position, rampa.color_ramp.elements[1].color = 0.70, (1.25, 1.22, 1.18, 1)
    l.new(usura.outputs["Fac"], rampa.inputs["Fac"])
    l.new(rampa.outputs["Color"], sporco.inputs[7])
    sporco.inputs["Factor"].default_value = 1.0
    l.new(sporco.outputs[2], bsdf.inputs["Base Color"])
    rug = n.new("ShaderNodeMapRange")
    rug.inputs["To Min"].default_value, rug.inputs["To Max"].default_value = 0.88, 0.62
    l.new(soglia.outputs[0], rug.inputs["Value"])
    l.new(rug.outputs[0], bsdf.inputs["Roughness"])
    bsdf.inputs["Sheen Weight"].default_value = 0.35
    bsdf.inputs["Sheen Roughness"].default_value = 0.6
    # la trama: la tela sul dorso, i granuli della gomma sul palmo
    trama = n.new("ShaderNodeTexWave")
    trama.inputs["Scale"].default_value = 420.0
    trama.inputs["Distortion"].default_value = 2.0
    granuli = n.new("ShaderNodeTexVoronoi")
    granuli.inputs["Scale"].default_value = 520.0
    mix_b = n.new("ShaderNodeMix")
    l.new(soglia.outputs[0], mix_b.inputs["Factor"])
    l.new(trama.outputs["Fac"], mix_b.inputs[2])
    l.new(granuli.outputs["Distance"], mix_b.inputs[3])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.35, 0.0004
    l.new(mix_b.outputs[0], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def materiale_semplice(nome, colore, rug, metallo=0.0, rumore=0.0, scala=60.0):
    mat = bpy.data.materials.new(nome)
    n, l = nodi(mat)
    bsdf = n["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = colore
    bsdf.inputs["Roughness"].default_value = rug
    bsdf.inputs["Metallic"].default_value = metallo
    if rumore:
        t = n.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value, t.inputs["Detail"].default_value = scala, 8.0
        b = n.new("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = rumore, 0.001
        l.new(t.outputs["Fac"], b.inputs["Height"])
        l.new(b.outputs["Normal"], bsdf.inputs["Normal"])
        r = n.new("ShaderNodeMapRange")
        r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = rug * 0.7, min(1.0, rug * 1.3)
        l.new(t.outputs["Fac"], r.inputs["Value"])
        l.new(r.outputs[0], bsdf.inputs["Roughness"])
    return mat


def manica_e_anello(coll):
    # l'anello del polso: metallo chiaro consumato, con il bordo
    bpy.ops.mesh.primitive_cylinder_add(radius=0.046, depth=0.022, vertices=64)
    anello = bpy.context.active_object
    anello.name = "anello"
    anello.rotation_euler = (math.radians(90), 0, 0)
    anello.location = (0.0, -0.062, 0.0)
    b = anello.modifiers.new("smusso", "BEVEL")
    b.width, b.segments = 0.003, 3
    anello.data.materials.append(materiale_semplice("anello", (0.52, 0.53, 0.55, 1), 0.38, 1.0, 0.25, 140))
    sposta(anello, coll)
    # la manica arancione della tuta, con le pieghe
    bpy.ops.mesh.primitive_cylinder_add(radius=0.050, depth=0.26, vertices=64)
    manica = bpy.context.active_object
    manica.name = "manica"
    manica.rotation_euler = (math.radians(90), 0, 0)
    manica.location = (0.0, -0.20, 0.0)
    sub = manica.modifiers.new("fitta", "SUBSURF")
    sub.levels = sub.render_levels = 3
    tex = bpy.data.textures.new("pieghe", "CLOUDS")
    tex.noise_scale = 0.03
    d = manica.modifiers.new("pieghe", "DISPLACE")
    d.texture, d.strength, d.texture_coords = tex, 0.010, "GLOBAL"
    manica.data.materials.append(materiale_semplice("manica", (0.30, 0.095, 0.030, 1), 0.82, 0.0, 0.3, 220))
    manica.data.polygons.foreach_set("use_smooth", [True] * len(manica.data.polygons))
    sposta(manica, coll)
    return anello, manica


def seme(coll, spento=None):
    """Il seme com'è nel seguito (la teca di stasi, `zoom_s01_teca` del Mistero della Santa Maria): una mandorla
    liscia e lucida, oliva e bruna, screziata; scuro. Piccolo, come quello che finisce nella teca
    (l'autore, 5 dicembre 2026: «molto più piccolo»), poggiato nel palmo. Il battito verde gli viene da dentro: una luce chiusa nella buccia, che la attraversa."""
    spento = SPENTO if spento is None else spento
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=128, ring_count=96)
    o = bpy.context.active_object
    o.name = "seme"
    # la mandorla: le sezioni si stringono verso le due punte
    for v in o.data.vertices:
        y = v.co.y
        k = 1.0 - 0.30 * y * y
        v.co.x *= k
        v.co.z *= k * (1.0 - 0.06 * y)
    rx, ry, rz = SEME["raggi"]
    o.scale = (rx, ry, rz)
    o.location = SEME["centro"]
    o.rotation_euler = (math.radians(-6), math.radians(8), math.radians(18))
    tex = bpy.data.textures.new("pelle-seme", "CLOUDS")
    tex.noise_scale, tex.noise_depth = 0.6, 2
    d = o.modifiers.new("pelle", "DISPLACE")
    d.texture, d.strength, d.texture_coords = tex, 0.02, "LOCAL"
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))

    mat = bpy.data.materials.new("seme")
    n, l = nodi(mat)
    bsdf = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")
    # la screziatura: oliva scuro, bruno, e qualche chiazza grigioverde
    mac = n.new("ShaderNodeTexNoise")
    mac.inputs["Scale"].default_value, mac.inputs["Detail"].default_value = 3.5, 8.0
    mac.inputs["Roughness"].default_value = 0.62
    l.new(coord.outputs["Object"], mac.inputs["Vector"])
    rampa = n.new("ShaderNodeValToRGB")
    el = rampa.color_ramp.elements
    el[0].position, el[0].color = 0.32, (0.020, 0.016, 0.009, 1)
    el[1].position, el[1].color = 0.72, (0.075, 0.068, 0.040, 1)
    mezzo = el.new(0.52)
    mezzo.color = (0.050, 0.034, 0.018, 1)
    l.new(mac.outputs["Fac"], rampa.inputs["Fac"])
    l.new(rampa.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.32
    bsdf.inputs["Coat Weight"].default_value = 0.6
    bsdf.inputs["Coat Roughness"].default_value = 0.12
    bsdf.inputs["Subsurface Weight"].default_value = 0.0 if spento else 0.85
    bsdf.inputs["Subsurface Radius"].default_value = (0.35, 1.0, 0.55)
    bsdf.inputs["Subsurface Scale"].default_value = 0.006
    # le venature sottili della buccia, solo in rilievo
    ven = n.new("ShaderNodeTexWave")
    ven.wave_type, ven.bands_direction = "BANDS", "Y"
    ven.inputs["Scale"].default_value, ven.inputs["Distortion"].default_value = 4.0, 9.0
    ven.inputs["Detail"].default_value = 6.0
    l.new(coord.outputs["Object"], ven.inputs["Vector"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    l.new(ven.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    o.data.materials.append(mat)
    sposta(o, coll)
    if not spento:
        # il cuore verde: una luce chiusa dentro la buccia
        luce("cuore", "POINT", SEME["centro"], (0, 0, 0), (0.30, 1.0, 0.50), 0.30, 0.003)
    return o


def bracciolo(coll):
    """Il bracciolo della poltrona della plancia (`s_01_b`): imbottitura grigio-verde consumata, e un giro del nastro
    argentato con cui William la tiene insieme."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = "bracciolo"
    o.scale = (0.11, 0.42, 0.06)
    o.location = (-0.004, -0.12, -0.058)
    b = o.modifiers.new("smusso", "BEVEL")
    b.width, b.segments = 0.026, 8
    o.data.materials.append(materiale_semplice("bracciolo", (0.020, 0.024, 0.021, 1), 0.86, 0.0, 0.5, 70))
    sposta(o, coll)
    bpy.ops.mesh.primitive_cube_add(size=1)
    n = bpy.context.active_object
    n.name = "nastro"
    n.scale = (0.1125, 0.052, 0.0625)
    n.location = (-0.004, -0.165, -0.058)
    n.rotation_euler = (0, 0, math.radians(4))
    bn = n.modifiers.new("smusso", "BEVEL")
    bn.width, bn.segments = 0.027, 8
    n.data.materials.append(materiale_semplice("nastro", (0.16, 0.165, 0.17, 1), 0.42, 0.6, 0.35, 260))
    sposta(n, coll)
    return o


def spie(coll, mc=None, guarda=None):
    """Le spie della plancia dietro la mano: piccole sfere accese, lontane, che la sfocatura fa diventare dischi."""
    ambra, fosforo, rossa = (1.0, 0.55, 0.18), (0.35, 0.85, 0.95), (1.0, 0.18, 0.10)
    posti = [((0.55, 1.05, 0.20), ambra, 9), ((0.72, 1.20, 0.27), ambra, 5), ((0.34, 1.30, 0.32), fosforo, 4),
             ((0.95, 1.45, 0.12), fosforo, 6), ((0.20, 1.55, 0.40), ambra, 3), ((1.15, 1.10, 0.36), fosforo, 3),
             ((-0.30, 1.35, 0.30), fosforo, 2.5), ((0.62, 1.70, 0.48), ambra, 3), ((0.86, 1.32, 0.05), rossa, 2)]
    if mc is not None:
        avanti = (guarda - mc.location).normalized()
        destra = avanti.cross(Vector((0, 0, 1))).normalized()
        alto = destra.cross(avanti)
        # (quanto lontano, quanto a destra, quanto in alto) rispetto al punto guardato
        sparse = [(0.9, 0.30, 0.10), (1.1, 0.42, 0.16), (1.2, -0.38, 0.12), (1.5, 0.62, -0.02),
                  (1.4, -0.70, 0.22), (1.0, 0.55, 0.26), (1.7, 0.10, 0.30), (1.3, -0.15, -0.10), (1.6, 0.85, 0.05)]
        posti = [(tuple(guarda + avanti * a + destra * b * a * 0.55 + alto * c * a * 0.55), q[1], q[2])
                 for (a, b, c), q in zip(sparse, posti)]
    for i, (p, c, f) in enumerate(posti):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.006, segments=16, ring_count=8, location=p)
        o = bpy.context.active_object
        o.name = f"spia-{i}"
        mat = bpy.data.materials.new(o.name)
        n, l = nodi(mat)
        n.remove(n["Principled BSDF"])
        em = n.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (*c, 1)
        em.inputs["Strength"].default_value = f
        l.new(em.outputs[0], n["Material Output"].inputs["Surface"])
        o.data.materials.append(mat)
        o.visible_shadow = False
        sposta(o, coll)


def luce(nome, tipo, dove, verso, colore, energia, misura=0.1):
    dati = bpy.data.lights.new(nome, tipo)
    dati.color, dati.energy = colore, energia
    if tipo == "AREA":
        dati.shape, dati.size = "DISK", misura
    else:
        dati.shadow_soft_size = misura
    o = bpy.data.objects.new(nome, dati)
    bpy.context.scene.collection.objects.link(o)
    o.location = dove
    o.rotation_euler = (Vector(verso) - Vector(dove)).to_track_quat("-Z", "Y").to_euler()
    return o


def allestisci(spento=None, misura=None, guarda_piu=(0.004, 0.012, -0.010), distanza=0.46, grinze=None):
    """Costruisce la scena del guanto con il seme, la luce e la macchina. Torna quello che serve a chi la rende o la
    anima (`pugno.py`): il guanto, il seme, la sua luce verde (per accenderla e spegnerla), la macchina."""
    spento = SPENTO if spento is None else spento
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene
    print("[mano] scheda:", gpu(sc))
    mano = bpy.data.collections.new("mano")
    sc.collection.children.link(mano)

    g = guanto(mano)
    if grinze is not None:
        g.modifiers["grinze"].strength = grinze
    manica_e_anello(mano)
    bracciolo(mano)
    s = seme(bpy.data.collections.new("seme"), spento)
    sc.collection.children.link(s.users_collection[0])

    centro = Vector(SEME["centro"])
    # la luce verde del seme: piccoli fari appoggiati alla buccia che guardano verso fuori, sulle dita e sul
    # palmo; il seme resta alle loro spalle e non ne riceve (la sua luce gli viene da dentro)
    verdi = [bpy.data.objects["cuore"]] if "cuore" in bpy.data.objects else []
    if not spento:
        rx, ry, rz = SEME["raggi"]
        for i, v in enumerate(((0.9, 0.35, -0.25), (-0.9, 0.45, -0.25), (0.0, 1.0, -0.15), (0.35, -0.8, -0.45),
                               (-0.5, -0.6, -0.45), (0.1, 0.4, 0.9))):
            d = Vector(v).normalized()
            dove = centro + Vector((d.x * rx, d.y * ry, d.z * rz)) * 1.08
            f = luce(f"verde-{i}", "SPOT", dove, dove + d, (0.30, 1.0, 0.52), 0.010, 0.006)
            f.data.spot_size, f.data.spot_blend = math.radians(150), 1.0
            verdi.append(f)
    # la console: un lume freddo, largo e basso, da davanti a sinistra
    luce("console", "AREA", (-0.42, 0.32, 0.22), centro, (0.42, 0.62, 0.85), 1.4, 0.45)
    # il taglio caldo da dietro a destra: le luci ambrate della plancia sul bordo del guanto e dell'anello
    luce("taglio", "AREA", (0.30, 0.42, 0.10), (0.0, -0.02, 0.02), (1.0, 0.62, 0.30), 7.0, 0.14)
    # il mondo: quasi nero, un filo blu notte
    mondo = bpy.data.worlds.new("plancia")
    mondo.use_nodes = True
    mondo.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0025, 0.0032, 0.0050, 1)
    mondo.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    sc.world = mondo

    # la macchina: da sopra il polso, a sinistra, verso il seme; 85 mm, poco fuoco
    cam = bpy.data.cameras.new("macchina")
    cam.lens, cam.sensor_width = 60, 36
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 3.5
    cam.dof.aperture_blades = 7
    mc = bpy.data.objects.new("macchina", cam)
    sc.collection.objects.link(mc)
    guarda = centro + Vector(guarda_piu)
    mc.location = guarda + Vector((-0.215, -0.235, 0.205)).normalized() * distanza
    mc.rotation_euler = (guarda - mc.location).to_track_quat("-Z", "Y").to_euler()
    cam.dof.focus_distance = (centro - mc.location).length - 0.018
    cam.clip_start = 0.01
    sc.camera = mc
    spie(bpy.data.collections.new("spie"), mc, guarda)
    sc.collection.children.link(bpy.data.collections["spie"])

    sc.render.resolution_x, sc.render.resolution_y = misura or ((1280, 536) if PROVA else (2868, 1200))
    sc.cycles.samples = CAMPIONI
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "16"
    USCITA.mkdir(parents=True, exist_ok=True)
    return dict(scena=sc, guanto=g, seme=s, verdi=verdi, macchina=mc, centro=centro, guarda=guarda)


def main():
    q = allestisci()
    sc = q["scena"]
    nome = ("prova-" if PROVA else "") + ("mano-spento" if SPENTO else "mano") + "-grezza.png"
    sc.render.filepath = str(USCITA / nome)
    print("[mano] vertici del guanto:", len(valutata(q["guanto"]).vertices))
    bpy.ops.render.render(write_still=True)
    print("[mano] scritto", sc.render.filepath)


if __name__ == "__main__":
    main()
