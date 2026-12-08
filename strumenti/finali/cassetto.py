"""Il cassetto della plancia di «Doppio fondo» (progettazione/43-le-scene-dei-finali.md, §26): «Il seme lo tengo: prima in un
cassetto della plancia».

    blender --background --python strumenti/finali/cassetto.py -- [sopra] [film] [--prova] [--campioni N] [--solo N]

Apre la plancia dell'autore (`Downloads/TEST 3D/mano_seme_plancia3d.blend`) e non la risalva. Il cassetto è di lamiera, sotto
la console, fra i cavi e il pannello: scorre su due guide. Due inquadrature:

  `sopra`  il cassetto aperto come lo vede William: le sue cose, e in mezzo il seme, scuro → `doppio-fondo/cassetto.webp`
  `film`   da dentro, accanto al seme: il cassetto si chiude e la luce della plancia diventa una riga, poi niente
           → `doppio-fondo/cassetto/000…webp` (l'ultimo è nero)

Con `--prova` piccole, in `strumenti/finali/uscita/doppio-fondo/`; `--solo N` rende un fotogramma solo del film. Nessuna
immagine generata: geometria, materiali e luce sono scritti qui e nel modello della plancia.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Vector

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import mano_plancia3d as M  # noqa: E402
import stiva_piena as S  # noqa: E402

SRC = Path.home() / "Downloads" / "TEST 3D" / "mano_seme_plancia3d.blend"
TMP = QUI / "uscita" / "doppio-fondo"
A = QUI.parents[1] / "app" / "public" / "finali" / "doppio-fondo"
ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PROVA = "--prova" in ARG


def opzione(nome, senza):
    return int(ARG[ARG.index(nome) + 1]) if nome in ARG else senza


#: i fotogrammi del film (a 24 al secondo: `CASSETTO.dura` in regia.ts)
FOTOGRAMMI = 78
#: largo, fondo, alto (dentro), e di quanto è aperto
LARGO, FONDO, ALTO, APERTO = 0.40, 0.335, 0.078, 0.300
#: dove sta nella plancia: il mezzo della sua faccia davanti, al fondo del cassetto (chiuso, la faccia è a filo della cornice)
POSTO = Vector((-0.05, -0.425, 0.512))
#: il seme: di lato, dalla faccia davanti verso l'interno
SEME = Vector((0.004, 0.128, 0.0))


def oggetto(sc, nome, bm, mat, padre=None, liscio=False):
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    for m in mat:
        me.materials.append(m)
    if liscio:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(nome, me)
    sc.collection.objects.link(o)
    o.parent = padre
    if padre is None:
        o.location = POSTO
    return o


def pezzi(sc, nome, lista, mat, padre=None):
    """Un oggetto fatto di scatole: (misure, centro, smusso, quale materiale)."""
    bm = bmesh.new()
    for misure, centro, smusso, quale in lista:
        S.scatola(bm, misure, centro, smusso, quale)
    return oggetto(sc, nome, bm, mat, padre)


def filo(sc, nome, punti, raggio, mat, padre, chiuso=False):
    c = bpy.data.curves.new(nome, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = "3D", raggio, 5, 10
    s = c.splines.new("NURBS")
    s.points.add(len(punti) - 1)
    for p, q in zip(s.points, punti):
        p.co = (*q, 1.0)
    s.use_cyclic_u, s.use_endpoint_u, s.order_u = chiuso, not chiuso, 4
    c.materials.append(mat)
    o = bpy.data.objects.new(nome, c)
    sc.collection.objects.link(o)
    o.parent = padre
    return o


def tondo(sc, nome, raggio, lungo, dove, giro, mat, padre, smusso=0.0006):
    bpy.ops.mesh.primitive_cylinder_add(radius=raggio, depth=lungo, vertices=64)
    o = bpy.context.active_object
    o.name, o.location, o.rotation_euler, o.parent = nome, dove, giro, padre
    if smusso:
        b = o.modifiers.new("smusso", "BEVEL")
        b.width, b.segments, b.limit_method = smusso, 3, "ANGLE"
    o.data.materials.append(mat)
    M.set_smooth(o)
    return o


def piano(nome, colore, ruvido, metallo=0.0):
    m = S.materiale(nome, colore, ruvido)
    S.nodi(m)[1].inputs["Metallic"].default_value = metallo
    return m


def consumata(nome, colore):
    """La lamiera del fondo, con i graffi di chi ci butta le cose dentro da un anno (la stessa usura del banco della teca,
    disegnata da `teca.py`)."""
    m = piano(nome, colore, 0.42)
    nt, p = S.nodi(m)
    co, mappa, t = (nt.nodes.new(f"ShaderNode{x}") for x in ("TexCoord", "Mapping", "TexImage"))
    t.image = bpy.data.images.load(str(TMP / "teca-banco.png"))
    t.image.colorspace_settings.name = "Non-Color"
    mappa.inputs["Scale"].default_value = (2.1, 3.6, 1.0)
    mappa.inputs["Location"].default_value = (0.47, 0.02, 0.0)
    nt.links.new(co.outputs["Object"], mappa.inputs["Vector"])
    nt.links.new(mappa.outputs[0], t.inputs["Vector"])
    # il rosso sono i graffi lunghi (metallo nudo), il blu le macchie; le tacche, qui, sembrerebbero polvere
    sep, macchie, v = nt.nodes.new("ShaderNodeSeparateColor"), nt.nodes.new("ShaderNodeMapRange"), nt.nodes.new("ShaderNodeMath")
    nt.links.new(t.outputs["Color"], sep.inputs[0])
    for k, x in zip(("From Min", "From Max", "To Min", "To Max"), (0.15, 0.85, 0.70, 1.25)):
        macchie.inputs[k].default_value = x
    nt.links.new(sep.outputs["Blue"], macchie.inputs["Value"])
    v.operation, v.inputs[1].default_value = "MULTIPLY_ADD", 1.1
    nt.links.new(sep.outputs["Red"], v.inputs[0])
    nt.links.new(macchie.outputs[0], v.inputs[2])
    mesc = nt.nodes.new("ShaderNodeVectorMath")
    mesc.operation = "SCALE"
    mesc.inputs[0].default_value = colore
    nt.links.new(v.outputs[0], mesc.inputs["Scale"])
    nt.links.new(mesc.outputs[0], p.inputs["Base Color"])
    p.inputs["Metallic"].default_value = 0.35
    return m


def cassetto(sc):
    """La cornice e le guide stanno ferme; il resto è figlio di `Cassetto`, che scorre lungo y."""
    vernice = S.vissuto("Cassetto_Vernice", (0.060, 0.072, 0.088), (0.42, 0.43, 0.45), 0.44)
    dentro = S.vissuto("Cassetto_Dentro", (0.205, 0.218, 0.225), (0.46, 0.46, 0.47), 0.50, quanto=0.7)
    acciaio = S.vissuto("Cassetto_Guide", (0.34, 0.35, 0.37), (0.5, 0.5, 0.5), 0.34, metallo=0.9, quanto=0.4)
    gomma = piano("Cassetto_Gomma", (0.016, 0.017, 0.019), 0.65)
    mat = [vernice, dentro, acciaio, gomma, consumata("Cassetto_Fondo", (0.235, 0.250, 0.262))]
    L, F, H = LARGO, FONDO, ALTO
    c = 0.0016
    # la cornice e il vano: soffitto, fianchi, fondo. Il soffitto comincia a filo della faccia
    v = F + 0.05
    pezzi(sc, "Vano_Cassetto", [
        ((L + 0.092, 0.030, 0.026), (0, 0.015, H + 0.026), 0.003, 0),
        ((L + 0.092, 0.030, 0.026), (0, 0.015, -0.026), 0.003, 0),
        ((0.026, 0.029, H + 0.027), (-L / 2 - 0.033, 0.0155, H / 2), 0.0, 0),
        ((0.026, 0.029, H + 0.027), (L / 2 + 0.033, 0.0155, H / 2), 0.0, 0),
        ((L + 0.06, v, 0.004), (0, v / 2 + 0.01, H + 0.0155), 0.0, 0),
        ((L + 0.06, v, 0.004), (0, v / 2 + 0.01, -0.016), 0.0, 0),
        ((0.004, v, H + 0.04), (-L / 2 - 0.024, v / 2 + 0.01, H / 2), 0.0, 0),
        ((0.004, v, H + 0.04), (L / 2 + 0.024, v / 2 + 0.01, H / 2), 0.0, 0),
        ((L + 0.06, 0.004, H + 0.04), (0, v + 0.01, H / 2), 0.0, 0),
    ], mat)
    for s in (-1, 1):
        # la guida ferma, che esce dal vano per metà della corsa quando il cassetto è aperto: la fa `scorri`
        pezzi(sc, f"Guida_{s}", [((0.005, 0.30, 0.022), (s * (L / 2 + 0.0145), 0.16, H * 0.45), 0.001, 2)], mat)
    e = bpy.data.objects.new("Cassetto", None)
    sc.collection.objects.link(e)
    e.location = POSTO
    r = 0.007  # il bordo ripiegato
    pezzi(sc, "Cassetto_Lamiera", [
        ((L, F, c), (0, F / 2, -c / 2), 0.0, 4),
        ((c, F, H), (-L / 2, F / 2, H / 2), 0.0, 1),
        ((c, F, H), (L / 2, F / 2, H / 2), 0.0, 1),
        ((L, c, H), (0, F, H / 2), 0.0, 1),
        ((r, F, c * 2), (-L / 2 + r / 2, F / 2, H), 0.0007, 1),
        ((r, F, c * 2), (L / 2 - r / 2, F / 2, H), 0.0007, 1),
        ((L, r, c * 2), (0, F - r / 2, H), 0.0007, 1),
        ((0.004, F * 0.96, 0.016), (-L / 2 - 0.007, F / 2, H * 0.45), 0.001, 2),
        ((0.004, F * 0.96, 0.016), (L / 2 + 0.007, F / 2, H * 0.45), 0.001, 2),
    ], mat, e)
    # la faccia davanti: una lastra, la guarnizione, la maniglia
    pezzi(sc, "Cassetto_Faccia", [
        ((L + 0.036, 0.016, H + 0.020), (0, -0.008, H / 2 + 0.001), 0.0035, 0),
        ((L + 0.022, 0.003, H + 0.006), (0, 0.0012, H / 2 + 0.001), 0.001, 3),
        ((L - 0.004, 0.002, H - 0.004), (0, 0.0032, H / 2), 0.0, 1),
        ((0.150, 0.010, 0.010), (0, -0.046, H * 0.60), 0.0042, 2),
        ((0.012, 0.034, 0.010), (-0.066, -0.030, H * 0.60), 0.002, 2),
        ((0.012, 0.034, 0.010), (0.066, -0.030, H * 0.60), 0.002, 2),
    ], mat, e)
    # le pieghe della lamiera: i due ribattini per lato, e le viti del fondo
    for x in (-1, 1):
        for y in (0.035, F - 0.035):
            tondo(sc, "Ribattino", 0.0034, 0.0016, (x * (L / 2 - 0.022), y, 0.0006), (0, 0, 0), acciaio, e, 0.0005)
    return e, dict(acciaio=acciaio, gomma=gomma)


def giri_nastro(m):
    """Sul fianco del rotolo si vedono i giri."""
    nt, p = S.nodi(m)
    co, sep, onda, g = (nt.nodes.new(f"ShaderNode{x}") for x in ("TexCoord", "VectorMath", "TexNoise", "Bump"))
    sep.operation = "LENGTH"
    piatto = nt.nodes.new("ShaderNodeVectorMath")
    piatto.operation = "MULTIPLY"
    piatto.inputs[1].default_value = (1, 1, 0)
    nt.links.new(co.outputs["Object"], piatto.inputs[0])
    nt.links.new(piatto.outputs[0], sep.inputs[0])
    onda.noise_dimensions = "1D"
    onda.inputs["Scale"].default_value, onda.inputs["Detail"].default_value = 2600.0, 3.0
    nt.links.new(sep.outputs["Value"], onda.inputs["W"])
    g.inputs["Strength"].default_value, g.inputs["Distance"].default_value = 0.5, 0.0006
    nt.links.new(onda.outputs["Fac"], g.inputs["Height"])
    nt.links.new(g.outputs["Normal"], p.inputs["Normal"])


def le_sue_cose(sc, e, m):
    """Quello che c'era già: il nastro, una matassa di cavo, la penna, tre fusibili. In mezzo, il posto del seme."""
    argento = piano("Nastro_Argento", (0.20, 0.205, 0.215), 0.40, 0.5)
    cartone = piano("Nastro_Anima", (0.030, 0.031, 0.034), 0.6)
    giri_nastro(argento)
    rame = piano("Cavo_Arancio", (0.42, 0.115, 0.018), 0.42)
    nero = piano("Penna_Nera", (0.012, 0.013, 0.015), 0.28)
    vetro = piano("Fusibile_Vetro", (0.55, 0.60, 0.60), 0.08)
    S.nodi(vetro)[1].inputs["Transmission Weight"].default_value = 0.9
    # il rotolo di nastro, di piatto nell'angolo
    bm = bmesh.new()
    n = 96
    profilo = [(0.0270, 0.0), (0.0455, 0.0), (0.0460, 0.0010), (0.0460, 0.0470), (0.0455, 0.0480), (0.0270, 0.0480)]
    giri = [[bm.verts.new((math.cos(2 * math.pi * i / n) * r_, math.sin(2 * math.pi * i / n) * r_, z)) for r_, z in profilo] for i in range(n)]
    for i in range(n):
        for k in range(len(profilo)):
            f = bm.faces.new((giri[i][k], giri[(i + 1) % n][k], giri[(i + 1) % n][(k + 1) % len(profilo)], giri[i][(k + 1) % len(profilo)]))
            f.smooth, f.material_index = k in (2, 5), 1 if k == 5 else 0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = oggetto(sc, "Nastro", bm, [argento, cartone], e)
    o.location = (-0.140, 0.062, 0.0)
    # la matassa: quattro giri di cavo, stretti da due fascette
    for k in range(5):
        R, z = 0.039 + 0.0032 * math.sin(k * 2.1), 0.0034 + 0.0052 * k
        punti = [(0.138 + math.cos(a) * R * (1.12 + 0.02 * k), 0.092 + math.sin(a) * R * 0.94 + 0.002 * math.sin(3 * a + k), z + 0.0012 * math.sin(2 * a + k * 1.7) * (k > 0)) for a in (2 * math.pi * i / 22 for i in range(22))]
        filo(sc, "Matassa", punti, 0.0030, rame, e, True)
    filo(sc, "Matassa_Capo", [(0.138 - 0.047, 0.092, 0.024), (0.084, 0.118, 0.014), (0.079, 0.150, 0.0034), (0.092, 0.182, 0.0031), (0.118, 0.196, 0.0031)], 0.0030, rame, e)
    tondo(sc, "Matassa_Spina", 0.0052, 0.020, (0.128, 0.1975, 0.0052), (0, math.radians(90), math.radians(10)), m["gomma"], e, 0.0012)
    for a in (0.5, 3.6):
        x, y = 0.138 + math.cos(a) * 0.0437, 0.092 + math.sin(a) * 0.0367
        pezzo = [(x + math.cos(a) * 0.0085 * math.cos(b), y + math.sin(a) * 0.0085 * math.cos(b), 0.0140 + 0.0155 * math.sin(b)) for b in (2 * math.pi * i / 14 for i in range(14))]
        filo(sc, "Fascetta", pezzo, 0.0014, m["gomma"], e, True)
    # la penna con cui scrive il registro
    giro = (math.radians(90), 0, math.radians(68))
    asse = Vector((math.sin(math.radians(68)), -math.cos(math.radians(68)), 0))
    c = Vector((-0.092, 0.180, 0.0050))
    tondo(sc, "Penna", 0.0050, 0.098, c, giro, nero, e, 0.0012)
    tondo(sc, "Penna_Anello", 0.0053, 0.005, c + asse * 0.012, giro, m["acciaio"], e, 0.0006)
    bpy.ops.mesh.primitive_cone_add(radius1=0.0049, radius2=0.0009, depth=0.019, vertices=48)
    p = bpy.context.active_object
    p.name, p.parent, p.location = "Penna_Punta", e, c + asse * 0.0585
    p.rotation_euler = asse.to_track_quat("Z", "Y").to_euler()
    p.data.materials.append(m["acciaio"])
    M.set_smooth(p)
    # i fusibili di ricambio
    for i, (x, y, g) in enumerate(((0.046, 0.034, 12), (0.066, 0.040, 31), (-0.052, 0.042, -64))):
        gz = (math.radians(90), 0, math.radians(g))
        d = Vector((math.sin(math.radians(g)), -math.cos(math.radians(g)), 0))
        q = Vector((x, y, 0.0034))
        tondo(sc, f"Fusibile_{i}", 0.0029, 0.024, q, gz, vetro, e, 0.0003)
        for s in (-1, 1):
            tondo(sc, f"Fusibile_Capo_{i}", 0.0034, 0.0068, q + d * (0.0118 * s), gz, m["acciaio"], e, 0.0006)


def il_seme(sc, e):
    vecchio = bpy.data.objects["Seme_Sul_Ripiano"]
    o = vecchio.copy()
    o.data = vecchio.data.copy()
    o.name = "Seme_Nel_Cassetto"
    sc.collection.objects.link(o)
    o.data.materials.clear()
    o.data.materials.append(M.mat_seme_bioluminescente(acceso=False))
    o.parent = e
    o.matrix_parent_inverse.identity()
    o.rotation_euler = Euler((math.radians(3), math.radians(-5), math.radians(58)), "XYZ")
    o.location = SEME + Vector((0, 0, M.SEME_RAGGI[2] * 0.97))
    o.hide_render = False
    return o


def camera(sc, nome, dove, guarda, mm, f, fuoco):
    d = bpy.data.cameras.new(nome)
    d.lens, d.sensor_width, d.clip_start, d.clip_end = mm, 36.0, 0.002, 30.0
    d.dof.use_dof, d.dof.aperture_fstop, d.dof.aperture_blades = True, f, 9
    o = bpy.data.objects.new(nome, d)
    o.location = dove
    o.rotation_euler = (guarda - dove).to_track_quat("-Z", "Y").to_euler()
    d.dof.focus_distance = (fuoco - dove).length
    sc.collection.objects.link(o)
    return o


def luce(sc, nome, dove, verso, watt, lato, colore):
    l = bpy.data.lights.new(nome, "AREA")
    l.shape, l.size, l.energy, l.color = "DISK", lato, watt, colore
    o = bpy.data.objects.new(nome, l)
    o.location = dove
    o.rotation_euler = (verso - dove).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
    return o


def scorri(e, u):
    """Il cassetto a una parte `u` della sua corsa: 0 aperto, 1 chiuso."""
    aperto = APERTO * (1 - u)
    e.location = POSTO + Vector((0, -aperto, 0))
    for s in (-1, 1):
        bpy.data.objects[f"Guida_{s}"].location = POSTO + Vector((0, -aperto * 0.5, 0))
    return aperto


def corsa(n):
    """La mano che lo spinge: parte piano, va, rallenta appena, e chiude."""
    x = n / (FOTOGRAMMI - 2)
    return min(1.0, 0.82 * (x * x * (3 - 2 * x)) + 0.18 * x * x)


def rendi(sc, f):
    sc.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    print("[cassetto] reso", f, flush=True)


def main():
    TMP.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(SRC))
    sc = bpy.context.scene
    print("[cassetto] scheda:", M.attiva_gpu(sc), flush=True)
    sc.cycles.use_denoising = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.resolution_percentage = 100
    for o in bpy.data.objects:
        if any(c.name.startswith("09_Mano") for c in o.users_collection) or o.name.startswith("Poltrona"):
            o.hide_render = True
    for l in bpy.data.lights:
        l.energy *= 0.62 if "sopra" in ARG else 0.40
    e, m = cassetto(sc)
    # i cavi bruni sotto la console, da così vicino, parrebbero bastoni di legno
    for o in bpy.data.objects:
        if o.name.startswith("Console_Cavo_Sotto"):
            o.data = o.data.copy()
            o.data.materials.clear()
            o.data.materials.append(m["gomma"])
    le_sue_cose(sc, e, m)
    il_seme(sc, e)
    scorri(e, 0.0)
    bpy.context.view_layer.update()
    seme = POSTO + Vector((0, -APERTO, 0)) + SEME + Vector((0, 0, 0.010))

    if "sopra" in ARG:
        sc.render.resolution_x, sc.render.resolution_y = (1200, 502) if PROVA else (2400, 1004)
        sc.cycles.samples = opzione("--campioni", 64 if PROVA else 320)
        chiave = luce(sc, "Luce_Cassetto", seme + Vector((-0.40, -0.16, 0.56)), seme, 2.7, 0.10, (1.0, 0.90, 0.78))
        sc.camera = camera(sc, "Camera_Cassetto", seme + Vector((0.06, -0.50, 0.43)), seme + Vector((0.016, 0.096, 0.026)), 35.0, 4.0, seme)
        f = TMP / "cassetto.png"
        rendi(sc, f)
        if not PROVA:
            A.mkdir(parents=True, exist_ok=True)
            M.converti_webp(f, A / "cassetto.webp", 88)
        chiave.hide_render = True

    if "film" in ARG:
        sc.render.resolution_x, sc.render.resolution_y = (960, 402) if PROVA else (1920, 804)
        sc.cycles.samples = opzione("--campioni", 48 if PROVA else 96)
        sc.cycles.use_animated_seed = False
        # il pannello della console passa dove il cassetto rientra: qui dentro il buio lo fa il vano
        # (e della plancia, da qui, si vede solo la parete di destra, sfocata: il resto non si calcola)
        for o in bpy.data.objects:
            if o.type in ("MESH", "CURVE", "FONT") and any(c.name[:3] in ("01_", "02_", "03_", "04_", "05_", "06_", "08_") for c in o.users_collection):
                o.hide_render = True
        for k in bpy.data.materials:
            for n in k.node_tree.nodes if k.node_tree else ():
                if n.type == "BEVEL":
                    n.samples = 2
        sc.cycles.use_adaptive_sampling, sc.cycles.adaptive_threshold = True, 0.03
        sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces = 5, 3, 3
        sc.render.use_persistent_data = True
        # la camera viaggia con il cassetto, in fondo, poco sopra la lamiera
        qui = SEME + Vector((0, 0, 0.012))
        cam = camera(sc, "Camera_Dentro", Vector((0.046, 0.318, 0.061)), Vector((-0.006, 0.0, 0.044)), 23.0, 4.0, qui)
        cam.parent = e
        # la luce della plancia viene dalla parte di William, dall'alto: l'ultima riga passa sul seme
        luce(sc, "Luce_Plancia", seme + Vector((-0.10, -0.95, 0.66)), seme, 13.0, 0.20, (1.0, 0.88, 0.74))
        luce(sc, "Luce_Soffitto", seme + Vector((0.10, -0.05, 1.10)), seme, 7.5, 0.60, (0.62, 0.78, 1.0))
        # quello che si vede fuori, sfocato: la paratia in ombra e due plafoniere
        for nome, misure, dove, colore, quanto in (("Fuori_Paratia", (9.0, 5.0), (0, -3.4, 1.2), (0.30, 0.42, 0.60), 0.045), ("Fuori_Luce_1", (0.85, 0.09), (-0.62, -2.7, 0.56), (1.0, 0.80, 0.58), 5.0), ("Fuori_Luce_2", (0.60, 0.09), (0.66, -2.7, 0.60), (1.0, 0.80, 0.58), 3.6)):
            bpy.ops.mesh.primitive_plane_add(size=1)
            o = bpy.context.active_object
            o.name, o.scale, o.rotation_euler = nome, (*misure, 1.0), (math.radians(90), 0, 0)
            o.location = seme + Vector(dove)
            k = bpy.data.materials.new(nome)
            k.use_nodes = True
            p = S.nodi(k)[1]
            p.inputs["Base Color"].default_value, p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = (0, 0, 0, 1), (*colore, 1), quanto
            o.data.materials.append(k)
        sc.camera = cam
        uno = opzione("--solo", -1)
        for n in [uno] if uno >= 0 else range(FOTOGRAMMI):
            scorri(e, corsa(n))
            f = TMP / (f"cassetto-{n:03d}.png" if PROVA or uno >= 0 else "_cassetto.png")
            rendi(sc, f)
            if not PROVA and uno < 0:
                (A / "cassetto").mkdir(parents=True, exist_ok=True)
                M.converti_webp(f, A / "cassetto" / f"{n:03d}.webp", 84)


main()
