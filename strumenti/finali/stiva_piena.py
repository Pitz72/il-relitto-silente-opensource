"""Le immagini di «La stiva piena» (progettazione/43-le-scene-dei-finali.md, §25).

    blender --background --python strumenti/finali/stiva_piena.py -- [vuota] [arnese] [piena] [--prova] [--campioni 192]

Apre la stiva dell'autore (`Downloads/TEST 3D/stiva_nave.blend`) e non la risalva. Nel testo la stiva è vuota da sei
settimane e il carico di questo finale è uno solo, il risuonatore: quindi prima è vuota, e nell'ultima notte le casse
che lui gli ha messo intorno per nasconderlo sono vuote: contenitori a tenuta, e la luce esce fra l'uno e l'altro.
  vuota   la stiva con la luce di servizio: il risuonatore da solo in mezzo, sulla cassa rovesciata
  arnese  il risuonatore da vicino, con le sue vene
  piena   la stessa inquadratura di `vuota`, di notte, con la catasta di casse
Ogni immagine è fatta di più rese che la scena somma: la luce della nave, e quella delle vene (in `arnese` in tre gruppi:
una, alcune, tutte). Escono in `app/public/finali/stiva-piena/`; con `--prova` piccole, in `strumenti/finali/uscita/stiva-piena/`.
"""
import math
import random
import subprocess
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, kdtree, noise

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import mano_plancia3d as M  # noqa: E402

SRC = Path.home() / "Downloads" / "TEST 3D" / "stiva_nave.blend"
TMP = QUI / "uscita" / "stiva-piena"
A = QUI.parents[1] / "app" / "public" / "finali" / "stiva-piena"

ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PROVA = "--prova" in ARG
CAMPIONI = int(ARG[ARG.index("--campioni") + 1]) if "--campioni" in ARG else (48 if PROVA else 256)
W, H = (1200, 502) if PROVA else (2400, 1004)

#: il colore delle voci: azzurrino, come la luce in fondo alla gola del relitto (il verde è del seme)
CIANO = (0.16, 0.78, 1.0)
#: dove sta il risuonatore, e quanto è alta la cassa rovesciata che lo regge
POSTO = Vector((-0.10, 6.10, 0.0))
BASE = 0.40


# --- le luci ------------------------------------------------------------------------------------------------------
def luci_della_nave(notte):
    """La luce di servizio: resta la lampada gialla sul braccio; i pannelli del soffitto sono quasi spenti, di notte spenti."""
    for o in bpy.data.objects:
        if o.type != "LIGHT" or o.get("mia"):
            continue
        e = o.get("di_prima")
        if e is None:
            o["di_prima"] = e = o.data.energy
        if o.name.startswith("Luce_Lampada"):
            o.data.energy = e * (0.24 if notte else 0.45)
        elif o.name.startswith("Luce_PrimoPiano") or o.name.startswith("Luce_Display"):
            o.data.energy = 0.0
        else:
            o.data.energy = e * (0.055 if notte else 0.20)
    for nome, quanta in (("Mat_LED_Soffitto_Freddo", 0.0), ("Mat_Lampadina_Calda", 0.3 if notte else 0.7), ("Mat_Transpallet_Display_Ambra", 0.0)):
        emette(bpy.data.materials.get(nome), quanta)


def emette(m, quanta):
    if not m or not m.use_nodes:
        return
    for n in m.node_tree.nodes:
        for nome in ("Emission Strength", "Strength"):
            if nome in n.inputs and n.type in ("BSDF_PRINCIPLED", "EMISSION"):
                k = f"prima_{n.name}"
                if k not in m:
                    m[k] = n.inputs[nome].default_value
                n.inputs[nome].default_value = m[k] * quanta


def spegni_la_nave():
    for o in bpy.data.objects:
        if o.type == "LIGHT" and not o.get("mia"):
            o.data.energy = 0.0
    for m in bpy.data.materials:
        if not m.get("mia"):
            emette(m, 0.0)


# --- il risuonatore ------------------------------------------------------------------------------------------------
# «Non somiglia a niente che io conosca, eppure è un attrezzo: ha un davanti, un dietro, un punto dove la mano lo
# prenderebbe.» Sta nel palmo, è cresciuto insieme alla parete (tre tagli netti, sotto): una conchiglia lunga, gobba,
# con la bocca larga davanti e un manico curvo dietro.
SPINA = [  # (x, z, larghezza, altezza) dal manico alla bocca
    (-0.205, 0.030, 0.012, 0.011), (-0.185, 0.026, 0.017, 0.015), (-0.155, 0.030, 0.019, 0.017), (-0.120, 0.044, 0.023, 0.021),
    (-0.080, 0.062, 0.036, 0.034), (-0.035, 0.076, 0.053, 0.052), (0.015, 0.080, 0.062, 0.062), (0.060, 0.076, 0.060, 0.058),
    (0.098, 0.072, 0.055, 0.052), (0.128, 0.072, 0.060, 0.058), (0.146, 0.073, 0.070, 0.069), (0.152, 0.074, 0.073, 0.072),
    # l'orlo si rovescia, e la bocca torna dentro
    (0.149, 0.074, 0.067, 0.066), (0.128, 0.073, 0.050, 0.048), (0.090, 0.073, 0.036, 0.034), (0.040, 0.074, 0.020, 0.019), (0.000, 0.074, 0.004, 0.004),
]


def punto_spina(u):
    """Catmull-Rom lungo la spina (u in 0–1)."""
    x = max(0.0, min(1.0, u)) * (len(SPINA) - 1)
    i = min(len(SPINA) - 2, int(x))
    t = x - i
    p = [SPINA[max(0, min(len(SPINA) - 1, i + k))] for k in (-1, 0, 1, 2)]
    return tuple(0.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t ** 3) for j in range(4))


#: i tre tagli di William, sul fianco che era saldato alla parete: tre piani (la normale, la distanza)
TAGLI = [((-0.34, 0.76, -0.55), 0.036), ((0.02, 0.82, -0.57), 0.021), ((0.36, 0.76, -0.55), 0.031)]


def superficie(u, v):
    """Il punto della pelle, e se lì c'è un taglio."""
    x, z, a, b = punto_spina(u)
    f = math.tau * v
    # la gobba è di sopra, e un fianco è più pieno dell'altro
    largo = a * (1.0 + 0.10 * math.sin(f) + 0.05 * math.cos(2 * f + 5 * u))
    alto = b * (1.0 + (0.16 if math.sin(f) > 0 else -0.10) * abs(math.sin(f)))
    # l'orlo della bocca non è un cerchio: è cresciuto
    orlo = max(0.0, 1 - abs(u - 0.69) / 0.17)
    orlo = orlo * orlo * (3 - 2 * orlo)
    k = 1 + orlo * (0.07 * math.sin(3 * f + 1.1) + 0.045 * math.sin(5 * f + 0.4) + 0.03 * math.sin(9 * f))
    q = Vector((x + orlo * (0.013 * math.sin(2 * f + 0.7) + 0.006 * math.sin(5 * f + 2)), largo * k * math.cos(f), z + alto * k * math.sin(f)))
    n = noise.noise(q * 26.0) * 0.0046 + noise.noise(q * 70.0) * 0.0014
    q += Vector((0.0, math.cos(f), math.sin(f))) * (n if u < 0.72 else n * 0.5) * min(1.0, a / 0.03)
    tagliato = 0.0
    if 0.21 < u < 0.53:
        for nn, d in TAGLI:
            nv = Vector(nn).normalized()
            oltre = q.dot(nv) - d
            if oltre > 0:
                q -= nv * oltre
                tagliato = min(1.0, tagliato + oltre / 0.0012)
    return q, tagliato


def materiale(nome, colore, ruvido, grana=0.0):
    m = bpy.data.materials.new(nome)
    m["mia"] = True
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*colore, 1)
    b.inputs["Roughness"].default_value = ruvido
    if grana:
        t = nt.nodes.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value, t.inputs["Detail"].default_value = 140.0, 8.0
        g = nt.nodes.new("ShaderNodeBump")
        g.inputs["Strength"].default_value, g.inputs["Distance"].default_value = grana, 0.002
        c = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(c.outputs["Object"], t.inputs["Vector"])
        nt.links.new(t.outputs["Fac"], g.inputs["Height"])
        nt.links.new(g.outputs["Normal"], b.inputs["Normal"])
    return m


def risuonatore(sc):
    radice = bpy.data.objects.new("Risuonatore", None)
    sc.collection.objects.link(radice)

    # le vene: partono dalla bocca e corrono verso il manico, si dividono, si assottigliano. Tre gruppi
    r = random.Random(1972)
    gruppi = [[], [], []]

    def vena(g, u, v, du, passi, spesso, rami):
        dv = r.choice((-1, 1)) * r.uniform(0.0004, 0.0016)
        for k in range(passi):
            q, taglio = superficie(u, v)
            if taglio:
                break
            gruppi[g].append((q, spesso * (1 - 0.75 * k / passi)))
            u += du * r.uniform(0.7, 1.3)
            dv = dv * 0.970 + r.uniform(-0.00040, 0.00040)
            v += dv
            if u < 0.04 or u > 0.70:
                break
            if rami and k > 20 and r.random() < 0.022:
                rami -= 1
                vena(min(2, g + (r.random() < 0.6)), u, v, du * r.uniform(0.8, 1.1), int((passi - k) * r.uniform(0.35, 0.8)), spesso * 0.7, 0)

    vena(0, 0.685, 0.175, -0.0019, 330, 1.0, 3)
    for v in (0.11, 0.30, 0.46):
        vena(1, 0.685, v, -0.0019, r.randint(200, 310), 0.9, 4)
    # nessuna sotto, dove ci sono i tagli
    for k in range(14):
        vena(2, 0.685, (k + r.uniform(0.1, 0.9)) / 14 * 0.60 + 0.09, -0.0019, r.randint(110, 300), r.uniform(0.5, 0.8), 5)

    # la pelle, fitta: ogni punto sa quanto è vicino a una vena (la luce è sotto la pelle: un filo, e un alone intorno)
    nu, nv = (620, 420) if PROVA else (1100, 800)
    punti = [superficie(i / (nu - 1), j / nv) for i in range(nu) for j in range(nv)]
    fs = [(i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j) for i in range(nu - 1) for j in range(nv)]
    fs += [tuple(reversed(range(nv))), tuple(range((nu - 1) * nv, nu * nv))]
    me = bpy.data.meshes.new("Risuonatore_Corpo")
    me.from_pydata([q for q, _ in punti], [], fs)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.attributes.new("taglio", "FLOAT", "POINT").data.foreach_set("value", [t for _, t in punti])
    esterno = int(0.70 * nu) * nv
    for g, pt in enumerate(gruppi):
        kd = kdtree.KDTree(len(pt))
        for i, (q, _) in enumerate(pt):
            kd.insert(q, i)
        kd.balance()
        val = [0.0] * len(punti)
        for i, (q, t) in enumerate(punti[:esterno]):
            _, k, d = kd.find(q)
            if d < 0.016:
                sp = pt[k][1]
                val[i] = sp * (1 - t) * (math.exp(-((d / (0.00035 + 0.00045 * sp)) ** 2)) + 0.07 * math.exp(-((d / 0.0050) ** 2)))
        me.attributes.new(f"vene_{g}", "FLOAT", "POINT").data.foreach_set("value", val)

    corpo = materiale("Mia_Cartilagine", (0.060, 0.066, 0.068), 0.42, grana=0.35)
    nt = corpo.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Subsurface Weight"].default_value = 0.15
    p.inputs["Subsurface Radius"].default_value = (0.004, 0.010, 0.014)
    p.inputs["Coat Weight"].default_value, p.inputs["Coat Roughness"].default_value = 0.25, 0.3
    p.inputs["Emission Color"].default_value = (*CIANO, 1)

    def nodo(tipo, **valori):
        n = nt.nodes.new(tipo)
        for k, v in valori.items():
            setattr(n, k, v)
        return n

    # la carne tagliata è più chiara; la pelle ha chiazze
    col = nodo("ShaderNodeMix", data_type="RGBA")
    chiazze, rampa = nodo("ShaderNodeTexNoise"), nodo("ShaderNodeValToRGB")
    chiazze.inputs["Scale"].default_value = 22.0
    rampa.color_ramp.elements[0].position, rampa.color_ramp.elements[0].color = 0.36, (0.030, 0.036, 0.040, 1)
    rampa.color_ramp.elements[1].position, rampa.color_ramp.elements[1].color = 0.68, (0.105, 0.108, 0.098, 1)
    at = nodo("ShaderNodeAttribute", attribute_name="taglio")
    nt.links.new(next(n for n in nt.nodes if n.type == "TEX_COORD").outputs["Object"], chiazze.inputs["Vector"])
    nt.links.new(chiazze.outputs["Fac"], rampa.inputs["Fac"])
    nt.links.new(at.outputs["Fac"], col.inputs["Factor"])
    nt.links.new(rampa.outputs["Color"], col.inputs["A"])
    col.inputs["B"].default_value = (0.30, 0.29, 0.24, 1)
    nt.links.new(col.outputs["Result"], p.inputs["Base Color"])
    somma, luci = None, []
    for g in range(3):
        a = nodo("ShaderNodeAttribute", attribute_name=f"vene_{g}")
        x = nodo("ShaderNodeMath", operation="MULTIPLY")
        nt.links.new(a.outputs["Fac"], x.inputs[0])
        x.inputs[1].default_value = 0.0
        if somma:
            piu = nodo("ShaderNodeMath", operation="ADD")
            nt.links.new(somma.outputs[0], piu.inputs[0])
            nt.links.new(x.outputs[0], piu.inputs[1])
            somma = piu
        else:
            somma = x
        # la luce che esce dalla bocca
        l = bpy.data.lights.new(f"Risuonatore_Bocca_{g}", "POINT")
        l.color, l.shadow_soft_size, l.energy = CIANO, 0.014, 0.0
        lo = bpy.data.objects.new(l.name, l)
        lo["mia"] = True
        lo.location, lo.parent = (0.075, 0.0, 0.073), radice
        sc.collection.objects.link(lo)
        luci.append((x, lo))
    nt.links.new(somma.outputs[0], p.inputs["Emission Strength"])
    me.materials.append(corpo)
    # posato: tocca il piano con l'orlo della bocca e con il manico, non sta per aria
    q = [(v.x, v.z) for v, _ in punti]
    for _ in range(4):
        bocca, manico = (min((z, x) for x, z in q if (x > 0.03) == davanti) for davanti in (True, False))
        g = math.atan2(bocca[0] - manico[0], bocca[1] - manico[1])
        q = [(x * math.cos(g) + z * math.sin(g), z * math.cos(g) - x * math.sin(g)) for x, z in q]
        radice["pende"] = radice.get("pende", 0.0) + g
    radice["giu"] = min(z for _, z in q)
    o = bpy.data.objects.new("Risuonatore_Corpo", me)
    o.parent = radice
    sc.collection.objects.link(o)
    return radice, luci


def vene(luci, quali, watt, quanto=2.1):
    for i, (x, lo) in enumerate(luci):
        x.inputs[1].default_value = quanto if i in quali else 0.0
        lo.data.energy = watt if i in quali else 0.0


# --- le casse --------------------------------------------------------------------------------------------------------
# Contenitori da carico a tenuta, come li vuole una stiva nello spazio (nota dell'autore, 8 dicembre 2026: quelle di legno
# non erano credibili): il guscio verniciato, gli angolari e le cornici di alluminio, la guarnizione nera dove il
# coperchio si chiude, le chiusure a farfalla, le maniglie, la valvola che pareggia la pressione. Le due cornici, sopra e
# sotto, sono larghe quanto tutta la cassa: una cassa si posa sulla cornice di quella di sotto, senza aria in mezzo.
def nodi(m):
    nt = m.node_tree
    return nt, next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")


def vissuto(nome, colore, sotto, ruvido=0.46, metallo=0.0, quanto=1.0):
    """Una vernice usata: gli spigoli consumati fino al metallo di sotto, i graffi, lo sporco a chiazze."""
    m = materiale(nome, colore, ruvido)
    del m["mia"]
    nt, p = nodi(m)

    def nodo(tipo, **valori):
        n = nt.nodes.new(tipo)
        for k, v in valori.items():
            setattr(n, k, v)
        return n

    def lega(da, a):
        nt.links.new(da, a)

    co, geo, smusso = nodo("ShaderNodeTexCoord"), nodo("ShaderNodeNewGeometry"), nodo("ShaderNodeBevel", samples=6)
    smusso.inputs["Radius"].default_value = 0.0075
    # lo spigolo: dove la normale smussata si stacca da quella vera
    punto = nodo("ShaderNodeVectorMath", operation="DOT_PRODUCT")
    lega(smusso.outputs[0], punto.inputs[0])
    lega(geo.outputs["Normal"], punto.inputs[1])
    largo, fitto, graffi = nodo("ShaderNodeTexNoise"), nodo("ShaderNodeTexNoise"), nodo("ShaderNodeTexNoise")
    for n, scala, det in ((largo, 3.2, 4.0), (fitto, 38.0, 8.0), (graffi, 9.0, 10.0)):
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scala, det
    ob = nodo("ShaderNodeObjectInfo")
    sposta = nodo("ShaderNodeVectorMath", operation="ADD")
    lega(co.outputs["Object"], sposta.inputs[0])
    lega(ob.outputs["Location"], sposta.inputs[1])
    lungo = nodo("ShaderNodeMapping")
    lungo.inputs["Scale"].default_value, lungo.inputs["Rotation"].default_value = (0.5, 0.5, 14.0), (0.35, 0.2, 0.0)
    for a_, b_ in ((sposta, largo), (sposta, fitto)):
        lega(a_.outputs[0], b_.inputs["Vector"])
    lega(sposta.outputs[0], lungo.inputs["Vector"])
    lega(lungo.outputs[0], graffi.inputs["Vector"])

    def soglia(uscita, da, a, verso=(0.0, 1.0)):
        r_ = nodo("ShaderNodeMapRange", clamp=True)
        for k, v in zip(("From Min", "From Max", "To Min", "To Max"), (da, a, *verso)):
            r_.inputs[k].default_value = v
        lega(uscita, r_.inputs["Value"])
        return r_.outputs[0]

    def conto(op, x, y):
        n = nodo("ShaderNodeMath", operation=op, use_clamp=True)
        for i, v in enumerate((x, y)):
            if isinstance(v, float):
                n.inputs[i].default_value = v
            else:
                lega(v, n.inputs[i])
        return n.outputs[0]

    spigolo = conto("MULTIPLY", soglia(punto.outputs["Value"], 0.985, 0.90), soglia(fitto.outputs["Fac"], 0.44, 0.56))
    riga = conto("MULTIPLY", soglia(graffi.outputs["Fac"], 0.685, 0.70), soglia(largo.outputs["Fac"], 0.48, 0.60))
    nudo = conto("MULTIPLY", conto("ADD", spigolo, conto("MULTIPLY", riga, 0.6)), float(quanto))
    sporco = nodo("ShaderNodeMix", data_type="RGBA")
    sporco.inputs["A"].default_value = (*(c * 0.42 for c in colore), 1)
    sporco.inputs["B"].default_value = (*colore, 1)
    lega(soglia(largo.outputs["Fac"], 0.30, 0.62), sporco.inputs["Factor"])
    fine = nodo("ShaderNodeMix", data_type="RGBA")
    lega(nudo, fine.inputs["Factor"])
    lega(sporco.outputs["Result"], fine.inputs["A"])
    fine.inputs["B"].default_value = (*sotto, 1)
    lega(fine.outputs["Result"], p.inputs["Base Color"])
    lega(soglia(fitto.outputs["Fac"], 0.3, 0.7, (ruvido - 0.10, ruvido + 0.16)), p.inputs["Roughness"])
    if metallo:
        p.inputs["Metallic"].default_value = metallo
    else:
        lega(nudo, p.inputs["Metallic"])
    g = nodo("ShaderNodeBump")
    g.inputs["Strength"].default_value, g.inputs["Distance"].default_value = 0.10, 0.002
    lega(fitto.outputs["Fac"], g.inputs["Height"])
    lega(g.outputs["Normal"], p.inputs["Normal"])
    return m


def materiali_delle_casse():
    allu = vissuto("Cassa_Alluminio", (0.33, 0.34, 0.35), (0.50, 0.50, 0.50), 0.42, metallo=0.85, quanto=0.5)
    gomma = vissuto("Cassa_Guarnizione", (0.012, 0.012, 0.013), (0.03, 0.03, 0.03), 0.72, quanto=0.0)
    ferro = vissuto("Cassa_Chiusure", (0.060, 0.062, 0.066), (0.40, 0.40, 0.40), 0.40, metallo=0.7)
    scritta = materiale("Cassa_Scritta", (0.52, 0.50, 0.44), 0.6)
    del scritta["mia"]
    metallo = (0.42, 0.42, 0.42)
    gusci = [vissuto(f"Cassa_Guscio_{i}", c, metallo) for i, c in enumerate(((0.130, 0.150, 0.148), (0.092, 0.108, 0.078), (0.300, 0.290, 0.262), (0.330, 0.150, 0.040)))]
    return gusci, allu, gomma, ferro, scritta


def scatola(bm, misure, centro, smusso, quale, passi=2):
    """Un pezzo della cassa: una scatola smussata, del materiale `quale`."""
    prima = set(bm.faces)
    v = bmesh.ops.create_cube(bm, size=1.0)["verts"]
    bmesh.ops.scale(bm, vec=misure, verts=v)
    bmesh.ops.translate(bm, vec=centro, verts=v)
    if smusso:
        bmesh.ops.bevel(bm, geom=list({e for x in v for e in x.link_edges}), offset=min(smusso, min(misure) * 0.45), segments=passi, profile=0.5, affect="EDGES")
    for f in set(bm.faces) - prima:
        f.material_index, f.smooth = quale, False


GUSCIO, ALLU, GOMMA, FERRO = 0, 1, 2, 3


def cassa(sc, nome, misure, dove, giro, mat, guscio, numero, aperta=False):
    """Una cassa ermetica. `aperta`: senza coperchio e capovolta, il fondo in su (la «cassa vuota rovesciata» del testo)."""
    w, d, h = misure
    gusci, allu, gomma, ferro, scritta = mat
    bm = bmesh.new()
    giunto = h if aperta else round(h * 0.66, 3)
    sp, orlo, rientro = 0.026, 0.024, 0.014
    parti = [(0.0, giunto)] if aperta else [(0.0, giunto), (giunto + 0.008, h)]
    for k, (da, a) in enumerate(parti):
        scatola(bm, (w - 2 * rientro, d - 2 * rientro, a - da - 0.004), (0, 0, (da + a) / 2), 0.010, GUSCIO, 3)
        # le cornici: quella della giunta e quella dell'appoggio, larghe quanto la cassa
        scatola(bm, (w, d, orlo if k == 0 else sp), (0, 0, da + (orlo if k == 0 else sp) / 2), 0.004, ALLU)
        scatola(bm, (w, d, sp if k == 0 else orlo), (0, 0, a - (sp if k == 0 else orlo) / 2), 0.004, ALLU)
        # gli angolari
        for i in (-1, 1):
            for j in (-1, 1):
                scatola(bm, (0.052, 0.052, a - da - 0.006), (i * (w / 2 - 0.0265), j * (d / 2 - 0.0265), (da + a) / 2), 0.005, ALLU)
        # su ogni faccia una lastra sola, stampata e liscia: le nervature verticali, da lontano, sembravano assi
        alto = a - da - 2 * sp - 0.034
        for s in (-1, 1):
            if alto > 0.04:
                scatola(bm, (w - 0.150, 0.016, alto), (0, s * (d / 2 - rientro), (da + a) / 2), 0.007, GUSCIO, 3)
                scatola(bm, (0.016, d - 0.150, alto), (s * (w / 2 - rientro), 0, (da + a) / 2), 0.007, GUSCIO, 3)
    if not aperta:
        scatola(bm, (w - 0.010, d - 0.010, 0.016), (0, 0, giunto + 0.004), 0.003, GOMMA)
        for s in (-1, 1):
            # le chiusure a farfalla, a cavallo della giunta
            for x in (-w * 0.30, w * 0.30):
                y = s * (d / 2)
                scatola(bm, (0.092, 0.010, 0.120), (x, y, giunto + 0.004), 0.004, FERRO)
                scatola(bm, (0.056, 0.020, 0.084), (x, y + s * 0.004, giunto + 0.004), 0.006, ALLU)
                scatola(bm, (0.050, 0.014, 0.016), (x, y + s * 0.017, giunto - 0.006), 0.005, FERRO)
            scatola(bm, (0.010, 0.092, 0.120), (s * (w / 2), 0, giunto + 0.004), 0.004, FERRO)
            scatola(bm, (0.020, 0.056, 0.084), (s * (w / 2 + 0.004), 0, giunto + 0.004), 0.006, ALLU)
    # le maniglie: una conca scura e la barra
    mz = giunto * 0.47
    for s in (-1, 1):
        scatola(bm, (0.205, 0.012, 0.104), (0, s * (d / 2 - 0.005), mz), 0.005, ALLU)
        scatola(bm, (0.180, 0.012, 0.080), (0, s * (d / 2 - 0.0035), mz), 0.004, GOMMA)
        scatola(bm, (0.150, 0.014, 0.020), (0, s * (d / 2 + 0.005), mz + 0.004), 0.006, FERRO, 3)
        scatola(bm, (0.012, 0.205, 0.104), (s * (w / 2 - 0.005), 0, mz), 0.005, ALLU)
        scatola(bm, (0.012, 0.180, 0.080), (s * (w / 2 - 0.0035), 0, mz), 0.004, GOMMA)
        scatola(bm, (0.014, 0.150, 0.020), (s * (w / 2 + 0.005), 0, mz + 0.004), 0.006, FERRO, 3)
    if not aperta:
        # la valvola che pareggia la pressione, sul coperchio
        prima = set(bm.faces)
        bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=0.021, radius2=0.018, depth=0.016,
                              matrix=Matrix.Translation((0.0, -d / 2 + 0.002, (giunto + h) / 2)) @ Matrix.Rotation(math.radians(90), 4, "X"))
        for f in set(bm.faces) - prima:
            f.material_index = FERRO
    if aperta:
        # il fondo in su: due pattini bassi, e il piano fra loro
        for s in (-1, 1):
            scatola(bm, (0.050, d - 0.05, 0.006), (s * (w / 2 - 0.075), 0, -0.001), 0.003, ALLU)
        bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, h)) @ Matrix.Rotation(math.pi, 4, "X"), verts=bm.verts)
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    for m in (gusci[guscio], allu, gomma, ferro):
        me.materials.append(m)
    o = bpy.data.objects.new(nome, me)
    o.location, o.rotation_euler = dove, Euler((0, 0, math.radians(giro)))
    sc.collection.objects.link(o)
    if not aperta:
        # il numero e la nave, con lo stampino, davanti e su un fianco
        for testo, corpo, x, z in ((f"{numero:02d}", 0.135, -w / 2 + 0.085, giunto * 0.30), ("TSC-1972", 0.046, w / 2 - 0.325, giunto * 0.26), ("TENUTA STAGNA", 0.026, w / 2 - 0.325, giunto * 0.26 - 0.036)):
            if w < 0.55:
                continue  # sulle piccole la maniglia prende il posto delle scritte
            c = bpy.data.curves.new(nome + "_Scritta", "FONT")
            c.body, c.size, c.extrude = testo, corpo, 0.0002
            c.font = carattere()
            c.materials.append(scritta)
            t = bpy.data.objects.new(c.name, c)
            t.location, t.rotation_euler, t.parent = (x, -d / 2 + 0.0055, z), Euler((math.pi / 2, 0, 0)), o
            sc.collection.objects.link(t)
    return o


def carattere():
    """Il carattere a stampino delle targhe della Santa Maria (Big Shoulders Stencil), che Blender vuole in TrueType e di un peso solo."""
    f = TMP / "stampino.ttf"
    if not f.exists():
        da = QUI.parents[1] / "app/node_modules/@fontsource-variable/big-shoulders-stencil/files/big-shoulders-stencil-latin-wght-normal.woff2"
        subprocess.run(["python", "-c", "import sys; from fontTools.ttLib import TTFont; from fontTools.varLib.instancer import instantiateVariableFont as di; "
                        "f = di(TTFont(sys.argv[1]), {'wght': 700}); f.flavor = None; f.save(sys.argv[2])", str(da), str(f)], check=True)
    return bpy.data.fonts.load(str(f), check_existing=True)


#: la catasta: (x, y, z di posa, larghezza, profondità, altezza, gradi, colore), rispetto al risuonatore. Lui sta nel vuoto
#: in mezzo. Le altezze sono di due misure (0,62 e 0,42): ogni cassa posa a filo su quelle di sotto (`appoggi` lo controlla).
#: Le casse non lasciano passare la luce: esce dalla fessura fra le due davanti, e da sopra
CATASTA = [
    # dietro
    (-1.00, 1.00, 0, 0.94, 0.70, 0.62, 1, 0), (0.00, 1.02, 0, 0.94, 0.70, 0.62, -1, 1), (1.00, 1.00, 0, 0.94, 0.70, 0.62, 1, 0),
    (-0.52, 1.01, 0.62, 0.94, 0.68, 0.62, -2, 2), (0.48, 1.02, 0.62, 0.94, 0.68, 0.62, 2, 0), (1.26, 1.00, 0.62, 0.56, 0.60, 0.42, -3, 1),
    (-0.06, 1.02, 1.24, 0.94, 0.64, 0.42, 3, 1),
    # ai lati
    (-1.06, 0.10, 0, 0.84, 0.86, 0.62, -1, 1), (1.06, 0.10, 0, 0.84, 0.86, 0.62, 1, 0),
    (-1.10, 0.14, 0.62, 0.74, 0.74, 0.62, 3, 0), (1.10, 0.10, 0.62, 0.74, 0.74, 0.62, -2, 2), (-1.10, 0.16, 1.24, 0.62, 0.56, 0.42, -5, 3),
    # davanti
    (-0.98, -0.80, 0, 0.94, 0.70, 0.62, 1, 0), (0.00, -0.81, 0, 0.94, 0.70, 0.62, -0.6, 1), (0.98, -0.80, 0, 0.94, 0.70, 0.62, 0.8, 2),
    (-0.60, -0.80, 0.62, 0.94, 0.66, 0.62, -2, 1), (0.52, -0.82, 0.62, 0.80, 0.66, 0.62, 1.5, 0), (1.21, -0.78, 0.62, 0.46, 0.50, 0.42, -4, 3),
    # e una per terra, non ancora al suo posto
    (-2.12, -1.15, 0, 0.80, 0.60, 0.42, 24, 2),
]


def appoggi():
    """Ogni cassa sta per terra, o a filo sulle casse di sotto, con il suo centro sopra quello che la regge."""
    for i, (x, y, z, *_r) in enumerate(CATASTA):
        if z == 0:
            continue
        sotto = [c for c in CATASTA if abs(c[2] + c[5] - z) < 1e-6 and abs(c[0] - x) < (c[3] + _r[0]) / 2 and abs(c[1] - y) < (c[4] + _r[1]) / 2]
        assert sotto, f"la cassa {i} è per aria"
        assert min(c[0] - c[3] / 2 for c in sotto) < x < max(c[0] + c[3] / 2 for c in sotto), f"la cassa {i} cade"


def catasta(sc, mat):
    appoggi()
    return [cassa(sc, f"Catasta_{i:02d}", (w, d, h), POSTO + Vector((x, y, z)), g, mat, c, (i * 7 + 4) % 38 + 1) for i, (x, y, z, w, d, h, g, c) in enumerate(CATASTA)]


def voci_intorno(sc, watt, alta=0.42, grande=0.05):
    """La luce di tutte le vene insieme, che arriva sul pavimento e sulle casse. Nella stiva vuota viene da più in alto: da
    bassa, l'ombra larga intorno alla cassa rovesciata la faceva sembrare sospesa."""
    l = bpy.data.lights.new("Voci_Intorno", "POINT")
    l.color, l.shadow_soft_size, l.energy = (0.15, 0.58, 1.0), grande, watt
    o = bpy.data.objects.new(l.name, l)
    o["mia"] = True
    o.location = POSTO + Vector((0.0, -0.05, BASE + alta))
    sc.collection.objects.link(o)
    return o


def polvere(sc):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=POSTO + Vector((0, -0.4, 1.4)))
    o = bpy.context.object
    o.scale = (7.0, 7.0, 2.8)
    m = bpy.data.materials.new("Mia_Polvere")
    m["mia"], m.use_nodes = True, True
    nt = m.node_tree
    nt.nodes.clear()
    v, u = nt.nodes.new("ShaderNodeVolumeScatter"), nt.nodes.new("ShaderNodeOutputMaterial")
    v.inputs["Density"].default_value, v.inputs["Anisotropy"].default_value = 0.035, 0.35
    nt.links.new(v.outputs[0], u.inputs["Volume"])
    o.data.materials.append(m)


def mostra(radici, si):
    for x in radici:
        for o in (x, *x.children_recursive):
            o.hide_render = not si


# --- le inquadrature ---------------------------------------------------------------------------------------------------
def camera(sc, nome, dove, guarda, mm, f=None, fuoco=None):
    d = bpy.data.cameras.new(nome)
    d.lens, d.sensor_width, d.clip_start, d.clip_end = mm, 36.0, 0.02, 60.0
    if f:
        d.dof.use_dof, d.dof.aperture_fstop, d.dof.aperture_blades = True, f, 9
        d.dof.focus_distance = (fuoco - dove).length
    o = bpy.data.objects.new(nome, d)
    o.location = dove
    o.rotation_euler = (guarda - dove).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
    return o


def rendi(sc, nome, q=88):
    f = TMP / f"{nome}.png"
    sc.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    if not PROVA:
        A.mkdir(parents=True, exist_ok=True)
        M.converti_webp(f, A / f"{nome}.webp", q)
    print("[stiva] reso", nome, flush=True)


def main():
    TMP.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(SRC))
    sc = bpy.context.scene
    print("[stiva] scheda:", M.attiva_gpu(sc), flush=True)
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    sc.cycles.samples = CAMPIONI
    sc.cycles.max_bounces = 6

    # la stiva è vuota: via le casse di legno, gli attrezzi in primo piano, gli scatoloni sugli scaffali
    via = ("Cassa_Legno", "SX_S1", "SX_S2", "SX_S3", "SX_S4", "DX_S1", "DX_S2", "DX_S3", "DX_S4", "Fondo_CassaMetallo")
    for o in list(bpy.data.objects):
        if o.name.startswith(via) or any(c.name.startswith("05_") for c in o.users_collection) or (o.parent and o.parent.name.startswith(via)):
            o.hide_render = True

    # e via i bancali, con le loro cinghie, e le travi accatastate in fondo: nello spazio il legno non c'è, e sotto la
    # lampada gialla anche l'acciaio delle costole sembrava legno (qui ha meno colore, e la luce è meno arancio)
    for nome in ("Mat_Stiva_Costole_Acciaio", "Mat_Stiva_Travi_Acciaio"):
        nt, b = nodi(bpy.data.materials[nome])
        da = b.inputs["Base Color"].links[0].from_socket
        grigio = nt.nodes.new("ShaderNodeHueSaturation")
        grigio.inputs["Saturation"].default_value, grigio.inputs["Value"].default_value = 0.0, 0.80
        nt.links.new(da, grigio.inputs["Color"])
        # verniciate del grigio azzurro della nave: il grigio da solo, sotto la lampada, torna bruno
        vernice = nt.nodes.new("ShaderNodeMix")
        vernice.data_type, vernice.blend_type = "RGBA", "MULTIPLY"
        vernice.inputs["Factor"].default_value, vernice.inputs["B"].default_value = 1.0, (0.50, 0.74, 1.0, 1)
        nt.links.new(grigio.outputs["Color"], vernice.inputs["A"])
        nt.links.new(vernice.outputs["Result"], b.inputs["Base Color"])
    for nome in ("Luce_Lampada_Braccio_Spill", "Luce_Lampada_Braccio_Spot"):
        bpy.data.objects[nome].data.color = (1.0, 0.78, 0.52)
    for o in bpy.data.objects:
        if o.name.startswith(("Pallet_", "Cinghia_Pallet", "Fibbia_", "Catasta_")) or any(sl.material and "Legno" in sl.material.name for sl in o.material_slots):
            o.hide_render = True
    mat = materiali_delle_casse()
    cassa(sc, "Cassa_Rovesciata", (0.66, 0.50, BASE), POSTO, -14, mat, 0, 0, aperta=True)
    arnese, luci = risuonatore(sc)
    # la bocca verso chi guarda, di tre quarti
    arnese.location = POSTO + Vector((0.0, -0.02, BASE - arnese["giu"] - 0.0008))
    arnese.rotation_euler = Euler((0, arnese["pende"], math.radians(-128)))
    print("[stiva] posato: pende di", round(math.degrees(arnese["pende"]), 2), "gradi, giù", round(arnese["giu"], 4), flush=True)
    casse = catasta(sc, mat)
    mostra(casse, False)

    occhio = POSTO + Vector((0.28, -4.55, 1.22))
    larga = camera(sc, "Camera_Stiva_Larga", occhio, POSTO + Vector((0.05, 0.0, 0.92)), 27.0)

    if "vuota" in ARG:
        sc.camera = larga
        luci_della_nave(False)
        vene(luci, (), 0)
        rendi(sc, "vuota")
        spegni_la_nave()
        vene(luci, (0, 1, 2), 0.35)
        alone = voci_intorno(sc, 24.0, 1.10, 0.30)
        rendi(sc, "vuota-voci")
        alone.hide_render = True
    if "arnese" in ARG:
        c = arnese.location + Vector((0, 0, 0.07))
        dove = c + Vector((0.16, -0.78, 0.22))
        sc.camera = camera(sc, "Camera_Arnese", dove, c + Vector((0.03, 0, 0.012)), 50.0, 4.0, c + Vector((0.02, -0.06, 0)))
        luci_della_nave(False)
        vene(luci, (), 0)
        rendi(sc, "arnese")
        spegni_la_nave()
        for i in range(3):
            vene(luci, (i,), (0.03, 0.06, 0.16)[i])
            rendi(sc, f"arnese-{i + 1}")
    if "piena" in ARG:
        mostra(casse, True)
        sc.camera = larga
        luci_della_nave(True)
        # un filo di luce dal corridoio, dietro chi guarda: le facce delle casse si devono leggere
        porta = bpy.data.lights.new("Luce_Dal_Corridoio", "AREA")
        porta.size, porta.energy, porta.color = 1.6, 34.0, (1.0, 0.78, 0.55)
        po = bpy.data.objects.new(porta.name, porta)
        po.location = occhio + Vector((-1.6, -0.5, 0.9))
        po.rotation_euler = (POSTO + Vector((0, 0, 0.8)) - po.location).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(po)
        vene(luci, (), 0)
        rendi(sc, "piena")
        spegni_la_nave()
        # dentro la catasta la luce delle vene riempie il vuoto; un velo di polvere la fa vedere dove esce
        vene(luci, (0, 1, 2), 1.2)
        voci_intorno(sc, 24.0)
        polvere(sc)
        rendi(sc, "piena-voci")


if __name__ == "__main__":
    main()
