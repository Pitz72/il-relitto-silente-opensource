"""Il nuovo guanto EVA con il seme luminoso dentro la vera plancia 3D della Santa Maria
(progettazione/43-le-scene-dei-finali.md; note dell'autore del 7 dicembre 2026, punti 5, 6 e 7).

Si lancia dentro Blender, senza finestra:

    blender --background --python strumenti/finali/mano_plancia3d.py -- --anteprima [--campioni 96]
    blender --background --python strumenti/finali/mano_plancia3d.py -- --fermi [--campioni 192]
    blender --background --python strumenti/finali/mano_plancia3d.py -- --film [--da 0 --a 120] [--campioni 48]

Che cosa fa:
  - Apre la vera plancia 3D fotorealistica (`cabina_spaziale_poster_fotorealistica.blend`) con la poltrona
    del capitano (bracciolo reale con gommapiuma strappata e nastro argentato), console, radar verde, oblò
    stellato e poster sulla paratia sinistra: addio sfondo nero con sfere finte.
  - Costruisce un guanto EVA spaziale ad alto dettaglio coerente con la tuta dell'airlock (manica in tessuto
    tecnico arancione-ruggine usurato, ghiera di aggancio al polso in titanio tornito con fermi e guarnizione,
    dorso in tessuto balistico antracite, cuscinetto palmare in gomma zigrinata, soffietti articolati su tutte
    le nocche e polpastrelli sagomati).
  - Costruisce il seme organico con vera bioluminescenza interna (emissivo fisico da venature e cuore verde
    smeraldo + subsurface scattering + glare ottico nel compositore): è il seme stesso a fare luce sul palmo,
    sulle dita e sul bracciolo, senza faretti finti esterni.
  - Salva la scena completa in `C:\\Users\\Utente\\Downloads\\TEST 3D\\mano_seme_plancia3d.blend` (separata
    dall'originale) e rende anche il nuovo `ripiano` (seme appoggiato sul ripiano della console 3D davanti
    alla poltrona).
"""
import math
import subprocess
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Matrix, Vector

RADICE = Path(__file__).resolve().parents[2]
SRC_PLANCIA = Path(r"C:\Users\Utente\Downloads\TEST 3D\cabina_spaziale_poster_fotorealistica.blend")
DST_BLEND = Path(r"C:\Users\Utente\Downloads\TEST 3D\mano_seme_plancia3d.blend")
OUT_TMP = Path(__file__).resolve().parent / "uscita" / "mano3d"
OUT_PUB = RADICE / "app" / "public" / "finali" / "vivi"

ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
def opzione(nome, senza=None):
    return ARG[ARG.index(nome) + 1] if nome in ARG else senza

MODO_ANTEPRIMA = "--anteprima" in ARG
MODO_FERMI = "--fermi" in ARG
MODO_FILM = "--film" in ARG
CAMPIONI = int(opzione("--campioni", 96 if MODO_ANTEPRIMA else (192 if MODO_FERMI else 48)))
FOTOGRAMMI = 121

# Geometria dita in terna locale della mano (metri: x verso pollice, y dal polso alle dita, z palmo in su)
FALANGI = (0.45, 0.31, 0.24)
DITA = {
    "indice":  ((0.031, 0.095), 0.080,   7, (16, 25, 19), 0.0112, 0.0086),
    "medio":   ((0.010, 0.100), 0.088,   2, (20, 29, 21), 0.0116, 0.0089),
    "anulare": ((-0.011, 0.097), 0.082, -4, (24, 33, 23), 0.0112, 0.0086),
    "mignolo": ((-0.031, 0.089), 0.066, -11, (29, 36, 25), 0.0101, 0.0079),
}
ORDINE = ["indice", "medio", "anulare", "mignolo", "pollice"]
CHIUSO = {
    "indice": (88, 96, 56),
    "medio": (90, 98, 58),
    "anulare": (92, 100, 60),
    "mignolo": (94, 102, 62),
    "pollice": (34, 54, 46),
}
RIPOSO = {k: v[3] for k, v in DITA.items()}
RIPOSO["pollice"] = (10, 22, 18)
APERTO = dict(RIPOSO)
APERTO["pollice"] = (-6, 8, 6)
POLLICE_OPP = {"opposizione": (-74.0, 10.0), "asse": (0.18, 1.0, 0.10)}
RITARDO = {"pollice": 0.0, "indice": 0.05, "medio": 0.09, "anulare": 0.13, "mignolo": 0.17}
SROTOLA = (0.0, 0.07, 0.14)
MEZZA = 0.0080

SEME_LOC = Vector((0.004, 0.056, 0.0250))
SEME_RAGGI = (0.0124, 0.0205, 0.0106)


def attiva_gpu(sc):
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for tipo in ("CUDA", "OPTIX"):
        try:
            prefs.compute_device_type = tipo
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type != "CPU"]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type != "CPU"
                sc.cycles.device = "GPU"
                return tipo
        except Exception:
            pass
    sc.cycles.device = "CPU"
    return "CPU"


def morbido(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * x * (x * (x * 6 - 15) + 10)


def rotazione(asse, gradi, perno):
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


def link(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


def set_smooth(obj):
    if isinstance(obj.data, bpy.types.Mesh) and len(obj.data.polygons):
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
        obj.data.update()


def nodi(mat):
    mat.use_nodes = True
    return mat.node_tree.nodes, mat.node_tree.links


# ============================================================================
#  MATERIALI AD ALTA DEFINIZIONE (GUANTO EVA, MANICA TUTA, GHIERA, SEME VIVO)
# ============================================================================
def mat_guanto_eva():
    """Guanto spaziale EVA tecnico: dorso in Cordura/Nomex grigio antracite con trama ripstop fine,
    palmo in gomma vulcanizzata nera zigrinata con micro-pattern a diamante e pieghe scure sulle nocche."""
    mat = bpy.data.materials.new("Mat_Guanto_EVA")
    n, l = nodi(mat)
    bsdf = n["Principled BSDF"]

    def attr(nome):
        a = n.new("ShaderNodeAttribute")
        a.attribute_type, a.attribute_name = "GEOMETRY", nome
        return a

    riposo, gomma_q, nocca, trim = attr("riposo"), attr("gomma"), attr("nocca"), attr("trim")

    # 1. Base colore coerente con i guanti scuri della tuta EVA nell'airlock:
    #    antracite-carbone opaco (dorso), gomma nera profonda (palmo), bordino arancione ruggine (polsino)
    c_dorso = (0.022, 0.024, 0.028, 1.0)
    c_palmo = (0.009, 0.010, 0.012, 1.0)
    c_trim  = (0.28, 0.088, 0.026, 1.0)

    mix1 = n.new("ShaderNodeMix")
    mix1.data_type = "RGBA"
    l.new(gomma_q.outputs["Fac"], mix1.inputs["Factor"])
    mix1.inputs[6].default_value = c_dorso
    mix1.inputs[7].default_value = c_palmo

    mix2 = n.new("ShaderNodeMix")
    mix2.data_type = "RGBA"
    l.new(trim.outputs["Fac"], mix2.inputs["Factor"])
    l.new(mix1.outputs[2], mix2.inputs[6])
    mix2.inputs[7].default_value = c_trim

    # Usura sottile e polvere industriale da recupero spaziale (fissata su coordinate a riposo!)
    usura = n.new("ShaderNodeTexNoise")
    usura.inputs["Scale"].default_value = 85.0
    usura.inputs["Detail"].default_value = 8.0
    usura.inputs["Roughness"].default_value = 0.65
    l.new(riposo.outputs["Vector"], usura.inputs["Vector"])

    rampa = n.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].position, rampa.color_ramp.elements[0].color = 0.32, (0.76, 0.74, 0.72, 1.0)
    rampa.color_ramp.elements[1].position, rampa.color_ramp.elements[1].color = 0.74, (1.28, 1.24, 1.18, 1.0)
    l.new(usura.outputs["Fac"], rampa.inputs["Fac"])

    sporco = n.new("ShaderNodeMix")
    sporco.data_type = "RGBA"
    sporco.blend_type = "MULTIPLY"
    sporco.inputs["Factor"].default_value = 0.85
    l.new(mix2.outputs[2], sporco.inputs[6])
    l.new(rampa.outputs["Color"], sporco.inputs[7])

    # Scurimento nei solchi articolati delle nocche
    scuro = n.new("ShaderNodeMix")
    scuro.data_type = "RGBA"
    scuro.blend_type = "MULTIPLY"
    l.new(nocca.outputs["Fac"], scuro.inputs["Factor"])
    l.new(sporco.outputs[2], scuro.inputs[6])
    scuro.inputs[7].default_value = (0.48, 0.48, 0.50, 1.0)
    l.new(scuro.outputs[2], bsdf.inputs["Base Color"])

    # Ruvidezza: tessuto opaco (0.82) sul dorso, gomma tecnica semi-opaca (0.50) sul palmo che cattura il verde del seme!
    rug = n.new("ShaderNodeMapRange")
    rug.inputs["To Min"].default_value, rug.inputs["To Max"].default_value = 0.82, 0.48
    l.new(gomma_q.outputs["Fac"], rug.inputs["Value"])
    l.new(rug.outputs[0], bsdf.inputs["Roughness"])
    bsdf.inputs["Specular IOR Level"].default_value = 0.52
    bsdf.inputs["Sheen Weight"].default_value = 0.28
    bsdf.inputs["Sheen Roughness"].default_value = 0.55

    # Trama bump: tessuto balistico incrociato (dorso) vs micro-zigrinatura tattica (palmo)
    w1 = n.new("ShaderNodeTexWave")
    w1.wave_type, w1.bands_direction = "BANDS", "X"
    w1.inputs["Scale"].default_value = 340.0
    w1.inputs["Distortion"].default_value = 0.6
    l.new(riposo.outputs["Vector"], w1.inputs["Vector"])

    w2 = n.new("ShaderNodeTexWave")
    w2.wave_type, w2.bands_direction = "BANDS", "Y"
    w2.inputs["Scale"].default_value = 340.0
    w2.inputs["Distortion"].default_value = 0.6
    l.new(riposo.outputs["Vector"], w2.inputs["Vector"])

    ripstop = n.new("ShaderNodeMath")
    ripstop.operation = "MULTIPLY"
    l.new(w1.outputs["Fac"], ripstop.inputs[0])
    l.new(w2.outputs["Fac"], ripstop.inputs[1])

    grip = n.new("ShaderNodeTexVoronoi")
    grip.feature = "F1"
    grip.inputs["Scale"].default_value = 460.0
    grip.inputs["Randomness"].default_value = 0.12
    l.new(riposo.outputs["Vector"], grip.inputs["Vector"])

    mix_b = n.new("ShaderNodeMix")
    l.new(gomma_q.outputs["Fac"], mix_b.inputs["Factor"])
    l.new(ripstop.outputs[0], mix_b.inputs[2])
    l.new(grip.outputs["Distance"], mix_b.inputs[3])

    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.42
    bump.inputs["Distance"].default_value = 0.0005
    l.new(mix_b.outputs[0], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def mat_gomma_tecnica(nome, base=(0.018, 0.020, 0.023, 1.0), rug=0.46, scala_grip=520.0):
    mat = bpy.data.materials.new(nome)
    n, l = nodi(mat)
    bsdf = n["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = base
    bsdf.inputs["Roughness"].default_value = rug
    bsdf.inputs["Specular IOR Level"].default_value = 0.55
    attr = n.new("ShaderNodeAttribute")
    attr.attribute_type, attr.attribute_name = "GEOMETRY", "riposo"
    vor = n.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = scala_grip
    vor.inputs["Randomness"].default_value = 0.15
    l.new(attr.outputs["Vector"], vor.inputs["Vector"])
    b = n.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.45
    b.inputs["Distance"].default_value = 0.00045
    l.new(vor.outputs["Distance"], b.inputs["Height"])
    l.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def mat_manica_tuta():
    """Tessuto tecnico arancione-ruggine identico alle tute dell'airlock 3D."""
    mat = bpy.data.materials.new("Mat_Manica_Tuta_EVA")
    n, l = nodi(mat)
    bsdf = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 22.0
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.65
    l.new(coord.outputs["Object"], noise.inputs["Vector"])

    rampa = n.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].position, rampa.color_ramp.elements[0].color = 0.28, (0.20, 0.062, 0.018, 1.0)
    rampa.color_ramp.elements[1].position, rampa.color_ramp.elements[1].color = 0.72, (0.42, 0.135, 0.042, 1.0)
    l.new(noise.outputs["Fac"], rampa.inputs["Fac"])
    l.new(rampa.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.80
    bsdf.inputs["Sheen Weight"].default_value = 0.35

    trama = n.new("ShaderNodeTexWave")
    trama.inputs["Scale"].default_value = 260.0
    trama.inputs["Distortion"].default_value = 1.4
    l.new(coord.outputs["Object"], trama.inputs["Vector"])
    b = n.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.35
    b.inputs["Distance"].default_value = 0.0006
    l.new(trama.outputs["Fac"], b.inputs["Height"])
    l.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def mat_metallo_polso(nome, base=(0.44, 0.46, 0.49, 1.0), rug=0.34, met=0.92):
    mat = bpy.data.materials.new(nome)
    n, l = nodi(mat)
    bsdf = n["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = base
    bsdf.inputs["Metallic"].default_value = met
    coord = n.new("ShaderNodeTexCoord")
    ns = n.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 180.0
    ns.inputs["Detail"].default_value = 6.0
    l.new(coord.outputs["Object"], ns.inputs["Vector"])
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = rug * 0.78, min(0.95, rug * 1.28)
    l.new(ns.outputs["Fac"], mr.inputs["Value"])
    l.new(mr.outputs[0], bsdf.inputs["Roughness"])
    b = n.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.14
    b.inputs["Distance"].default_value = 0.0004
    l.new(ns.outputs["Fac"], b.inputs["Height"])
    l.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def forma_del_seme(mesh):
    """Da una sfera di raggio 1 al seme scelto dall'autore, a mandorla: è lo stesso in tutti i finali («ovunque»)."""
    for v in mesh.vertices:
        y = v.co.y
        k = 1.0 - 0.34 * y * y
        # Leggere scanalature organiche longitudinali + profilo a mandorla affusolata
        ang = math.atan2(v.co.z, v.co.x)
        flute = 1.0 + 0.035 * math.cos(ang * 7.0 + y * 2.2) * (1.0 - y * y)
        v.co.x *= k * flute
        v.co.z *= k * (1.0 - 0.08 * y) * flute


def mat_seme_bioluminescente(acceso=True):
    """Seme organico scuro con vera bioluminescenza EMESSA da dentro (venature interne + cuore caldo + SSS):
    in Cycles è la mesh stessa del seme che illumina davvero il palmo e le dita, senza faretti finti esterni."""
    mat = bpy.data.materials.new("Mat_Seme_Biolum")
    n, l = nodi(mat)
    bsdf = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")

    # Screziatura organica della buccia scura
    mac = n.new("ShaderNodeTexNoise")
    mac.inputs["Scale"].default_value = 4.2
    mac.inputs["Detail"].default_value = 9.0
    mac.inputs["Roughness"].default_value = 0.62
    l.new(coord.outputs["Object"], mac.inputs["Vector"])

    rampa = n.new("ShaderNodeValToRGB")
    el = rampa.color_ramp.elements
    el[0].position, el[0].color = 0.28, (0.012, 0.014, 0.008, 1.0)
    el[1].position, el[1].color = 0.74, (0.048, 0.056, 0.028, 1.0)
    m = el.new(0.52)
    m.color = (0.028, 0.030, 0.015, 1.0)
    l.new(mac.outputs["Fac"], rampa.inputs["Fac"])
    l.new(rampa.outputs["Color"], bsdf.inputs["Base Color"])

    bsdf.inputs["Roughness"].default_value = 0.28
    bsdf.inputs["Coat Weight"].default_value = 0.62
    bsdf.inputs["Coat Roughness"].default_value = 0.12
    bsdf.inputs["Subsurface Weight"].default_value = 0.72 if acceso else 0.05
    bsdf.inputs["Subsurface Radius"].default_value = (0.06, 1.0, 0.24)
    bsdf.inputs["Subsurface Scale"].default_value = 0.009

    # Venature organiche a spessore variabile (Voronoi distorto da Noise così le vene sono irregolari e vive, non una griglia!)
    dist_n = n.new("ShaderNodeTexNoise")
    dist_n.inputs["Scale"].default_value = 3.2
    dist_n.inputs["Detail"].default_value = 5.0
    l.new(coord.outputs["Object"], dist_n.inputs["Vector"])

    mix_co = n.new("ShaderNodeMix")
    mix_co.data_type = "VECTOR"
    mix_co.inputs["Factor"].default_value = 0.24
    l.new(coord.outputs["Object"], mix_co.inputs[4])
    l.new(dist_n.outputs["Color"], mix_co.inputs[5])

    ven_w = n.new("ShaderNodeTexWave")
    ven_w.wave_type, ven_w.bands_direction = "BANDS", "Y"
    ven_w.inputs["Scale"].default_value = 3.2
    ven_w.inputs["Distortion"].default_value = 8.5
    ven_w.inputs["Detail"].default_value = 6.0
    l.new(mix_co.outputs[1], ven_w.inputs["Vector"])

    ven_v = n.new("ShaderNodeTexVoronoi")
    ven_v.feature = "DISTANCE_TO_EDGE"
    ven_v.inputs["Scale"].default_value = 3.8
    l.new(mix_co.outputs[1], ven_v.inputs["Vector"])

    # Maschera organica morbida: alcune zone del seme pulsano forte dal cuore, altre restano buccia scura lucida!
    pulsa_mask = n.new("ShaderNodeTexNoise")
    pulsa_mask.inputs["Scale"].default_value = 2.4
    pulsa_mask.inputs["Detail"].default_value = 4.0
    l.new(coord.outputs["Object"], pulsa_mask.inputs["Vector"])

    fessura = n.new("ShaderNodeMapRange")
    fessura.inputs["From Min"].default_value, fessura.inputs["From Max"].default_value = 0.0, 0.13
    fessura.inputs["To Min"].default_value, fessura.inputs["To Max"].default_value = 1.0, 0.0
    l.new(ven_v.outputs["Distance"], fessura.inputs["Value"])

    fessura_org = n.new("ShaderNodeMath")
    fessura_org.operation = "MULTIPLY"
    l.new(fessura.outputs[0], fessura_org.inputs[0])
    l.new(pulsa_mask.outputs["Fac"], fessura_org.inputs[1])

    lw = n.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.42
    cuore_facing = n.new("ShaderNodeMath")
    cuore_facing.operation = "SUBTRACT"
    cuore_facing.inputs[0].default_value = 1.0
    l.new(lw.outputs["Facing"], cuore_facing.inputs[1])

    # Cuore traslucido profondo (0.42 al centro, buio sui bordi) + venature organiche soffuse (1.15)
    m_base = n.new("ShaderNodeMath")
    m_base.operation = "MULTIPLY_ADD"
    m_base.inputs[1].default_value = 0.46
    m_base.inputs[2].default_value = 0.05
    l.new(cuore_facing.outputs[0], m_base.inputs[0])

    m_ven = n.new("ShaderNodeMath")
    m_ven.operation = "MULTIPLY_ADD"
    m_ven.inputs[1].default_value = 1.35
    l.new(fessura_org.outputs[0], m_ven.inputs[0])
    l.new(m_base.outputs[0], m_ven.inputs[2])

    # Colore emissivo verde smeraldo organico profondo -> giada luminosa nel cuore delle venature
    em_col = n.new("ShaderNodeValToRGB")
    ec = em_col.color_ramp.elements
    ec[0].position, ec[0].color = 0.12, (0.008, 0.16, 0.05, 1.0)
    ec[1].position, ec[1].color = 0.90, (0.28, 1.00, 0.44, 1.0)
    em_mid = ec.new(0.48)
    em_mid.color = (0.03, 0.78, 0.24, 1.0)
    l.new(m_ven.outputs[0], em_col.inputs["Fac"])
    l.new(em_col.outputs["Color"], bsdf.inputs["Emission Color"])

    # Forza emissiva calibrata per AgX (cuore e vene smeraldo vivi dentro buccia scura organica!)
    em_str = n.new("ShaderNodeMath")
    em_str.operation = "MULTIPLY"
    em_str.name = "Seme_Emission_Gain"
    em_str.inputs[1].default_value = 3.2 if acceso else 0.0
    l.new(m_ven.outputs[0], em_str.inputs[0])
    l.new(em_str.outputs[0], bsdf.inputs["Emission Strength"])

    # Rilievo organico delle nervature sulla buccia
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.18
    bump.inputs["Distance"].default_value = 0.0007
    l.new(ven_w.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


# ============================================================================
#  COSTRUZIONE ANATOMICA DEL GUANTO EVA + SOFFIETTI + POLSO + MANICA + SEME
# ============================================================================
def costruisci_dito_catena(base, lunghezza, ventaglio, pieghe, r0, r1, alza=0.0):
    direzione = Vector((0, 1, 0))
    direzione.rotate(Euler((math.radians(alza), 0, math.radians(-ventaglio))))
    asse = direzione.cross(Vector((0, 0, 1))).normalized()
    p = Vector((base[0], base[1], 0.004))
    punti = [p.copy() - direzione * 0.012, p.copy()]
    raggi = [r0 * 1.06, r0]
    nocche = []
    for k, (quota, piega) in enumerate(zip(FALANGI, pieghe)):
        nocche.append(p.copy())
        direzione = Matrix.Rotation(math.radians(piega), 3, asse) @ direzione
        passi = 4
        for j in range(passi):
            p = p + direzione * (lunghezza * quota / passi)
            punti.append(p.copy())
            t = (k + (j + 1) / passi) / 3.0
            # Profilo anatomico falangi con lieve snodo articolare
            gonfio = 1.06 if j == passi - 1 and k < 2 else (0.94 if j == 1 else 1.0)
            raggi.append((r0 + (r1 - r0) * t) * gonfio)
    return punti, raggi, dict(asse=asse.copy(), nocche=nocche, lunghezza=lunghezza)


def tubo_skin(nome, punti, raggi, coll):
    me = bpy.data.meshes.new(nome)
    me.from_pydata([tuple(p) for p in punti], [(i, i + 1) for i in range(len(punti) - 1)], [])
    o = bpy.data.objects.new(nome, me)
    coll.objects.link(o)
    o.modifiers.new("pelle", "SKIN")
    for i, r in enumerate(raggi):
        o.data.skin_vertices[0].data[i].radius = (r, r * 0.94)
    o.data.skin_vertices[0].data[0].use_root = True
    s = o.modifiers.new("liscio", "SUBSURF")
    s.levels = s.render_levels = 2
    return o


def valuta_mesh(o):
    dg = bpy.context.evaluated_depsgraph_get()
    m = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    m.transform(o.matrix_world)
    return m


def anello_soffietto(nome, centro, direzione, raggio, coll, mat):
    """Un soffietto articolato sottile e aderente da guanto EVA pressurizzato attorno a una nocca."""
    bm = bmesh.new()
    segs = 36
    # Profilo a 4 micro-pieghe fini aderenti al dito (larghezza 10 mm, raggio elegante 1.06x)
    profilo = [
        (-0.0052, raggio * 0.985),
        (-0.0038, raggio * 1.058),
        (-0.0024, raggio * 1.005),
        (-0.0010, raggio * 1.068),
        ( 0.0004, raggio * 1.005),
        ( 0.0018, raggio * 1.068),
        ( 0.0032, raggio * 1.005),
        ( 0.0044, raggio * 1.055),
        ( 0.0054, raggio * 0.985),
    ]
    anelli = []
    for z_off, rad in profilo:
        anelli.append([bm.verts.new((math.cos(i * math.tau / segs) * rad, math.sin(i * math.tau / segs) * rad * 0.96, z_off)) for i in range(segs)])
    for r_i in range(len(anelli) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((anelli[r_i][i], anelli[r_i][j], anelli[r_i + 1][j], anelli[r_i + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nome, me)
    o.location = centro
    o.rotation_euler = direzione.normalized().to_track_quat("Z", "Y").to_euler()
    o.data.materials.append(mat)
    coll.objects.link(o)
    set_smooth(o)
    return o


class ScheletroGuanto:
    def __init__(self, catene, scheletri):
        self.dita = []
        for nome in ORDINE:
            _, punti, raggi = next(c for c in catene if c[0] == nome)
            sk = scheletri[nome]
            P = np.array([tuple(p) for p in punti], dtype=np.float64)
            passi = np.linalg.norm(np.diff(P, axis=0), axis=1)
            s = np.concatenate([[0.0], np.cumsum(passi)]) - passi[0]
            L = sk["lunghezza"]
            self.dita.append(dict(
                nome=nome, P=P, s=s, r=np.array(raggi, dtype=np.float64),
                nocche=[np.array(tuple(n)) for n in sk["nocche"]],
                s_nocche=[0.0, L * FALANGI[0], L * (FALANGI[0] + FALANGI[1])],
                asse=np.array(tuple(sk["asse"])),
            ))

    def pesi(self, co):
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
            dn = np.stack([lungo[:, f] - sn for sn in d["s_nocche"][1:]], axis=1)
            piu = dn[np.arange(n), np.abs(dn).argmin(axis=1)]
            nocca += del_dito[:, f] * np.exp(-(piu / 0.0040) ** 2)
        return W, nocca

    def matrici(self, u):
        out = []
        for d in self.dita:
            nome = d["nome"]
            chiuso, aperto, riposo = CHIUSO[nome], APERTO[nome], RIPOSO[nome]
            k = [float(morbido((u - RITARDO[nome] - SROTOLA[j]) / (1.0 - 0.17 - 0.14 - 0.02))) for j in range(3)]
            piu = [chiuso[j] + (aperto[j] - chiuso[j]) * k[j] - riposo[j] for j in range(3)]
            m = np.eye(4)
            if nome == "pollice":
                o0, o1 = POLLICE_OPP["opposizione"]
                m = rotazione(POLLICE_OPP["asse"], o0 + (o1 - o0) * k[0], d["nocche"][0])
            for j in range(3):
                m = m @ rotazione(d["asse"], piu[j], d["nocche"][j])
                out.append(m.copy())
        return out


class MeshArticolata:
    def __init__(self, obj, scheletro, imposta_attributi=True):
        me = valuta_mesh(obj)
        mats = list(obj.data.materials)
        obj.modifiers.clear()
        obj.data = me
        for m in mats:
            if m and m.name not in [x.name for x in me.materials if x]:
                me.materials.append(m)
        obj.matrix_world.identity()
        obj.location, obj.rotation_euler, obj.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
        set_smooth(obj)
        self.obj = obj
        self.me = me
        n = len(me.vertices)
        co = np.zeros(n * 3)
        me.vertices.foreach_get("co", co)
        self.riposo = co.reshape(n, 3).astype(np.float64)
        self.W, nocca = scheletro.pesi(self.riposo)
        self.palmo = 1.0 - self.W.sum(axis=1)
        self.omogenee = np.concatenate([self.riposo, np.ones((n, 1))], axis=1)
        if imposta_attributi:
            a = me.attributes.new("riposo", "FLOAT_VECTOR", "POINT")
            a.data.foreach_set("vector", self.riposo.astype(np.float32).ravel())
            nz = np.zeros(n * 3)
            me.vertices.foreach_get("normal", nz)
            n3 = nz.reshape(n, 3)
            g = np.clip((n3[:, 2] - 0.18) / 0.42, 0.0, 1.0)
            me.attributes.new("gomma", "FLOAT", "POINT").data.foreach_set("value", g.astype(np.float32))
            me.attributes.new("nocca", "FLOAT", "POINT").data.foreach_set("value", nocca.astype(np.float32))
            # Bordino arancione ruggine vicino al polsino (-0.044 < y < -0.022) per richiamare la tuta EVA!
            tr = np.clip(1.0 - np.abs(self.riposo[:, 1] + 0.036) / 0.0085, 0.0, 1.0)
            me.attributes.new("trim", "FLOAT", "POINT").data.foreach_set("value", tr.astype(np.float32))

    def posa(self, matrici):
        fuori = self.omogenee[:, :3] * self.palmo[:, None]
        for b, m in enumerate(matrici):
            w = self.W[:, b]
            if not w.any():
                continue
            fuori += (self.omogenee @ m.T)[:, :3] * w[:, None]
        self.me.vertices.foreach_set("co", fuori.astype(np.float32).ravel())
        self.me.update()


def costruisci_gruppo_mano(coll):
    """Costruisce il nuovo guanto EVA ad alto dettaglio + polsino meccanico + manica arancione + seme vivo,
    tutti figli di `Mano_Root` (così possiamo posarlo esattamente sul bracciolo della poltrona nella plancia 3D!)."""
    root = bpy.data.objects.new("Mano_Root", None)
    coll.objects.link(root)

    # 1. Parti della pelle base del guanto
    parti = []
    bpy.ops.mesh.primitive_cube_add(size=1)
    palmo = bpy.context.active_object
    palmo.scale = (0.086, 0.102, 0.027)
    palmo.location = (0.0, 0.049, 0.000)
    b = palmo.modifiers.new("smusso", "BEVEL")
    b.width, b.segments = 0.011, 5
    parti.append(palmo)

    for nome, loc, sc in (
        ("tenar", (0.029, 0.030, 0.007), (0.029, 0.040, 0.018)),
        ("ipotenar", (-0.029, 0.034, 0.006), (0.019, 0.038, 0.015)),
    ):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=28, ring_count=14)
        o = bpy.context.active_object
        o.name, o.location, o.scale = nome, loc, sc
        parti.append(o)

    bpy.ops.mesh.primitive_cylinder_add(radius=1, depth=1, vertices=48)
    polso = bpy.context.active_object
    polso.rotation_euler = (math.radians(90), 0, 0)
    polso.scale = (0.037, 0.027, 0.062)
    polso.location = (0.0, -0.022, 0.000)
    parti.append(polso)

    catene, scheletri = [], {}
    for nome, (base, lung, vent, pieghe, r0, r1) in DITA.items():
        pt, rg, sk = costruisci_dito_catena(base, lung, vent, pieghe, r0, r1)
        catene.append((nome, pt, rg))
        scheletri[nome] = sk
        parti.append(tubo_skin(nome, pt, rg, coll))
    pt_p, rg_p, sk_p = costruisci_dito_catena((0.039, 0.030), 0.074, 52, (10, 22, 18), 0.0142, 0.0102, alza=12)
    catene.append(("pollice", pt_p, rg_p))
    scheletri["pollice"] = sk_p
    parti.append(tubo_skin("pollice", pt_p, rg_p, coll))

    bm = bmesh.new()
    for o in parti:
        m = valuta_mesh(o)
        bm.from_mesh(m)
        bpy.data.meshes.remove(m)
    for o in parti:
        bpy.data.objects.remove(o, do_unlink=True)
    me = bpy.data.meshes.new("Guanto_EVA_Corpo")
    bm.to_mesh(me)
    bm.free()
    guanto = bpy.data.objects.new("Guanto_EVA_Corpo", me)
    coll.objects.link(guanto)
    rm = guanto.modifiers.new("voxel", "REMESH")
    rm.mode, rm.voxel_size, rm.use_smooth_shade = "VOXEL", 0.0014, True
    sm = guanto.modifiers.new("liscia", "SMOOTH")
    sm.factor, sm.iterations = 0.55, 8
    # Grinze fini e realistiche (niente deformazioni grossolane!)
    tex = bpy.data.textures.new("grinze-eva", "CLOUDS")
    tex.noise_scale, tex.noise_depth = 0.008, 4
    disp = guanto.modifiers.new("grinze", "DISPLACE")
    disp.texture, disp.strength, disp.texture_coords = tex, 0.0011, "GLOBAL"
    guanto.data.materials.append(mat_guanto_eva())

    # 2. Dettagli tecnici da vero guanto EVA: soffietti sottili + cuscinetto palmare anatomico sagomato + polpastrelli lisci!
    mat_soff = mat_gomma_tecnica("Mat_Soffietti_EVA", base=(0.017, 0.019, 0.022, 1.0), rug=0.58, scala_grip=340.0)
    mat_pad = mat_gomma_tecnica("Mat_Pad_Palmo_EVA", base=(0.010, 0.011, 0.013, 1.0), rug=0.40, scala_grip=620.0)
    pezzi_articolati = []

    for nome, pt, rg in catene:
        sk = scheletri[nome]
        # Soffietti corrugati fini sulle due articolazioni intermedie del dito
        for idx_n in (4, 8):
            if idx_n + 1 < len(pt):
                dir_v = pt[idx_n + 1] - pt[idx_n - 1]
                an = anello_soffietto(f"Soffietto_{nome}_{idx_n}", pt[idx_n], dir_v, rg[idx_n] * 1.005, coll, mat_soff)
                pezzi_articolati.append(an)
        # Polpastrello tattile ad alta risoluzione (Subsurf 3: zero sfaccettature visibili!)
        punta = pt[-3:]
        av = (punta[-1] - punta[-2]).normalized()
        r = rg[-1]
        cap = punta + [punta[-1] + av * r * k for k in (0.38, 0.72, 0.92)]
        o_cap = tubo_skin(f"Polpastrello_{nome}", cap, [x * 1.032 for x in rg[-3:]] + [r * 0.95, r * 0.72, r * 0.28], coll)
        o_cap.modifiers["liscio"].levels = o_cap.modifiers["liscio"].render_levels = 3
        o_cap.data.materials.append(mat_pad)
        pezzi_articolati.append(o_cap)

    # Cuscinetto tattile palmare anatomico e sagomato (ovale schiacciato ad alta densità cucito nel cavo del palmo, niente blocchi quadrati!)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=48, ring_count=24)
    pad = bpy.context.active_object
    pad.name = "Pad_Palmo_EVA"
    for v in pad.data.vertices:
        # Appiattisce la faccia interna e sagoma un cuscinetto ovale aderente al palmo
        vx, vy, vz = v.co.x, v.co.y, v.co.z
        v.co.x = vx * 0.036 * (1.0 - 0.14 * vy)
        v.co.y = vy * 0.035
        v.co.z = (vz * 0.0055 if vz > 0 else vz * 0.003) - 0.0022 * (vx * vx + vy * vy)
    pad.location = (0.001, 0.058, 0.0128)
    pad.data.materials.append(mat_pad)
    link(pad, coll)
    set_smooth(pad)
    pezzi_articolati.append(pad)

    # Converti guanto e dettagli in mesh articolate (in spazio locale di Mano_Root!)
    scheletro = ScheletroGuanto(catene, scheletri)
    mesh_guanto = MeshArticolata(guanto, scheletro, imposta_attributi=True)
    guanto.parent = root
    mesh_dettagli = []
    for p in pezzi_articolati:
        ma = MeshArticolata(p, scheletro, imposta_attributi=True)
        p.parent = root
        mesh_dettagli.append(ma)

    # 3. Ghiera meccanica del polso in titanio tornito + guarnizione nera + fermi di sicurezza rossi!
    mat_tit = mat_metallo_polso("Mat_Ghiera_Titanio", (0.48, 0.50, 0.54, 1.0), 0.30, 0.94)
    mat_scuro = mat_metallo_polso("Mat_Ghiera_Scura", (0.14, 0.15, 0.17, 1.0), 0.42, 0.85)
    mat_rosso = mat_metallo_polso("Mat_Fermo_Rosso", (0.58, 0.06, 0.04, 1.0), 0.36, 0.35)

    for nm, rad, dep, yy, mt in (
        ("Polso_Guarnizione", 0.044, 0.012, -0.051, mat_pad),
        ("Polso_Anello_Main", 0.049, 0.024, -0.064, mat_tit),
        ("Polso_Scanalatura", 0.0505, 0.006, -0.064, mat_scuro),
        ("Polso_Collare_Post", 0.047, 0.014, -0.079, mat_scuro),
    ):
        bpy.ops.mesh.primitive_cylinder_add(radius=rad, depth=dep, vertices=64)
        c = bpy.context.active_object
        c.name = nm
        c.rotation_euler = (math.radians(90), 0, 0)
        c.location = (0.0, yy, 0.0)
        bv = c.modifiers.new("smusso", "BEVEL")
        bv.width, bv.segments = 0.0018, 3
        c.data.materials.append(mt)
        link(c, coll)
        set_smooth(c)
        c.parent = root

    # Due fermi a leva laterali sull'anello del polso + linguetta rossa di blocco
    for ang_deg, is_red in ((25, True), (-155, False), (110, False)):
        ang = math.radians(ang_deg)
        bpy.ops.mesh.primitive_cube_add(size=1)
        f = bpy.context.active_object
        f.name = f"Polso_Fermo_{ang_deg}"
        f.scale = (0.010, 0.018, 0.009)
        f.location = (math.cos(ang) * 0.050, -0.064, math.sin(ang) * 0.050)
        f.rotation_euler = (0, -ang, 0)
        bv = f.modifiers.new("smusso", "BEVEL")
        bv.width, bv.segments = 0.0016, 2
        f.data.materials.append(mat_rosso if is_red else mat_tit)
        link(f, coll)
        set_smooth(f)
        f.parent = root

    # 4. Manica arancione-ruggine della tuta EVA (coerente con le tute dell'airlock!)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.052, depth=0.30, vertices=64)
    manica = bpy.context.active_object
    manica.name = "Manica_Tuta_EVA"
    manica.rotation_euler = (math.radians(90), 0, 0)
    manica.location = (0.0, -0.228, 0.0)
    sub = manica.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 3
    tp = bpy.data.textures.new("pieghe-manica", "CLOUDS")
    tp.noise_scale = 0.032
    dm = manica.modifiers.new("pieghe", "DISPLACE")
    dm.texture, dm.strength, dm.texture_coords = tp, 0.008, "GLOBAL"
    manica.data.materials.append(mat_manica_tuta())
    link(manica, coll)
    set_smooth(manica)
    manica.parent = root

    # 5. Il seme organico bioluminescente (luce emessa fisicamente da dentro!)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=128, ring_count=96)
    seme = bpy.context.active_object
    seme.name = "Seme_Bioluminescente"
    forma_del_seme(seme.data)
    seme.scale = SEME_RAGGI
    seme.location = SEME_LOC
    seme.rotation_euler = (math.radians(-4), math.radians(7), math.radians(20))
    seme.data.materials.append(mat_seme_bioluminescente(acceso=True))
    link(seme, coll)
    set_smooth(seme)
    seme.parent = root

    # Piccolissima luce interna co-locata al cuore del seme (verde smeraldo puro) che illumina fisicamente palmo e dita!
    ld = bpy.data.lights.new("Seme_Luce_Interna", "POINT")
    ld.color = (0.08, 1.0, 0.32)
    ld.energy = 0.26
    ld.shadow_soft_size = 0.014
    lo = bpy.data.objects.new("Seme_Luce_Interna", ld)
    lo.location = SEME_LOC + Vector((0.0, 0.0, 0.005))
    link(lo, coll)
    lo.parent = root

    return dict(root=root, scheletro=scheletro, parti=[mesh_guanto] + mesh_dettagli, seme=seme, luce_seme=lo)


def imposta_seme(gruppo, acceso):
    mat = gruppo["seme"].data.materials[0]
    nt = mat.node_tree
    nt.nodes["Seme_Emission_Gain"].inputs[1].default_value = 3.0 if acceso else 0.0
    nt.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.72 if acceso else 0.05
    gruppo["luce_seme"].hide_render = not acceso


def configura_compositore_glare(sc):
    """Glare fotografico morbido verde-smeraldo (Fog Glow) in Blender 5.2 così il seme acceso emette un alone fisico reale."""
    sc.use_nodes = True
    nt = getattr(sc, "compositing_node_group", None)
    if nt is None:
        nt = bpy.data.node_groups.new("Comp_Mano3D", "CompositorNodeTree")
        sc.compositing_node_group = nt
    nt.nodes.clear()
    rl = nt.nodes.new("CompositorNodeRLayers")
    gl = nt.nodes.new("CompositorNodeGlare")
    # In Blender 5.2 tutti i parametri del Glare sono input socket
    for val in ("Fog Glow", "Bloom", "FOG_GLOW"):
        try:
            gl.inputs["Type"].default_value = val
            break
        except Exception:
            pass
    for inp_nm, val in (
        ("Quality", "High"),
        ("Threshold", 1.15),
        ("Smoothness", 0.25),
        ("Strength", 0.58),
        ("Size", 0.65),
        ("Tint", (0.32, 1.0, 0.48, 1.0)),
    ):
        if inp_nm in gl.inputs:
            try:
                gl.inputs[inp_nm].default_value = val
            except Exception:
                pass
    try:
        comp = nt.nodes.new("CompositorNodeComposite")
        nt.links.new(rl.outputs["Image"], gl.inputs["Image"])
        nt.links.new(gl.outputs["Image"], comp.inputs["Image"])
    except Exception:
        if not any(s.in_out == "OUTPUT" for s in nt.interface.items_tree):
            nt.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        go = nt.nodes.new("NodeGroupOutput")
        nt.links.new(rl.outputs["Image"], gl.inputs["Image"])
        nt.links.new(gl.outputs["Image"], go.inputs[0])


def sostituisci_monitor_radar_vuoto():
    """Sostituisce la schermata diagnostica del monitor verde con un radar fosfori verdi vuoto
    coerente al 100% con la plancia 3D WebGL2 del finale (cerchi concentrici, spazzata e fosfori)."""
    mat = bpy.data.materials.get("Mat_Screen_DiagGreen")
    if mat is None:
        return
    W, H = 512, 360
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # In Blender image pixels y=0 è in basso!
    cx, cy, R = W * 0.37, H * 0.50, H * 0.39
    dx, dy = xx - cx, yy - cy
    dist = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)  # -pi..pi

    # Sfondo CRT verde-bosco profondo con leggera vignetta
    img = np.zeros((H, W, 4), dtype=np.float32)
    img[:, :, 0] = 0.008
    img[:, :, 1] = 0.036
    img[:, :, 2] = 0.016
    img[:, :, 3] = 1.0

    # Bagliore circolare soffuso dentro il cerchio radar
    dentro = np.clip(1.0 - dist / (R * 1.04), 0.0, 1.0)
    img[:, :, 1] += 0.075 * dentro * dentro
    img[:, :, 2] += 0.024 * dentro * dentro

    # 4 cerchi concentrici + assi incrociati fini
    anelli = np.zeros((H, W), dtype=np.float32)
    for f in (0.25, 0.50, 0.75, 1.00):
        anelli = np.maximum(anelli, np.exp(-((dist - R * f) / 1.45) ** 2))
    assi = np.maximum(np.exp(-(np.abs(dx) / 1.1) ** 2), np.exp(-(np.abs(dy) / 1.1) ** 2)) * (dist <= R)
    griglia = np.clip(anelli * 0.52 + assi * 0.24, 0.0, 1.0)

    # Settore luminoso della spazzata radar (angolo -0.75 rad, coda morbida di 1.2 rad)
    sweep_a = -0.72
    diff = (sweep_a - ang) % (2.0 * math.pi)
    coda = np.where((dist <= R) & (diff < 1.35), np.power(np.clip(1.0 - diff / 1.35, 0.0, 1.0), 2.2), 0.0)
    raggio = np.where((dist <= R) & (np.abs(diff) < 0.025), 1.0, 0.0)
    nucleo = np.exp(-((dist) / (R * 0.16)) ** 2) * 0.55

    # Piccole barre di telemetria destra ("NESSUN CONTATTO / ECO --" nel bokeh del monitor)
    testo_r = np.zeros((H, W), dtype=np.float32)
    for y0, x0, x1 in (
        (248, 345, 442),
        (214, 336, 452),
        (164, 372, 418),
        (128, 376, 414),
    ):
        m_bar = (np.abs(yy - y0) < 4.5) & (xx >= x0) & (xx <= x1)
        testo_r[m_bar] = 0.58

    luce = np.clip(griglia + coda * 0.50 + raggio * 0.95 + nucleo + testo_r, 0.0, 1.35)
    # Scanlines CRT sottili
    scan = 0.88 + 0.12 * np.sin(yy * 1.55)
    img[:, :, 0] += luce * 0.16 * scan
    img[:, :, 1] += luce * 0.88 * scan
    img[:, :, 2] += luce * 0.34 * scan
    img[:, :, :3] = np.clip(img[:, :, :3], 0.0, 1.0)

    bl_img = bpy.data.images.new("Radar_Vuoto_Finale", width=W, height=H, alpha=False)
    bl_img.pixels.foreach_set(img.ravel())
    bl_img.pack()

    n, l = nodi(mat)
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    bsdf = n.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.01, 0.025, 0.012, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.22
    bsdf.inputs["Emission Strength"].default_value = 2.0
    tex = n.new("ShaderNodeTexImage")
    tex.image = bl_img
    l.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    l.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def prepara_plancia_sfondo():
    """Apre la plancia fotorealistica con il poster, mette il cielo stellato dietro l'oblò, allinea il monitor
    verde al radar vuoto della plancia viva e abbassa appena le luci così il battito verde del seme risalta."""
    bpy.ops.wm.open_mainfile(filepath=str(SRC_PLANCIA))
    sc = bpy.context.scene
    sostituisci_monitor_radar_vuoto()

    # Via il disco radar nell'oblò e il box volumetrico; lascia il vetro curvo con dietro un cielo stellato scuro!
    for nome in ("Oblo_Display_Orbitale", "Luce_Oblo_Radar", "Atmosfera_Cabina_Volume"):
        ob = bpy.data.objects.get(nome)
        if ob:
            bpy.data.objects.remove(ob, do_unlink=True)

    # Sfondino stellato procedurale dietro l'oblò (stelle fini su nero profondo, visibile nel bokeh dell'oblò!)
    bpy.ops.mesh.primitive_circle_add(radius=0.35, vertices=48, fill_type="NGON", location=(0.44, 0.03, 1.45), rotation=(math.radians(90), 0, 0))
    cielo = bpy.context.active_object
    cielo.name = "Oblo_Stelle_Fondo"
    mat_c = bpy.data.materials.new("Mat_Oblo_Stelle")
    n, l = nodi(mat_c)
    n.remove(n["Principled BSDF"])
    em = n.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 3.2
    vor = n.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 140.0
    cr = n.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position, cr.color_ramp.elements[0].color = 0.00, (0.95, 0.97, 1.0, 1.0)
    cr.color_ramp.elements[1].position, cr.color_ramp.elements[1].color = 0.055, (0.001, 0.002, 0.005, 1.0)
    l.new(vor.outputs["Distance"], cr.inputs["Fac"])
    l.new(cr.outputs["Color"], em.inputs["Color"])
    l.new(em.outputs[0], n["Material Output"].inputs["Surface"])
    cielo.data.materials.append(mat_c)

    # Abbassa le plafoniere del 45% per l'atmosfera intima del risveglio in plancia (radar, console e poster ben leggibili!)
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            if "Plafoniera" in o.name or "Rimbalzo" in o.name:
                o.data.energy *= 0.42
            elif "Spia" in o.name:
                o.data.energy *= 0.85

    return sc


def converti_webp(src_png: Path, dst_webp: Path, q: int):
    dst_webp.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src_png), "-c:v", "libwebp", "-quality", str(q), str(dst_webp)],
        check=True,
    )


def main():
    sc = prepara_plancia_sfondo()
    print("[mano3d] scheda:", attiva_gpu(sc), flush=True)

    coll_m = bpy.data.collections.new("09_Mano_Seme_Finale")
    sc.collection.children.link(coll_m)
    gruppo = costruisci_gruppo_mano(coll_m)

    # Posiziona la mano destra di William seduto sulla poltrona del capitano: avambraccio arancione appoggiato
    # sul VERO bracciolo destro con nastro argentato, mano leggermente sollevata e aperta verso console, radar e oblò!
    br_dx = bpy.data.objects.get("Poltrona_Bracciolo_DX")
    bpy.context.view_layer.update()
    if br_dx is not None:
        mw = br_dx.matrix_world
        pts = [mw @ Vector(c) for c in br_dx.bound_box]
        centro = sum(pts, Vector()) / len(pts)
        z_top = max(p.z for p in pts)
        poltrona = bpy.data.objects.get("Poltrona_Pilota_Root") or br_dx
        rot_p = poltrona.matrix_world.to_euler()
        fwd = (poltrona.matrix_world.to_3x3() @ Vector((0, 1, 0))).normalized()
        print(f"[mano3d] bracciolo DX mondo: centro={tuple(round(v, 3) for v in centro)} z_top={z_top:.3f} rot_z={math.degrees(rot_p.z):.1f}°", flush=True)
        # Avambraccio posato sulla parte anteriore del bracciolo, mano sollevata davanti a sé mentre la guarda
        gruppo["root"].location = Vector((centro.x + 0.04, centro.y + 0.14, z_top + 0.095))
        # Inclinata leggermente in su (pitch +18°) così la manica scende sul bracciolo e il palmo guarda la camera!
        gruppo["root"].rotation_euler = Euler((math.radians(18.0), math.radians(-16.0), rot_p.z + math.radians(14.0)), "XYZ")
    else:
        gruppo["root"].location = Vector((-0.31, -1.10, 0.93))
        gruppo["root"].rotation_euler = Euler((math.radians(18.0), math.radians(-16.0), math.radians(-26.0)), "XYZ")

    bpy.context.view_layer.update()
    seme_mondo = gruppo["root"].matrix_world @ SEME_LOC
    mano_avanti = (gruppo["root"].matrix_world.to_3x3() @ Vector((0, 1, 0))).normalized()
    mano_destra = (gruppo["root"].matrix_world.to_3x3() @ Vector((1, 0, 0))).normalized()
    mano_su     = (gruppo["root"].matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()

    # Camera cinematografica (32 mm f/3.6) dal POV spalla/petto di William seduto in poltrona:
    # asse quasi orizzontale leggermente verso l'alto così la mano + ghiera di titanio + manica arancione + bracciolo
    # stanno nella metà inferiore del quadro e DIETRO, in bokeh leggibilissimo, si vedono CONSOLE, RADAR VERDE,
    # OBLÒ STELLATO e POSTER sulla paratia della plancia 3D!
    cam_d = bpy.data.cameras.new("Camera_Mano_Plancia3D")
    cam_d.lens = 32.0
    cam_d.sensor_width = 36.0
    cam_d.clip_start = 0.01
    cam_d.clip_end = 30.0
    cam_d.dof.use_dof = True
    cam_d.dof.aperture_fstop = 3.6
    cam_d.dof.aperture_blades = 9
    cam_o = bpy.data.objects.new("Camera_Mano_Plancia3D", cam_d)
    coll_m.objects.link(cam_o)

    # Posizione appena più indietro per includere anche la ghiera in titanio del polso, il bordino arancione
    # della manica EVA e il bracciolo con il nastro, tenendo console, monitor verde e oblò ben visibili dietro!
    cam_o.location = seme_mondo + Vector((-0.27, -0.40, 0.155))
    guarda = seme_mondo + Vector((0.04, 0.07, 0.022))
    cam_o.rotation_euler = (guarda - cam_o.location).to_track_quat("-Z", "Y").to_euler()
    cam_d.dof.focus_distance = (seme_mondo - cam_o.location).length
    sc.camera = cam_o

    # Luce di modellazione morbida dalla console sulla mano (fredda e misurata così risalta il verde smeraldo del seme)
    l_key = bpy.data.lights.new("Luce_Console_Su_Mano", "AREA")
    l_key.shape = "DISK"
    l_key.size = 0.42
    l_key.energy = 0.48
    l_key.color = (0.48, 0.68, 0.94)
    lo_key = bpy.data.objects.new("Luce_Console_Su_Mano", l_key)
    lo_key.location = seme_mondo + Vector((0.18, 0.36, 0.34))
    lo_key.rotation_euler = (seme_mondo - lo_key.location).to_track_quat("-Z", "Y").to_euler()
    coll_m.objects.link(lo_key)

    # Posa aperta per salvataggio .blend
    mat_aperta = gruppo["scheletro"].matrici(1.0)
    for p in gruppo["parti"]:
        p.posa(mat_aperta)

    # Secondo seme per la scena «ripiano» (sul piano anteriore della console della plancia 3D, davanti alla poltrona!)
    # Nasconde temporaneamente la collezione mano per fare raycast reale sulla superficie della console.
    for o in coll_m.objects:
        o.hide_viewport = True
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    # Piano metallico pulito di Console_Scocca_Principale davanti al monitor verde del radar e all'oblò stellato
    rip_xy = Vector((0.24, -0.46))
    hit, loc_hit, norm_hit, _, obj_hit, _ = sc.ray_cast(deps, Vector((rip_xy.x, rip_xy.y, 1.40)), Vector((0, 0, -1)))
    if hit:
        print(f"[mano3d] raycast ripiano: hit={obj_hit.name} loc={tuple(round(v, 3) for v in loc_hit)} norm={tuple(round(v, 3) for v in norm_hit)}", flush=True)
        rip_pos = loc_hit + norm_hit.normalized() * (SEME_RAGGI[2] * 0.92)
    else:
        print("[mano3d] raycast ripiano: nessun hit, uso fallback", flush=True)
        rip_pos = Vector((0.24, -0.46, 0.865))
    for o in coll_m.objects:
        o.hide_viewport = False
    bpy.context.view_layer.update()

    seme_rip = gruppo["seme"].copy()
    seme_rip.data = gruppo["seme"].data.copy()
    seme_rip.name = "Seme_Sul_Ripiano"
    seme_rip.parent = None
    seme_rip.location = rip_pos
    seme_rip.rotation_euler = Euler((math.radians(8), math.radians(-4), math.radians(52)), "XYZ")
    seme_rip.hide_render = True
    coll_m.objects.link(seme_rip)

    cam_r_d = bpy.data.cameras.new("Camera_Ripiano_Plancia3D")
    cam_r_d.lens = 45.0
    cam_r_d.sensor_width = 36.0
    cam_r_d.clip_start = 0.01
    cam_r_d.dof.use_dof = True
    cam_r_d.dof.aperture_fstop = 3.2
    cam_r_d.dof.aperture_blades = 9
    cam_r_o = bpy.data.objects.new("Camera_Ripiano_Plancia3D", cam_r_d)
    cam_r_o.location = rip_pos + Vector((-0.25, -0.42, 0.120))
    # Seme ben piazzato nel terzo inferiore del quadro, con tastierino bianco e monitor verde sfocati dietro!
    cam_r_o.rotation_euler = (rip_pos + Vector((0.04, 0.08, 0.026)) - cam_r_o.location).to_track_quat("-Z", "Y").to_euler()
    cam_r_d.dof.focus_distance = (seme_rip.location - cam_r_o.location).length
    coll_m.objects.link(cam_r_o)

    sc.cycles.samples = CAMPIONI
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.018
    sc.cycles.seed = 1972
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.05
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "8"
    configura_compositore_glare(sc)

    # Calcola e stampa le coordinate esatte nello schermo (0..1, y dall'alto) per gli ancoraggi di zoom in Finale.tsx!
    sc.render.resolution_x, sc.render.resolution_y = 2400, 1004
    uv_m = world_to_camera_view(sc, cam_o, seme_mondo)
    uv_r = world_to_camera_view(sc, cam_r_o, seme_rip.location)
    print(f"[mano3d] SEME_MANO = {{ x: {uv_m.x:.3f}, y: {1.0 - uv_m.y:.3f} }}", flush=True)
    print(f"[mano3d] SEME_RIPIANO = {{ x: {uv_r.x:.3f}, y: {1.0 - uv_r.y:.3f} }}", flush=True)

    # Salva la nuova scena Blender dedicata (lasciando intatta la plancia originale!)
    bpy.ops.wm.save_as_mainfile(filepath=str(DST_BLEND))
    print("[mano3d] salvato progetto Blender:", DST_BLEND, flush=True)

    OUT_TMP.mkdir(parents=True, exist_ok=True)
    OUT_PUB.mkdir(parents=True, exist_ok=True)

    if MODO_ANTEPRIMA:
        sc.render.resolution_x, sc.render.resolution_y = 1600, 670
        # 1. Mano aperta accesa nella plancia 3D
        imposta_seme(gruppo, True)
        sc.camera = cam_o
        p1 = OUT_TMP / "anteprima_mano_accesa.png"
        sc.render.filepath = str(p1)
        bpy.ops.render.render(write_still=True)
        print("[mano3d] anteprima aperta:", p1, flush=True)

        # 2. Pugno chiuso nella plancia 3D (con seme spento)
        imposta_seme(gruppo, False)
        mat_chiusa = gruppo["scheletro"].matrici(0.0)
        for p in gruppo["parti"]:
            p.posa(mat_chiusa)
        p2 = OUT_TMP / "anteprima_pugno_chiuso.png"
        sc.render.filepath = str(p2)
        bpy.ops.render.render(write_still=True)
        print("[mano3d] anteprima chiusa:", p2, flush=True)

        # 3. Ripiano acceso nella vera plancia 3D (con la mano nascosta e il seme sulla console)
        for o in coll_m.objects:
            if o not in (seme_rip, cam_r_o, lo_key):
                o.hide_render = True
        seme_rip.hide_render = False
        imposta_seme(gruppo, True)
        # Aggiungi micro-luce interna al seme sul ripiano
        lr = gruppo["luce_seme"]
        lr.parent = None
        lr.location = seme_rip.location + Vector((0.0, 0.0, 0.008))
        lr.hide_render = False
        sc.camera = cam_r_o
        p3 = OUT_TMP / "anteprima_ripiano_acceso.png"
        sc.render.filepath = str(p3)
        bpy.ops.render.render(write_still=True)
        print("[mano3d] anteprima ripiano:", p3, flush=True)
        return

    if MODO_FERMI:
        sc.render.resolution_x, sc.render.resolution_y = 2400, 1004
        for nm, acc in (("mano-spenta", False), ("mano-accesa", True)):
            imposta_seme(gruppo, acc)
            p = OUT_TMP / f"{nm}.png"
            sc.render.filepath = str(p)
            bpy.ops.render.render(write_still=True)
            converti_webp(p, OUT_PUB / f"{nm}.webp", 88)
            print(f"[mano3d] salvato {OUT_PUB / f'{nm}.webp'}", flush=True)
        # Ripiano spento e acceso
        for o in coll_m.objects:
            if o not in (seme_rip, cam_r_o, lo_key):
                o.hide_render = True
        seme_rip.hide_render = False
        lr = gruppo["luce_seme"]
        lr.parent = None
        lr.location = seme_rip.location + Vector((0.0, 0.0, 0.008))
        sc.camera = cam_r_o
        for nm, acc in (("ripiano-spento", False), ("ripiano-acceso", True)):
            imposta_seme(gruppo, acc)
            lr.hide_render = not acc
            p = OUT_TMP / f"{nm}.png"
            sc.render.filepath = str(p)
            bpy.ops.render.render(write_still=True)
            converti_webp(p, OUT_PUB / f"{nm}.webp", 88)
            print(f"[mano3d] salvato {OUT_PUB / f'{nm}.webp'}", flush=True)
        return

    if MODO_FILM:
        da = int(opzione("--da", 0))
        a = int(opzione("--a", FOTOGRAMMI - 1))
        W, H = 1920, 804
        sc.render.resolution_x, sc.render.resolution_y = W, H
        sc.cycles.max_bounces = 4
        sc.cycles.diffuse_bounces = 2
        sc.cycles.glossy_bounces = 2
        sc.cycles.transmission_bounces = 2
        sc.cycles.adaptive_threshold = 0.025
        # Il seme è spento durante l'apertura del pugno: disabilita il glare per render puro e border pulito
        sc.use_nodes = False
        imposta_seme(gruppo, False)
        out_pugno = OUT_PUB / "pugno"
        out_pugno.mkdir(parents=True, exist_ok=True)
        (OUT_TMP / "pugno").mkdir(parents=True, exist_ok=True)

        # Accelerazione VFX professionale: la camera e la plancia sullo sfondo sono 100% fisse durante i 4 secondi;
        # renderizziamo in Cycles SOLO il rettangolo ampio attorno alla mano/dita (29% dei pixel, 3,4× più veloce e
        # ZERO sfarfallio temporale sullo sfondo!) e lo fondiamo con sfumatura morbida di 18 px sul fondo a 128 campioni!
        bx0, bx1, by0, by1 = 0.34, 0.75, 0.00, 0.77
        fondo_src = OUT_TMP / "mano-spenta.png"
        usa_border = fondo_src.exists()
        if usa_border:
            fondo_1920 = OUT_TMP / "pugno" / "_fondo_1920.png"
            subprocess.run(
                ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(fondo_src), "-vf", f"scale={W}:{H}:flags=lanczos", str(fondo_1920)],
                check=True,
            )
            im_f = bpy.data.images.load(str(fondo_1920))
            fondo_arr = np.empty(W * H * 4, dtype=np.float32)
            im_f.pixels.foreach_get(fondo_arr)
            fondo_arr = fondo_arr.reshape(H, W, 4)[:, :, :3].copy()
            bpy.data.images.remove(im_f)

            # Maschera morbida in coordinate Blender (y=0 in basso, y=H-1 in alto): 1 dentro la mano, 0 fuori dal border
            px0, px1 = int(round(bx0 * W)), int(round(bx1 * W))
            py0, py1 = int(round(by0 * H)), int(round(by1 * H))
            sf = 18.0
            xx = np.arange(W, dtype=np.float32)[None, :]
            yy = np.arange(H, dtype=np.float32)[:, None]
            mx = np.clip((xx - (px0 + 2)) / sf, 0.0, 1.0) * np.clip(((px1 - 2) - xx) / sf, 0.0, 1.0)
            my = np.clip(((py1 - 2) - yy) / sf, 0.0, 1.0)  # by0=0 tocca il bordo basso: nessuna sfumatura sotto!
            mask = (mx * my)[:, :, None]

            sc.render.use_border = True
            sc.render.use_crop_to_border = False
            sc.render.border_min_x, sc.render.border_max_x = bx0, bx1
            sc.render.border_min_y, sc.render.border_max_y = by0, by1
            print(f"[mano3d] border VFX attivo ({px1 - px0}x{py1 - py0} px su {W}x{H})", flush=True)

        pf_tmp = OUT_TMP / "pugno" / "_frame_tmp.png"
        for n in range(da, a + 1):
            u = n / (FOTOGRAMMI - 1)
            mt = gruppo["scheletro"].matrici(u)
            for p in gruppo["parti"]:
                p.posa(mt)
            if usa_border:
                sc.render.filepath = str(pf_tmp)
                bpy.ops.render.render(write_still=True)
                im_c = bpy.data.images.load(str(pf_tmp))
                crop_arr = np.empty(W * H * 4, dtype=np.float32)
                im_c.pixels.foreach_get(crop_arr)
                crop_rgb = crop_arr.reshape(H, W, 4)[:, :, :3]
                bpy.data.images.remove(im_c)
                comp = fondo_arr * (1.0 - mask) + crop_rgb * mask
                # Ribalta verticalmente per rawvideo top-down rgb24 -> ffmpeg webp diretto!
                raw_u8 = np.clip(comp[::-1, :, :] * 255.0 + 0.5, 0.0, 255.0).astype(np.uint8).tobytes()
                dst_w = out_pugno / f"{n:03d}.webp"
                subprocess.run(
                    ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-i", "-", "-c:v", "libwebp", "-quality", "82", str(dst_w)],
                    input=raw_u8,
                    check=True,
                )
                if n in (0, 60, 120):
                    subprocess.run(
                        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-i", "-", str(OUT_TMP / "pugno" / f"{n:03d}.png")],
                        input=raw_u8,
                        check=True,
                    )
            else:
                pf = OUT_TMP / "pugno" / f"{n:03d}.png"
                sc.render.filepath = str(pf)
                bpy.ops.render.render(write_still=True)
                converti_webp(pf, out_pugno / f"{n:03d}.webp", 82)
            if n % 15 == 0 or n == a:
                print(f"[mano3d] pugno {n + 1}/{FOTOGRAMMI}", flush=True)


if __name__ == "__main__":
    main()
