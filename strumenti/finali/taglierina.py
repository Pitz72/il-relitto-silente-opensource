"""La taglierina al plasma di William, e il guanto che la impugna (progettazione/43-le-scene-dei-finali.md, §27).

È il cannello che sta fra le cose di Bosendo nel *Mistero della Santa Maria* (`zoom_s07_materiale_bosendo`, l'immagine indicata
dall'autore): il manico tondo, la testa di traverso con la manopola dietro, la ghiera rigata, l'ugello d'acciaio brunito, il
cursore sul collo. Costruito da zero, in metri, nella terna della mano di `mano_plancia3d.py` (x verso il pollice, y dal polso
alle dita, z dal palmo in su): il manico attraversa il palmo lungo x, la testa spunta dalla parte del pollice.

    blender --background --factory-startup --python strumenti/finali/taglierina.py -- ritratto [--campioni 128]
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import mano_plancia3d as M  # noqa: E402

TMP = QUI / "uscita" / "due-lettere"

#: il manico: dove passa il suo asse (y, z) nel palmo, quanto è grosso, da dove a dove va lungo x
ASSE = (0.0745, 0.0345)
R_MANICO = 0.0160
MANICO = (-0.082, 0.050)
#: il nodo fra il manico e la testa, e da che parte guarda l'ugello (115 gradi dal manico, come nell'immagine)
NODO = Vector((0.064, ASSE[0] + 0.004, ASSE[1]))
AVANTI = Vector((math.cos(math.radians(65)), math.sin(math.radians(65)), 0.0))
#: lungo l'asse della testa, dal nodo: il corpo, la ghiera, l'ugello
CORPO, GHIERA, UGELLO = (-0.020, 0.040), (0.040, 0.052), (0.052, 0.092)
#: la bocca dell'ugello, e quanto è lungo il getto al minimo
BOCCA = NODO + AVANTI * UGELLO[1]
GETTO = 0.015
PUNTA = BOCCA + AVANTI * GETTO

#: le dita intorno al manico (gradi alle tre nocche), e il pollice sopra
PRESA = {"indice": (64, 78, 50), "medio": (67, 80, 52), "anulare": (70, 80, 54), "mignolo": (72, 84, 56), "pollice": (22, 34, 30)}
POLLICE = -58.0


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
        x.position, x.color = p, (*c, 1)
    l.new(da, r.inputs["Fac"])
    return r.outputs["Color"]


def mat_plastica(nome, colore=(0.020, 0.030, 0.038), rug=0.46):
    """La plastica blu nera del cannello: aloni chiari, spigoli consumati, polvere."""
    mat = bpy.data.materials.new(nome)
    n, l = M.nodi(mat)
    b = n["Principled BSDF"]
    co = n.new("ShaderNodeTexCoord").outputs["Object"]
    al = nodo(n, "TexNoise", Scale=46.0, Detail=9.0, Roughness=0.70)
    fi = nodo(n, "TexNoise", Scale=1300.0, Detail=4.0)
    for x in (al, fi):
        l.new(co, x.inputs["Vector"])
    c = rampa(n, l, al.outputs["Fac"], (0.36, tuple(v * 0.72 for v in colore)), (0.58, colore), (0.70, tuple(v * 2.6 for v in colore)))
    # gli spigoli consumati
    pt = n.new("ShaderNodeNewGeometry")
    sp = nodo(n, "MapRange")
    sp.inputs["From Min"].default_value, sp.inputs["From Max"].default_value = 0.53, 0.60
    l.new(pt.outputs["Pointiness"], sp.inputs["Value"])
    mx = n.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    l.new(sp.outputs[0], mx.inputs[0])
    l.new(c, mx.inputs[6])
    mx.inputs[7].default_value = (0.115, 0.125, 0.130, 1)
    l.new(mx.outputs[2], b.inputs["Base Color"])
    r = nodo(n, "MapRange")
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = rug - 0.14, rug + 0.20
    l.new(al.outputs["Fac"], r.inputs["Value"])
    l.new(r.outputs[0], b.inputs["Roughness"])
    bu = nodo(n, "Bump", Strength=0.22, Distance=0.00016)
    l.new(fi.outputs["Fac"], bu.inputs["Height"])
    l.new(bu.outputs[0], b.inputs["Normal"])
    return mat


def mat_brunito():
    """L'ugello: acciaio scaldato mille volte; paglia verso la ghiera, poi bruno, violaceo, e nero di fumo alla bocca."""
    mat = bpy.data.materials.new("Mat_Ugello_Brunito")
    n, l = M.nodi(mat)
    b = n["Principled BSDF"]
    b.inputs["Metallic"].default_value = 1.0
    at = n.new("ShaderNodeAttribute")
    at.attribute_name = "lungo"
    co = n.new("ShaderNodeTexCoord").outputs["Object"]
    al = nodo(n, "TexNoise", Scale=95.0, Detail=8.0, Roughness=0.68)
    l.new(co, al.inputs["Vector"])
    so = n.new("ShaderNodeMath")
    so.operation = "MULTIPLY_ADD"
    l.new(al.outputs["Fac"], so.inputs[0])
    so.inputs[1].default_value = 0.46
    su = n.new("ShaderNodeMath")
    su.operation = "SUBTRACT"
    l.new(at.outputs["Fac"], su.inputs[0])
    su.inputs[1].default_value = 0.23
    l.new(su.outputs[0], so.inputs[2])
    c = rampa(n, l, so.outputs[0], (0.02, (0.50, 0.46, 0.36)), (0.30, (0.42, 0.34, 0.22)), (0.48, (0.24, 0.15, 0.11)), (0.62, (0.13, 0.11, 0.15)), (0.80, (0.075, 0.080, 0.095)), (0.97, (0.020, 0.020, 0.022)))
    l.new(c, b.inputs["Base Color"])
    r = nodo(n, "MapRange")
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = 0.20, 0.58
    l.new(so.outputs[0], r.inputs["Value"])
    l.new(r.outputs[0], b.inputs["Roughness"])
    bu = nodo(n, "Bump", Strength=0.16, Distance=0.00020)
    l.new(al.outputs["Fac"], bu.inputs["Height"])
    l.new(bu.outputs[0], b.inputs["Normal"])
    return mat


def mat_piatto(nome, colore, rug, metallo=0.0):
    mat = bpy.data.materials.new(nome)
    n, _ = M.nodi(mat)
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colore, 1)
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rug, metallo
    return mat


def mat_getto():
    """Il getto al minimo: un ago di luce bianca e azzurra."""
    mat = bpy.data.materials.new("Mat_Getto")
    n, l = M.nodi(mat)
    n.remove(n["Principled BSDF"])
    e = nodo(n, "Emission", Color=(0.42, 0.68, 1.0, 1), Strength=60.0)
    e.name = "Getto"
    l.new(e.outputs[0], n["Material Output"].inputs["Surface"])
    return mat


def giro(nome, profilo, origine, asse, coll, mat, denti=None, passi=96):
    """Un solido di rotazione: il profilo è [(lungo l'asse, raggio)]; `denti` = (da, a, quanti, profondi) scava le righe della
    ghiera e della manopola."""
    q = Vector(asse).to_track_quat("Z", "Y")
    if denti:
        passi = denti[2] * 8
    vert, facce, lungo = [], [], []
    primo, ultimo = profilo[0][0], profilo[-1][0]
    for z, r in profilo:
        for k in range(passi):
            a = math.tau * k / passi
            rr = r
            if denti and denti[0] <= z <= denti[1]:
                rr = r - denti[3] * float(M.morbido((math.cos(a * denti[2]) - 0.05) / 0.55))
            vert.append(Vector(origine) + q @ Vector((rr * math.cos(a), rr * math.sin(a), z)))
            lungo.append((z - primo) / max(1e-9, ultimo - primo))
    for i in range(len(profilo) - 1):
        for k in range(passi):
            a, b = i * passi + k, i * passi + (k + 1) % passi
            facce.append((a, b, b + passi, a + passi))
    facce.append(tuple(reversed(range(passi))))
    facce.append(tuple(range(len(vert) - passi, len(vert))))
    me = bpy.data.meshes.new(nome)
    me.from_pydata([tuple(v) for v in vert], [], facce)
    me.attributes.new("lungo", "FLOAT", "POINT").data.foreach_set("value", np.array(lungo, dtype=np.float32))
    me.materials.append(mat)
    o = bpy.data.objects.new(nome, me)
    coll.objects.link(o)
    M.set_smooth(o)
    m = o.modifiers.new("spigoli", "EDGE_SPLIT")
    m.split_angle = math.radians(38)
    return o


def scatola(nome, centro, assi, misure, coll, mat, smusso=0.0012):
    """Un parallelepipedo smussato: `assi` sono i suoi tre versi."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    R = Matrix([Vector(a).normalized() for a in assi]).transposed()
    for v in bm.verts:
        v.co = Vector(centro) + R @ Vector((v.co.x * misure[0], v.co.y * misure[1], v.co.z * misure[2]))
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(nome, me)
    coll.objects.link(o)
    b = o.modifiers.new("smusso", "BEVEL")
    b.width, b.segments = smusso, 3
    M.set_smooth(o)
    return o


def costruisci(coll):
    """La taglierina, figlia di un nodo vuoto nella terna della mano. Rende il nodo, il getto e la sua luce."""
    root = bpy.data.objects.new("Taglierina_Root", None)
    coll.objects.link(root)
    prima = set(coll.objects)
    blu, nero = mat_plastica("Mat_Taglierina"), mat_plastica("Mat_Taglierina_Nera", (0.010, 0.012, 0.014), 0.52)
    etichetta, buio = mat_piatto("Mat_Taglierina_Etichetta", (0.20, 0.20, 0.17), 0.62), mat_piatto("Mat_Taglierina_Buio", (0.002, 0.002, 0.002), 0.8)
    X = Vector((1, 0, 0))
    base = Vector((0, ASSE[0], ASSE[1]))
    r = R_MANICO
    # il manico: un tubo con il fondo stondato, la riga dello stampo, il collo che entra nella testa
    a, b = MANICO
    giro("Tag_Manico", [(a, r * 0.60), (a + 0.0015, r * 0.86), (a + 0.004, r * 0.97), (a + 0.008, r), (a + 0.0085, r * 0.972), (a + 0.0100, r * 0.972), (a + 0.0105, r),
                        (b - 0.020, r * 1.02), (b - 0.0005, r * 1.04), (b, r * 1.005), (b + 0.0012, r * 1.005), (b + 0.0017, r * 1.05), (b + 0.010, r * 1.02), (b + 0.016, r * 0.8)], base, X, coll, blu)
    # la testa
    c0, c1 = CORPO
    giro("Tag_Testa", [(c0, 0.0115), (c0 + 0.001, 0.0138), (c0 + 0.004, 0.0158), (c0 + 0.011, 0.0168), (0.012, 0.0166), (c1 - 0.012, 0.0158), (c1 - 0.001, 0.0154), (c1, 0.0142)], NODO, AVANTI, coll, blu)
    # la manopola dietro, quella del «minimo»
    giro("Tag_Manopola", [(c0 - 0.0185, 0.0105), (c0 - 0.0180, 0.0122), (c0 - 0.0165, 0.0130), (c0 - 0.0020, 0.0134), (c0 - 0.0015, 0.0115), (c0 + 0.001, 0.0110)], NODO, AVANTI, coll, nero, denti=(c0 - 0.0182, c0 - 0.0018, 16, 0.0011))
    # la ghiera rigata
    g0, g1 = GHIERA
    giro("Tag_Ghiera", [(g0 - 0.0006, 0.0135), (g0, 0.0152), (g0 + 0.0012, 0.0158), (g0 + 0.0016, 0.0158), (g1 - 0.0022, 0.0150), (g1 - 0.0018, 0.0150), (g1 - 0.0008, 0.0142), (g1, 0.0126)], NODO, AVANTI, coll, nero, denti=(g0 + 0.0014, g1 - 0.0020, 26, 0.0009))
    # l'ugello, con la sua parete sottile e il fondo scuro
    u0, u1 = UGELLO
    giro("Tag_Ugello", [(u0 - 0.001, 0.0119)] + [(u0 + (u1 - u0) * k / 14, 0.0119 - 0.0007 * k / 14) for k in range(14)] + [(u1 - 0.0004, 0.0112), (u1, 0.0110), (u1, 0.0101), (u1 - 0.0004, 0.0099), (u1 - 0.012, 0.0099)], NODO, AVANTI, coll, mat_brunito())
    giro("Tag_Elettrodo", [(u0, 0.0040), (u1 - 0.010, 0.0040), (u1 - 0.005, 0.0016), (u1 - 0.0045, 0.0006)], NODO, AVANTI, coll, mat_piatto("Mat_Taglierina_Elettrodo", (0.36, 0.21, 0.12), 0.35, 1.0))
    fianco = Vector((-AVANTI.y, AVANTI.x, 0)).normalized()  # verso l'alto dell'arnese, dalla parte opposta al manico
    Z = Vector((0, 0, 1))
    # il foro dell'ugello e la vite della testa: si vedono dai due lati
    for s in (1, -1):
        lato = (Z * s * 0.80 - fianco * 0.60).normalized()
        giro(f"Tag_Foro_{s}", [(0.0, 0.0022), (0.0004, 0.0021)], NODO + AVANTI * (u0 + 0.008) + lato * 0.01145, lato, coll, buio, passi=32)
        lato = (Z * s * 0.96 + fianco * 0.28).normalized()
        giro(f"Tag_Vite_{s}", [(0.0, 0.0024), (0.0003, 0.0023)], NODO + AVANTI * 0.027 + lato * 0.0158, lato, coll, buio, passi=32)
        # le tre feritoie
        for k in range(3):
            lato = (Z * s * 0.62 + fianco * 0.78).normalized()
            scatola(f"Tag_Feritoia_{s}_{k}", NODO + AVANTI * (0.0235 + 0.0045 * k) + lato * 0.0158, (AVANTI * 0.94 + lato.cross(AVANTI) * 0.34, lato.cross(AVANTI), lato), (0.0013, 0.0085, 0.0012), coll, buio, 0.0004)
        # la striscia di metallo con la matricola, consumata
        lato = (Z * s * 0.30 + fianco * 0.95).normalized()
        if s == 1:
            scatola("Tag_Etichetta", NODO + AVANTI * 0.004 + fianco * 0.01655, (AVANTI, fianco.cross(AVANTI), fianco), (0.024, 0.0055, 0.0009), coll, etichetta, 0.0004)
    # il cursore sul collo del manico, dalla parte dell'indice: la cornice e il tasto rigato
    su = Vector((0, 0.94, 0.34)).normalized()
    di = X.cross(su)
    scatola("Tag_Cornice", base + X * (b - 0.004) + su * (r * 0.99), (X, di, su), (0.030, 0.0125, 0.0060), coll, blu, 0.0016)
    scatola("Tag_Cursore", base + X * (b - 0.005) + su * (r * 1.20), (X, di, su), (0.0165, 0.0082, 0.0044), coll, nero, 0.0010)
    for k in range(5):
        scatola(f"Tag_Riga_{k}", base + X * (b - 0.0098 + 0.0024 * k) + su * (r * 1.345), (X, di, su), (0.0010, 0.0072, 0.0008), coll, nero, 0.0003)
    # il getto, e la luce che fa
    ge = giro("Tag_Getto", [(0.0, 0.0012), (0.002, 0.0013), (GETTO * 0.55, 0.0009), (GETTO, 0.00035)], BOCCA - AVANTI * 0.002, AVANTI, coll, mat_getto(), passi=24)
    ge.visible_shadow = False
    ld = bpy.data.lights.new("Tag_Luce", "POINT")
    ld.color, ld.energy, ld.shadow_soft_size = (0.60, 0.80, 1.0), 1.0, 0.0012
    lu = bpy.data.objects.new("Tag_Luce", ld)
    lu.location = PUNTA - AVANTI * 0.0040
    coll.objects.link(lu)
    for o in set(coll.objects) - prima:
        o.parent = root
    return dict(root=root, getto=ge, luce=lu)


def impugna(g):
    """Le dita del guanto intorno al manico."""
    out = []
    for d in g["scheletro"].dita:
        nome = d["nome"]
        m = np.eye(4)
        if nome == "pollice":
            m = M.rotazione(M.POLLICE_OPP["asse"], POLLICE, d["nocche"][0])
        for j in range(3):
            m = m @ M.rotazione(d["asse"], PRESA[nome][j] - M.RIPOSO[nome][j], d["nocche"][j])
            out.append(m.copy())
    for p in g["parti"]:
        p.posa(out)


def mano_con_taglierina(sc, nome="Mano_Taglierina"):
    """Il guanto di «Vivi» che impugna la taglierina: tutto figlio di `g["root"]`."""
    c = bpy.data.collections.new(nome)
    sc.collection.children.link(c)
    g = M.costruisci_gruppo_mano(c)
    for o in (g["seme"], g["luce_seme"]):
        o.hide_render = True
    impugna(g)
    t = costruisci(c)
    t["root"].parent = g["root"]
    g.update(coll=c, getto=t["getto"], luce=t["luce"], taglierina=t["root"])
    return g


def punta_su(g, dove, verso, pollice):
    """Posa la mano perché la punta del getto stia in `dove` e guardi `verso`, con il pollice dalla parte di `pollice`."""
    b, z = AVANTI.normalized(), Vector((0, 0, 1))
    qui = Matrix((b, z, b.cross(z))).transposed()
    d = Vector(verso).normalized()
    # il verso del palmo (z) nel mondo: perpendicolare a dove punta, con il pollice (x) il più possibile su
    x = Vector(pollice)
    x = (x - d * x.dot(d)).normalized()
    # b sta nel piano xy della mano: la parte di x perpendicolare a b è x - b(b·x), dalla parte di `x`
    zm = x.cross(d).normalized()
    la = Matrix((d, zm, d.cross(zm))).transposed()
    R = la @ qui.inverted()
    g["root"].matrix_world = Matrix.Translation(Vector(dove)) @ R.to_4x4() @ Matrix.Translation(-PUNTA)


def camera(sc, dove, guarda, mm, f, fuoco, su="Y"):
    d = bpy.data.cameras.new("Camera_" + str(len(bpy.data.cameras)))
    d.lens, d.sensor_width, d.clip_start, d.clip_end = mm, 36.0, 0.005, 400.0
    d.dof.use_dof, d.dof.aperture_fstop, d.dof.aperture_blades = f is not None, f or 8.0, 9
    o = bpy.data.objects.new(d.name, d)
    o.location = dove
    o.rotation_euler = (Vector(guarda) - Vector(dove)).to_track_quat("-Z", su).to_euler()
    d.dof.focus_distance = (Vector(fuoco) - Vector(dove)).length
    sc.collection.objects.link(o)
    return o


def lampada(sc, dove, verso, watt, lato, colore, nome="Lampada"):
    l = bpy.data.lights.new(nome, "AREA")
    l.shape, l.size, l.energy, l.color = "DISK", lato, watt, colore
    o = bpy.data.objects.new(nome, l)
    o.location = dove
    o.rotation_euler = (Vector(verso) - Vector(dove)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
    return o


def scena_vuota(w, h, campioni, rimbalzi=6):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    M.attiva_gpu(sc)
    # con i raggi in hardware, se ci sono
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "OPTIX"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
    except TypeError:
        pass
    print("[due] scheda:", prefs.compute_device_type, flush=True)
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.image_settings.file_format = "PNG"
    c = sc.cycles
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = campioni, True, 0.02
    c.use_denoising, c.denoiser, c.denoising_use_gpu = True, "OPENIMAGEDENOISE", True
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = rimbalzi, 3, 4, 4
    c.sample_clamp_indirect = 4.0
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = "AgX"
    sc.world = bpy.data.worlds.new("Buio")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)
    return sc


def ritratto(campioni):
    """La taglierina da sola, posata come nell'immagine dell'autore, e nella mano."""
    sc = scena_vuota(1500, 900, campioni)
    c = bpy.data.collections.new("Taglierina")
    sc.collection.children.link(c)
    t = costruisci(c)
    t["getto"].hide_render = t["luce"].hide_render = True
    # girata come nell'immagine: il manico a sinistra, verso chi guarda; l'ugello a destra
    t["root"].rotation_euler = (math.pi, 0, 0)
    t["root"].location = (0, 0, 2 * ASSE[1])
    bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, ASSE[1] - 0.0172))
    bpy.context.active_object.data.materials.append(mat_piatto("Piano", (0.16, 0.18, 0.19), 0.85))
    lampada(sc, (0.10, 0.45, 0.65), (0.03, -0.09, 0.03), 9.0, 0.35, (0.80, 0.92, 1.0))
    lampada(sc, (-0.5, -0.6, 0.5), (0.03, -0.09, 0.03), 1.2, 0.6, (0.70, 0.86, 1.0))
    sc.camera = camera(sc, (-0.030, -0.345, 0.185), (0.040, -0.100, 0.026), 50.0, 5.6, (0.05, -0.10, 0.05))
    sc.render.filepath = str(TMP / "taglierina.png")
    bpy.ops.render.render(write_still=True)
    for o in list(c.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    g = mano_con_taglierina(sc)
    g["getto"].hide_render = g["luce"].hide_render = True
    for i, dove in enumerate(((0.02, 0.10, 0.42), (0.30, 0.34, 0.20), (0.05, 0.42, -0.10))):
        bpy.data.objects["Plane"].hide_render = True
        sc.camera = camera(sc, dove, (0.02, 0.075, 0.02), 42.0, None, (0, 0.07, 0.02), su="Y")
        sc.render.filepath = str(TMP / f"impugnata-{i}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    TMP.mkdir(parents=True, exist_ok=True)
    if "ritratto" in ARG:
        ritratto(int(ARG[ARG.index("--campioni") + 1]) if "--campioni" in ARG else 96)
