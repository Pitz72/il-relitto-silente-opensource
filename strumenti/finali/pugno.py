"""Il pugno che si apre: la scena «Il pugno» del finale «Vivi» (progettazione/43-le-scene-dei-finali.md, §5).

Si lancia dentro Blender, senza finestra:

    blender --background --factory-startup --python strumenti/finali/pugno.py -- <che cosa> [--campioni N]

    --foglio            sei pose piccole, dal pugno chiuso alla mano aperta: per guardare il movimento
    --posa 0.4          una posa sola (0 chiuso, 1 aperto), a 1280 × 536
    --film [--da N --a N]   i fotogrammi dell'apertura, 1920 × 804, in uscita/pugno/NNNN.png
    --fermi             le tre immagini grandi: il pugno chiuso, la mano aperta con il seme spento e acceso

Il guanto, il seme, la luce e la macchina sono quelli dell'anteprima (`mano.py`, che questo script importa). Qui il
guanto riceve uno scheletro: ogni dito ha le sue tre nocche (le stesse con cui `mano.py` lo costruisce), e i punti
della pelle seguono le falanghe a cui stanno vicini. La posa di partenza è la mano appena aperta dell'anteprima;
il pugno si ottiene piegando le nocche, e l'animazione va dal pugno alla mano. Le grinze, lo sporco e la trama
stanno attaccati alla pelle (le coordinate a riposo), non allo spazio: muovendo le dita non scorrono.

Nessuna immagine generata: tutto è costruito e reso qui.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import mano as M  # noqa: E402

ARG = M.ARG
USCITA = M.USCITA


def opzione(nome, senza=None):
    return ARG[ARG.index(nome) + 1] if nome in ARG else senza


CAMPIONI = int(opzione("--campioni", 0))
FOTOGRAMMI = 120  # quattro secondi a trenta al secondo: «Lo apro.»
ORDINE = ["indice", "medio", "anulare", "mignolo", "pollice"]

# Il pugno, in gradi a ogni nocca (assoluti, come le pieghe di `mano.DITA`): chiuso intorno al seme, non stretto
# (le punte gli stanno sopra, non lo attraversano). La mano aperta è quella dell'anteprima.
CHIUSO = {"indice": (80, 86, 44), "medio": (82, 88, 46), "anulare": (84, 90, 48), "mignolo": (86, 92, 50)}
# a riposo (com'è costruito) e aperto: le dita restano quelle dell'anteprima, appena aperte
RIPOSO = {nome: v[3] for nome, v in M.DITA.items()}
RIPOSO["pollice"] = (10, 22, 18)
APERTO = dict(RIPOSO)
# il pollice: costruito un poco alzato; aperto si distende di lato, chiuso gira sopra le dita (l'opposizione,
# intorno all'asse del polso) e si piega
APERTO["pollice"] = (-6, 8, 6)
CHIUSO["pollice"] = (24, 46, 40)
POLLICE = {"opposizione": (-64.0, 10.0), "asse": (0.18, 1.0, 0.10)}
# chi parte prima: il pollice lascia la presa, poi le dita dall'indice al mignolo; in ogni dito la nocca alla base
# si apre un attimo prima delle altre due (il dito si srotola)
RITARDO = {"pollice": 0.0, "indice": 0.05, "medio": 0.09, "anulare": 0.13, "mignolo": 0.17}
SROTOLA = (0.0, 0.07, 0.14)
MEZZA = 0.0085  # metà della fascia in cui la pelle passa da una falange all'altra
# la macchina: un poco più indietro dell'anteprima e più verso le dita, perché il pugno e la mano aperta stiano
# tutti e due nel quadro; il fuoco va dal pugno al seme mentre la mano si apre
GUARDA, DISTANZA = (0.002, 0.034, 0.004), 0.56
FUOCO_PUGNO = (0.0, 0.070, 0.046)


def morbido(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * x * (x * (x * 6 - 15) + 10)


def rotazione(asse, gradi, perno):
    """La matrice 4×4 di una rotazione intorno a un asse che passa per un punto (regola della mano destra)."""
    a = np.asarray(asse, dtype=np.float64)
    a = a / np.linalg.norm(a)
    t = math.radians(gradi)
    c, s = math.cos(t), math.sin(t)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    R = np.eye(3) * c + (1 - c) * np.outer(a, a) + s * K
    m = np.eye(4)
    m[:3, :3] = R
    p = np.asarray(perno, dtype=np.float64)
    m[:3, 3] = p - R @ p
    return m


class Scheletro:
    """Le cinque dita: per ognuna la sua linea (i punti con cui è stata costruita), le tre nocche, l'asse."""

    def __init__(self):
        self.dita = []
        for nome in ORDINE:
            _, punti, raggi = next(c for c in M.CATENE if c[0] == nome)
            sk = M.SCHELETRI[nome]
            P = np.array([tuple(p) for p in punti], dtype=np.float64)
            # la distanza lungo il dito: zero alla base (il secondo punto), negativa dentro il palmo
            passi = np.linalg.norm(np.diff(P, axis=0), axis=1)
            s = np.concatenate([[0.0], np.cumsum(passi)]) - passi[0]
            L = sk["lunghezza"]
            self.dita.append(dict(
                nome=nome, P=P, s=s, r=np.array(raggi, dtype=np.float64),
                nocche=[np.array(tuple(n)) for n in sk["nocche"]],
                s_nocche=[0.0, L * M.FALANGI[0], L * (M.FALANGI[0] + M.FALANGI[1])],
                asse=np.array(tuple(sk["asse"])),
            ))

    def pesi(self, co):
        """Per ogni punto: quanto segue ognuna delle quindici falangi (il resto è il palmo), e dove sta rispetto
        alla nocca più vicina (per le pieghe del guanto)."""
        n = len(co)
        vicino = np.zeros((n, 5))
        lungo = np.zeros((n, 5))
        for f, d in enumerate(self.dita):
            meglio = np.full(n, 1e9)
            dove = np.zeros(n)
            raggio = np.full(n, d["r"][0])
            for i in range(len(d["P"]) - 1):
                a, b = d["P"][i], d["P"][i + 1]
                ab = b - a
                t = np.clip(((co - a) @ ab) / (ab @ ab), 0.0, 1.0)
                dist = np.linalg.norm(co - (a + t[:, None] * ab), axis=1)
                m = dist < meglio
                meglio[m] = dist[m]
                dove[m] = (d["s"][i] + t * (d["s"][i + 1] - d["s"][i]))[m]
                raggio[m] = (d["r"][i] + t * (d["r"][i + 1] - d["r"][i]))[m]
            x = meglio / (0.95 * raggio)
            vicino[:, f] = np.where(x < 3.2, np.exp(-x * x), 0.0)
            lungo[:, f] = dove
        somma = vicino.sum(axis=1, keepdims=True)
        del_dito = np.where(somma > 1e-9, vicino / np.maximum(somma, 1e-9), 0.0)
        W = np.zeros((n, 15))
        nocca = np.zeros(n)
        for f, d in enumerate(self.dita):
            S = [morbido((lungo[:, f] - sn + MEZZA) / (2 * MEZZA)) for sn in d["s_nocche"]]
            W[:, 3 * f] = del_dito[:, f] * (S[0] - S[1])
            W[:, 3 * f + 1] = del_dito[:, f] * (S[1] - S[2])
            W[:, 3 * f + 2] = del_dito[:, f] * S[2]
            # la distanza (con il segno) dalla nocca più vicina, per le grinze: lontano dalle dita, lontanissima
            dn = np.stack([lungo[:, f] - sn for sn in d["s_nocche"][1:]], axis=1)
            piu = dn[np.arange(n), np.abs(dn).argmin(axis=1)]
            nocca += del_dito[:, f] * np.exp(-(piu / 0.0042) ** 2)
        return W, nocca

    def matrici(self, u):
        """Le quindici matrici della posa: u = 0 il pugno chiuso, u = 1 la mano aperta."""
        out = []
        for d in self.dita:
            nome = d["nome"]
            chiuso, aperto, riposo = CHIUSO[nome], APERTO[nome], RIPOSO[nome]
            k = [float(morbido((u - RITARDO[nome] - SROTOLA[j]) / (1.0 - 0.17 - 0.14 - 0.02))) for j in range(3)]
            # i gradi in più rispetto alla posa a riposo (quella in cui il guanto è costruito)
            piu = [chiuso[j] + (aperto[j] - chiuso[j]) * k[j] - riposo[j] for j in range(3)]
            m = np.eye(4)
            if nome == "pollice":
                o0, o1 = POLLICE["opposizione"]
                m = rotazione(POLLICE["asse"], o0 + (o1 - o0) * k[0], d["nocche"][0])
            for j in range(3):
                m = m @ rotazione(d["asse"], piu[j], d["nocche"][j])
                out.append(m.copy())
        return out


class Pelle:
    """Una mesh che segue lo scheletro: le coordinate a riposo, i pesi, e la posa."""

    def __init__(self, oggetto, scheletro, attributi=False):
        me = M.valutata(oggetto)
        vecchia = oggetto.data
        materiali = list(vecchia.materials)
        oggetto.modifiers.clear()
        oggetto.data = me
        for m in materiali:
            if m.name not in [x.name for x in me.materials if x]:
                me.materials.append(m)
        oggetto.matrix_world.identity()
        oggetto.location, oggetto.rotation_euler, oggetto.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        self.me = me
        n = len(me.vertices)
        co = np.zeros(n * 3)
        me.vertices.foreach_get("co", co)
        self.riposo = co.reshape(n, 3).astype(np.float64)
        self.W, nocca = scheletro.pesi(self.riposo)
        self.palmo = 1.0 - self.W.sum(axis=1)
        self.omogenee = np.concatenate([self.riposo, np.ones((n, 1))], axis=1)
        if attributi:
            a = me.attributes.new("riposo", "FLOAT_VECTOR", "POINT")
            a.data.foreach_set("vector", self.riposo.astype(np.float32).ravel())
            # quanto è palmo (gomma) e quanto dorso (stoffa): dalla normale a riposo, come nell'anteprima
            nz = np.zeros(n * 3)
            me.vertices.foreach_get("normal", nz)
            g = np.clip((nz.reshape(n, 3)[:, 2] - 0.25) / 0.40, 0.0, 1.0)
            me.attributes.new("gomma", "FLOAT", "POINT").data.foreach_set("value", g.astype(np.float32))
            me.attributes.new("nocca", "FLOAT", "POINT").data.foreach_set("value", nocca.astype(np.float32))

    def posa(self, matrici):
        fuori = self.omogenee[:, :3] * self.palmo[:, None]
        for b, m in enumerate(matrici):
            w = self.W[:, b]
            if not w.any():
                continue
            fuori += (self.omogenee @ m.T)[:, :3] * w[:, None]
        self.me.vertices.foreach_set("co", fuori.astype(np.float32).ravel())
        self.me.update()


def materiale_guanto():
    """Il guanto dell'anteprima, con tutto attaccato alla pelle: la gomma dove a riposo guarda in su, la trama e lo
    sporco nelle coordinate a riposo, e le grinze alle nocche."""
    mat = bpy.data.materials.new("guanto-vivo")
    mat.use_nodes = True
    n, l = mat.node_tree.nodes, mat.node_tree.links
    bsdf = n["Principled BSDF"]

    def attributo(nome):
        a = n.new("ShaderNodeAttribute")
        a.attribute_type, a.attribute_name = "GEOMETRY", nome
        return a

    riposo, gomma_q, nocca = attributo("riposo"), attributo("gomma"), attributo("nocca")
    stoffa, gomma = (0.070, 0.064, 0.058, 1), (0.030, 0.029, 0.028, 1)
    colore = n.new("ShaderNodeMix")
    colore.data_type = "RGBA"
    l.new(gomma_q.outputs["Fac"], colore.inputs["Factor"])
    colore.inputs[6].default_value, colore.inputs[7].default_value = stoffa, gomma
    usura = n.new("ShaderNodeTexNoise")
    usura.inputs["Scale"].default_value, usura.inputs["Detail"].default_value = 430.0, 6.0
    l.new(riposo.outputs["Vector"], usura.inputs["Vector"])
    rampa = n.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].position, rampa.color_ramp.elements[0].color = 0.35, (0.75, 0.72, 0.68, 1)
    rampa.color_ramp.elements[1].position, rampa.color_ramp.elements[1].color = 0.70, (1.25, 1.22, 1.18, 1)
    l.new(usura.outputs["Fac"], rampa.inputs["Fac"])
    sporco = n.new("ShaderNodeMix")
    sporco.data_type, sporco.blend_type = "RGBA", "MULTIPLY"
    sporco.inputs["Factor"].default_value = 1.0
    l.new(colore.outputs[2], sporco.inputs[6])
    l.new(rampa.outputs["Color"], sporco.inputs[7])
    # nelle pieghe delle nocche la stoffa è più scura (lo sporco si ferma lì)
    scuro = n.new("ShaderNodeMix")
    scuro.data_type, scuro.blend_type = "RGBA", "MULTIPLY"
    l.new(nocca.outputs["Fac"], scuro.inputs["Factor"])
    l.new(sporco.outputs[2], scuro.inputs[6])
    scuro.inputs[7].default_value = (0.62, 0.60, 0.58, 1)
    l.new(scuro.outputs[2], bsdf.inputs["Base Color"])
    rug = n.new("ShaderNodeMapRange")
    rug.inputs["To Min"].default_value, rug.inputs["To Max"].default_value = 0.88, 0.62
    l.new(gomma_q.outputs["Fac"], rug.inputs["Value"])
    l.new(rug.outputs[0], bsdf.inputs["Roughness"])
    bsdf.inputs["Sheen Weight"].default_value = 0.35
    bsdf.inputs["Sheen Roughness"].default_value = 0.6
    # la trama: la tela sul dorso, i granuli della gomma sul palmo
    trama = n.new("ShaderNodeTexWave")
    trama.inputs["Scale"].default_value, trama.inputs["Distortion"].default_value = 1900.0, 2.0
    l.new(riposo.outputs["Vector"], trama.inputs["Vector"])
    granuli = n.new("ShaderNodeTexVoronoi")
    granuli.inputs["Scale"].default_value = 2300.0
    l.new(riposo.outputs["Vector"], granuli.inputs["Vector"])
    mix_b = n.new("ShaderNodeMix")
    l.new(gomma_q.outputs["Fac"], mix_b.inputs["Factor"])
    l.new(trama.outputs["Fac"], mix_b.inputs[2])
    l.new(granuli.outputs["Distance"], mix_b.inputs[3])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.35, 0.0004
    l.new(mix_b.outputs[0], bump.inputs["Height"])
    # le grinze alle nocche: onde fitte di traverso al dito, solo dove c'è la nocca
    onde = n.new("ShaderNodeTexWave")
    onde.wave_type, onde.bands_direction = "BANDS", "Y"
    onde.inputs["Scale"].default_value, onde.inputs["Distortion"].default_value = 190.0, 1.6
    onde.inputs["Detail"].default_value = 2.0
    l.new(riposo.outputs["Vector"], onde.inputs["Vector"])
    alte = n.new("ShaderNodeMath")
    alte.operation = "MULTIPLY"
    l.new(onde.outputs["Fac"], alte.inputs[0])
    l.new(nocca.outputs["Fac"], alte.inputs[1])
    bump2 = n.new("ShaderNodeBump")
    bump2.inputs["Strength"].default_value, bump2.inputs["Distance"].default_value = 0.5, 0.0010
    l.new(alte.outputs[0], bump2.inputs["Height"])
    l.new(bump.outputs["Normal"], bump2.inputs["Normal"])
    l.new(bump2.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


class Scena:
    def __init__(self, misura):
        q = M.allestisci(spento=False, misura=misura, guarda_piu=GUARDA, distanza=DISTANZA, grinze=0.0011)
        self.sc = q["scena"]
        self.q = q
        self.scheletro = Scheletro()
        g = q["guanto"]
        self.pelli = [Pelle(g, self.scheletro, attributi=True)]
        g.data.materials.clear()
        g.data.materials.append(materiale_guanto())
        for o in M.POLPASTRELLI:
            self.pelli.append(Pelle(o, self.scheletro))
        self.seme_bsdf = q["seme"].data.materials[0].node_tree.nodes["Principled BSDF"]
        self.sc.render.use_persistent_data = False
        self.sc.cycles.seed = 1972
        if CAMPIONI:
            self.sc.cycles.samples = CAMPIONI
        print("[pugno] punti del guanto:", len(self.pelli[0].riposo))

    def acceso(self, si):
        """Il battito verde: la luce chiusa nel seme, i suoi riflessi sulle dita, la buccia che la lascia passare."""
        for o in self.q["verdi"]:
            o.hide_render = not si
        self.seme_bsdf.inputs["Subsurface Weight"].default_value = 0.85 if si else 0.0

    def posa(self, u):
        m = self.scheletro.matrici(u)
        for p in self.pelli:
            p.posa(m)
        # il fuoco: sul pugno finché è chiuso, sul seme quando si vede
        mc = self.q["macchina"]
        k = float(morbido((u - 0.15) / 0.6))
        sul_pugno = (Vector(FUOCO_PUGNO) - mc.location).length
        sul_seme = (self.q["centro"] - mc.location).length - 0.012
        mc.data.dof.focus_distance = sul_pugno + (sul_seme - sul_pugno) * k

    def rendi(self, nome, profondita="8"):
        self.sc.render.image_settings.color_depth = profondita
        self.sc.render.filepath = str(USCITA / nome)
        bpy.ops.render.render(write_still=True)


def main():
    if "--foglio" in ARG:
        s = Scena((640, 268))
        s.sc.cycles.samples = CAMPIONI or 24
        s.acceso(False)
        for i, u in enumerate((0.0, 0.2, 0.4, 0.6, 0.8, 1.0)):
            s.posa(u)
            s.rendi(f"foglio/posa-{i}.png")
    elif "--posa" in ARG:
        s = Scena((1280, 536))
        s.sc.cycles.samples = CAMPIONI or 64
        s.acceso("--acceso" in ARG)
        u = float(opzione("--posa"))
        s.posa(u)
        s.rendi(f"posa-{u:.2f}.png")
    elif "--film" in ARG:
        s = Scena((1920, 804))
        s.sc.cycles.samples = CAMPIONI or 160
        s.acceso(False)
        da, a = int(opzione("--da", 0)), int(opzione("--a", FOTOGRAMMI))
        for f in range(da, a + 1):
            s.posa(f / FOTOGRAMMI)
            s.rendi(f"pugno/{f:04d}.png")
            print(f"[pugno] fotogramma {f} di {a}", flush=True)
    elif "--fermi" in ARG:
        s = Scena((2400, 1004))
        s.sc.cycles.samples = CAMPIONI or 384
        s.acceso(False)
        s.posa(0.0)
        s.rendi("fermo-chiuso.png", "16")
        s.posa(1.0)
        s.rendi("fermo-aperto-spento.png", "16")
        s.acceso(True)
        s.rendi("fermo-aperto-acceso.png", "16")
    else:
        print(__doc__)


main()
