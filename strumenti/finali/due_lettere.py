"""Le immagini di «Due lettere» (progettazione/43-le-scene-dei-finali.md, §27).

    blender --background --factory-startup --python strumenti/finali/due_lettere.py -- <che cosa …> [--prova] [--campioni N] [--da N] [--a N] [--scafo]

  film       la taglierina che incide la W e poi la E nella parete nera (`FOTOGRAMMI`); il solco si scava fotogramma per
             fotogramma, resta rosso e si raffredda
  fredda     l'ultima immagine del film, con le lettere spente: la scena ci arriva in dissolvenza
  lettere    le due lettere da vicino, di fronte: con un filo di luce fredda, con il faro di qualcuno, e da sole nel nero
  --scafo    sullo scafo invece che sulla parete: liscio, senza venature
Escono in `app/public/finali/due-lettere/`; con `--prova` piccole, in `strumenti/finali/uscita/due-lettere/`.

La parete è il materiale della nave: nero, cresciuto, con una trama fine d'osso o di madreperla (corridoio.fav). Vale per le
pareti e per lo scafo: da così vicino sono la stessa cosa. Sta nel piano xy, la z verso chi guarda. In metri.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import mano_plancia3d as M  # noqa: E402
import taglierina as T  # noqa: E402

TMP = QUI / "uscita" / "due-lettere"
A = QUI.parents[1] / "app" / "public" / "finali" / "due-lettere"
ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PROVA = "--prova" in ARG
DOVE = "-scafo" if "--scafo" in ARG else ""


def opzione(nome, senza):
    return int(ARG[ARG.index(nome) + 1]) if nome in ARG else senza


# --- le due lettere: i tratti che la mano fa, in millimetri, dal centro della scritta -----------------------------------------
#: ogni tratto è una spezzata; fra un tratto e l'altro il getto si spegne e la mano si sposta
W_ = [[(-61, 27.5), (-47.5, -26), (-33.5, 11), (-20.5, -27.5), (-5.5, 28.5)]]
E_ = [[(56.5, 27), (25.5, 25.5), (23.5, -26.5), (57.5, -28.5)], [(24.5, 1.0), (49, -0.5)]]
#: i tempi, in fotogrammi a 24 al secondo: la W, il passaggio alla E, e poi la mano che se ne va
F_ENTRA, F_W, F_PASSA, F_E, F_ESCE = 60, 168, 30, 132, 34
FOTOGRAMMI = F_ENTRA + F_W + F_PASSA + F_E + F_ESCE
#: il solco, in metri
LARGO, FONDO = 0.00155, 0.0020


def mossa(tratto, seme):
    """Un tratto come lo fa una mano che trema un poco: gli angoli stondati, la linea che ondeggia. In metri, a passi uguali."""
    P = [np.array(p, dtype=float) for p in tratto]
    fuori = []
    for i in range(len(P) - 1):
        L = np.linalg.norm(P[i + 1] - P[i])
        fuori += [P[i] + (P[i + 1] - P[i]) * t for t in np.linspace(0, 1, max(2, int(L / 0.25)), endpoint=i == len(P) - 2)]
    X = np.array(fuori)
    k = np.hanning(15)
    k /= k.sum()
    Y = np.stack([np.convolve(np.pad(X[:, c], 7, mode="edge"), k, "valid") for c in (0, 1)], axis=1)
    Y[0], Y[-1] = X[0], X[-1]
    c = np.random.default_rng(seme)
    s = np.arange(len(Y)) * 0.25
    for a, lam in ((0.46, 19.0), (0.17, 7.1), (0.035, 2.6)):
        for j in (0, 1):
            Y[:, j] += a * np.sin(math.tau * s / (lam * (0.9 + 0.2 * c.random())) + math.tau * c.random())
    return Y / 1000.0


TRATTI = [mossa(t, 11 + i) for i, t in enumerate(W_ + E_)]


def partitura():
    """Per ogni fotogramma: dove sta la punta, se il getto è acceso, quanto è staccata dalla parete; e per ogni punto dei tratti
    il fotogramma in cui si incide."""
    lung = [len(t) for t in TRATTI]
    quando = [None] * 3
    # la W, un tratto solo; la E, due, con il salto in mezzo
    quando[0] = (F_ENTRA, F_ENTRA + F_W)
    e0 = F_ENTRA + F_W + F_PASSA
    salto = 16
    q = lung[1] / (lung[1] + lung[2])
    m = e0 + int((F_E - salto) * q)
    quando[1], quando[2] = (e0, m), (m + salto, e0 + F_E)
    inciso = []
    for (a, b), t in zip(quando, TRATTI):
        # la mano rallenta negli angoli: il tempo va con la curvatura
        d = np.diff(t, axis=0)
        ang = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
        cur = np.abs(np.gradient(ang))
        k = np.hanning(41)
        cur = np.convolve(np.pad(cur, 20, mode="edge"), k / k.sum(), "valid")
        costo = np.concatenate([[0], np.cumsum(1 + 22 * np.minimum(cur, 0.08) / 0.08 * 0.09)])
        inciso.append(a + (b - a) * costo / costo[-1])
    stati = []
    for f in range(FOTOGRAMMI):
        for i, (a, b) in enumerate(quando):
            if a <= f <= b:
                k = np.searchsorted(inciso[i], f).clip(0, len(TRATTI[i]) - 1)
                stati.append((TRATTI[i][k], True, 0.0))
                break
        else:
            # fra un tratto e l'altro
            dopo = next((i for i, (a, _) in enumerate(quando) if f < a), None)
            if dopo == 0:
                u = float(M.morbido(np.array(f / F_ENTRA)))
                stati.append((TRATTI[0][0] + (1 - u) * np.array((0.215, -0.075)), f >= F_ENTRA - 5, 0.022 * (1 - u)))
            elif dopo is None:
                u = float(M.morbido(np.array((f - quando[2][1]) / (F_ESCE * 1.25))))
                stati.append((TRATTI[2][-1] + u * np.array((0.15, -0.15)), False, 0.03 * min(1, u * 3)))
            else:
                a, b = quando[dopo - 1][1], quando[dopo][0]
                u = float(M.morbido(np.array((f - a) / (b - a))))
                p = TRATTI[dopo - 1][-1] * (1 - u) + TRATTI[dopo][0] * u
                stati.append((p, f >= b - 3, 0.010 * math.sin(math.pi * u)))
    return stati, inciso


class Parete:
    """La lastra: fitta dove si incide, larga intorno. Il solco si scava spostando i vertici."""
    PASSO = 0.00030
    MX, MY = 0.072, 0.040

    def __init__(self, sc, mat):
        nx, ny = int(2 * self.MX / self.PASSO) + 1, int(2 * self.MY / self.PASSO) + 1
        x, y = np.meshgrid(np.linspace(-self.MX, self.MX, nx), np.linspace(-self.MY, self.MY, ny))
        self.co = np.stack([x.ravel(), y.ravel(), np.zeros(nx * ny)], axis=1)
        i = np.arange(nx * ny).reshape(ny, nx)
        facce = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], axis=-1).reshape(-1, 4)
        me = bpy.data.meshes.new("Parete_Fitta")
        me.vertices.add(len(self.co))
        me.vertices.foreach_set("co", self.co.astype(np.float32).ravel())
        me.loops.add(facce.size)
        me.loops.foreach_set("vertex_index", facce.ravel().astype(np.int32))
        me.polygons.add(len(facce))
        me.polygons.foreach_set("loop_start", np.arange(0, facce.size, 4, dtype=np.int32))
        me.update(calc_edges=True)
        me.polygons.foreach_set("use_smooth", np.ones(len(facce), dtype=bool))
        me.materials.append(mat)
        for a in ("calore", "solco"):
            me.attributes.new(a, "FLOAT", "POINT")
        self.me = me
        self.ob = bpy.data.objects.new("Parete_Fitta", me)
        sc.collection.objects.link(self.ob)
        # intorno, quattro lastre a filo
        G = 1.6
        for n, (x0, x1, y0, y1) in enumerate(((-G, -self.MX, -G, G), (self.MX, G, -G, G), (-self.MX, self.MX, self.MY, G), (-self.MX, self.MX, -G, -self.MY))):
            m2 = bpy.data.meshes.new(f"Parete_{n}")
            m2.from_pydata([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], [], [(0, 1, 2, 3)])
            m2.materials.append(mat)
            sc.collection.objects.link(bpy.data.objects.new(m2.name, m2))
        # per ogni vertice: la distanza dal tratto più vicino, e quando ci passa la punta
        from mathutils.kdtree import KDTree
        _, inciso = partitura()
        self.dist = np.full((len(TRATTI), len(self.co)), 1.0)
        self.quando = np.full((len(TRATTI), len(self.co)), 1e9)
        for i, (P, Q) in enumerate(zip(TRATTI, inciso)):
            k = KDTree(len(P))
            for j, p in enumerate(P):
                k.insert((p[0], p[1], 0), j)
            k.balance()
            (x0, y0), (x1, y1) = P.min(axis=0) - 0.006, P.max(axis=0) + 0.006
            for j in np.nonzero((self.co[:, 0] > x0) & (self.co[:, 0] < x1) & (self.co[:, 1] > y0) & (self.co[:, 1] < y1))[0]:
                _, w, d = k.find((self.co[j, 0], self.co[j, 1], 0))
                if d < 0.006:
                    self.dist[i, j], self.quando[i, j] = d, Q[w]
        c = np.random.default_rng(5)
        # il bordo del solco non è mai uguale
        self.rumore = np.zeros(len(self.co))
        for lam, a in ((0.0090, 0.5), (0.0035, 0.32), (0.0013, 0.22)):
            f1, f2, f3 = c.random(3) * math.tau
            self.rumore += a * np.sin(self.co[:, 0] / lam * 2.1 + f1 + 1.7 * np.sin(self.co[:, 1] / lam + f2)) * np.cos(self.co[:, 1] / lam * 1.6 + f3)

    def scava(self, f):
        """Lo stato della parete al fotogramma `f` (None: tutto inciso, e freddo)."""
        eta = np.full(self.dist.shape, 1e6) if f is None else f - self.quando
        si = (eta >= 0) & (self.dist < 0.006)
        u = self.dist / (LARGO * (1 + 0.065 * self.rumore))
        apre = np.where(si, np.clip(eta / 3.0, 0, 1), 0.0)
        # il fondo, e il labbro di materia fusa ai lati (che un altro tratto, se ci passa, porta via)
        prof = (np.where(u < 1, 1 - np.minimum(u, 1) ** 2.6, 0.0) * apre).max(axis=0)
        labbro = (np.exp(-((u - 1.17) / 0.17) ** 2) * apre).max(axis=0) * (1 - np.clip(prof * 4, 0, 1))
        co = self.co.copy()
        co[:, 2] = -FONDO * (1 + 0.12 * self.rumore) * prof + 0.00026 * (1 + 0.8 * self.rumore) * labbro
        self.me.vertices.foreach_set("co", co.astype(np.float32).ravel())
        caldo = np.where(si, np.exp(-np.maximum(eta, 0) / 24.0 / 2.1) * np.clip(1.30 - 0.62 * u, 0, 1), 0.0).max(axis=0)
        self.me.attributes["calore"].data.foreach_set("value", caldo.astype(np.float32))
        self.me.attributes["solco"].data.foreach_set("value", (np.clip(1.5 - u, 0, 1) * apre).max(axis=0).astype(np.float32))
        self.me.update()


def mat_parete(vene_=True, scala=1.0, lume=0.0):
    """Nera, cresciuta: una trama fine come d'osso, lucida di madreperla appena; le venature, spente, sotto la superficie.
    Lo scafo non le ha: liscio, senza una linea (ingresso.fav). `scala`: più piccola, la trama più grande (le pareti viste da
    lontano); `lume`: la luce fredda che le pareti fanno da sé."""
    mat = bpy.data.materials.new("Mat_Nave_Nera")
    n, l = M.nodi(mat)
    b = n["Principled BSDF"]
    co = n.new("ShaderNodeNewGeometry").outputs["Position"]
    mp = T.nodo(n, "Mapping")
    mp.inputs["Scale"].default_value = (0.86 * scala, scala, scala)
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(24))
    l.new(co, mp.inputs["Vector"])
    largo = T.nodo(n, "TexNoise", Scale=9.0, Detail=2.0, Roughness=0.45)
    fibra = T.nodo(n, "TexNoise", Scale=1700.0, Detail=3.0, Roughness=0.5)
    pori = T.nodo(n, "TexVoronoi", Scale=620.0, Randomness=1.0)
    for x in (largo, fibra, pori):
        l.new(mp.outputs[0], x.inputs["Vector"])
    vene = n.new("ShaderNodeTexVoronoi")
    vene.feature = "DISTANCE_TO_EDGE"
    vene.inputs["Scale"].default_value = 15.0
    sp = n.new("ShaderNodeVectorMath")
    sp.operation = "MULTIPLY_ADD"
    l.new(largo.outputs["Color"], sp.inputs[0])
    sp.inputs[1].default_value = (0.085, 0.085, 0.0)
    l.new(mp.outputs[0], sp.inputs[2])
    l.new(sp.outputs[0], vene.inputs["Vector"])
    vr = T.nodo(n, "MapRange")
    vr.inputs["From Min"].default_value, vr.inputs["From Max"].default_value = 0.006, 0.026
    vr.inputs["To Min"].default_value, vr.inputs["To Max"].default_value = 1.0, 0.0
    if vene_:
        l.new(vene.outputs["Distance"], vr.inputs["Value"])
    else:
        vr.inputs["Value"].default_value = 1.0
    base = T.rampa(n, l, fibra.outputs["Fac"], (0.30, (0.0130, 0.0148, 0.0165)), (0.70, (0.0215, 0.0240, 0.0262)))
    mv = n.new("ShaderNodeMix")
    mv.data_type = "RGBA"
    l.new(vr.outputs[0], mv.inputs[0])
    l.new(base, mv.inputs[6])
    mv.inputs[7].default_value = (0.036, 0.054, 0.057, 1)
    # dentro il solco la materia è bruciata, e un poco lucida
    so = n.new("ShaderNodeAttribute")
    so.attribute_name = "solco"
    ms = n.new("ShaderNodeMix")
    ms.data_type = "RGBA"
    l.new(so.outputs["Fac"], ms.inputs[0])
    l.new(mv.outputs[2], ms.inputs[6])
    ms.inputs[7].default_value = (0.150, 0.140, 0.125, 1)
    l.new(ms.outputs[2], b.inputs["Base Color"])
    r = T.nodo(n, "MapRange")
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = 0.26, 0.52
    l.new(fibra.outputs["Fac"], r.inputs["Value"])
    l.new(r.outputs[0], b.inputs["Roughness"])
    b.inputs["Specular IOR Level"].default_value = 0.55
    b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value = 0.35, 0.16
    al = n.new("ShaderNodeMath")
    al.operation = "MULTIPLY_ADD"
    l.new(fibra.outputs["Fac"], al.inputs[0])
    al.inputs[1].default_value = 0.8
    l.new(pori.outputs["Distance"], al.inputs[2])
    b1 = T.nodo(n, "Bump", Strength=0.15, Distance=0.00014 / scala)
    l.new(al.outputs[0], b1.inputs["Height"])
    b2 = T.nodo(n, "Bump", Strength=0.50, Distance=0.016 / scala)
    l.new(largo.outputs["Fac"], b2.inputs["Height"])
    l.new(b1.outputs[0], b2.inputs["Normal"])
    b3 = T.nodo(n, "Bump", Strength=0.16, Distance=0.0006 / scala)
    l.new(vr.outputs[0], b3.inputs["Height"])
    l.new(b2.outputs[0], b3.inputs["Normal"])
    l.new(b3.outputs[0], b.inputs["Normal"])
    if lume:
        b.inputs["Emission Color"].default_value = (0.16, 0.46, 0.62, 1)
        li = n.new("ShaderNodeMath")
        li.operation = "MULTIPLY_ADD"
        l.new(vr.outputs[0], li.inputs[0])
        li.inputs[1].default_value, li.inputs[2].default_value = lume, lume * 0.06
        l.new(li.outputs[0], b.inputs["Emission Strength"])
        return mat
    # il calore: dal bianco al rosso cupo
    ca = n.new("ShaderNodeAttribute")
    ca.attribute_name = "calore"
    col = T.rampa(n, l, ca.outputs["Fac"], (0.0, (0.0, 0.0, 0.0)), (0.10, (0.10, 0.004, 0.0)), (0.35, (0.80, 0.060, 0.004)), (0.70, (1.0, 0.30, 0.05)), (1.0, (1.0, 0.72, 0.38)))
    l.new(col, b.inputs["Emission Color"])
    fo = n.new("ShaderNodeMath")
    fo.operation, fo.inputs[1].default_value = "POWER", 1.6
    l.new(ca.outputs["Fac"], fo.inputs[0])
    f2 = n.new("ShaderNodeMath")
    f2.operation, f2.inputs[1].default_value = "MULTIPLY_ADD", 14.0
    l.new(fo.outputs[0], f2.inputs[0])
    f2.inputs[2].default_value = 0.6
    l.new(f2.outputs[0], b.inputs["Emission Strength"])
    return mat


#: la camera del film: gli occhi di lui, seduto, girato verso la parete accanto alla spalla
OCCHIO, GUARDA = Vector((-0.020, -0.085, 0.440)), Vector((0.004, -0.0025, 0.0))
#: dove punta la taglierina (verso la parete, a sinistra e in su), e dov'è il pollice
VERSO, POLLICE = Vector((-0.80, 0.34, -0.50)), Vector((-0.10, 1.0, 0.35))


def allestisci(w, h, campioni, mano=True):
    sc = T.scena_vuota(w, h, campioni)
    p = Parete(sc, mat_parete("--scafo" not in ARG))
    sc.camera = T.camera(sc, OCCHIO, GUARDA, 50.0, 4.0, (0.0, 0.0, 0.0))
    # la lampada della tuta, al minimo: dall'alto, da sinistra, radente
    T.lampada(sc, (-0.34, 0.30, 0.26), (0, 0, 0), 0.85, 0.05, (0.86, 0.93, 1.0), "Tuta")
    # un filo di luce sul guanto, da dietro
    T.lampada(sc, (0.45, 0.30, 0.20), (0.10, -0.06, 0.12), 0.80, 0.20, (0.62, 0.80, 1.0), "Filo")
    g = T.mano_con_taglierina(sc) if mano else None
    return sc, p, g


def posa(p, g, stati, f):
    d, acceso, via = stati[f]
    c = np.random.default_rng(1000 + f)
    # la mano trema, poco e piano
    t = f / 24.0
    tr = Vector((0.00022 * math.sin(t * 9.1) + 0.00014 * math.sin(t * 15.3 + 1), 0.00020 * math.sin(t * 8.3 + 2) + 0.00014 * math.sin(t * 13.9), 0))
    verso = VERSO + Vector((0.016 * math.sin(t * 1.9), 0.013 * math.sin(t * 1.4 + 1), 0))
    T.punta_su(g, Vector((d[0], d[1], 0.0008 + via)) + tr, verso, POLLICE)
    g["getto"].hide_render = g["luce"].hide_render = not acceso
    g["luce"].data.energy = 0.42 * (1 + 0.05 * (c.random() - 0.5))
    p.scava(f)


def salva(png, nome, q=84):
    if not PROVA:
        (A / nome).parent.mkdir(parents=True, exist_ok=True)
        M.converti_webp(png, A / f"{nome}.webp", q)


def film():
    w, h = (960, 402) if PROVA else (1920, 804)
    sc, p, g = allestisci(w, h, opzione("--campioni", 24 if PROVA else 36))
    stati, _ = partitura()
    print("[due] fotogrammi", FOTOGRAMMI, "W", F_ENTRA, F_ENTRA + F_W, "E", F_ENTRA + F_W + F_PASSA, F_ENTRA + F_W + F_PASSA + F_E, flush=True)
    quali = range(opzione("--da", 0), opzione("--a", FOTOGRAMMI - 1) + 1, opzione("--ogni", 1))
    for f in quali:
        posa(p, g, stati, f)
        png = TMP / (f"film-{f:03d}.png" if PROVA else f"_film{DOVE}.png")
        sc.render.filepath = str(png)
        bpy.ops.render.render(write_still=True)
        salva(png, f"film{DOVE}/{f:03d}", 82)
        if f % 24 == 0:
            print("[due] fotogramma", f, flush=True)


def fredda():
    """L'ultima immagine del film, quando le lettere non sono più calde e la mano non c'è."""
    w, h = (960, 402) if PROVA else (1920, 804)
    sc, p, _ = allestisci(w, h, opzione("--campioni", 48 if PROVA else 160), mano=False)
    p.scava(None)
    png = TMP / f"fredda{DOVE}.png"
    sc.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    salva(png, f"fredda{DOVE}", 88)


#: quanto è larga, in metri, la parete nelle immagini delle lettere da vicino (la scritta è larga dodici centimetri)
CAMPO = 0.300


def lettere():
    """Le due lettere fredde, di fronte: con un filo di luce della nave, con il faro di qualcuno che si china; e da sole."""
    w, h = (1280, 536) if PROVA else (3840, 1608)
    sc = T.scena_vuota(w, h, opzione("--campioni", 48 if PROVA else 160))
    sc.render.use_persistent_data = False
    p = Parete(sc, mat_parete("--scafo" not in ARG))
    p.scava(None)
    centro = Vector((-0.0020, 0.0003, 0.0))
    sc.camera = T.camera(sc, centro + Vector((0, 0, CAMPO * 50.0 / 36.0)), centro, 50.0, None, (0, 0, 0))
    luci = {
        "nave": [((-0.42, 0.40, 0.30), 2.5, 0.06, (0.66, 0.84, 1.0)), ((0.10, 0.60, 0.70), 0.30, 0.30, (0.66, 0.84, 1.0))],
        "faro": [((-0.75, 0.80, 0.42), 15.0, 0.10, (1.0, 0.80, 0.56)), ((-0.10, 0.60, 0.90), 0.5, 0.30, (1.0, 0.74, 0.48))],
    }
    for nome, quali in luci.items():
        ll = [T.lampada(sc, d, (0, 0, 0), watt, lato, col) for d, watt, lato, col in quali]
        png = TMP / f"lettere-{nome}{DOVE}.png"
        sc.render.filepath = str(png)
        bpy.ops.render.render(write_still=True)
        salva(png, f"lettere-{nome}{DOVE}", 86)
        for o in ll:
            bpy.data.objects.remove(o, do_unlink=True)
    if DOVE:
        return
    # le lettere da sole: il solco e basta, con la luce che ci entra dritta
    m = bpy.data.materials.new("Solo_Solco")
    n, l = M.nodi(m)
    b = n["Principled BSDF"]
    b.inputs["Specular IOR Level"].default_value = 0.0
    at = n.new("ShaderNodeAttribute")
    at.attribute_name = "solco"
    col = T.rampa(n, l, at.outputs["Fac"], (0.42, (0.0, 0.0, 0.0)), (0.72, (0.42, 0.42, 0.42)))
    l.new(col, b.inputs["Base Color"])
    gr = T.nodo(n, "TexNoise", Scale=1400.0, Detail=4.0, Roughness=0.6)
    l.new(n.new("ShaderNodeNewGeometry").outputs["Position"], gr.inputs["Vector"])
    bu = T.nodo(n, "Bump", Strength=0.5, Distance=0.00025)
    l.new(gr.outputs["Fac"], bu.inputs["Height"])
    l.new(bu.outputs[0], b.inputs["Normal"])
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.data.materials.clear()
            o.data.materials.append(m)
    T.lampada(sc, (-0.30, 0.50, 0.95), (0, 0, 0), 6.0, 0.25, (0.92, 0.95, 1.0))
    png = TMP / "lettere-sole.png"
    sc.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    salva(png, "lettere-sole", 88)


def main():
    TMP.mkdir(parents=True, exist_ok=True)
    if "film" in ARG:
        film()
    if "fredda" in ARG:
        fredda()
    if "lettere" in ARG:
        lettere()


if __name__ == "__main__":
    main()
