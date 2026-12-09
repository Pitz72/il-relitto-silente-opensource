"""I luoghi di «Due lettere» (progettazione/43-le-scene-dei-finali.md, §27).

    blender --background --factory-startup --python strumenti/finali/due_lettere_luoghi.py -- <che cosa …> [--prova] [--campioni N]

  dentro     William seduto contro una parete della nave, piccolo; e la stessa sala vista dal suo casco, in piedi
  groviglio  la stessa inquadratura nella sala delle teche: i filamenti che arrivano (`PASSI_GROVIGLIO` fotogrammi)
  scafo      William seduto sullo scafo nero, con la Santa Maria affiancata che gli sta sopra e il boccaporto con la sua luce
             gialla; e il boccaporto visto dal suo casco, in piedi, da sotto
  placca     la placca di L.V., con le due lettere di William accanto alle sue
La nave è quella di `strumenti/nave/modello.py`, il casco quello dell'airlock (`Downloads/TEST 3D`, che non si risalva), il
colore delle voci quello di «La stiva piena». In metri.

Di ogni luogo esce anche la luce delle voci del risuonatore, che lui tiene in mano: da sola, su nero (si somma).
"""
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector, noise

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import due_lettere as D  # noqa: E402
import mano_plancia3d as M  # noqa: E402
import taglierina as T  # noqa: E402

TMP, PROVA, ARG = D.TMP, D.PROVA, D.ARG
AIRLOCK = Path.home() / "Downloads" / "TEST 3D" / "airlock_camera_compensazione.blend"
W, H = (1200, 502) if PROVA else (2400, 1004)
CAMPIONI = D.opzione("--campioni", 64 if PROVA else 224)
PASSI_GROVIGLIO = 24


def rendi(sc, nome, q=88):
    png = TMP / f"{nome.replace('/', '-')}.png"
    sc.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    D.salva(png, nome, q)
    print("[luoghi] reso", nome, flush=True)


# --- William, da lontano --------------------------------------------------------------------------------------------------
def piega(q, perno, gradi, sopra, largo=0.07):
    """Gira in avanti, intorno a un asse orizzontale, quello che sta sotto `perno` (y, z): morbido, in una fascia larga `largo`."""
    w = max(0.0, min(1.0, (perno[1] + sopra - q[2]) / largo))
    f = math.radians(gradi) * w * w * (3 - 2 * w)
    y, z = q[1] - perno[0], q[2] - perno[1]
    return Vector((q[0], perno[0] + y * math.cos(f) - z * math.sin(f), perno[1] + y * math.sin(f) + z * math.cos(f)))


def seduto(nome, q):
    """Un punto della tuta appesa (x di lato, y davanti, z in alto), nella tuta seduta: le gambe allungate, le mani in grembo."""
    lato = -1 if "_SX" in nome else 1
    if any(k in nome for k in ("Gamba", "Stivale", "Ginocchiera", "Coscia", "Patta")):
        # le gambe riempite, e le punte un poco in fuori
        asse = 0.096 * lato
        g = 1.16 if "Stivale" not in nome else 1.30
        q = Vector((asse + (q[0] - asse) * g, q[1] * g, q[2]))
        f = math.radians(-13.0 * lato) * min(1.0, max(0.0, (0.9 - q[2]) / 0.6))
        q = Vector((asse + (q[0] - asse) * math.cos(f) - q[1] * math.sin(f), (q[0] - asse) * math.sin(f) + q[1] * math.cos(f), q[2]))
        q.x += 0.055 * lato * max(0.0, 1.0 - q[2])
        q = piega(q, (0.0, 0.665), -20.0 if lato > 0 else -5.0, 0.05, 0.10)
        return piega(q, (-0.02, 1.020), 96.0 if lato > 0 else 88.0, 0.10, 0.16)
    if any(k in nome for k in ("Braccio", "Polsino", "Guanto", "Toppa")):
        if "Guanto" in nome:
            c = Vector((0.206 * lato, 0.03, 1.03))
            q = c + (q - c) * 1.35
        q = piega(q, (0.0, 1.365), 50.0, 0.05, 0.10)
        q = piega(q, (0.0, 1.640), 11.0, 0.05, 0.10)
        f = math.radians(21.0 * lato) * min(1.0, max(0.0, (q[1] - 0.02) / 0.14))
        x, y = q[0] - 0.205 * lato, q[1]
        return Vector((0.205 * lato + x * math.cos(f) - y * math.sin(f), x * math.sin(f) + y * math.cos(f), q[2]))
    if "Busto" in nome:
        g = 1.0 + 0.10 * max(0.0, min(1.0, (1.75 - q[2]) / 0.3))
        return Vector((q[0] * g, q[1] * g * 1.06, q[2]))
    return Vector(q)


def william(sc, testa=15.0):
    """La tuta e il casco dell'airlock, seduti: dietro (+y) la parete, davanti (-y) le gambe. `testa`: di quanto è china."""
    c = bpy.data.collections.new("William")
    sc.collection.children.link(c)
    with bpy.data.libraries.load(str(AIRLOCK)) as (da, a):
        a.objects = [n for n in da.objects if n.startswith(("Tuta_1_Anteriore", "Casco_1_Anteriore"))]
    oo = [o for o in a.objects if "Gancio" not in o.name]
    for o in oo:
        c.objects.link(o)
    bpy.context.view_layer.update()
    r = bpy.data.objects.new("William", None)
    c.objects.link(r)
    gira = Vector((-1, -1, 1))
    for gruppo in ("Tuta_1", "Casco_1"):
        inv = next(o for o in oo if o.name.startswith(gruppo) and o.name.endswith("_Root")).matrix_world.inverted()
        for o in [x for x in oo if x.name.startswith(gruppo) and x.type == "MESH"]:
            m = inv @ o.matrix_world
            o.data = o.data.copy()
            nome = o.name
            # il casco sta sul collare, un poco chino
            f = math.radians(-testa)
            for v in o.data.vertices:
                q = m @ v.co
                if gruppo == "Casco_1":
                    y, z = q.y, q.z
                    q = Vector((q.x, 0.035 + y * math.cos(f) - z * math.sin(f), 1.795 + y * math.sin(f) + z * math.cos(f)))
                else:
                    q = seduto(nome, q)
                q.z -= 0.905
                v.co = q * gira
            o.parent = None
            o.matrix_world.identity()
            o.parent = r
            for x in o.modifiers:
                if x.type == "BEVEL":
                    x.segments = 3
            if o.type == "MESH" and len(o.data.polygons) > 100:
                for q in o.data.polygons:
                    q.use_smooth = True
                d = o.modifiers.new("liscio", "SUBSURF")
                d.levels = d.render_levels = 2
            if any(k in nome for k in ("Gamba", "Braccio", "Busto")):
                # le pieghe della stoffa
                t = bpy.data.textures.new(nome + "_Pieghe", "CLOUDS")
                t.noise_scale = 0.060
                d = o.modifiers.new("pieghe", "DISPLACE")
                d.texture, d.strength, d.mid_level = t, 0.020, 0.5
    # lo zaino dell'aria, fra la schiena e la parete
    grigio, scuro = T.mat_piatto("Mat_W_Zaino", (0.20, 0.21, 0.22), 0.55), T.mat_piatto("Mat_W_Scuro", (0.030, 0.032, 0.035), 0.5)
    assi = (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
    for nome, centro, misure, mat, sm in (("W_Zaino", (0, 0.215, 0.53), (0.38, 0.17, 0.54), grigio, 0.035), ("W_Zaino_Fascia", (0, 0.215, 0.60), (0.388, 0.178, 0.030), scuro, 0.004), ("W_Zaino_Sotto", (0, 0.205, 0.225), (0.30, 0.13, 0.09), scuro, 0.02)):
        o = T.scatola(nome, Vector(centro), assi, misure, c, mat, sm)
        o.parent = r
    return r, c


def luce(sc, nome, tipo, dove, watt, colore, grande=0.05, verso=None, cono=None):
    l = bpy.data.lights.new(nome, tipo)
    l.energy, l.color = watt, colore
    if tipo == "SUN":
        l.angle = grande
    elif tipo == "AREA":
        l.size = grande
    else:
        l.shadow_soft_size = grande
    if cono:
        l.spot_size, l.spot_blend = math.radians(cono), 0.8
    o = bpy.data.objects.new(nome, l)
    o.location = dove
    if verso is not None:
        o.rotation_euler = (Vector(verso) - Vector(dove)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
    return o


#: le voci del risuonatore (stiva_piena.py)
CIANO = (0.16, 0.78, 1.0)


def voci(sc, nome, dove, watt):
    """La luce del risuonatore da sola: tutto il resto spento."""
    spente = [o for o in bpy.data.objects if o.type == "LIGHT" and not o.hide_render]
    for o in spente:
        o.hide_render = True
    fermi = []
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                i = n.inputs["Emission Strength"]
                fermi.append((m, n, i, i.links[0].from_socket if i.links else None, i.default_value))
                for k in list(i.links):
                    m.node_tree.links.remove(k)
                i.default_value = 0.0
    bg = sc.world.node_tree.nodes["Background"].inputs[1]
    cielo = bg.links[0].from_socket if bg.links else None
    for k in list(bg.links):
        sc.world.node_tree.links.remove(k)
    forza, bg.default_value = bg.default_value, 0.0
    c = luce(sc, "Voci", "POINT", dove, watt, CIANO, 0.035)
    rendi(sc, nome)
    bpy.data.objects.remove(c, do_unlink=True)
    for m, n, i, da, v in fermi:
        i.default_value = v
        if da:
            m.node_tree.links.new(da, i)
    bg.default_value = forza
    if cielo:
        sc.world.node_tree.links.new(cielo, bg)
    for o in spente:
        o.hide_render = False


# --- dentro -----------------------------------------------------------------------------------------------------------------
def mat_sala():
    """La materia della nave vista da lontano: le venature si accendono appena, a chiazze, e in alto si perdono."""
    mat = D.mat_parete(True, 0.16, 0.055)
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    b = n["Principled BSDF"]
    da = b.inputs["Emission Strength"].links[0].from_socket
    po = n.new("ShaderNodeNewGeometry").outputs["Position"]
    ch = T.nodo(n, "TexNoise", Scale=0.34, Detail=2.0, Roughness=0.5)
    l.new(po, ch.inputs["Vector"])
    rr = T.rampa(n, l, ch.outputs["Fac"], (0.40, (0.03, 0.03, 0.03)), (0.66, (1.0, 1.0, 1.0)))
    for k in list(b.inputs["Roughness"].links):
        l.remove(k)
    b.inputs["Roughness"].default_value, b.inputs["Coat Weight"].default_value = 0.58, 0.0
    m = n.new("ShaderNodeMath")
    m.operation = "MULTIPLY"
    l.new(da, m.inputs[0])
    l.new(rr, m.inputs[1])
    l.new(m.outputs[0], b.inputs["Emission Strength"])
    return mat


def parete_della_sala(sc):
    """Il pavimento che diventa parete, curva, e sale fino a perdersi nel buio. A costole larghe, come cresciuta."""
    nx, ns = 420, 520
    prof = []
    for j in range(ns):
        s = j / (ns - 1) * 30.0
        if s < 11.0:
            prof.append((-12.1 + s, 0.0, 0.0))
            continue
        q, R = s - 11.0, 1.1
        if q < R * math.pi / 2:
            f = q / R
            prof.append((-1.1 + R * math.sin(f), R * (1 - math.cos(f)), f))
        else:
            R2 = 11.0
            f = (q - R * math.pi / 2) / R2
            prof.append((-R2 * (1 - math.cos(f)), R + R2 * math.sin(f), math.pi / 2 + f))
    vs = []
    for y, z, f in prof:
        nor = Vector((0, -math.sin(f), math.cos(f)))
        for i in range(nx):
            x = -17 + 34 * i / (nx - 1)
            p = Vector((x, y + 0.34, z))
            su = min(1.0, max(0.0, (z - 0.15) / 2.2))
            costola = 0.5 + 0.5 * math.cos(x * 2.1 + 3.6 * noise.noise(Vector((x * 0.25, z * 0.20, 3.0))))
            k = su * (0.42 * costola ** 3 + 0.35 * noise.noise(p * 0.45)) + 0.020 * noise.noise(p * 1.7) * min(1, abs(x) + 0.3)
            vs.append(p + nor * k)
    fs = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ns - 1) for i in range(nx - 1)]
    me = bpy.data.meshes.new("Sala")
    me.from_pydata(vs, [], fs)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(mat_sala())
    o = bpy.data.objects.new("Sala", me)
    sc.collection.objects.link(o)
    return o


def filamenti(sc):
    """Pallidi, spessi come una fune: partono dal buio e arrivano da lui (vita.fav)."""
    r = random.Random(7)
    mat = bpy.data.materials.new("Filamento")
    n, _ = M.nodi(mat)
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.42, 0.45, 0.40, 1)
    b.inputs["Roughness"].default_value = 0.42
    b.inputs["Subsurface Weight"].default_value = 0.3
    b.inputs["Subsurface Radius"].default_value = (0.02, 0.018, 0.012)
    fili = []
    for k in range(34):
        f = math.radians(r.uniform(150, 385))
        lontano = r.uniform(3.4, 8.5)
        fine = Vector((r.uniform(-0.55, 0.55), r.uniform(-1.35, -0.45), 0.0)) + Vector((math.cos(f), math.sin(f) * 0.6, 0)) * r.uniform(0.15, 0.9)
        da = Vector((math.cos(f) * lontano * 1.35, min(-0.35, math.sin(f) * lontano), 0))
        lato = Vector((-(fine - da).y, (fine - da).x, 0)).normalized()
        cu = bpy.data.curves.new(f"Filo_{k}", "CURVE")
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", r.uniform(0.010, 0.021), 4, True
        sp = cu.splines.new("NURBS")
        N = 34
        sp.points.add(N - 1)
        f0, alza = r.uniform(0, 99), r.uniform(0.02, 0.10)
        for i in range(N):
            u = i / (N - 1)
            p = da.lerp(fine, u) + lato * (0.55 * math.sin(u * 7 + f0) + 0.16 * math.sin(u * 23 + f0 * 2)) * (1 - 0.75 * u)
            p.y = min(p.y, 0.10)
            p.z = cu.bevel_depth + 0.012 + alza * max(0.0, u - 0.90) * 10
            sp.points[i].co = (*p, 1)
            sp.points[i].radius = 1.0 if u < 0.7 else 1 - 0.75 * (u - 0.7) / 0.3
        sp.use_endpoint_u = True
        cu.materials.append(mat)
        sc.collection.objects.link(bpy.data.objects.new(cu.name, cu))
        fili.append((cu, r.uniform(0.0, 0.25), r.uniform(0.40, 0.58)))
    return fili


def dentro():
    sc = T.scena_vuota(W, H, CAMPIONI)
    parete_della_sala(sc)
    _, c = william(sc)
    # la lampada della tuta, al minimo: una pozza di luce intorno a lui
    tuta = [luce(sc, "Tuta", "POINT", (0.80, -0.95, 0.95), 7.0, (0.92, 0.96, 1.0), 0.05), luce(sc, "Tuta_Dietro", "POINT", (-0.75, -0.30, 1.00), 1.6, (0.80, 0.91, 1.0), 0.08)]
    # la luce fredda che viene dal fondo della sala, radente: fa vedere le costole della parete
    luce(sc, "Fondo", "AREA", (-15, -4.5, 6.0), 900, (0.36, 0.66, 0.92), 7.0, (1, 0, 2.5))
    luce(sc, "Alto", "AREA", (12, -9, 10), 160, (0.36, 0.62, 0.90), 6.0, (2, 0, 2.0))
    sc.camera = T.camera(sc, (5.1, -5.6, 0.92), (0.95, 0.0, 1.34), 32.0, None, (0, 0, 0))
    if "groviglio" in ARG:
        fili = filamenti(sc)
        if not PROVA:
            sc.render.resolution_x, sc.render.resolution_y = 1920, 804
        sc.cycles.samples = CAMPIONI // 2
        for i in (range(PASSI_GROVIGLIO) if not PROVA else (0, PASSI_GROVIGLIO - 1)):
            for cu, ritardo, parte in fili:
                v = max(0.0, min(1.0, (i / (PASSI_GROVIGLIO - 1) - ritardo) / 0.75))
                cu.bevel_factor_end = parte + (1 - parte) * v * v * (3 - 2 * v)
            rendi(sc, f"groviglio/{i:02d}", 82)
        return
    rendi(sc, "dentro")
    voci(sc, "dentro-voci", (0.02, -0.46, 0.42), 7.0)
    for o in [*c.objects, *tuta]:
        o.hide_render = True
    luce(sc, "Casco", "SPOT", (0.4, -5.2, 1.75), 60, (0.90, 0.95, 1.0), 0.05, (-0.6, 0.2, 1.3), 46)
    sc.camera = T.camera(sc, (0.4, -5.2, 1.62), (-0.9, 0.5, 2.3), 21.0, None, (0, 0, 0))
    rendi(sc, "visore")


# --- fuori --------------------------------------------------------------------------------------------------------------------
def stelle(sc, forza=1.0):
    """Il cielo: punti, di grandezza diversa, freddi."""
    nt = sc.world.node_tree
    n, l = nt.nodes, nt.links

    def conto(op, x, y):
        m = n.new("ShaderNodeMath")
        m.operation = op
        l.new(x, m.inputs[0])
        if isinstance(y, float):
            m.inputs[1].default_value = y
        else:
            l.new(y, m.inputs[1])
        return m.outputs[0]

    co = n.new("ShaderNodeTexCoord")
    tot = None
    for scala, largo, quanta in ((110.0, 0.060, 14.0), (260.0, 0.075, 3.5)):
        v = n.new("ShaderNodeTexVoronoi")
        v.inputs["Scale"].default_value = scala
        l.new(co.outputs["Generated"], v.inputs["Vector"])
        mr = n.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 0.0, largo
        mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 1.0, 0.0
        l.new(v.outputs["Distance"], mr.inputs["Value"])
        sep = n.new("ShaderNodeSeparateColor")
        l.new(v.outputs["Color"], sep.inputs[0])
        s = conto("MULTIPLY", conto("MULTIPLY", mr.outputs[0], conto("POWER", sep.outputs[0], 7.0)), quanta * forza)
        tot = s if tot is None else conto("ADD", tot, s)
    bg = n["Background"]
    bg.inputs[0].default_value = (0.80, 0.89, 1.0, 1)
    l.new(conto("ADD", tot, 0.0016), bg.inputs[1])


#: La Santa Maria è AFFIANCATA al relitto (documento 38, N5): tutto il fianco destro di fronte allo scafo nero, che dal boccaporto
#: sta «a pochi metri». Il fianco è a y = 6,5 e il bordo della pedana a 7,9: lo scafo nero, sotto il boccaporto, a 10,3. Per chi
#: sta sul relitto il «giù» è lo scafo nero (+y della nave) e il «su» è la nave (-y): la nave gli sta sopra, coricata sul fianco.
#: Fino al 9 dicembre 2026 lo scafo nero faceva da pavimento sotto la pedana, contro il progetto: una libertà non detta.
SCAFO_NERO = 10.3
#: da una scena con la z in alto a questa: (x, y, z) → (x, -z, y)
SU = Matrix.Rotation(math.radians(90), 4, "X")


def terra(x, z):
    """Lo scafo nero: quanto vale y in quel punto. Appena convesso, e il punto più vicino alla nave è sotto il boccaporto."""
    return SCAFO_NERO + ((x - 73.0) ** 2 + (z - 2.0) ** 2) / 900.0 - 0.10 * noise.noise(Vector((x, z, 0.0)) * 0.11)


def sopra(x, z, h=0.0):
    """Il punto a `h` metri sopra lo scafo nero, verso la nave."""
    return Vector((x, terra(x, z) - h, z))


def cavo(sc, nome, punti, mat):
    """Un cavo che non pesa: una curva di Bézier, per ogni punto (dove, la maniglia prima, la maniglia dopo)."""
    cu = bpy.data.curves.new(nome, "CURVE")
    cu.dimensions, cu.bevel_depth, cu.use_fill_caps = "3D", 0.012, True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(punti) - 1)
    sp.resolution_u = 48
    for q, (dove, prima, dopo) in zip(sp.bezier_points, punti):
        q.handle_left_type = q.handle_right_type = "FREE"
        q.co, q.handle_left, q.handle_right = dove, prima, dopo
    cu.materials.append(mat)
    o = bpy.data.objects.new(nome, cu)
    sc.collection.objects.link(o)
    return o


def scafo():
    sys.path.insert(0, str(QUI.parent / "nave"))
    import misure as MN
    import modello as N
    sc = T.scena_vuota(W, H, CAMPIONI)
    N.costruisci()
    stelle(sc)
    # lo scafo nero, di fronte al fianco destro della nave
    nx = 260
    vs = []
    for j in range(nx):
        for i in range(nx):
            x, z = 73 - 95 + 190 * i / (nx - 1), 2 - 95 + 190 * j / (nx - 1)
            vs.append(sopra(x, z))
    fs = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(nx - 1) for i in range(nx - 1)]
    me = bpy.data.meshes.new("Scafo_Nero")
    me.from_pydata(vs, [], fs)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(D.mat_parete(False, 0.06))
    sc.collection.objects.link(bpy.data.objects.new("Scafo_Nero", me))
    # William: seduto sullo scafo nero, la testa verso la nave, a poco più di quattro metri dalla lampada del boccaporto
    r, c = william(sc, 6.0)
    qui = sopra(75.45, 4.1)
    r.matrix_world = Matrix.Translation(qui) @ SU @ Matrix.Rotation(math.radians(-78), 4, "Z")
    bpy.context.view_layer.update()

    def di_lui(v):
        """Un punto nelle misure di lui (x di lato, -y davanti, z in alto), nella scena."""
        return r.matrix_world @ Vector(v)

    luce(sc, "Uscita", "POINT", (MN.LUCE_USCITA["x"], 6.75, MN.LUCE_USCITA["z"] - 0.1), 210, (1.0, 0.76, 0.34), 0.10)
    luce(sc, "Stelle", "SUN", (0, 0, 0), 0.075, (0.70, 0.84, 1.0), 0.3, (-0.45, 0.30, -0.84))
    # la luce della sua tuta: a 2,2 watt di lui restava una sagoma nera sul nero (la luce media intorno alla figura 5 su 255);
    # a 10 si distingue, e la scena resta buia (documento 43, §28)
    tuta = luce(sc, "Tuta", "POINT", qui + SU.to_3x3() @ Vector((-0.95, 0.75, 0.80)), 10.0, (0.88, 0.95, 1.0), 0.06)
    # Il cavo di sicurezza, come lo dice il testo (ingresso.fav, fuga.fav): entrando, il relitto l'ha tranciato. Il resto si
    # srotola ancora dal boccaporto, passa sopra la pedana e sotto il corrimano, e scende nel varco che lui ha tagliato («dal
    # bordo pende ancora il resto del mio cavo»); a lui ne resta un metro, alla cintura. Fuori non pesano: non si posano.
    grigio = T.mat_piatto("Mat_Cavo", (0.30, 0.31, 0.30), 0.6)
    capo, varco = Vector((72.5, 6.2, 0.35)), sopra(74.3, 2.2)
    fondo = varco + Vector((0.06, 0.45, -0.10))
    cavo(sc, "Cavo", [(capo, capo, capo + Vector((0.25, 2.9, 0.75))), (fondo, varco + Vector((-0.35, -1.5, -0.25)), fondo)], grigio)
    # il moncone: dalla cintura lungo la coscia, lento, con il capo tranciato che si alza appena sopra gli stinchi
    forma = (((-0.19, -0.07, 0.17), None, (-0.23, -0.22, 0.24)), ((-0.25, -0.46, 0.25), (-0.25, -0.36, 0.28), (-0.25, -0.56, 0.22)), ((-0.23, -0.78, 0.36), (-0.25, -0.68, 0.24), None))
    moncone = cavo(sc, "Moncone", [(di_lui(q), di_lui(prima or q), di_lui(dopo or q)) for q, prima, dopo in forma], grigio)
    # il varco: un taglio buio, a mandorla, largo quanto le sue spalle; a tre passi da dove siede
    buio = bpy.data.materials.new("Mat_Varco")
    n, _ = M.nodi(buio)
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Specular IOR Level"].default_value, b.inputs["Roughness"].default_value = 0.0, 1.0
    orlo = [varco + Vector((0, -0.004, 0))]
    for k in range(40):
        f = math.tau * k / 40
        q = 1.0 / (abs(math.cos(f) / 0.44) ** 1.6 + abs(math.sin(f) / 0.27) ** 1.6) ** (1 / 1.6)
        orlo.append(sopra(varco.x + q * math.cos(f + 0.5), varco.z + q * math.sin(f + 0.5), 0.004))
    mv = bpy.data.meshes.new("Varco")
    mv.from_pydata(orlo, [], [(0, 1 + k, 1 + (k + 1) % 40) for k in range(40)])
    mv.materials.append(buio)
    sc.collection.objects.link(bpy.data.objects.new("Varco", mv))

    def nel_quadro(nome, cam, lui=True):
        """Dove cadono nel quadro lui e il boccaporto, da sinistra e dall'alto. Il petto e le mani servono a `Finale.tsx`: sono
        i due punti dove la camera si accosta (CENTRO_DUE.scafo, MANI_DUE.scafo)."""
        def q(p):
            v = world_to_camera_view(sc, cam, Vector(p))
            return round(v.x, 3), round(1 - v.y, 3)
        guanti = [v for o in c.objects if "Guanto" in o.name and o.type == "MESH" for v in (o.matrix_world @ w.co for w in o.data.vertices)]
        di_lui_nel_quadro = ("il petto", q(di_lui((0, -0.05, 0.55))), "le mani", q(sum(guanti, Vector()) / len(guanti))) if lui else ()
        print(f"[luoghi] {nome}, nel quadro:", *di_lui_nel_quadro, "il boccaporto", q((73.0, 6.5, 1.0)), "la lampada", q((73.0, 6.62, 2.6)),
              "la pedana", q((73.0, 7.2, 0.0)), "il varco", q(varco), flush=True)

    # La macchina da presa: bassa sullo scafo nero, quasi in asse con il boccaporto, guarda attraverso la nave (dal dorso verso
    # il ventre) e non si inclina: il quadro sale con lo spostamento della lente. Così lui resta dritto, e la porta sta dritta
    # nel quadro, con la lampada in cima e la pedana ai piedi: da sotto si schiaccia, ma si legge come una porta.
    mm, basso, asse = 14.0, -0.165, 0.62    # la lente; la tangente sotto l'orizzonte al bordo basso; dove cade l'asse, da sinistra
    cam = T.camera(sc, (0, 0, 0), (0, 0, -1), mm, None, (0, 0, 0))
    cam.matrix_world = Matrix.Translation(sopra(73.4, 7.1, 0.30)) @ Matrix.Rotation(math.pi, 4, "Z")
    cam.data.shift_x, cam.data.shift_y = 0.5 - asse, (basso + 18.0 * (H / W) / mm) * mm / 36.0
    sc.camera = cam
    nel_quadro("scafo", cam)
    rendi(sc, "scafo")
    voci(sc, "scafo-voci", qui + SU.to_3x3() @ Vector((-0.46, 0.06, 0.42)), 7.0)
    # Dal suo casco, in piedi sullo scafo nero, prima di sedersi: il boccaporto è sopra di lui, a pochi metri, e lui lo guarda
    # da sotto. Si mette dalla parte della lampada, e allora la porta gli sta dritta davanti.
    for o in [*c.objects, tuta, moncone]:
        o.hide_render = True
    cam = T.camera(sc, (0, 0, 0), (0, 0, -1), 17.0, None, (0, 0, 0))
    cam.matrix_world = Matrix.Translation(sopra(73.8, 4.8, 1.62)) @ Matrix.Rotation(math.radians(8), 4, "Y") @ Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Rotation(math.radians(28), 4, "X")
    sc.camera = cam
    nel_quadro("visore-scafo", cam, lui=False)
    rendi(sc, "visore-scafo")


def stoffa(scura=None):
    """La stoffa della tuta da vicino: la trama dell'airlock da qui è troppo larga, e sembra un tubo a coste."""
    st = M.mat_manica_tuta()
    for x in st.node_tree.nodes:
        if x.type == "TEX_WAVE":
            x.inputs["Scale"].default_value = 900.0
        elif x.type == "BUMP":
            x.inputs["Strength"].default_value, x.inputs["Distance"].default_value = 0.12, 0.0002
        elif x.type == "VALTORGB" and scura:
            x.color_ramp.elements[0].color, x.color_ramp.elements[1].color = scura
    return st


# --- la placca -------------------------------------------------------------------------------------------------------------------
#: lo stampatello graffiato: per ogni lettera i suoi tratti, in una casella larga 1 e alta 1 (la y in su)
GRAFFI = {
    "Q": [[(.5, 1), (.1, .75), (.1, .25), (.5, 0), (.9, .25), (.9, .75), (.5, 1)], [(.6, .3), (1, -.1)]], "U": [[(.1, 1), (.12, .2), (.5, 0), (.88, .2), (.9, 1)]],
    "I": [[(.5, 1), (.5, 0)]], "P": [[(.15, 0), (.15, 1), (.85, .85), (.8, .5), (.15, .45)]], "R": [[(.15, 0), (.15, 1), (.85, .85), (.8, .55), (.15, .48), (.9, 0)]],
    "M": [[(.05, 0), (.15, 1), (.5, .35), (.85, 1), (.95, 0)]], "A": [[(.05, 0), (.5, 1), (.95, 0)], [(.22, .38), (.8, .36)]], "L": [[(.2, 1), (.2, 0), (.9, .03)]],
    "S": [[(.88, .88), (.5, 1), (.15, .78), (.5, .52), (.85, .25), (.5, 0), (.1, .14)]], "E": [[(.9, 1), (.2, .98), (.18, 0), (.92, .02)], [(.2, .52), (.75, .5)]],
    "N": [[(.1, 0), (.12, 1), (.88, 0), (.9, 1)]], "O": [[(.5, 1), (.12, .75), (.1, .25), (.5, 0), (.9, .25), (.88, .75), (.5, 1)]], "V": [[(.05, 1), (.5, 0), (.95, 1)]],
    "W": [[(0, 1), (.25, 0), (.5, .7), (.75, 0), (1, 1)]], ".": [[(.2, .05), (.28, .0)]], " ": [],
}
PL, PA = 3000, 1700


def segmenti(testo, x, y, alta, spesso, forza, storto, passo, r):
    """I graffi di una riga: [(x0, y0, x1, y1, mezza larghezza, quanto è profondo)], in pixel della placca. E dove finisce."""
    fuori = []
    for k, ch in enumerate(testo):
        largo = alta * (0.30 if ch == "." else 0.34 if ch == "I" else 0.62)
        f = forza(k / max(1, len(testo) - 1))
        gira, dy = math.radians(r.uniform(-storto, storto)), r.uniform(-0.05, 0.05) * alta
        for tr in GRAFFI[ch]:
            pt = []
            for (a, b), (c, e) in zip(tr, tr[1:]):
                for i in range(9):
                    u = i / 8
                    px = (a + (c - a) * u - 0.5) * largo + 0.012 * alta * math.sin(u * 5 + k * 3.1 + b * 7)
                    py = (b + (e - b) * u - 0.5) * alta + 0.012 * alta * math.sin(u * 4 + k * 1.7 + a * 5)
                    pt.append((x + largo / 2 + px * math.cos(gira) - py * math.sin(gira), y + dy - (px * math.sin(gira) + py * math.cos(gira))))
            for (x0, y0), (x1, y1) in zip(pt, pt[1:]):
                fuori.append((x0, y0, x1, y1, spesso * (0.55 + 0.45 * f) / 2, f))
        x += largo + alta * (passo - 0.62) * (0.8 if ch in "I." else 1)
    return fuori, x


def incidi(seg, sfuma):
    """Disegna i segmenti in una mappa (Blender non ha Pillow): quanto è profondo il segno in ogni punto, 0–1."""
    m = np.zeros((PA, PL), dtype=np.float32)
    for x0, y0, x1, y1, l, f in seg:
        b = l + sfuma + 2
        i0, i1, j0, j1 = int(max(0, min(x0, x1) - b)), int(min(PL, max(x0, x1) + b)), int(max(0, min(y0, y1) - b)), int(min(PA, max(y0, y1) + b))
        if i1 <= i0 or j1 <= j0:
            continue
        X, Y = np.meshgrid(np.arange(i0, i1), np.arange(j0, j1))
        dx, dy = x1 - x0, y1 - y0
        u = np.clip(((X - x0) * dx + (Y - y0) * dy) / max(1e-6, dx * dx + dy * dy), 0, 1)
        d = np.hypot(X - x0 - u * dx, Y - y0 - u * dy)
        q = np.clip((l + sfuma - d) / (2 * sfuma), 0, 1)
        m[j0:j1, i0:i1] = np.maximum(m[j0:j1, i0:i1], f * q * q * (3 - 2 * q))
    return m


def graffi():
    r = random.Random(1822)
    suoi = []
    # i primi solchi sono profondi; gli ultimi appena accennati
    suoi += segmenti("QUI PRIMA.", 330, 360, 230, 17, lambda u: 1.0 - 0.10 * u, 4, 0.82, r)[0]
    suoi += segmenti("IL SEME.", 350, 730, 225, 15, lambda u: 0.86 - 0.12 * u, 5, 0.82, r)[0]
    s, x = segmenti("NON SIAMO S", 320, 1090, 215, 12, lambda u: 0.70 - 0.22 * u, 7, 0.82, r)
    # la esse si perde in un graffio che parte e non torna
    suoi += s + [(x - 30, 1150, x + 110, 1178, 3.0, 0.40), (x + 110, 1178, x + 230, 1218, 2.4, 0.28), (x + 230, 1218, x + 340, 1266, 1.6, 0.14)]
    suoi += segmenti("L.V.", 900, 1430, 205, 9, lambda u: 0.50 - 0.10 * u, 7, 0.82, r)[0]
    miei = segmenti("WE", 1690, 1430, 240, 20, lambda u: 1.0, 13, 1.02, r)[0]
    return incidi(suoi, 2.0), incidi(miei, 4.0)


def placca():
    sc = T.scena_vuota(W, H, CAMPIONI)
    suoi, miei = graffi()
    im = bpy.data.images.new("Graffi", PL, PA, float_buffer=True, is_data=True)
    px = np.zeros((PA, PL, 4), dtype=np.float32)
    px[..., 0], px[..., 1], px[..., 3] = suoi[::-1], miei[::-1], 1
    im.pixels.foreach_set(px.ravel())
    L, A = 0.150, 0.150 * PA / PL
    bpy.ops.mesh.primitive_plane_add(size=1)
    o = bpy.context.active_object
    for v in o.data.vertices:
        v.co.x, v.co.y = v.co.x * L, v.co.y * A
    o.modifiers.new("spesso", "SOLIDIFY").thickness = 0.003
    b = o.modifiers.new("smusso", "BEVEL")
    b.width, b.segments = 0.0012, 3
    mat = bpy.data.materials.new("Mat_Placca")
    n, l = M.nodi(mat)
    p = n["Principled BSDF"]
    p.inputs["Metallic"].default_value = 0.85
    tx = n.new("ShaderNodeTexImage")
    tx.image, tx.extension = im, "CLIP"
    l.new(n.new("ShaderNodeTexCoord").outputs["UV"], tx.inputs["Vector"])
    sep = n.new("ShaderNodeSeparateColor")
    l.new(tx.outputs["Color"], sep.inputs[0])
    po = n.new("ShaderNodeNewGeometry").outputs["Position"]
    macchie, fine = T.nodo(n, "TexNoise", Scale=38.0, Detail=9.0, Roughness=0.68), T.nodo(n, "TexNoise", Scale=900.0, Detail=3.0, Roughness=0.6)
    for x in (macchie, fine):
        l.new(po, x.inputs["Vector"])
    col = T.rampa(n, l, macchie.outputs["Fac"], (0.34, (0.085, 0.088, 0.086)), (0.66, (0.230, 0.232, 0.224)))
    for canale, tinta in ((0, (0.62, 0.62, 0.60, 1)), (1, (0.80, 0.79, 0.76, 1))):
        mx = n.new("ShaderNodeMix")
        mx.data_type = "RGBA"
        l.new(sep.outputs[canale], mx.inputs[0])
        l.new(col, mx.inputs[6])
        mx.inputs[7].default_value = tinta
        col = mx.outputs[2]
    l.new(col, p.inputs["Base Color"])
    ru = T.nodo(n, "MapRange")
    ru.inputs["To Min"].default_value, ru.inputs["To Max"].default_value = 0.34, 0.62
    l.new(macchie.outputs["Fac"], ru.inputs["Value"])
    l.new(ru.outputs[0], p.inputs["Roughness"])
    so = n.new("ShaderNodeMath")
    so.operation = "MAXIMUM"
    l.new(sep.outputs[0], so.inputs[0])
    l.new(sep.outputs[1], so.inputs[1])
    b1, b2 = T.nodo(n, "Bump", Strength=0.10, Distance=0.0002), T.nodo(n, "Bump", Strength=1.0, Distance=0.0011)
    b2.invert = True
    l.new(fine.outputs["Fac"], b1.inputs["Height"])
    l.new(so.outputs[0], b2.inputs["Height"])
    l.new(b1.outputs[0], b2.inputs["Normal"])
    l.new(b2.outputs[0], p.inputs["Normal"])
    o.data.materials.append(mat)
    # sotto, la stoffa di una tuta di centocinquant'anni: grigia, secca
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=260, y_subdivisions=260, size=0.9, location=(0, 0, -0.010))
    t = bpy.context.active_object
    for v in t.data.vertices:
        v.co.z += 0.016 * noise.noise(v.co * 9.0 + Vector((3, 1, 0))) + 0.005 * noise.noise(v.co * 34.0) - 0.16 * (v.co.x ** 2 + v.co.y ** 2)
        if abs(v.co.x) < L / 2 + 0.01 and abs(v.co.y) < A / 2 + 0.01:
            v.co.z = min(v.co.z, 0.004)
    for q in t.data.polygons:
        q.use_smooth = True
    t.data.materials.append(stoffa(((0.030, 0.030, 0.028, 1), (0.095, 0.092, 0.084, 1))))
    for sx in (-1, 1):
        for sy in (-1, 1):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0026, location=(sx * (L / 2 - 0.006), sy * (A / 2 - 0.006), 0.0))
            bpy.context.active_object.scale.z = 0.5
            bpy.context.active_object.data.materials.append(T.mat_piatto("Mat_Rivetto", (0.12, 0.12, 0.12), 0.4, 0.8))
    T.lampada(sc, (-0.28, 0.26, 0.10), (0.01, -0.01, 0), 1.35, 0.03, (1.0, 0.95, 0.86))
    T.lampada(sc, (0.35, -0.10, 0.45), (0, 0, 0), 0.20, 0.35, (0.60, 0.80, 0.90))
    sc.camera = T.camera(sc, (0.026, -0.118, 0.186), (0.007, -0.017, 0.0), 50.0, 4.0, (0.016, -0.028, 0.0))
    rendi(sc, "placca")


if __name__ == "__main__":
    TMP.mkdir(parents=True, exist_ok=True)
    for nome, fa in (("dentro", dentro), ("groviglio", dentro), ("scafo", scafo), ("placca", placca)):
        if nome in ARG:
            fa()
