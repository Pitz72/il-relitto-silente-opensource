"""La teca del seme («Doppio fondo», progettazione/43-le-scene-dei-finali.md §26).

    python strumenti/finali/teca.py                                                (una volta: ricalca le crepe)
    blender --background --factory-startup --python strumenti/finali/teca.py -- [--prova] [--luce giorno|notte] [--campioni N]

La teca è quella del seguito (`zoom_s01_teca` del *Mistero della Santa Maria*), rifatta in tre dimensioni come l'ha
chiesta l'autore: «identica». Le misure vengono dall'immagine: con ventisette punti presi sulle staffe, sul telaio e
sugli spigoli si è ricavata la macchina da presa (`F`, `GIRO`, `DOVE`), e da lì ogni contorno si riporta nello spazio
(`su`). L'unità `u` è la larghezza della teca: nove centimetri, perché il seme sia quello già approvato.

Il guscio è pietra incrinata (così la chiama il seguito), il resto è azzurro: il campo che tiene sospeso il seme.
Nessun pezzo dell'immagine finisce nella resa: se ne ricalcano le crepe e le venature della pietra, come rilievo
(`crepe`), togliendo luce e colore, e se ne campionano le tinte del campo azzurro (`teca_azzurro.py`); forma, materiali e
luci sono scritti qui.
"""
import math
import sys
from pathlib import Path

import numpy as np

QUI = Path(__file__).resolve().parent
TMP = QUI / "uscita" / "doppio-fondo"
CREPE = TMP / "teca-crepe.png"
LOGORIO = TMP / "teca-banco.png"
RIFERIMENTO = QUI.parents[2] / "IlMisteroDellaSantaMaria/progettazione/assets/assets di gioco/immagini/location/nuove/zoom_s01_teca.png"

U = 0.09
RW, RH = 3168, 1344
F = 5357.85
GIRO = (0.7966, 0.0258, 0.7143)
DOVE = np.array((4.4319, -3.9453, 5.9783))

# --- dall'immagine allo spazio, e ritorno (tutto in unità u) ---------------------------------------------------------


def _giro():
    cx, cy, cz = np.cos(GIRO)
    sx, sy, sz = np.sin(GIRO)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
            @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]))


R = _giro()


def vista(x, y, z):
    """Il pixel dell'immagine in cui cade un punto."""
    d = [x - DOVE[0], y - DOVE[1], z - DOVE[2]]
    a, b, c = (d[0] * R[0, i] + d[1] * R[1, i] + d[2] * R[2, i] for i in range(3))
    return RW / 2 - F * a / c, RH / 2 + F * b / c


def su(q, asse, v):
    """Il punto del piano `asse = v` che cade nel pixel `q`."""
    d = R @ np.array([(q[0] - RW / 2) / F, -(q[1] - RH / 2) / F, -1.0])
    return DOVE + d * (v - DOVE[asse]) / d[asse]


#: il bordo della pietra intorno al campo, in pixel; a sinistra la pietra non c'è, e il contorno passa al largo
BOCCA = [(x + 1100, y) for x, y in (
    (385, 148), (440, 153), (500, 157), (560, 169), (610, 189), (660, 214), (685, 240), (720, 264), (770, 289), (820, 305),
    (870, 325), (902, 355), (922, 395), (948, 430), (940, 470), (915, 510), (900, 560), (880, 610), (860, 650), (820, 690),
    (770, 735), (720, 748), (660, 755), (610, 760), (550, 756), (500, 742), (430, 722), (330, 688), (230, 630), (170, 600),
    (105, 570), (72, 470), (40, 400), (200, 160), (330, 90))]


def crepe():
    """Il ricalco (Python di sistema): le crepe e le venature della pietra, senza la luce e senza il colore."""
    from PIL import Image, ImageDraw, ImageFilter
    im = Image.open(RIFERIMENTO).convert("L")
    a = np.asarray(im, float) / 255
    largo = np.asarray(im.filter(ImageFilter.GaussianBlur(22)), float) / 255
    fine = np.asarray(im.filter(ImageFilter.GaussianBlur(1.4)), float) / 255
    d = np.clip(0.5 + 0.52 * np.log2((fine + 0.03) / (largo + 0.03)), 0, 1)
    # dove c'è pietra: il dorso e il fianco destro, e i due spicchi fra la cinghia e il telaio
    m = Image.new("L", im.size, 0)
    g = ImageDraw.Draw(m)
    g.polygon([(1508, 140), (1560, 92), (1610, 56), (1660, 52), (1800, 98), (2050, 208), (2215, 296), (2232, 330), (2232, 590),
               (2100, 725), (1950, 862), (1800, 990), (1755, 1010), (1700, 930), (1640, 850), (1560, 775)]
              + [(x + 1100, y) for x, y in ((560, 772), (660, 768), (730, 760), (785, 745), (835, 700), (875, 655), (895, 612),
                                           (915, 562), (930, 512), (955, 472), (963, 430), (936, 390), (915, 348), (872, 314),
                                           (820, 294), (770, 278), (722, 252), (690, 228), (662, 203), (612, 178), (560, 158), (500, 146))], fill=255)
    g.polygon([(1075, 650), (1160, 645), (1235, 690), (1265, 735), (1235, 790), (1120, 720)], fill=255)
    g.polygon([(1430, 890), (1500, 850), (1580, 900), (1650, 990), (1640, 1020), (1440, 915)], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(9))
    TMP.mkdir(parents=True, exist_ok=True)
    Image.merge("RGB", [Image.fromarray((d * 255).astype("uint8")), m, m]).save(CREPE)
    print("ricalcate le crepe in", CREPE, float(a.mean()))


def logorio():
    """Il piano del banco (Python di sistema): graffi, tacche e macchie, disegnati a caso ma sempre gli stessi."""
    from PIL import Image, ImageDraw, ImageFilter
    c, n = np.random.default_rng(1972), 4096
    k = n / 7.0  # sette unità u di lato
    gr, ta = Image.new("L", (n, n), 0), Image.new("L", (n, n), 0)
    g, t = ImageDraw.Draw(gr), ImageDraw.Draw(ta)

    def riga(d, x, y, a, lun, forte, spesso=1):
        q, piega = [], c.normal(0, 0.10)
        for i in range(13):
            q.append((x, y))
            x, y, a = x + math.cos(a) * lun / 12, y + math.sin(a) * lun / 12, a + piega / 12
        for i, (u, v) in enumerate(zip(q, q[1:])):
            d.line([*u, *v], fill=int(forte * (0.35 + 0.65 * math.sin(math.pi * (i + 0.8) / 12.6))), width=spesso)
    # i fasci: dove si è lavorato di più, davanti alla teca e a destra
    for (x, y), quanti, largo in (((2.75, 4.25), 150, 0.40), ((3.3, 4.6), 80, 0.45), ((2.0, 3.6), 40, 0.6), ((5.3, 3.1), 80, 0.6), ((5.5, 1.7), 60, 0.6), ((3.5, 3.5), 130, 2.4)):
        for _ in range(quanti):
            a = c.choice([0.65, -0.75, 0.1, 1.9]) + c.normal(0, 0.28)
            riga(g, (x + c.normal(0, largo)) * k, (y + c.normal(0, largo)) * k, a, k * c.lognormal(-1.3, 0.65), c.uniform(90, 255), int(c.choice([1, 2, 2, 2, 3, 4])))
        for _ in range(quanti * 5):
            riga(t, (x + c.normal(0, largo)) * k, (y + c.normal(0, largo)) * k, c.uniform(0, 6.3), k * c.uniform(0.006, 0.045), c.uniform(60, 250), int(c.choice([2, 3, 4, 5])))
    from scipy.ndimage import gaussian_filter
    b = c.normal(0, 1, (n // 8, n // 8))
    nube = sum(gaussian_filter(b, s) * s for s in (3, 9, 26))
    nube = np.clip(0.5 + nube / nube.std() * 0.17, 0, 1)
    Image.merge("RGB", [gr.filter(ImageFilter.GaussianBlur(0.7)), ta.filter(ImageFilter.GaussianBlur(1.1)),
                        Image.fromarray((nube * 255).astype("uint8")).resize((n, n), Image.BICUBIC)]).save(LOGORIO)


if __name__ == "__main__" and "bpy" not in sys.modules:
    try:
        import bpy  # noqa: F401
    except ImportError:
        crepe()
        logorio()
        sys.exit()

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

sys.path.insert(0, str(QUI))
import mano_plancia3d as M  # noqa: E402

# --- ferri del mestiere -----------------------------------------------------------------------------------------------


def oggetto(nome, dati, coll, mat=None, liscio=False):
    o = bpy.data.objects.new(nome, dati)
    coll.objects.link(o)
    if mat:
        dati.materials.append(mat)
    if liscio and dati.polygons:
        dati.polygons.foreach_set("use_smooth", [True] * len(dati.polygons))
    return o


def smussa(o, larghezza, segmenti=3, angolo=30):
    b = o.modifiers.new("smusso", "BEVEL")
    b.width, b.segments, b.limit_method, b.angle_limit = larghezza * U, segmenti, "ANGLE", math.radians(angolo)
    b.harden_normals = False
    for p in o.data.polygons:
        p.use_smooth = True
    n = o.modifiers.new("normali", "WEIGHTED_NORMAL")
    n.keep_sharp = True
    return o


def prisma(nome, contorno, asse, da, a, coll, mat, smusso=0.008, buchi=()):
    """Un contorno chiuso (nel piano degli altri due assi) tirato lungo `asse`, in unità u."""
    c = bpy.data.curves.new(nome, "CURVE")
    c.dimensions, c.fill_mode = "2D", "BOTH"
    for giro in (contorno, *buchi):
        s = c.splines.new("POLY")
        s.points.add(len(giro) - 1)
        for p, q in zip(s.points, giro):
            p.co = (q[0] * U, q[1] * U, 0, 1)
        s.use_cyclic_u = True
    c.extrude = abs(a - da) * U / 2
    t = bpy.data.objects.new(nome + "-c", c)
    coll.objects.link(t)
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t)
    m = (da + a) / 2 * U
    for v in me.vertices:
        x, y, z = v.co
        v.co = {0: (z + m, x, y), 1: (x, z + m, y), 2: (x, y, z + m)}[asse]
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    b.free()
    me.materials.clear()
    o = oggetto(nome, me, coll, mat)
    return smussa(o, smusso) if smusso else o


def scatola(nome, x, y, z, coll, mat, smusso=0.008):
    return prisma(nome, [(x[0], y[0]), (x[1], y[0]), (x[1], y[1]), (x[0], y[1])], 2, z[0], z[1], coll, mat, smusso)


def lamiera(punti, spesso):
    """Il profilo di una lamiera piegata: la linea di mezzo, ingrossata dalle due parti."""
    p = [np.array(q, float) for q in punti]
    sopra, sotto = [], []
    for i, q in enumerate(p):
        d = [(p[j + 1] - p[j]) / np.linalg.norm(p[j + 1] - p[j]) for j in (i - 1, i) if 0 <= j < len(p) - 1]
        n = sum(np.array((-v[1], v[0])) for v in d)
        n = n / np.linalg.norm(n)
        k = 1 / max(0.5, float(np.dot(n, (-d[0][1], d[0][0]))))
        sopra.append(tuple(q + n * spesso / 2 * k))
        sotto.append(tuple(q - n * spesso / 2 * k))
    return sopra + sotto[::-1]


def filo(nome, punti, raggio, coll, mat, piatto=0.0, torsione=None):
    """Un cavo tondo, o (con `piatto`) una cinghia larga `piatto` e spessa `raggio`."""
    c = bpy.data.curves.new(nome, "CURVE")
    c.dimensions, c.resolution_u, c.twist_mode = "3D", 24, "Z_UP"
    if piatto:
        pr = bpy.data.curves.new(nome + "-profilo", "CURVE")
        pr.dimensions = "2D"
        s = pr.splines.new("POLY")
        w, h, k = piatto * U / 2, raggio * U / 2, raggio * U * 0.35
        giro = [(-w + k, -h), (w - k, -h), (w, -h + k), (w, h - k), (w - k, h), (-w + k, h), (-w, h - k), (-w, -h + k)]
        s.points.add(len(giro) - 1)
        for p, q in zip(s.points, giro):
            p.co = (*q, 0, 1)
        s.use_cyclic_u = True
        po = bpy.data.objects.new(pr.name, pr)
        coll.objects.link(po)
        po.hide_render = True
        c.bevel_mode, c.bevel_object = "OBJECT", po
    else:
        c.bevel_depth, c.bevel_resolution = raggio * U, 6
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(punti) - 1)
    for i, (p, q) in enumerate(zip(s.bezier_points, punti)):
        p.co = Vector(q) * U
        p.handle_left_type = p.handle_right_type = "AUTO"
        if torsione:
            p.tilt = math.radians(torsione[i])
    c.use_fill_caps = True
    c.materials.append(mat)
    o = bpy.data.objects.new(nome, c)
    coll.objects.link(o)
    return o


def nastro(nome, punti, larghi, spesso, coll, mat, ondula=0.0):
    """Una cinghia: passa per `punti`, e in ogni punto si sa da che parte è larga (`larghi`, vettori in unità u)."""
    P, L = np.array(punti, float), np.array(larghi, float)

    def curva(A, t):
        i = min(int(t), len(A) - 2)
        f = t - i
        a, b, c, d = A[max(i - 1, 0)], A[i], A[i + 1], A[min(i + 2, len(A) - 1)]
        return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
    n = (len(P) - 1) * 14
    vs, fs, prof = [], [], [(-1, -1), (-0.92, -1.0), (0.92, -1.0), (1, -1), (1, 1), (0.92, 1.0), (0.5, 0.92), (0.0, 0.86), (-0.5, 0.92), (-0.92, 1.0), (-1, 1)]
    for i in range(n + 1):
        t = i / n * (len(P) - 1)
        c, w = curva(P, t), curva(L, t)
        d = curva(P, min(t + 0.02, len(P) - 1)) - curva(P, max(t - 0.02, 0))
        nn = np.cross(d, w)
        nn /= np.linalg.norm(nn)
        for a, b in prof:
            vs.append(tuple((c + w / 2 * a + nn * spesso / 2 * b + nn * ondula * math.sin(t * 9 + a * 1.7)) * U))
    m = len(prof)
    for i in range(n):
        fs += [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for k in range(m)]
    fs += [tuple(range(m)), tuple(range(n * m + m - 1, n * m - 1, -1))]
    me = bpy.data.meshes.new(nome)
    me.from_pydata(vs, [], fs)
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    b.free()
    return smussa(oggetto(nome, me, coll, mat), 0.004, 2, 50)


def vite_testa(nome, dove, coll, mat, buio, raggio=0.031, normale=(0, 0, 1), croce=True, giro=20):
    """La testa tonda di una vite, con il suo intaglio a croce."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=40, ring_count=20)
    o = bpy.context.active_object
    o.name = nome
    M.link(o, coll)
    o.scale = (raggio * U, raggio * U, raggio * 0.5 * U)
    q = Vector(normale).to_track_quat("Z", "Y")
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = q
    o.location = Vector(dove) * U
    o.data.materials.append(mat)
    M.set_smooth(o)
    for k in (0, 90) if croce else (0,):
        bpy.ops.mesh.primitive_cube_add(size=1)
        t = bpy.context.active_object
        M.link(t, coll)
        t.scale = (raggio * 1.15 * U, raggio * 0.26 * U, raggio * 0.30 * U)
        t.rotation_mode = "QUATERNION"
        t.rotation_quaternion = q @ Vector((0, 0, 1)).rotation_difference(Vector((0, 0, 1)))
        t.rotation_quaternion = q @ __import__("mathutils").Quaternion((0, 0, 1), math.radians(giro + k))
        t.location = Vector(dove) * U + q @ Vector((0, 0, raggio * 0.40 * U))
        t.data.materials.append(buio)


def buco(nome, dove, coll, buio, raggio=0.02):
    bpy.ops.mesh.primitive_cylinder_add(radius=raggio * U, depth=0.004 * U, vertices=32, location=Vector(dove) * U)
    o = bpy.context.active_object
    o.name = nome
    M.link(o, coll)
    o.data.materials.append(buio)


# --- materiali ----------------------------------------------------------------------------------------------------------


def nodo(n, tipo, **valori):
    x = n.new("ShaderNode" + tipo)
    for k, v in valori.items():
        if k in x.inputs.keys():
            x.inputs[k].default_value = v
        else:
            setattr(x, k, v)
    return x


def rampa(n, l, da, *passi):
    r = n.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    while len(e) < len(passi):
        e.new(0.5)
    for x, (p, c) in zip(e, passi):
        x.position, x.color = p, (*c, 1) if len(c) == 3 else c
    l.new(da, r.inputs["Fac"])
    return r.outputs["Color"]


def conta(n, l, op, a, b, c=None):
    m = n.new("ShaderNodeMath")
    m.operation = op
    for i, v in enumerate((a, b, c)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[i].default_value = v
        else:
            l.new(v, m.inputs[i])
    return m.outputs[0]


def mescola(n, l, f, a, b, tipo="MIX"):
    m = n.new("ShaderNodeMix")
    m.data_type, m.blend_type = "RGBA", tipo
    for i, v in ((0, f), (6, a), (7, b)):
        if isinstance(v, (int, float)):
            m.inputs[i].default_value = v
        elif isinstance(v, tuple):
            m.inputs[i].default_value = (*v, 1)
        else:
            l.new(v, m.inputs[i])
    return m.outputs[2]


def mat_pietra():
    """La pietra incrinata: sul dorso una pelle chiara di crepe, sui fianchi venature scure per il lungo."""
    mat = bpy.data.materials.new("pietra")
    n, l = M.nodi(mat)
    b = n["Principled BSDF"]
    co = n.new("ShaderNodeTexCoord").outputs["Object"]
    geo = n.new("ShaderNodeNewGeometry")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(geo.outputs["True Normal"], sep.inputs[0])
    # il ricalco, steso dalla stessa macchina da presa: rosso il rilievo, verde dove vale
    uv = n.new("ShaderNodeUVMap")
    uv.uv_map = "vista"
    t = n.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(str(CREPE))
    t.image.colorspace_settings.name = "Non-Color"
    t.extension = "EXTEND"
    l.new(uv.outputs[0], t.inputs["Vector"])
    rg = n.new("ShaderNodeSeparateColor")
    l.new(t.outputs["Color"], rg.inputs[0])
    # dove il ricalco non arriva: crepe e venature scritte
    stira = nodo(n, "Mapping")
    stira.inputs["Scale"].default_value = (1.0, 0.16, 1.0)
    l.new(co, stira.inputs["Vector"])
    vene = nodo(n, "TexNoise", Scale=260.0, Detail=9.0, Roughness=0.62, Distortion=0.9)
    l.new(stira.outputs[0], vene.inputs["Vector"])
    dist = nodo(n, "TexNoise", Scale=90.0, Detail=4.0)
    l.new(co, dist.inputs["Vector"])
    storto = mescola(n, l, 0.010, co, dist.outputs["Color"], "ADD")
    cr = nodo(n, "TexVoronoi", Scale=95.0, feature="DISTANCE_TO_EDGE")
    l.new(storto, cr.inputs["Vector"])
    crepa = conta(n, l, "MINIMUM", conta(n, l, "MULTIPLY", cr.outputs["Distance"], 6.0), 1.0)
    piano = n.new("ShaderNodeMapRange")
    piano.inputs["From Min"].default_value, piano.inputs["From Max"].default_value = 0.55, 0.85
    l.new(sep.outputs["Z"], piano.inputs["Value"])
    scritto = mescola(n, l, piano.outputs[0], vene.outputs["Fac"], conta(n, l, "MULTIPLY_ADD", crepa, 0.35, 0.25))
    rilievo = mescola(n, l, rg.outputs["Green"], scritto, rg.outputs["Red"])
    # il colore: chiaro e rosato sul dorso, bruno sui fianchi; nelle crepe quasi nero
    macchie = nodo(n, "TexNoise", Scale=34.0, Detail=6.0, Roughness=0.6)
    l.new(co, macchie.inputs["Vector"])
    dorso = rampa(n, l, rilievo, (0.12, (0.026, 0.018, 0.014)), (0.34, (0.125, 0.090, 0.072)), (0.50, (0.285, 0.220, 0.185)), (0.74, (0.52, 0.435, 0.385)))
    fianco = rampa(n, l, rilievo, (0.10, (0.028, 0.019, 0.014)), (0.38, (0.088, 0.059, 0.043)), (0.54, (0.155, 0.108, 0.080)), (0.84, (0.31, 0.240, 0.188)))
    colore = mescola(n, l, piano.outputs[0], fianco, dorso)
    colore = mescola(n, l, 0.55, colore, rampa(n, l, macchie.outputs["Fac"], (0.32, (0.55, 0.50, 0.46)), (0.66, (1.12, 1.08, 1.04))), "MULTIPLY")
    # l'orlo rotto intorno al campo, scuro e vetroso
    orlo = n.new("ShaderNodeAttribute")
    orlo.attribute_name = "orlo"
    grana = nodo(n, "TexNoise", Scale=900.0, Detail=5.0)
    l.new(co, grana.inputs["Vector"])
    bordo = rampa(n, l, grana.outputs["Fac"], (0.36, (0.008, 0.010, 0.010)), (0.70, (0.085, 0.098, 0.092)))
    l.new(mescola(n, l, orlo.outputs["Fac"], colore, bordo), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.62
    b.inputs["Specular IOR Level"].default_value = 0.42
    bu = nodo(n, "Bump", Strength=1.0, Distance=0.0016)
    somma = conta(n, l, "MULTIPLY_ADD", grana.outputs["Fac"], 0.10, rilievo)
    l.new(somma, bu.inputs["Height"])
    l.new(bu.outputs[0], b.inputs["Normal"])
    return mat


def mat_fondo():
    """Le pareti interne, dietro il campo: non si vede la pietra, si vede la luce ferma dell'azzurro."""
    mat = bpy.data.materials.new("fondo")
    n, l = M.nodi(mat)
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.10, 0.22, 0.22, 1)
    b.inputs["Roughness"].default_value = 0.55
    a = n.new("ShaderNodeAttribute")
    a.attribute_name = "azzurro"
    g, v = nodo(n, "Value", name="Campo"), nodo(n, "Value", name="Battito")
    g.outputs[0].default_value, v.outputs[0].default_value = 1.0, 0.0
    w = n.new("ShaderNodeAttribute")
    w.attribute_name = "verde"
    fermo = mescola(n, l, 1.0, a.outputs["Color"], (1.0, 1.0, 1.0), "MULTIPLY")
    for k, (uno, due) in enumerate(((fermo, g.outputs[0]), ((0.05, 1.0, 0.30), conta(n, l, "MULTIPLY", w.outputs["Fac"], v.outputs[0])))):
        e = n.new("ShaderNodeEmission")
        if isinstance(uno, tuple):
            e.inputs[0].default_value = (*uno, 1)
        else:
            l.new(uno, e.inputs[0])
        l.new(due, e.inputs[1])
        somma = n.new("ShaderNodeAddShader")
        l.new(n["Material Output"].inputs["Surface"].links[0].from_socket, somma.inputs[0])
        l.new(e.outputs[0], somma.inputs[1])
        l.new(somma.outputs[0], n["Material Output"].inputs["Surface"])
    return mat


def mat_campo():
    """Il campo di stasi: si lascia attraversare come una resina chiara, e verso i bordi vira all'azzurro."""
    mat = bpy.data.materials.new("campo")
    n, l = M.nodi(mat)
    co = n.new("ShaderNodeTexCoord").outputs["Object"]
    o = nodo(n, "TexNoise", Scale=46.0, Detail=2.0)
    l.new(co, o.inputs["Vector"])
    bu = nodo(n, "Bump", Strength=0.16, Distance=0.0012)
    l.new(o.outputs["Fac"], bu.inputs["Height"])
    passa = nodo(n, "BsdfRefraction", Roughness=0.0, IOR=1.10)
    passa.inputs["Color"].default_value = (0.97, 1.0, 0.99, 1)
    luci = nodo(n, "BsdfAnisotropic", Roughness=0.05)
    fr = nodo(n, "Fresnel", IOR=1.42)
    for x in (passa, luci, fr):
        l.new(bu.outputs[0], x.inputs["Normal"])
    # dentro non si specchia (farebbe un acquario), e la luce della stanza arriva al seme
    dietro, lp = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeLightPath")
    f = conta(n, l, "MULTIPLY", fr.outputs[0], conta(n, l, "SUBTRACT", 1.0, dietro.outputs["Backfacing"]))
    m1, m2, tr = n.new("ShaderNodeMixShader"), n.new("ShaderNodeMixShader"), n.new("ShaderNodeBsdfTransparent")
    tr.inputs[0].default_value = (0.80, 1.0, 0.98, 1)
    l.new(f, m1.inputs[0])
    l.new(passa.outputs[0], m1.inputs[1])
    l.new(luci.outputs[0], m1.inputs[2])
    l.new(lp.outputs["Is Shadow Ray"], m2.inputs[0])
    l.new(m1.outputs[0], m2.inputs[1])
    l.new(tr.outputs[0], m2.inputs[2])
    l.new(m2.outputs[0], n["Material Output"].inputs["Surface"])
    v = nodo(n, "VolumeAbsorption", Density=7.0)
    v.inputs["Color"].default_value = (0.20, 0.86, 0.84, 1)
    l.new(v.outputs[0], n["Material Output"].inputs["Volume"])
    return mat


def mat_acciaio(nome, chiaro=0.42, rug=0.36, ruggine=0.0, tinta=(0.97, 1.0, 1.05), graffi=0.0):
    """L'acciaio da officina: grana, aloni, unto; con `ruggine` le chiazze brune, con `graffi` i tagli del banco."""
    mat = bpy.data.materials.new(nome)
    n, l = M.nodi(mat)
    b = n["Principled BSDF"]
    b.inputs["Metallic"].default_value = 1.0
    co = n.new("ShaderNodeTexCoord").outputs["Object"]
    al = nodo(n, "TexNoise", Scale=38.0, Detail=8.0, Roughness=0.66)
    gr = nodo(n, "TexNoise", Scale=1500.0, Detail=3.0)
    for x in (al, gr):
        l.new(co, x.inputs["Vector"])
    c = rampa(n, l, al.outputs["Fac"], (0.30, tuple(chiaro * 0.46 * t for t in tinta)), (0.52, tuple(chiaro * 0.86 * t for t in tinta)), (0.72, tuple(chiaro * 1.12 * t for t in tinta)))
    r = conta(n, l, "MULTIPLY_ADD", al.outputs["Fac"], -0.26, rug + 0.14)
    alto = conta(n, l, "MULTIPLY", gr.outputs["Fac"], 0.16)
    if graffi:
        m = nodo(n, "Mapping")
        m.inputs["Scale"].default_value = (1 / (7 * U),) * 3
        m.inputs["Location"].default_value = (0.5, 0.5, 0)
        l.new(co, m.inputs["Vector"])
        t = n.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(LOGORIO))
        t.image.colorspace_settings.name = "Non-Color"
        l.new(m.outputs[0], t.inputs["Vector"])
        q = n.new("ShaderNodeSeparateColor")
        l.new(t.outputs["Color"], q.inputs[0])
        c = mescola(n, l, 0.75, c, rampa(n, l, q.outputs["Blue"], (0.22, (0.42, 0.46, 0.52)), (0.52, (0.85, 0.88, 0.92)), (0.80, (1.18, 1.18, 1.18))), "MULTIPLY")
        segni = conta(n, l, "MAXIMUM", conta(n, l, "MULTIPLY", q.outputs["Red"], 0.85), q.outputs["Green"])
        segni = conta(n, l, "MULTIPLY", segni, graffi)
        c = mescola(n, l, segni, c, (0.040, 0.045, 0.054))
        alto = conta(n, l, "SUBTRACT", alto, conta(n, l, "MULTIPLY", segni, 0.6))
        r = conta(n, l, "MULTIPLY_ADD", segni, 0.3, conta(n, l, "MULTIPLY_ADD", q.outputs["Blue"], -0.16, conta(n, l, "ADD", r, 0.08)))
    if ruggine:
        ru = nodo(n, "TexNoise", Scale=70.0, Detail=10.0, Roughness=0.74)
        l.new(co, ru.inputs["Vector"])
        f = n.new("ShaderNodeMapRange")
        f.inputs["From Min"].default_value, f.inputs["From Max"].default_value = 0.66 - 0.30 * ruggine, 0.76 - 0.26 * ruggine
        l.new(ru.outputs["Fac"], f.inputs["Value"])
        marrone = rampa(n, l, gr.outputs["Fac"], (0.35, (0.050, 0.022, 0.014)), (0.68, (0.150, 0.066, 0.038)))
        c = mescola(n, l, f.outputs[0], c, marrone)
        l.new(conta(n, l, "SUBTRACT", 1.0, f.outputs[0]), b.inputs["Metallic"])
        r = conta(n, l, "MULTIPLY_ADD", f.outputs[0], 0.40, r)
        alto = conta(n, l, "ADD", alto, conta(n, l, "MULTIPLY", f.outputs[0], 0.35))
    l.new(c, b.inputs["Base Color"])
    l.new(r, b.inputs["Roughness"])
    bu = nodo(n, "Bump", Strength=0.30, Distance=0.00016)
    l.new(alto, bu.inputs["Height"])
    l.new(bu.outputs[0], b.inputs["Normal"])
    return mat


def mat_piano(nome, colore, rug, metallo=0.0, grana=0.0, scala=600.0):
    mat = bpy.data.materials.new(nome)
    n, l = M.nodi(mat)
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colore, 1)
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rug, metallo
    if grana:
        t = nodo(n, "TexNoise", Scale=scala, Detail=5.0)
        l.new(n.new("ShaderNodeTexCoord").outputs["Object"], t.inputs["Vector"])
        bu = nodo(n, "Bump", Strength=grana, Distance=0.0005)
        l.new(t.outputs["Fac"], bu.inputs["Height"])
        l.new(bu.outputs[0], b.inputs["Normal"])
        v = rampa(n, l, t.outputs["Fac"], (0.3, tuple(c * 0.86 for c in colore)), (0.7, tuple(c * 1.10 for c in colore)))
        l.new(v, b.inputs["Base Color"])
    return mat


# --- la pietra e il campo: due solidi scavati nel volume -----------------------------------------------------------------


def morbido(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def rumore(x, y, z, seme):
    """Rumore a valori, liscio, fra 0 e 1 (le coordinate già scalate)."""
    g = np.random.default_rng(seme).random((32, 32, 32), dtype=np.float32)
    i = [np.floor(c).astype(np.int32) for c in (x, y, z)]
    f = [morbido(c - k).astype(np.float32) for c, k in zip((x, y, z), i)]
    s = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                p = (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
                s = s + p * g[(i[0] + a) & 31, (i[1] + b) & 31, (i[2] + c) & 31]
    return s


def cassa(x, y, z, bx, by, bz, r):
    """La distanza da una cassa con gli spigoli tondi."""
    q = [np.abs(c - (a + b) / 2) - (b - a) / 2 + r for c, (a, b) in ((x, bx), (y, by), (z, bz))]
    return np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) + np.sqrt(sum(np.maximum(c, 0) ** 2 for c in q)) - r


def distanza_dalla_bocca(x, y, z):
    """Quanto un punto, visto dalla macchina, è fuori (+) o dentro (-) il contorno della bocca, in unità u."""
    px, py = vista(x, y, z)
    P = np.array(BOCCA, np.float32)
    d = np.full(px.shape, 1e9, np.float32)
    dentro = np.zeros(px.shape, bool)
    for (x0, y0), (x1, y1) in zip(P, np.roll(P, -1, 0)):
        ex, ey, wx, wy = x1 - x0, y1 - y0, px - x0, py - y0
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        dentro ^= ((y0 > py) != (y1 > py)) & (px < (x1 - x0) * (py - y0) / (y1 - y0 + 1e-9) + x0)
    return np.where(dentro, -1, 1) * np.sqrt(d) / 620


CAVO = dict(bx=(-0.5, 0.962), by=(0.10, 1.25), bz=(0.07, 0.585), r=0.05)


def blocco(x, y, z, alto, davanti=-0.11, r=0.07, ra=0.16, dx=1.0, dietro=1.33):
    """La forma intera, pietra e campo insieme: una saponetta un poco più larga in fondo."""
    sx = -0.06 - 0.08 * y / 1.33
    qx, qy = np.abs(x - (sx + dx) / 2) - (dx - sx) / 2 + ra, np.abs(y - (davanti + dietro) / 2) - (dietro - davanti) / 2 + ra
    piano = np.minimum(np.maximum(qx, qy), 0) + np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - ra
    wz = np.abs(z - alto / 2) - alto / 2
    return np.minimum(np.maximum(piano, wz) + r, 0) + np.hypot(np.maximum(piano + r, 0), np.maximum(wz + r, 0)) - r


def campo(x, y, z):
    """Il campo riempie la pietra fino all'orlo e le sta appena sotto; davanti scende, obliquo, dietro le piastre."""
    d = blocco(x, y, z, 0.585, 0.06, 0.045, 0.14, 0.986, 1.27)
    fronte = ((0.092 - y) + (z - 0.42) * 0.10) / 1.005
    k = 0.030  # lo spigolo fra il piano e il fronte, tondo
    h = np.clip(0.5 + 0.5 * (d - fronte) / k, 0, 1)
    d = fronte * (1 - h) + d * h + k * h * (1 - h)
    d = d + 0.006 * (rumore(x * 4 + 2, y * 4 + 2, z * 4 + 2, 9) - 0.5)
    return np.maximum(np.maximum(d, 0.055 - z), (distanza_dalla_bocca(x, y, z) - 0.030) * 0.8)


def pietra(x, y, z):
    alto = 0.415 + 0.255 * morbido((y - 0.04 + 0.17 * morbido((x - 0.66) / 0.26)) / 0.40)
    d = blocco(x, y, z, alto)
    d = d + 0.030 * (rumore(x * 3 + 5, y * 3 + 5, z * 3 + 5, 1) - 0.5) + 0.014 * (rumore(x * 9 + 5, y * 6 + 5, z * 9 + 5, 2) - 0.5)
    lato = morbido((alto - 0.03 - z) / 0.10)
    d = d + lato * 0.026 * (rumore(x * 15 + 9, y * 2.4 + 9 + 1.5 * z, z * 15 + 9, 3) - 0.5)
    return np.maximum(d, -(z - 0.002))


def solido(nome, f, passo, coll, mat, limiti=((-0.30, 1.16), (-0.26, 1.46), (-0.03, 0.80))):
    import openvdb
    assi = [np.arange(a, b, passo, dtype=np.float32) for a, b in limiti]
    v = f(*np.meshgrid(*assi, indexing="ij")).astype(np.float32)
    g = openvdb.FloatGrid(1.0)
    g.copyFromArray(v)
    p, t, q = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    p = p * passo + np.array([a[0] for a in assi])
    me = bpy.data.meshes.new(nome)
    me.from_pydata((p * U).tolist(), [], [tuple(int(i) for i in k) for k in (*q, *t)])
    me.update()
    if sum(f.normal.dot(f.center - Vector((0.45, 0.6, 0.3)) * U) * f.area for f in me.polygons) < 0:
        me.flip_normals()
    o = oggetto(nome, me, coll, mat, True)
    print(f"[teca] {nome}: {len(p)} vertici", flush=True)
    return o, p


#: la griglia dei colori sull'immagine: x, y, larga, alta, righe, colonne (i numeri stanno in `teca_azzurro.py`)
GRIGLIA = (1150, 130, 920, 660, 18, 25)
try:
    from teca_azzurro import AZZURRO
except ImportError:
    AZZURRO = np.full((18 * 25, 3), (0.2, 0.5, 0.45))
#: i riflessi fermi dentro il campo (pixel del ritaglio: da, a, larghezza, forza)
LAMPI = ((622, 752, 745, 652, 5, 0.50), (355, 632, 395, 638, 4, 0.55), (408, 654, 470, 659, 4, 0.65), (520, 650, 545, 652, 4, 0.40), (575, 664, 596, 660, 4, 0.40),
         (488, 688, 512, 690, 4, 0.45), (340, 612, 372, 618, 3, 0.35), (205, 518, 222, 521, 3, 0.45), (214, 496, 220, 498, 3, 0.40), (686, 428, 694, 430, 6, 0.65), (660, 396, 666, 399, 5, 0.40),
         (756, 322, 790, 342, 8, 0.75), (800, 360, 850, 372, 9, 0.50), (850, 560, 905, 518, 5, 0.50), (826, 578, 870, 548, 4, 0.45), (905, 470, 928, 445, 7, 0.55), (780, 470, 850, 500, 16, 0.20),
         (560, 262, 660, 300, 20, 0.16), (660, 300, 760, 360, 18, 0.20), (445, 285, 462, 300, 7, 0.22), (830, 330, 900, 400, 10, 0.35), (700, 330, 830, 410, 14, 0.22), (800, 440, 900, 450, 12, 0.28), (760, 520, 880, 470, 9, 0.22), (700, 640, 830, 560, 7, 0.20), (640, 250, 745, 300, 8, 0.30), (500, 215, 640, 250, 10, 0.16), (268, 360, 262, 440, 5, 0.10), (296, 400, 286, 500, 5, 0.12))


def dipingi(me):
    """La luce del campo: i colori di `AZZURRO`, sfumati, e sopra i riflessi fermi di `LAMPI`."""
    p = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", p)
    px, py = vista(*(p.reshape(-1, 3).T / U))
    T = AZZURRO.reshape(*GRIGLIA[4:], 3)
    u, v = (px - GRIGLIA[0]) / GRIGLIA[2] * GRIGLIA[5] - 0.5, (py - GRIGLIA[1]) / GRIGLIA[3] * GRIGLIA[4] - 0.5
    i, j, c, peso = np.round(v).astype(int), np.round(u).astype(int), 0, 0
    for di in (-2, -1, 0, 1, 2):
        for dj in (-2, -1, 0, 1, 2):
            w = np.exp(-((v - i - di) ** 2 + (u - j - dj) ** 2) / (2 * 0.62 ** 2))[:, None]
            c = c + w * T[np.clip(i + di, 0, GRIGLIA[4] - 1), np.clip(j + dj, 0, GRIGLIA[5] - 1)]
            peso = peso + w
    c = c / peso
    for x0, y0, x1, y1, largo, forte in LAMPI:
        ex, ey, wx, wy = x1 - x0, y1 - y0, px - 1100 - x0, py - y0
        t = (wx * ex + wy * ey) / (ex * ex + ey * ey)
        k = np.clip(t, 0, 1)
        d = np.hypot(wx - ex * k, wy - ey * k) / largo
        c = c + (forte * np.exp(-d * d) * np.sin(np.pi * np.clip(0.12 + 0.76 * k, 0, 1)))[:, None] * np.array((0.62, 1.0, 0.95))
    d = np.hypot(px - 1592, py - 488)
    me.attributes.new("verde", "FLOAT", "POINT").data.foreach_set("value", (0.75 * np.exp(-(d / 130) ** 2) + 0.25 * np.exp(-(d / 330) ** 2)).astype(np.float32))
    a = me.attributes.new("azzurro", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([c, np.ones((len(c), 1))], 1).astype(np.float32).ravel())


def guscio_e_campo(coll, passo):
    def scavata(x, y, z):
        b = distanza_dalla_bocca(x, y, z) + 0.016 * (rumore(x * 26 + 3, y * 26 + 3, z * 26 + 3, 5) - 0.5)
        taglio = np.maximum(np.maximum(b, y - 1.20), np.maximum(0.10 - z, np.minimum(0.395 - z, 0.10 - y)))
        return np.maximum(pietra(x, y, z), -np.minimum(cassa(x, y, z, **CAVO), taglio))

    g, p = solido("guscio", scavata, passo, coll, mat_pietra())
    x, y, z = p.T.astype(np.float32)
    px, py = vista(x, y, z)
    me = g.data
    uv = me.uv_layers.new(name="vista")
    giri = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get("vertex_index", giri)
    uv.data.foreach_set("uv", np.stack([px / RW, 1 - py / RH], 1)[giri].astype(np.float32).ravel())
    b = distanza_dalla_bocca(x, y, z)
    orlo = 1 - morbido((b - 0.016 - 0.016 * (rumore(x * 40, y * 40, z * 40, 6) - 0.5)) / 0.010)
    me.attributes.new("orlo", "FLOAT", "POINT").data.foreach_set("value", orlo.astype(np.float32))
    dipingi(me)
    me.materials.append(mat_fondo())
    dentro = np.abs(cassa(x, y, z, **CAVO)) < passo * 1.6
    nf = len(me.polygons)
    quali = np.empty(nf, np.int32)
    inizio = np.empty(nf, np.int32)
    me.polygons.foreach_get("loop_start", inizio)
    quali[:] = dentro[giri[inizio]] & dentro[giri[inizio + 2]]
    me.polygons.foreach_set("material_index", quali)
    c, _ = solido("campo", campo, passo, coll, mat_campo())
    # il velo: la luce ferma in fondo al campo, sulle facce che la macchina vede di là dal seme
    v, _ = solido("velo", lambda x, y, z: campo(x, y, z) + 0.007, passo, coll, None)
    b = bmesh.new()
    b.from_mesh(v.data)
    occhio = Vector(DOVE) * U
    bmesh.ops.delete(b, geom=[f for f in b.faces if f.normal.dot(occhio - f.calc_center_median()) > 0.0], context="FACES")
    b.to_mesh(v.data)
    b.free()
    dipingi(v.data)
    v.data.materials.append(g.data.materials[1])
    return g, c


# --- il seme ---------------------------------------------------------------------------------------------------------------

SEME = (0.313, 0.60, 0.35)
SEME_SCALA = 0.79


def seme(coll):
    """Il seme, sospeso, con la forma tonda e il bruno dell'immagine; quando batte, la luce è quella del seme approvato."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=128, ring_count=96)
    o = bpy.context.active_object
    o.name = "seme"
    for v in o.data.vertices:
        y = v.co.y
        k = 1.0 - 0.10 * y * y + 0.07 * y
        v.co.x *= k * 1.02
        v.co.z *= k
    o.scale = [M.SEME_RAGGI[0] * SEME_SCALA, M.SEME_RAGGI[1] * SEME_SCALA * 0.97, M.SEME_RAGGI[2] * SEME_SCALA]
    o.location = Vector(SEME) * U
    lungo = Vector(R[:, 0]) * 0.655 + Vector(R[:, 1]) * 0.756 + Vector(R[:, 2]) * 0.10
    o.rotation_euler = __import__("mathutils").Matrix((lungo.cross(Vector(R[:, 2])).normalized(), lungo.normalized(), lungo.cross(Vector(R[:, 2])).cross(lungo).normalized())).transposed().to_euler()
    mat = M.mat_seme_bioluminescente(acceso=True)
    n, l = mat.node_tree.nodes, mat.node_tree.links
    b = n["Principled BSDF"]
    co = n.new("ShaderNodeTexCoord").outputs["Object"]
    t = nodo(n, "TexNoise", Scale=3.4, Detail=9.0, Roughness=0.66, Distortion=0.5)
    l.new(co, t.inputs["Vector"])
    l.new(rampa(n, l, t.outputs["Fac"], (0.30, (0.070, 0.035, 0.018)), (0.50, (0.190, 0.100, 0.056)), (0.70, (0.40, 0.245, 0.150))), b.inputs["Base Color"])
    # la punta in alto è chiara, quasi d'avorio, e l'altra prende l'azzurro
    punta = n.new("ShaderNodeSeparateXYZ")
    l.new(co, punta.inputs[0])
    for verso, colore in ((1.0, (0.50, 0.56, 0.46)), (-1.0, (0.10, 0.19, 0.17))):
        f = n.new("ShaderNodeMapRange")
        f.interpolation_type = "SMOOTHSTEP"
        f.inputs["From Min"].default_value, f.inputs["From Max"].default_value = 0.42, 1.10
        l.new(conta(n, l, "MULTIPLY", punta.outputs["Y"], verso), f.inputs["Value"])
        l.new(mescola(n, l, f.outputs[0], b.inputs["Base Color"].links[0].from_socket, colore), b.inputs["Base Color"])
    next(x for x in n if x.type == "BUMP").inputs["Strength"].default_value = 0.03
    b.inputs["Roughness"].default_value = 0.34
    o.data.materials.append(mat)
    M.link(o, coll)
    M.set_smooth(o)
    # una luce chiara che vede soltanto lui: senza, il bruno della buccia sparirebbe nell'azzurro
    solo = bpy.data.collections.new("solo-seme")
    solo.objects.link(o)
    chiara = luce("chiara-seme", (2.6, 2.4, 3.2), SEME, (1.0, 0.95, 0.88), 0.34, 1.1)
    chiara.light_linking.receiver_collection = solo
    # quando batte è il seme intero che fa luce, dal cuore: niente rete di vene, che nell'azzurro pare un ricamo
    for x in n:
        if x.type == "MATH" and x.operation == "MULTIPLY_ADD" and abs(x.inputs[1].default_value - 1.35) < 1e-4:
            x.inputs[1].default_value = 0.0
    return dict(seme=o, chiara=chiara)


# --- le staffe, il telaio, la cinghia ------------------------------------------------------------------------------------


def ferramenta(coll):
    fe, fe2 = mat_acciaio("telaio", 0.235, 0.44, 0.22), mat_acciaio("staffe", 0.26, 0.40, 0.22)
    vi, vr = mat_acciaio("viti", 0.50, 0.30), mat_acciaio("viti-ruggine", 0.40, 0.45, 0.80)
    buio = mat_piano("buio", (0.006, 0.006, 0.007), 0.8)
    # il telaio: una barra piatta piegata ad anello, che pende un poco all'indietro
    fuori = [(-0.615, 0.46), (1.176, 0.46), (1.317, 0.375), (1.405, 0.0), (-0.40, 0.0), (-0.465, 0.06)]
    buca = [(-0.500, 0.385), (-0.375, 0.085), (-0.350, 0.062), (1.300, 0.062), (1.235, 0.335), (1.150, 0.385)]
    t = prisma("telaio", fuori, 1, -0.416, -0.292, coll, fe, 0.014, [buca])
    for v in t.data.vertices:
        if v.co.z < 0.10 * U:  # sotto, la barra è più stretta
            v.co.y = -0.416 * U + (v.co.y + 0.416 * U) * 0.40
        v.co.y += (0.46 * U - v.co.z) * 0.22
    # le due staffe: il piede sul banco, la gola, il cappello sopra la barra, la piastra sopra la pietra
    for i, x in enumerate((-0.1516, 0.504)):
        x0, x1 = x, x + 0.196
        piede = lamiera([(-0.573, 0.013), (-0.445, 0.013), (-0.436, 0.022), (-0.436, 0.40), (-0.436, 0.455)], 0.026)
        g = prisma(f"gola-{i}", piede, 0, x0, x1, coll, fe2, 0.007)
        for v in g.data.vertices:  # la gola si stringe a mezza altezza
            k = math.exp(-((v.co.z / U - 0.26) / 0.10) ** 2) * 0.13
            m = (x0 + x1) / 2 * U
            v.co.x = m + (v.co.x - m) * (1 - k)
        scatola(f"cappello-{i}", (x0 - 0.004, x1 + 0.004), (-0.452, -0.243), (0.405, 0.480), coll, fe2, 0.012)
        lin = lamiera([(-0.262, 0.440), (-0.205, 0.440), (-0.180, 0.482), (0.094, 0.504)], 0.028)
        prisma(f"piastra-{i}", lin, 0, x0 + 0.004, x1 - 0.004, coll, fe2, 0.006)
        m = (x0 + x1) / 2
        vite_testa(f"vite-cappello-{i}", (m - 0.015, -0.354, 0.481), coll, vr, buio, 0.032, giro=35 + 50 * i)
        vite_testa(f"vite-piastra-{i}", (m + 0.002, 0.022, 0.514), coll, vi, buio, 0.032, giro=12 + 33 * i)
        buco(f"foro-{i}", (m + 0.030, -0.135, 0.5005), coll, buio, 0.021)
        buco(f"foro-piede-{i}", (m - 0.004, -0.512, 0.027), coll, buio, 0.021)
    # la cinghia di gomma: gira dietro la prima staffa, passa sotto le piastre, scende sul banco
    go = mat_piano("gomma", (0.140, 0.160, 0.185), 0.32, 0.0, 0.05, 260)
    nera = mat_piano("gomma-scura", (0.042, 0.048, 0.056), 0.40, 0.0, 0.05, 260)
    nastro("cappio", [(-0.245, 0.12, 0.20), (-0.255, 0.08, 0.38), (-0.230, 0.02, 0.470), (-0.15, -0.035, 0.470), (-0.04, -0.06, 0.440)],
           [(0, 0.14, 0.02), (0, 0.14, 0.03), (0.02, 0.13, 0.05), (0.0, 0.12, 0.05), (0, 0.11, 0.04)], 0.040, coll, nera)
    nastro("cinghia-a", [(-0.06, -0.060, 0.438), (0.06, -0.065, 0.434), (0.18, -0.075, 0.440), (0.30, -0.095, 0.445), (0.42, -0.11, 0.450)],
           [(0, 0.11, 0.045)] * 5, 0.030, coll, go, 0.0020)
    nastro("cinghia-b", [(0.50, -0.105, 0.440), (0.62, -0.085, 0.434), (0.75, -0.075, 0.452), (0.880, -0.070, 0.462), (0.985, -0.080, 0.415), (1.060, -0.090, 0.325), (1.110, -0.090, 0.245)],
           [(0, 0.12, 0.045), (0, 0.12, 0.045), (0, 0.125, 0.05), (0.02, 0.125, 0.05), (0.05, 0.115, 0.04), (0.06, 0.11, 0.03), (0.06, 0.095, 0.03)], 0.036, coll, go)
    nastro("coda", [(1.075, -0.090, 0.300), (1.125, -0.085, 0.205), (1.23, -0.065, 0.115), (1.42, -0.085, 0.052), (1.68, -0.150, 0.030), (2.1, -0.27, 0.030)],
           [(0.05, 0.075, 0.03), (0.05, 0.075, 0.03), (0.03, 0.08, 0.03), (0.02, 0.07, 0.045), (0.02, 0.055, 0.055), (0.02, 0.05, 0.055)], 0.014, coll,
           mat_piano("nastro-coda", (0.15, 0.155, 0.165), 0.30, 0.7, 0.12, 500))
    # il nastro: un giro stretto intorno alla cinghia, con le grinze, e il ciuffo che resta su
    na = mat_piano("nastro", (0.150, 0.165, 0.185), 0.44, 0.15, 0.10, 700)
    bpy.ops.mesh.primitive_cylinder_add(radius=1, depth=1, vertices=160, end_fill_type="NOTHING")
    o = bpy.context.active_object
    o.name = "nastro"
    M.link(o, coll)
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.subdivide_edges(b, edges=[e for e in b.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.5], cuts=60)
    for v in b.verts:
        a, t = math.atan2(v.co.y, v.co.x), v.co.z + 0.5
        grinza = 0.050 * math.sin(t * 34 + 2.0 * math.sin(a * 2) + 3 * t * t) + 0.035 * math.sin(a * 5 + t * 21)
        largo = 1 + grinza + 0.10 * math.cos(a * 2 + 1)
        cima = max(0.0, math.sin(a)) ** 6 * (0.55 + 0.35 * math.sin(t * 5.2))
        v.co = Vector((0.43 + (t - 0.5) * 0.20 + 0.02 * math.sin(a + t * 4), -0.098 + math.cos(a) * 0.110 * largo, 0.458 + math.sin(a) * 0.062 * largo + cima * 0.135)) * U
    b.to_mesh(o.data)
    b.free()
    s = o.modifiers.new("spessore", "SOLIDIFY")
    s.thickness = 0.004 * U
    o.data.materials.append(na)
    M.set_smooth(o)


def morsetto(coll):
    """La staffa di destra, con la barra che passa sotto la pietra, e i fili di rame che salgono dietro la teca."""
    fe, sc = mat_acciaio("barra", 0.38, 0.34, 0.12), mat_acciaio("barra-scura", 0.20, 0.45, 0.45)
    vi, buio = bpy.data.materials["viti"], bpy.data.materials["buio"]
    scatola("barra-sotto", (0.86, 1.40), (0.682, 0.815), (0.055, 0.10), coll, sc, 0.008)
    prisma("barra", [(1.38, 0.672), (1.955, 0.655), (1.985, 0.69), (1.978, 0.822), (1.38, 0.845)], 2, 0.045, 0.105, coll, fe, 0.008)
    prisma("piastra", [(1.345, 0.86), (1.560, 0.86), (1.565, 1.205), (1.530, 1.245), (1.370, 1.245), (1.350, 1.22)], 2, 0.030, 0.078, coll, fe, 0.010)
    scatola("morso-sotto", (1.352, 1.520), (0.640, 0.872), (0.02, 0.118), coll, sc, 0.008)
    scatola("morso", (1.355, 1.474), (0.640, 0.870), (0.112, 0.162), coll, fe, 0.010)
    for nome, dove, r in (("dado-a", (1.414, 0.828, 0.166), 0.032), ("dado-b", (1.424, 1.205, 0.085), 0.036)):
        for k, (rr, h) in enumerate(((1.0, 0.020), (0.80, 0.044))):
            bpy.ops.mesh.primitive_cylinder_add(radius=r * rr * U, depth=h * U, vertices=40, location=(Vector(dove) + Vector((0, 0, h / 2))) * U)
            o = bpy.context.active_object
            o.name = f"{nome}-{k}"
            M.link(o, coll)
            o.data.materials.append(vi)
            smussa(o, 0.005)
        buco(nome + "-brugola", (dove[0], dove[1], dove[2] + 0.0445), coll, buio, r * 0.42)
    for nome, dove in (("svasata-a", (1.442, 0.985, 0.0785)), ("svasata-b", (1.700, 0.745, 0.1055))):
        buco(nome, dove, coll, mat_acciaio(nome, 0.16, 0.42), 0.034)
        for k in (0, 90):
            q = scatola(f"{nome}-{k}", (-0.018, 0.018), (-0.0045, 0.0045), (0.0, 0.004), coll, buio, 0)
            q.rotation_euler.z = math.radians(k + 28)
            q.location = Vector((dove[0], dove[1], dove[2] + 0.001)) * U
    # la lama piatta che scende verso chi guarda
    prisma("lama", [(1.426, 0.655), (1.486, 0.69), (2.10, 0.135), (2.03, 0.070)], 2, 0.012, 0.030, coll, fe, 0.003)
    rame, blu = mat_piano("rame", (0.24, 0.115, 0.065), 0.36, 0.55, 0.10, 800), mat_piano("filo-blu", (0.085, 0.135, 0.19), 0.40)
    grigio = mat_piano("guaina", (0.085, 0.105, 0.13), 0.42)
    for i, s in enumerate((0.0, 0.026)):
        filo(f"rame-{i}", [(1.085 + s, 1.300, 0.40), (1.115 + s, 1.275, 0.30), (1.20 + s, 1.14, 0.22), (1.30 + s, 0.98, 0.20), (1.375 + s, 0.80, 0.215), (1.415 + s * 0.6, 0.70, 0.185),
                           (1.455 + s * 0.6, 0.655, 0.10), (1.62 + s, 0.600 + s, 0.035), (1.832 + s, 0.560 + s, 0.024), (2.084 + s, 0.585 + s, 0.022), (2.253 + s, 0.530 + s, 0.022), (2.40 + s, 0.43 + s, 0.022)],
             0.0095, coll, rame)
    filo("guaina", [(0.97, 1.25, 0.70), (1.03, 1.30, 0.665), (1.075, 1.315, 0.56), (1.095, 1.315, 0.46), (1.095, 1.30, 0.38)], 0.020, coll, grigio)
    filo("filo-blu", [(1.37, 0.72, 0.10), (1.303, 0.700, 0.082), (1.262, 0.560, 0.055), (1.268, 0.343, 0.040), (1.274, 0.170, 0.050)], 0.0085, coll, blu)


# --- il banco e gli attrezzi --------------------------------------------------------------------------------------------


def vite_intera(nome, testa, punta, coll, mat, buio, r=0.028):
    """Una vite da legno coricata: la testa, il gambo a cono e il filetto."""
    a, b = Vector(testa), Vector(punta)
    asse = (b - a).normalized()
    lun = (b - a).length
    q = asse.to_track_quat("Z", "Y")
    vs, fs, giri, nl = [], [], 24, 260
    for i in range(nl + 1):
        t = i / nl
        s = t * lun
        rr = r * (1 - 0.15 * t) if t < 0.86 else r * 0.85 * (1 - (t - 0.86) / 0.14) + 0.001
        if t < 0.06:
            rr = r * 2.1 * (1 - t / 0.06) + r * t / 0.06
        for k in range(giri):
            an = 2 * math.pi * k / giri
            f = ((t * 13 - k / giri) % 1.0) if t > 0.16 else 0.5
            dente = max(0.0, 1 - abs(f - 0.5) * 5) * r * 0.42 * (1 if t < 0.88 else max(0, (1 - t) / 0.12)) if t > 0.16 else 0
            vs.append((a + q @ Vector((math.cos(an) * (rr + dente), math.sin(an) * (rr + dente), s))) * U)
    for i in range(nl):
        for k in range(giri):
            fs.append((i * giri + k, i * giri + (k + 1) % giri, (i + 1) * giri + (k + 1) % giri, (i + 1) * giri + k))
    me = bpy.data.meshes.new(nome)
    me.from_pydata(vs, [], fs)
    oggetto(nome, me, coll, mat, True)
    vite_testa(nome + "-testa", a, coll, mat, buio, r * 2.1, -asse)


def banco(coll):
    buio = bpy.data.materials["buio"]
    piano = mat_acciaio("banco", 0.47, 0.40, 0.0, (0.90, 1.0, 1.13), graffi=0.85)
    scatola("banco", (-7, 7), (-6, 9), (-0.2, 0.0), coll, piano, 0)
    ruggine = mat_acciaio("ruggine", 0.26, 0.48, 0.86)
    # la chiave inglese, in basso a sinistra
    testa = [(-0.709, -1.213), (-0.642, -1.116), (-0.508, -1.059), (-0.400, -1.070), (-0.330, -1.125), (-0.290, -1.190), (-0.184, -1.200), (0.30, -1.085),
             (1.10, -0.86), (1.20, -1.03), (0.36, -1.262), (-0.06, -1.372), (-0.175, -1.365), (-0.260, -1.440), (-0.370, -1.505), (-0.506, -1.541), (-0.630, -1.505), (-0.676, -1.445),
             (-0.560, -1.395), (-0.470, -1.340), (-0.455, -1.270), (-0.520, -1.215), (-0.610, -1.215)]
    prisma("chiave", testa, 2, 0.004, 0.085, coll, ruggine, 0.018)
    prisma("chiave-incavo", [(-0.02, -1.235), (0.30, -1.145), (1.05, -0.935), (1.08, -0.985), (0.33, -1.200), (0.0, -1.292)], 2, 0.080, 0.0865, coll, mat_acciaio("incavo", 0.10, 0.6, 0.9), 0.0)
    vite_intera("vite-a", (-1.60, -0.775, 0.060), (-1.335, -0.965, 0.018), coll, ruggine, buio, 0.026)
    vite_intera("vite-b", (-1.150, -0.655, 0.066), (-1.335, -0.900, 0.018), coll, ruggine, buio, 0.030)
    vite_intera("vite-c", (2.262, 1.645, 0.058), (2.070, 1.675, 0.018), coll, mat_acciaio("vite-c", 0.30, 0.34), buio, 0.026)
    # la pinza, a destra: le due ganasce e la gobba dello snodo
    pz = mat_acciaio("pinza", 0.36, 0.46, 0.46)
    prisma("pinza-a", [(2.135, 1.168), (2.160, 1.120), (2.335, 1.130), (2.470, 1.130), (2.60, 1.14), (3.2, 1.10), (3.2, 1.26), (2.709, 1.275), (2.558, 1.250), (2.392, 1.215)], 2, 0.02, 0.150, coll, pz, 0.014)
    prisma("pinza-b", [(2.150, 1.095), (2.195, 0.975), (2.40, 0.965), (2.633, 0.965), (2.82, 0.84), (3.3, 0.60), (3.3, 0.86), (2.90, 1.04), (2.70, 1.15), (2.470, 1.112), (2.335, 1.108)], 2, 0.02, 0.150, coll, pz, 0.014)
    for i in range(8):
        x = 2.165 + i * 0.021
        prisma(f"dente-{i}", [(x, 1.092), (x + 0.018, 1.092), (x + 0.009, 1.122)], 2, 0.03, 0.146, coll, pz, 0.002)
    # il fondo, fuori fuoco: due cassette, una lastra, il bordo del banco
    blu, gri = mat_piano("cassetta-blu", (0.030, 0.062, 0.098), 0.50, 0.0, 0.1, 90), mat_piano("cassetta-grigia", (0.10, 0.125, 0.14), 0.52, 0.0, 0.1, 90)
    scatola("cassetta-a", (-3.5, -2.0), (-0.33, 0.62), (0.03, 0.46), coll, blu, 0.05)
    scatola("cassetta-a-piede", (-3.45, -2.05), (-0.30, 0.58), (0.0, 0.06), coll, buio, 0.02)
    scatola("cassetta-b", (-2.4, -1.17), (1.08, 2.6), (0.03, 0.75), coll, gri, 0.05)
    scatola("cassetta-b-piede", (-2.35, -1.2), (1.1, 2.55), (0.0, 0.07), coll, buio, 0.02)
    prisma("lastra", [(1.257, 2.063), (1.293, 2.640), (1.95, 2.68), (4.0, 2.75), (4.0, 1.75), (2.316, 2.022), (2.05, 2.10), (1.988, 2.40), (1.80, 2.43), (1.76, 2.14)], 2, 0.0, 0.030, coll,
           mat_acciaio("lastra", 0.22, 0.46, 0.06, (0.80, 1.0, 1.30)), 0.012)
    prisma("bordo", [(-0.6, 2.62), (1.228, 2.70), (4.5, 2.80), (4.5, 3.05), (1.2, 2.92), (-0.6, 2.84)], 2, 0.0, 0.06, coll, mat_piano("bordo", (0.028, 0.034, 0.042), 0.6), 0.02)
    scatola("parete", (-7, 9), (4.2, 4.4), (0, 8), coll, mat_piano("parete", (0.07, 0.08, 0.09), 0.6), 0)


# --- luce, macchina, resa -------------------------------------------------------------------------------------------------


def luce(nome, dove, verso, colore, energia, lato, alto=None):
    d = bpy.data.lights.new(nome, "AREA")
    d.shape = "RECTANGLE"
    d.size, d.size_y, d.energy, d.color = lato * U, (alto or lato) * U, energia, colore
    o = bpy.data.objects.new(nome, d)
    o.location = Vector(dove) * U
    o.rotation_euler = ((Vector(verso) - Vector(dove))).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def illumina(sc, quale):
    w = bpy.data.worlds.new("banco")
    w.use_nodes = True
    sc.world = w
    f = w.node_tree.nodes["Background"]
    if quale == "giorno":
        f.inputs[0].default_value = (0.25, 0.30, 0.36, 1)
        f.inputs[1].default_value = 0.9
        luce("soffitto", (-2.5, 4.5, 9.0), (0.2, 0.4, 0), (0.84, 0.93, 1.0), 6.2, 6.5, 3.5)
        luce("davanti", (-4.5, -5.5, 6.0), (0, -0.4, 0), (0.84, 0.93, 1.0), 2.2, 3.0, 5.0)
        luce("destra", (7.0, 3.5, 5.0), (0.8, 0.6, 0.2), (0.88, 0.95, 1.0), 3.0, 3.0)
    else:
        f.inputs[0].default_value = (0.12, 0.18, 0.28, 1)
        f.inputs[1].default_value = 0.14
        luce("soffitto", (-2.5, 4.5, 9.0), (0.2, 0.4, 0), (0.55, 0.74, 1.0), 1.70, 6.5, 3.5)
        luce("destra", (7.0, 3.5, 3.0), (0.8, 0.6, 0.2), (0.86, 0.88, 0.92), 0.75, 2.0)
    # la luce che esce dal campo: sull'orlo di pietra, sulle piastre, sul banco (di giorno si perde nell'altra)
    k = 0.2 if quale == "giorno" else 1.0
    for i, (dove, quanta) in enumerate((((0.45, 0.55, 0.98), 0.060), ((-0.42, 0.45, 0.42), 0.050), ((1.22, 0.45, 0.72), 0.020))):
        for nome, colore, forza in (("campo", (0.42, 0.95, 0.88), k), ("battito", (0.08, 1.0, 0.32), 1.1)):
            d = bpy.data.lights.new(f"{nome}-luce-{i}", "POINT")
            d.color, d.energy, d.shadow_soft_size = colore, quanta * forza, 0.22 * U
            o = bpy.data.objects.new(d.name, d)
            o.location = Vector(dove) * U
            o.visible_camera = o.visible_transmission = o.visible_glossy = False
            sc.collection.objects.link(o)


def macchina(sc, misura):
    d = bpy.data.cameras.new("macchina")
    d.sensor_width, d.lens, d.clip_start = 36.0, F / RW * 36.0, 0.01
    d.dof.use_dof, d.dof.aperture_fstop, d.dof.aperture_blades = True, 4.0, 9
    o = bpy.data.objects.new(d.name, d)
    o.location = Vector(DOVE) * U
    o.rotation_euler = GIRO
    sc.collection.objects.link(o)
    avanti = o.rotation_euler.to_matrix() @ Vector((0, 0, -1))
    d.dof.focus_distance = (Vector((0.45, 0.22, 0.48)) * U - o.location).dot(avanti)
    sc.camera = o
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = *misura, 100
    return o


def allestisci(misura, campioni, passo, quale):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene
    print("[teca] scheda:", M.attiva_gpu(sc), flush=True)
    coll = bpy.data.collections.new("teca")
    sc.collection.children.link(coll)
    guscio_e_campo(coll, passo)
    s = seme(coll)
    ferramenta(coll)
    morsetto(coll)
    attrezzi = bpy.data.collections.new("banco")
    sc.collection.children.link(attrezzi)
    banco(attrezzi)
    illumina(sc, quale)
    macchina(sc, misura)
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.seed = campioni, True, 1972
    sc.cycles.max_bounces, sc.cycles.transmission_bounces, sc.cycles.caustics_refractive = 14, 12, True
    sc.cycles.sample_clamp_indirect = 4.0
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.image_settings.file_format = "PNG"
    return sc, s


def accendi(s, quanto, campo=1.0, chiara=None):
    """Il battito verde (`quanto`, da 0 a 1) e la forza dell'azzurro (`campo`: 1 di giorno, meno di notte)."""
    n = s["seme"].data.materials[0].node_tree.nodes
    n["Seme_Emission_Gain"].inputs[1].default_value = 1.05 * quanto
    n["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.40 * quanto
    f = bpy.data.materials["fondo"].node_tree.nodes
    f["Campo"].outputs[0].default_value, f["Battito"].outputs[0].default_value = campo, 0.30 * quanto
    for i in range(3):
        bpy.data.objects[f"battito-luce-{i}"].hide_render = not quanto
    if chiara is not None:
        s["chiara"].data.energy = chiara


def main():
    arg = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    prova = "--prova" in arg
    quale = arg[arg.index("--luce") + 1] if "--luce" in arg else "giorno"
    campioni = int(arg[arg.index("--campioni") + 1]) if "--campioni" in arg else (64 if prova else 320)
    # di giorno è la copia dell'immagine, da confrontare; di notte è la scena, spenta e accesa
    grande = (RW, RH) if quale == "giorno" else (2400, 1004)
    sc, s = allestisci((1584, 672) if prova else grande, campioni, 0.0075 if prova else 0.005, quale)
    TMP.mkdir(parents=True, exist_ok=True)
    for nome, batte in (("", 0.0),) if quale == "giorno" else (("-spenta", 0.0), ("-accesa", 1.0)):
        accendi(s, batte, *((1.0, 0.34) if quale == "giorno" else (0.20, 0.06)))
        f = TMP / f"teca-{quale}{nome}{'-prova' if prova else ''}.png"
        sc.render.filepath = str(f)
        bpy.ops.render.render(write_still=True)
        if quale == "notte" and not prova:
            M.converti_webp(f, QUI.parents[1] / "app/public/finali/doppio-fondo" / f"teca{nome}.webp", 90)
        print("[teca] reso", f, flush=True)


if __name__ == "__main__":
    main()
