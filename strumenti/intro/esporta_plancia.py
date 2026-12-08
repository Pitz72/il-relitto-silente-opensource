# ============================================================================
#  La plancia della Santa Maria per l'intro del gioco (documento 09, §21):
#  prende il modello fotorealistico con il poster sulla paratia sinistra
#  (cabina_spaziale_poster_fotorealistica.blend), apre il foro reale dell'oblò
#  nella paratia, aggiunge i tre tasti fisici sotto lo schermo verde (spia
#  rossa della prossimità e relè del faro), cuoce in Cycles la base PBR, la
#  luce indiretta (GI) e il panorama dei riflessi interni, ed esporta:
#    app/public/intro/plancia/plancia.bin     forma e coordinate UV (28 B/vert)
#    app/public/intro/plancia/plancia.json    camera, oblò, schermi e luci
#    app/public/intro/plancia/base.webp       albedo 2K della cabina
#    app/public/intro/plancia/luce.webp       luce diffusa Cycles (HDR cod.)
#    app/public/intro/plancia/pbr.webp        ruvidezza, metallo, emissivo
#    app/public/intro/plancia/ambiente.webp   panorama interno dei riflessi
#    app/public/intro/plancia/poster.webp     poster «SILENCE DOES NOT EXIST»
#    app/public/intro/plancia/lcd_centro.webp display passivo opaco centrale
#    app/public/intro/plancia/lcd_sinistra.webp mini-display sinistro
#    app/public/intro/plancia/pannelli.webp   atlante 3×3 di schermi e targhe
#  Con --lente rende anche app/public/intro/plancia.webp (1280 × 535), la
#  stessa identica plancia 3D con il fuso nero nell'oblò e il radar verde per
#  l'ovale in alto a destra e il raccordo finale della scena H. Con
#  --solo-lente rende soltanto quella, e non tocca gli altri file.
#
#  Uso (Blender 5.2 LTS senza finestra):
#    blender --background --python strumenti/intro/esporta_plancia.py -- [--lente | --solo-lente] [--campioni 96]
#
#  Assi nel file .bin: metri, mano destra WebGL (x destra, y alto, z verso la
#  camera; la paratia con l'oblò sta su z ≈ 0, la camera su z ≈ +2,72).
# ============================================================================
import json
import math
import os
import struct
import subprocess
import sys
from array import array
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

QUI = Path(__file__).resolve().parent
RADICE = QUI.parents[1]
USCITA = RADICE / "app" / "public" / "intro" / "plancia"
GREZZI = QUI / "uscita_plancia"
SORGENTE = os.environ.get(
    "RELITTO_PLANCIA_BLEND",
    r"c:\Users\Utente\Downloads\TEST 3D\cabina_spaziale_poster_fotorealistica.blend",
)

# Tipi di materiale nel quarto ottetto del colore vertice (aC.a * 255):
#   0  cabina generica (base.webp + pbr.webp + luce.webp)
#   1  poster sulla paratia sinistra (poster.webp + luce.webp)
#   2  LCD passivo opaco centrale (lcd_centro.webp + luce.webp, zero retroilluminazione)
#   3  mini-display sinistro sotto vetro lucido (lcd_sinistra.webp + lieve retroilluminazione)
#   4  atlante pannelli emissivi/stampati (pannelli.webp: 4 CRT destra, ambra sinistra, manometri, etichette)
#   5  schermo verde del radar (tessitura viva disegnata a ogni fotogramma in WebGL2)
#   6  vetri ottici trasparenti (passata trasparente con riflessi Fresnel e ambiente)
#   7  spia rossa della prossimità sotto il monitor verde (dinamica in WebGL2)
#   8  tasto relè del faro sotto il monitor verde (dinamico in WebGL2)
#   9  plafoniere e filamento spia arancione (emissivi pieni, sempre accesi)
TIPO_CABINA = 0
TIPO_POSTER = 1
TIPO_LCD_CENTRO = 2
TIPO_LCD_SINISTRA = 3
TIPO_PANNELLI = 4
TIPO_RADAR = 5
TIPO_VETRO = 6
TIPO_SPIA_ROSSA = 7
TIPO_RELE = 8
TIPO_EMISSIVO = 9

# Celle dell'atlante 3×3 pannelli.webp (colonna, riga dal basso 0..2, emissivo?)
ATLANTE_PANNELLI = {
    "Mat_Screen_RightWave1": (0, 2, True),
    "Mat_Screen_RightEngine": (1, 2, True),
    "Mat_Screen_RightWave2": (2, 2, True),
    "Mat_Screen_RightDualbox": (0, 1, True),
    "Mat_Screen_LeftAmber": (1, 1, True),
    "Mat_Gauge_Dial": (2, 1, False),
    "Mat_Canister_Label": (0, 0, False),
    "Mat_Hazard_Decal": (1, 0, False),
}

MAT_VETRI = {
    "Mat_Photo_Glass_Porthole",
    "Mat_Photo_Glass_CRT",
    "Mat_Photo_Display_Glass_Gloss",
    "Mat_Clear_Glass",
    "Mat_Photo_Beacon_Glass",
}

MAT_EMISSIVI = {
    "Mat_Ceiling_Light",
    "Mat_Photo_Beacon_Filament",
}


def in_scena(v):
    """Da Blender (x destra, y avanti, z alto) a WebGL (x destra, y alto, z verso camera)."""
    return (float(v[0]), float(v[2]), float(-v[1]))


def attiva_cuda():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for modo in ("CUDA", "OPTIX"):
        try:
            prefs.compute_device_type = modo
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type != "CPU"]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type != "CPU"
                sc.cycles.device = "GPU"
                print(f"[plancia] GPU Cycles attiva: {modo}", flush=True)
                return
        except Exception:
            continue
    sc.cycles.device = "CPU"


def prepara_scena():
    """Apre il foro reale dell'oblò nella paratia, toglie l'immagine orbitale e aggiunge i tasti sotto il radar."""
    # 1. Via il vecchio disco radar dell'oblò, la sua guarnizione chiusa (sostituita dal tubo interno pulito),
    #    la luce azzurra finta, la paratia dietro la camera e il box volumetrico
    for nome in ("Oblo_Display_Orbitale", "Oblo_Guarnizione", "Luce_Oblo_Radar", "Paratia_Posteriore", "Atmosfera_Cabina_Volume"):
        ob = bpy.data.objects.get(nome)
        if ob:
            bpy.data.objects.remove(ob, do_unlink=True)

    # 2. Foro circolare largo nella sola Paratia_Frontale (r = 0,350 m, completamente nascosto dietro
    #    Oblo_Cornice_Principale che copre da r = 0,307 a r = 0,415: zero facce di booleana visibili!)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=64, radius1=0.350, radius2=0.350, depth=0.60
    )
    me_taglio = bpy.data.meshes.new("_Taglio_Oblo")
    bm.to_mesh(me_taglio)
    bm.free()
    taglio = bpy.data.objects.new("_Taglio_Oblo", me_taglio)
    taglio.location = Vector((0.44, 0.0, 1.45))
    taglio.rotation_euler = Euler((math.pi / 2.0, 0.0, 0.0), "XYZ")
    bpy.context.scene.collection.objects.link(taglio)
    bpy.context.view_layer.update()

    ob_b = bpy.data.objects.get("Paratia_Frontale")
    if ob_b:
        mod = ob_b.modifiers.new("Foro_Oblo", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.solver = "EXACT"
        mod.object = taglio
        bpy.context.view_layer.objects.active = ob_b
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(taglio, do_unlink=True)

    # 3. Tubo d'acciaio scuro nello spessore dietro la cornice (parte esattamente da y = +0,005 dove finisce
    #    Oblo_Cornice_Principale con r = 0,3070: continuità millimetrica, zero compenetrazioni e zero z-fighting!)
    col_oblo = bpy.data.collections.get("03_Oblo_Orbitale") or bpy.context.scene.collection
    bm = bmesh.new()
    segs = 64
    r_in, r_out = 0.3070, 0.355
    y0, y1 = 0.0052, 0.115
    anelli = []
    for rad, yy in ((r_in, y0), (r_in, y1), (r_out, y1), (r_out, y0)):
        anelli.append([bm.verts.new((0.44 + math.cos(i * math.tau / segs) * rad, yy, 1.45 + math.sin(i * math.tau / segs) * rad)) for i in range(segs)])
    for i in range(segs):
        j = (i + 1) % segs
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new((anelli[k][i], anelli[k][j], anelli[kn][j], anelli[kn][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_t = bpy.data.meshes.new("Oblo_Tubo_Interno")
    bm.to_mesh(me_t)
    bm.free()
    tubo = bpy.data.objects.new("Oblo_Tubo_Interno", me_t)
    tubo.data.materials.append(bpy.data.materials["Mat_Dark_Bezel"])
    col_oblo.objects.link(tubo)
    tubo.data.polygons.foreach_set("use_smooth", [True] * len(tubo.data.polygons))
    tubo.data.update()

    # 3b. Vetro curvo ottico dell'oblò rifatto a misura esatta (r = 0,3065) dentro il collo cilindrico della cornice
    #     (bordo a y = -0,007, cupola dolce verso la cabina a y = -0,017): nessuna compenetrazione col cono metallico!
    vecchio_vetro = bpy.data.objects.get("Oblo_Vetro_Curvo_Ottico")
    mat_vetro = vecchio_vetro.data.materials[0] if (vecchio_vetro and vecchio_vetro.data.materials) else bpy.data.materials.get("Mat_Photo_Glass_Porthole")
    if vecchio_vetro:
        bpy.data.objects.remove(vecchio_vetro, do_unlink=True)
    bm = bmesh.new()
    anelli_v = 12
    segs_v = 64
    r_vetro = 0.3065
    v_centro = bm.verts.new((0.44, -0.017, 1.45))
    cerchi = []
    for a_i in range(1, anelli_v + 1):
        f = a_i / anelli_v
        rr = r_vetro * f
        yy = -0.017 + 0.010 * (f * f)
        cerchi.append([bm.verts.new((0.44 + math.cos(i * math.tau / segs_v) * rr, yy, 1.45 + math.sin(i * math.tau / segs_v) * rr)) for i in range(segs_v)])
    uv_lay = bm.loops.layers.uv.new("UVMap")
    for i in range(segs_v):
        j = (i + 1) % segs_v
        f0 = bm.faces.new((v_centro, cerchi[0][j], cerchi[0][i]))
        for lp in f0.loops:
            dx = (lp.vert.co.x - 0.44) / (2.0 * r_vetro) + 0.5
            dz = (lp.vert.co.z - 1.45) / (2.0 * r_vetro) + 0.5
            lp[uv_lay].uv = (dx, dz)
    for a_i in range(anelli_v - 1):
        for i in range(segs_v):
            j = (i + 1) % segs_v
            fa = bm.faces.new((cerchi[a_i][i], cerchi[a_i][j], cerchi[a_i + 1][j], cerchi[a_i + 1][i]))
            for lp in fa.loops:
                dx = (lp.vert.co.x - 0.44) / (2.0 * r_vetro) + 0.5
                dz = (lp.vert.co.z - 1.45) / (2.0 * r_vetro) + 0.5
                lp[uv_lay].uv = (dx, dz)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_v = bpy.data.meshes.new("Oblo_Vetro_Curvo_Ottico")
    bm.to_mesh(me_v)
    bm.free()
    vetro_ob = bpy.data.objects.new("Oblo_Vetro_Curvo_Ottico", me_v)
    if mat_vetro:
        vetro_ob.data.materials.append(mat_vetro)
    col_oblo.objects.link(vetro_ob)
    vetro_ob.data.polygons.foreach_set("use_smooth", [True] * len(vetro_ob.data.polygons))
    vetro_ob.data.update()

    # 4. I tre piccoli tasti sulla cornice bassa del monitor verde (spento, relè ambra del faro, spia rossa prossimità)
    mon_root = bpy.data.objects.get("Monitor_Verde_Root")
    col_con = bpy.data.collections.get("05_Console_Controllo") or bpy.context.scene.collection
    m_spia = bpy.data.materials.new("Mat_Spia_Prossimita")
    m_spia.use_nodes = True
    m_rele = bpy.data.materials.new("Mat_Tasto_Rele")
    m_rele.use_nodes = True
    punti_tasti = {}
    if mon_root:
        for nome, tx, mat in (
            ("Monitor_Verde_Tasto_Aux", 0.068, bpy.data.materials["Mat_Dark_Bezel"]),
            ("Monitor_Verde_Tasto_Rele", 0.092, m_rele),
            ("Monitor_Verde_Spia_Rossa", 0.116, m_spia),
        ):
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=Vector((0.015, 0.008, 0.010)), verts=bm.verts)
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.0012, segments=2, affect="EDGES", clamp_overlap=True)
            me = bpy.data.meshes.new(nome)
            bm.to_mesh(me)
            bm.free()
            ob = bpy.data.objects.new(nome, me)
            ob.location = Vector((tx, -0.060, -0.105))
            ob.data.materials.append(mat)
            col_con.objects.link(ob)
            ob.parent = mon_root
        bpy.context.view_layer.update()
        for chiave, nome in (("spiaRossa", "Monitor_Verde_Spia_Rossa"), ("rele", "Monitor_Verde_Tasto_Rele")):
            ob = bpy.data.objects[nome]
            punti_tasti[chiave] = in_scena(ob.matrix_world.translation)
    return punti_tasti


def trova_principled(mat):
    if not mat or not mat.use_nodes:
        return None
    for n in mat.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            return n
    return None


def raccogli_immagini_originali():
    """Salva su disco le texture eroi nitide (poster, LCD centrale, mini-LCD sinistro, pannelli 3×3)."""
    GREZZI.mkdir(parents=True, exist_ok=True)
    # Estrai le immagini impacchettate dai materiali
    estratte = {}
    nomi_mat = [
        "Mat_Poster_Paper_Photo",
        "Mat_Screen_CenterLCD",
        "Mat_Photo_Mod2_Display",
        *ATLANTE_PANNELLI.keys(),
    ]
    for mn in nomi_mat:
        m = bpy.data.materials.get(mn)
        if not m or not m.use_nodes:
            continue
        # Per Mat_Screen_CenterLCD prendi l'immagine sRGB (photo_mod3_passive_lcd.png), non la grana Non-Color
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image and n.image.colorspace_settings.name == "sRGB":
                out_p = GREZZI / f"src_{mn}.png"
                img = n.image
                old_fmt = img.file_format
                img.filepath_raw = str(out_p)
                img.file_format = "PNG"
                img.save()
                img.file_format = old_fmt
                estratte[mn] = str(out_p)
                break
    return estratte


def unisci_opachi_per_cottura():
    """
    Crea una copia valutata e unita di tutte le mesh opache della cabina (esclusi vetri trasparenti),
    conservando UVMap originale e generando una seconda mappa UV_Luce senza sovrapposizioni per la cottura Cycles.
    """
    dg = bpy.context.evaluated_depsgraph_get()
    copie = []
    # Mappa nome oggetto -> mesh valutata (teniamo anche i nomi per i vetri separati!)
    vetri_objs = []
    for ob in list(bpy.data.objects):
        if ob.type != "MESH" or ob.hide_render:
            continue
        mat = ob.data.materials[0] if ob.data.materials else None
        mn = mat.name if mat else ""
        if mn in MAT_VETRI:
            vetri_objs.append(ob)
            continue
        # Crea mesh valutata con modificatori applicati
        val = ob.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(val, preserve_all_data_layers=True, depsgraph=dg)
        me.transform(ob.matrix_world)
        # Assicurati che esista UVMap originale (anche vuota) prima del join!
        if not me.uv_layers:
            me.uv_layers.new(name="UVMap")
        else:
            me.uv_layers[0].name = "UVMap"
            while len(me.uv_layers) > 1:
                me.uv_layers.remove(me.uv_layers[-1])
        # Rinomina/aggiungi canale UV_Luce
        me.uv_layers.new(name="UV_Luce")
        # Inverti V sulle mappe console che usavano Mapping Scale Y = -1 (Mod1 ambra, Mod2 mini-LCD, Mod3 LCD)
        if mn in ("Mat_Screen_LeftAmber", "Mat_Photo_Mod2_Display", "Mat_Screen_CenterLCD"):
            uv0 = me.uv_layers["UVMap"].data
            for d in uv0:
                d.uv.y = 1.0 - d.uv.y
        c_ob = bpy.data.objects.new(f"_Bake_{ob.name}", me)
        bpy.context.scene.collection.objects.link(c_ob)
        copie.append((c_ob, ob.name))

    # Nascondi gli originali opachi durante la cottura, così non si fanno auto-ombra a vicenda!
    nascosti = []
    for ob in bpy.data.objects:
        if ob.type == "MESH" and not ob.name.startswith("_Bake_"):
            mat = ob.data.materials[0] if ob.data.materials else None
            if not mat or mat.name not in MAT_VETRI:
                nascosti.append((ob, ob.hide_render))
                ob.hide_render = True
            else:
                # Anche i vetri non devono bloccare la cottura diffusa della console/oblò
                nascosti.append((ob, ob.hide_render))
                ob.hide_render = True

    # Unisci tutte le copie in un solo oggetto _Cabina_Forno
    bpy.ops.object.select_all(action="DESELECT")
    for c_ob, _ in copie:
        c_ob.select_set(True)
    bpy.context.view_layer.objects.active = copie[0][0]
    bpy.ops.object.join()
    forno = bpy.context.view_layer.objects.active
    forno.name = "_Cabina_Forno"

    # Genera UV_Luce pulita (Smart UV Project, zero sovrapposizioni)
    forno.data.uv_layers.active = forno.data.uv_layers["UV_Luce"]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(62.0), island_margin=0.005, area_weight=1.0, correct_aspect=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"[plancia] Mesh unita per cottura: {len(forno.data.vertices)} vertici, {len(forno.data.polygons)} facce", flush=True)
    return forno, vetri_objs, nascosti


def cuoci_mappa(forno, img, tipo_bake, pass_filter=None, campioni=16, margine=8):
    sc = bpy.context.scene
    sc.cycles.samples = campioni
    sc.cycles.use_adaptive_sampling = campioni >= 32
    sc.cycles.adaptive_threshold = 0.015
    sc.cycles.use_denoising = campioni >= 32
    sc.render.bake.margin = margine
    sc.render.bake.margin_type = "EXTEND"
    sc.render.bake.use_selected_to_active = False

    # Assicura che ogni materiale del forno abbia un nodo immagine attivo puntato su `img` con UV_Luce!
    nodi_temp = []
    for mat in forno.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        for n in nt.nodes:
            n.select = False
        uv_n = nt.nodes.new("ShaderNodeUVMap")
        uv_n.uv_map = "UV_Luce"
        tex_n = nt.nodes.new("ShaderNodeTexImage")
        tex_n.image = img
        nt.links.new(uv_n.outputs["UV"], tex_n.inputs["Vector"])
        tex_n.select = True
        nt.nodes.active = tex_n
        nodi_temp.append((nt, uv_n, tex_n))

    bpy.ops.object.select_all(action="DESELECT")
    forno.select_set(True)
    bpy.context.view_layer.objects.active = forno
    forno.data.uv_layers.active = forno.data.uv_layers["UV_Luce"]

    kwargs = {"type": tipo_bake}
    if pass_filter is not None:
        kwargs["pass_filter"] = pass_filter
    bpy.ops.object.bake(**kwargs)

    for nt, uv_n, tex_n in nodi_temp:
        nt.nodes.remove(tex_n)
        nt.nodes.remove(uv_n)


def salva_immagine_float(img, path_exr):
    img.filepath_raw = str(path_exr)
    img.file_format = "OPEN_EXR"
    img.save()


def salva_immagine_png(img, path_png):
    img.filepath_raw = str(path_png)
    img.file_format = "PNG"
    img.save()


def cuoci_tutte_le_mappe(forno, campioni_luce=96):
    """
    Cuoce 4 mappe Cycles in GREZZI:
      1. base.png      (2048x2048 sRGB)  albedo puro di ogni superficie (indipendente da Metallic!)
      2. pbr.png       (2048x2048 lin.)  R = ruvidezza, G = metallo, B = 1
      3. luce.exr      (2048x2048 HDR)   irradianza diffusa diretta+indiretta Cycles (senza radar verde!)
      4. ambiente.exr  (512x256 HDR)     panorama 360° equirettangolare dei riflessi interni
    """
    GREZZI.mkdir(parents=True, exist_ok=True)
    LATO = 2048

    # Salva lo stato dei collegamenti originali dei materiali
    salvati = []
    for mat in forno.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
        bsdf = trova_principled(mat)
        if not out:
            continue
        surf_src = out.inputs["Surface"].links[0].from_socket if out.inputs["Surface"].is_linked else None
        salvati.append((mat, nt, out, bsdf, surf_src))

    # --- 1. BASE (ALBEDO PURO VIA EMIT: esatto anche su metalli 90%!) ---
    print("[plancia] Cottura 1/4: albedo 2K…", flush=True)
    temp_nodi = []
    for mat, nt, out, bsdf, surf_src in salvati:
        em = nt.nodes.new("ShaderNodeEmission")
        if bsdf:
            bc = bsdf.inputs["Base Color"]
            if bc.is_linked:
                nt.links.new(bc.links[0].from_socket, em.inputs["Color"])
            else:
                em.inputs["Color"].default_value = bc.default_value
        else:
            em.inputs["Color"].default_value = (0.05, 0.05, 0.05, 1.0)
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        temp_nodi.append((nt, [em]))

    img_base = bpy.data.images.new("_Bake_Base", LATO, LATO, alpha=False, float_buffer=False)
    img_base.colorspace_settings.name = "sRGB"
    cuoci_mappa(forno, img_base, "EMIT", campioni=8, margine=16)
    salva_immagine_png(img_base, GREZZI / "base.png")

    for nt, ns in temp_nodi:
        for n in ns:
            nt.nodes.remove(n)

    # --- 2. PBR (R = Roughness, G = Metallic, B = 1.0 via EMIT lineare!) ---
    print("[plancia] Cottura 2/4: mappa PBR (ruvidezza + metallo) 2K…", flush=True)
    temp_nodi = []
    for mat, nt, out, bsdf, surf_src in salvati:
        em = nt.nodes.new("ShaderNodeEmission")
        comb = nt.nodes.new("ShaderNodeCombineColor")
        if bsdf:
            r_in = bsdf.inputs["Roughness"]
            m_in = bsdf.inputs["Metallic"]
            if r_in.is_linked:
                nt.links.new(r_in.links[0].from_socket, comb.inputs["Red"])
            else:
                comb.inputs["Red"].default_value = r_in.default_value
            if m_in.is_linked:
                nt.links.new(m_in.links[0].from_socket, comb.inputs["Green"])
            else:
                comb.inputs["Green"].default_value = m_in.default_value
        else:
            comb.inputs["Red"].default_value = 0.5
            comb.inputs["Green"].default_value = 0.0
        comb.inputs["Blue"].default_value = 1.0
        nt.links.new(comb.outputs["Color"], em.inputs["Color"])
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        temp_nodi.append((nt, [em, comb]))

    img_pbr = bpy.data.images.new("_Bake_PBR", LATO, LATO, alpha=False, float_buffer=True)
    img_pbr.colorspace_settings.name = "Non-Color"
    cuoci_mappa(forno, img_pbr, "EMIT", campioni=4, margine=16)
    salva_immagine_float(img_pbr, GREZZI / "pbr.exr")

    for nt, ns in temp_nodi:
        for n in ns:
            nt.nodes.remove(n)

    # Ripristina i materiali originali per luce e panorama
    for mat, nt, out, bsdf, surf_src in salvati:
        if surf_src:
            nt.links.new(surf_src, out.inputs["Surface"])

    # --- 3. LUCE (IRRADIANZA CYCLES GI DIRETTA + INDIRETTA, SENZA LUCE DINAMICA DEL RADAR VERDE!) ---
    print(f"[plancia] Cottura 3/4: irradianza Cycles GI 2K ({campioni_luce} campioni)…", flush=True)
    luce_radar = bpy.data.objects.get("Luce_Monitor_Verde")
    old_en_radar = luce_radar.data.energy if luce_radar else 0.0
    if luce_radar:
        luce_radar.data.energy = 0.0

    # Spegni anche l'emissivo del monitor verde durante la cottura GI (in WebGL2 il radar illumina dal vivo!)
    m_diag = bpy.data.materials.get("Mat_Screen_DiagGreen")
    bsdf_diag = trova_principled(m_diag)
    old_em_diag = bsdf_diag.inputs["Emission Strength"].default_value if bsdf_diag else 0.0
    if bsdf_diag:
        bsdf_diag.inputs["Emission Strength"].default_value = 0.0

    # Temporaneamente azzera Metallic per ottenere irradianza diffusa pulita senza buchi neri su acciaio/anelli!
    met_salvati = []
    for mat, nt, out, bsdf, _ in salvati:
        if bsdf:
            m_in = bsdf.inputs["Metallic"]
            if m_in.is_linked:
                src = m_in.links[0].from_socket
                nt.links.remove(m_in.links[0])
                met_salvati.append((nt, m_in, src, None))
            else:
                met_salvati.append((nt, m_in, None, m_in.default_value))
            m_in.default_value = 0.0

    img_luce = bpy.data.images.new("_Bake_Luce", LATO, LATO, alpha=False, float_buffer=True)
    img_luce.colorspace_settings.name = "Non-Color"
    cuoci_mappa(forno, img_luce, "DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, campioni=campioni_luce, margine=16)
    salva_immagine_float(img_luce, GREZZI / "luce.exr")

    # Ripristina Metallic e luce radar
    for nt, m_in, src, val in met_salvati:
        if src:
            nt.links.new(src, m_in)
        elif val is not None:
            m_in.default_value = val
    if luce_radar:
        luce_radar.data.energy = old_en_radar
    if bsdf_diag:
        bsdf_diag.inputs["Emission Strength"].default_value = old_em_diag

    # --- 4. PANORAMA AMBIENTE 360° PER RIFLESSI REALI IN WEBGL2 ---
    print("[plancia] Cottura 4/4: panorama 360° dei riflessi interni…", flush=True)
    sc = bpy.context.scene
    old_cam = sc.camera
    old_rx, old_ry = sc.render.resolution_x, sc.render.resolution_y
    old_fmt = sc.render.image_settings.file_format
    old_cm = sc.render.image_settings.color_mode
    old_use_comp = sc.use_nodes
    old_comp_grp = getattr(sc, "compositing_node_group", None)

    cd = bpy.data.cameras.new("_Cam_Ambiente")
    cd.type = "PANO"
    cd.panorama_type = "EQUIRECTANGULAR"
    co = bpy.data.objects.new("_Cam_Ambiente", cd)
    # Al centro della cabina davanti a console, oblò e poster
    co.location = Vector((0.0, -1.15, 1.38))
    co.rotation_euler = Euler((math.pi / 2.0, 0.0, 0.0), "XYZ")
    sc.collection.objects.link(co)
    sc.camera = co
    sc.render.resolution_x = 512
    sc.render.resolution_y = 256
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_mode = "RGB"
    sc.use_nodes = False
    if hasattr(sc, "compositing_node_group"):
        sc.compositing_node_group = None
    sc.render.filepath = str(GREZZI / "ambiente.exr")
    bpy.ops.render.render(write_still=True)

    sc.camera = old_cam
    sc.render.resolution_x, sc.render.resolution_y = old_rx, old_ry
    sc.render.image_settings.file_format = old_fmt
    sc.render.image_settings.color_mode = old_cm
    sc.use_nodes = old_use_comp
    if hasattr(sc, "compositing_node_group"):
        sc.compositing_node_group = old_comp_grp
    bpy.data.objects.remove(co, do_unlink=True)


def classifica_materiale(mn):
    if mn == "Mat_Poster_Paper_Photo":
        return TIPO_POSTER
    if mn == "Mat_Screen_CenterLCD":
        return TIPO_LCD_CENTRO
    if mn == "Mat_Photo_Mod2_Display":
        return TIPO_LCD_SINISTRA
    if mn in ATLANTE_PANNELLI:
        return TIPO_PANNELLI
    if mn == "Mat_Screen_DiagGreen":
        return TIPO_RADAR
    if mn in MAT_VETRI:
        return TIPO_VETRO
    if mn == "Mat_Spia_Prossimita":
        return TIPO_SPIA_ROSSA
    if mn == "Mat_Tasto_Rele":
        return TIPO_RELE
    if mn in MAT_EMISSIVI:
        return TIPO_EMISSIVO
    return TIPO_CABINA


def esporta_binario(forno, vetri_objs, punti_tasti):
    """
    Scrive app/public/intro/plancia/plancia.bin e plancia.json.
    Formato vertice (28 ottetti):
      pos  3f  (12 B)  coordinate in metri (x destra, y alto, z verso camera)
      nor  4b  ( 4 B)  normale normalizzata xyz + sottotipo in w
      uv0  2H  ( 4 B)  UV primaria (poster/LCD/pannelli/radar/vetri; riga 0 in alto)
      uv1  2H  ( 4 B)  UV della cottura Cycles (base/luce/pbr; riga 0 in alto)
      col  4B  ( 4 B)  tinta/parametri rgb + tipo materiale in a
    """
    USCITA.mkdir(parents=True, exist_ok=True)
    posto, punti, opachi, vetri = {}, bytearray(), array("I"), array("I")

    def add_vert(pos, nor, uv0, uv1, col, tipo, sub=0):
        u0 = max(0, min(65535, round(uv0[0] * 65535)))
        v0 = max(0, min(65535, round(uv0[1] * 65535)))
        u1 = max(0, min(65535, round(uv1[0] * 65535)))
        v1 = max(0, min(65535, round(uv1[1] * 65535)))
        dati = struct.pack(
            "<3f4b4H4B",
            pos[0], pos[1], pos[2],
            max(-127, min(127, round(nor[0] * 127))),
            max(-127, min(127, round(nor[1] * 127))),
            max(-127, min(127, round(nor[2] * 127))),
            max(-127, min(127, sub)),
            u0, v0, u1, v1,
            col[0], col[1], col[2], tipo,
        )
        idx = posto.get(dati)
        if idx is None:
            idx = len(posto)
            posto[dati] = idx
            punti.extend(dati)
        return idx

    # 1. Tutti gli opachi da _Cabina_Forno
    me = forno.data
    me.calc_loop_triangles()
    uv0_l = me.uv_layers["UVMap"].data
    uv1_l = me.uv_layers["UV_Luce"].data
    mats = list(me.materials)

    for tri in me.loop_triangles:
        m_idx = tri.material_index
        mat = mats[m_idx] if m_idx < len(mats) else None
        mn = mat.name if mat else ""
        tipo = classifica_materiale(mn)
        sub = 0
        col = (255, 255, 255)
        if mn in ATLANTE_PANNELLI:
            cx, cy, is_em = ATLANTE_PANNELLI[mn]
            sub = 1 if is_em else 0
            # Trasforma uv0 nella cella 3x3 corrispondente (con margine interno 1% per evitare sbavature)
        elif mn == "Mat_Ceiling_Light":
            col = (224, 240, 255)
            sub = 1
        elif mn == "Mat_Photo_Beacon_Filament":
            col = (255, 108, 22)
            sub = 2

        for li in tri.loops:
            v = me.vertices[me.loops[li].vertex_index].co
            n = me.corner_normals[li].vector.normalized()
            u0x, u0y = uv0_l[li].uv[0], uv0_l[li].uv[1]
            if mn in ATLANTE_PANNELLI:
                cx, cy, _ = ATLANTE_PANNELLI[mn]
                u0x = (cx + 0.015 + max(0.0, min(1.0, u0x)) * 0.97) / 3.0
                u0y = (cy + 0.015 + max(0.0, min(1.0, u0y)) * 0.97) / 3.0
            # Nelle immagini WebGL la riga 0 è in alto -> 1 - v
            uv0 = (max(0.0, min(1.0, u0x)), max(0.0, min(1.0, 1.0 - u0y)))
            uv1 = (max(0.0, min(1.0, uv1_l[li].uv[0])), max(0.0, min(1.0, 1.0 - uv1_l[li].uv[1])))
            opachi.append(add_vert(in_scena(v), in_scena(n), uv0, uv1, col, tipo, sub))

    # 2. Tutti i vetri fisici ottici (passata trasparente separata!)
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in vetri_objs:
        # Rimetti temporaneamente visibile per valutare Solidify/Subsurf
        old_h = ob.hide_render
        ob.hide_render = False
        val = ob.evaluated_get(dg)
        m_v = val.to_mesh()
        m_v.calc_loop_triangles()
        mn = ob.data.materials[0].name if ob.data.materials else ""
        # sottotipo vetro: 1 = oblò curvo, 2 = vetro lucido Mod2/Mod1 (riflesso forte), 3 = cupola arancione spia, 0 = vetro CRT/manometri
        if mn == "Mat_Photo_Glass_Porthole":
            sub = 1
            col = (210, 226, 240)
        elif mn == "Mat_Photo_Display_Glass_Gloss":
            sub = 2
            col = (232, 244, 255)
        elif mn == "Mat_Photo_Beacon_Glass":
            sub = 3
            col = (255, 92, 18)
        else:
            sub = 0
            col = (215, 232, 228)
        uv_l = m_v.uv_layers[0].data if m_v.uv_layers else None
        mw = ob.matrix_world
        mg = mw.to_3x3()
        for tri in m_v.loop_triangles:
            for li in tri.loops:
                p = mw @ m_v.vertices[m_v.loops[li].vertex_index].co
                n = (mg @ m_v.corner_normals[li].vector).normalized()
                uv0 = (max(0.0, min(1.0, uv_l[li].uv[0])), max(0.0, min(1.0, 1.0 - uv_l[li].uv[1]))) if uv_l else (0.5, 0.5)
                vetri.append(add_vert(in_scena(p), in_scena(n), uv0, uv0, col, TIPO_VETRO, sub))
        val.to_mesh_clear()
        ob.hide_render = old_h

    bin_path = USCITA / "plancia.bin"
    with open(bin_path, "wb") as f:
        f.write(struct.pack("<4s3I", b"PLN1", len(posto), len(opachi), len(vetri)))
        f.write(punti)
        f.write(opachi.tobytes())
        f.write(vetri.tobytes())

    # Calcola i dati esatti di camera, oblò, schermi e luci per plancia.json
    cam = bpy.data.objects["Camera_Principale"]
    cam_pos = in_scena(cam.location)
    # Direzione forward della camera in Blender (-Z locale) -> WebGL
    cam_avanti = in_scena((cam.matrix_world.to_3x3() @ Vector((0.0, 0.0, -1.0))).normalized())
    cam_fov_x = 2.0 * math.atan((cam.data.sensor_width * 0.5) / cam.data.lens)

    def centro_mesh(nome):
        o = bpy.data.objects.get(nome)
        if not o:
            return [0.0, 0.0, 0.0]
        pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
        c = sum(pts, Vector((0, 0, 0))) / len(pts)
        return [round(x, 4) for x in in_scena(c)]

    dati = {
        "che cosa": "La plancia 3D della Santa Maria con il poster, per l'intro del gioco (documento 09, §21). Assi WebGL: x destra, y alto, z verso camera, in metri.",
        "vertici": len(posto),
        "triangoliOpachi": len(opachi) // 3,
        "triangoliVetri": len(vetri) // 3,
        "cameraPrincipale": {
            "pos": [round(x, 4) for x in cam_pos],
            "avanti": [round(x, 5) for x in cam_avanti],
            "fovOrizzontaleGradi": round(math.degrees(cam_fov_x), 3),
        },
        "oblo": {
            "centro": [0.44, 1.45, 0.012],
            "raggio": 0.307,
        },
        "radar": {
            "centro": centro_mesh("Monitor_Verde_Schermo"),
            "spiaRossa": [round(x, 4) for x in punti_tasti.get("spiaRossa", (0.496, 0.925, 0.340))],
            "rele": [round(x, 4) for x in punti_tasti.get("rele", (0.472, 0.925, 0.340))],
        },
        "poster": {
            "centro": centro_mesh("Poster_Silenzio"),
        },
        "luci": {
            "plafonieraSX": [round(x, 4) for x in in_scena(bpy.data.objects["Luce_Plafoniera_SX"].matrix_world.translation)],
            "plafonieraDX": [round(x, 4) for x in in_scena(bpy.data.objects["Luce_Plafoniera_DX"].matrix_world.translation)],
            "spiaArancione": [round(x, 4) for x in in_scena(bpy.data.objects["Luce_Spia_Arancione_SX"].matrix_world.translation)],
        },
    }
    (USCITA / "plancia.json").write_text(json.dumps(dati, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"[plancia] Esportato {bin_path.name}: {len(posto)} vertici, {len(opachi)//3} tri opachi, {len(vetri)//3} tri vetri ({bin_path.stat().st_size/1e6:.2f} MB)", flush=True)


def schermo_del_reattore():
    """
    Lo schermo del reattore com'è nel gioco quando è al minimo (documento 43, §22): una linea ambra piatta sulla sua
    griglia, la stessa che disegna plancia3d.ts, al posto dell'icona del motore d'automobile che sta nel modello.
    """
    import numpy as np

    n = 512
    v, u = (np.mgrid[0:n, 0:n].astype(np.float32) + 0.5) / n
    d = np.abs(v - 0.5)
    griglia = np.maximum(np.abs((u * 8 + 0.5) % 1 - 0.5) < 0.016, np.abs((v * 10 + 0.5) % 1 - 0.5) < 0.020)
    linea = np.clip((0.0185 - d) / 0.008, 0.0, 1.0)
    orlo = np.clip(np.minimum(u, 1 - u) / 0.06, 0.0, 1.0)
    col = np.array([0.0040, 0.0013, 0.0003]) + griglia[..., None] * np.array([0.020, 0.0070, 0.0012])
    col = col + orlo[..., None] * (
        linea[..., None] * np.array([1.0, 0.36, 0.05])
        + np.exp(-d * d / 0.0012)[..., None] * np.array([0.11, 0.034, 0.004])
        + np.exp(-d / 0.09)[..., None] * np.array([0.013, 0.0040, 0.0005])
    )
    col = np.clip(col, 0.0, 1.0)
    srgb = np.where(col <= 0.0031308, col * 12.92, 1.055 * np.power(np.maximum(col, 1e-8), 1 / 2.4) - 0.055)
    px = np.ones((n, n, 4), dtype=np.float32)
    px[:, :, :3] = srgb
    im = bpy.data.images.new("Schermo_Reattore", n, n, alpha=False, float_buffer=False)
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = str(GREZZI / "schermo_reattore.png")
    im.file_format = "PNG"
    im.save()
    for nodo in bpy.data.materials["Mat_Screen_RightEngine"].node_tree.nodes:
        if nodo.type == "TEX_IMAGE":
            nodo.image = im
    # la lucetta ambra faceva brillare l'icona; quella e la verde degli altri schermi si vedono attraverso il vetro curvo,
    # e sullo schermo scuro farebbero un velo e una macchia
    for nome in ("Luce_Schermo_Motore_DX", "CRT_Alto_DX_Engine_Vetro_Curvo"):
        bpy.data.objects[nome].hide_render = True


def rendi_plancia_lente(forno, nascosti):
    """
    Rende la plancia 3D con il poster, il radar a fosforo acceso, la spia rossa e l'oblò trasparente
    a 1280 × 535 (Cycles 192 campioni) per app/public/intro/plancia.webp (l'ovale in alto a destra).
    """
    print("[plancia] Render Cycles 1280×535 per l'ovale in alto a destra (plancia.webp)…", flush=True)
    # Genera la texture statica del radar a fosforo (identica a plancia.ts) tramite il Python di sistema
    radar_png = GREZZI / "radar_statico.png"
    script_rad = GREZZI / "_radar.py"
    script_rad.write_text(
        r'''import math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

out = sys.argv[1]
w, h = 640, 448
img = Image.new("RGB", (w, h), (3, 14, 7))
d = ImageDraw.Draw(img)
cx, cy, R = int(w * 0.38), int(h * 0.52), int(h * 0.40)
verde = (145, 255, 170)
for f in (1.0, 0.66, 0.33):
    rr = int(R * f)
    d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=(42, 130, 68), width=3)
d.line((cx - R, cy, cx + R, cy), fill=(36, 110, 58), width=2)
d.line((cx, cy - R, cx, cy + R), fill=(36, 110, 58), width=2)
ang = 0.85
for i in range(65):
    a = ang - i * 0.022
    v = int(170 * (1.0 - i / 65.0) ** 2.2)
    d.line((cx, cy, cx + math.cos(a) * R, cy - math.sin(a) * R), fill=(24, v, 46), width=4)
d.line((cx, cy, cx + math.cos(ang) * R, cy - math.sin(ang) * R), fill=(205, 255, 215), width=4)
echi = [(100, 0.42), (128, 0.71), (151, 0.33), (205, 0.86), (236, 0.55), (262, 0.24), (301, 0.78), (338, 0.62)]
for gr, rr in echi:
    a = math.radians(gr)
    px, py = cx + math.cos(a) * R * rr, cy + math.sin(a) * R * rr
    d.ellipse((px - 5, py - 5, px + 5, py + 5), fill=verde)
d.arc((cx - int(R * 1.06), cy - int(R * 1.06), cx + int(R * 1.06), cy + int(R * 1.06)), start=-55, end=10, fill=(242, 178, 61), width=4)
font = ImageFont.truetype("C:/Windows/Fonts/consolab.ttf", 28)
tx = int(w * 0.80)
d.text((tx, int(h * 0.22)), "CONTATTO", fill=verde, font=font, anchor="mm")
d.text((tx, int(h * 0.34)), "N.ID.", fill=verde, font=font, anchor="mm")
d.text((tx, int(h * 0.56)), "ECO", fill=(120, 200, 140), font=font, anchor="mm")
d.text((tx, int(h * 0.68)), "— —", fill=(242, 178, 61), font=font, anchor="mm")
glow = img.filter(ImageFilter.GaussianBlur(5))
arr = np.clip(np.asarray(img, dtype=np.float32) + np.asarray(glow, dtype=np.float32) * 0.55, 0, 255)
arr[::4, :, :] *= 0.76
Image.fromarray(arr.astype(np.uint8), "RGB").save(out)
''',
        encoding="utf-8",
    )
    subprocess.run(["python", str(script_rad), str(radar_png)], check=True)

    # Applica la texture radar allo schermo verde e accendi la spia rossa di prossimità
    m_diag = bpy.data.materials.get("Mat_Screen_DiagGreen")
    if m_diag and m_diag.use_nodes:
        im_r = bpy.data.images.load(str(radar_png), check_existing=True)
        for n in m_diag.node_tree.nodes:
            if n.type == "TEX_IMAGE":
                n.image = im_r
            elif n.type == "BSDF_PRINCIPLED":
                n.inputs["Emission Strength"].default_value = 2.4
    m_spia = bpy.data.materials.get("Mat_Spia_Prossimita")
    if m_spia and m_spia.use_nodes:
        b = trova_principled(m_spia)
        if b:
            b.inputs["Base Color"].default_value = (0.95, 0.14, 0.08, 1.0)
            b.inputs["Emission Color"].default_value = (1.0, 0.16, 0.10, 1.0)
            b.inputs["Emission Strength"].default_value = 7.0
    m_rele = bpy.data.materials.get("Mat_Tasto_Rele")
    if m_rele and m_rele.use_nodes:
        b = trova_principled(m_rele)
        if b:
            b.inputs["Base Color"].default_value = (0.95, 0.56, 0.14, 1.0)
            b.inputs["Emission Color"].default_value = (1.0, 0.58, 0.14, 1.0)
            b.inputs["Emission Strength"].default_value = 3.2

    # Ripristina gli oggetti reali (con oblò bucato e tasti nuovi!), ma nascondi il vetro dell'oblò
    # così il buco dell'oblò esce con alfa 0 pulito e poi sopra lo spazio componiamo il riflesso freddo!
    for ob, old_h in nascosti:
        ob.hide_render = old_h
    if forno:
        forno.hide_render = True
    vetro_oblo = bpy.data.objects.get("Oblo_Vetro_Curvo_Ottico")
    if vetro_oblo:
        vetro_oblo.hide_render = True
    schermo_del_reattore()

    sc = bpy.context.scene
    sc.camera = bpy.data.objects["Camera_Principale"]
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 535
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.cycles.samples = 192
    sc.cycles.adaptive_threshold = 0.012
    sc.cycles.use_denoising = True
    sc.cycles.film_transparent_glass = True
    sc.cycles.film_transparent_roughness = 0.35
    sc.render.filepath = str(GREZZI / "plancia_lente_rgba.png")
    bpy.ops.render.render(write_still=True)


def comprimi_e_componi(estratte, fai_lente, solo_lente=False):
    """Converte gli EXR cotti con numpy e chiama il Python di sistema (Pillow) per WebP, atlante e plancia.webp."""
    import numpy as np

    def exr_a_png_cod(exr_path, png_path, scala_hdr=None):
        im = bpy.data.images.load(str(exr_path))
        w, h = im.size
        buf = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        arr = buf.reshape((h, w, 4))
        if scala_hdr is not None:
            arr[:, :, :3] = np.sqrt(np.clip(arr[:, :, :3] / float(scala_hdr), 0.0, 1.0))
        else:
            arr[:, :, :3] = np.clip(arr[:, :, :3], 0.0, 1.0)
        arr[:, :, 3] = 1.0
        out = bpy.data.images.new("_Cod", w, h, alpha=False, float_buffer=False)
        out.colorspace_settings.name = "Non-Color"
        out.pixels.foreach_set(arr.ravel())
        out.filepath_raw = str(png_path)
        out.file_format = "PNG"
        out.save()
        bpy.data.images.remove(out)
        bpy.data.images.remove(im)

    if not solo_lente:
        exr_a_png_cod(GREZZI / "pbr.exr", GREZZI / "pbr.png", scala_hdr=None)
        exr_a_png_cod(GREZZI / "luce.exr", GREZZI / "luce_cod.png", scala_hdr=4.0)
        exr_a_png_cod(GREZZI / "ambiente.exr", GREZZI / "ambiente_cod.png", scala_hdr=6.0)

    # Usa il Python di sistema con Pillow per WebP snelli, atlante 3×3 e composizione plancia.webp!
    script_post = GREZZI / "_post.py"
    dati_post = {
        "grezzi": str(GREZZI),
        "uscita": str(USCITA),
        "intro": str(RADICE / "app" / "public" / "intro"),
        "estratte": estratte,
        "atlante": {k: [v[0], v[1]] for k, v in ATLANTE_PANNELLI.items()},
        "fai_lente": fai_lente,
        "solo_lente": solo_lente,
    }
    (GREZZI / "_post.json").write_text(json.dumps(dati_post), encoding="utf-8")
    script_post.write_text(
        r'''import json, math, os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

D = json.loads(Path(__file__).with_name("_post.json").read_text(encoding="utf-8"))
G = Path(D["grezzi"])
U = Path(D["uscita"])
INTRO = Path(D["intro"])
EST = D["estratte"]

def salva_webp(src, dst, size=None, q=86, lossless=False):
    im = Image.open(src).convert("RGB")
    if size and im.size != tuple(size):
        im = im.resize(tuple(size), Image.Resampling.LANCZOS)
    im.save(dst, "WEBP", quality=q, method=6, lossless=lossless)
    print(f"[webp] {dst.name}: {im.size} ({dst.stat().st_size/1024:.0f} KB)")

if not D["solo_lente"]:
    salva_webp(G / "base.png", U / "base.webp", (2048, 2048), q=86)
    salva_webp(G / "pbr.png", U / "pbr.webp", (1024, 1024), q=90)
    salva_webp(G / "luce_cod.png", U / "luce.webp", (1024, 1024), q=90)
    salva_webp(G / "ambiente_cod.png", U / "ambiente.webp", (512, 256), q=90)

    if "Mat_Poster_Paper_Photo" in EST:
        salva_webp(EST["Mat_Poster_Paper_Photo"], U / "poster.webp", (768, 1075), q=88)
    if "Mat_Screen_CenterLCD" in EST:
        salva_webp(EST["Mat_Screen_CenterLCD"], U / "lcd_centro.webp", (1024, 432), q=88)
    if "Mat_Photo_Mod2_Display" in EST:
        salva_webp(EST["Mat_Photo_Mod2_Display"], U / "lcd_sinistra.webp", (512, 310), q=88)

    # Atlante 3×3 dei pannelli (1024×1024): cella (cx, cy) con cy=0 in basso in coordinate UV Blender -> riga (2-cy) in PIL!
    cella = 342
    atl = Image.new("RGB", (cella * 3, cella * 3), (8, 10, 12))
    for mn, (cx, cy) in D["atlante"].items():
        p = EST.get(mn)
        if not p or not os.path.exists(p):
            continue
        im = Image.open(p).convert("RGB").resize((cella, cella), Image.Resampling.LANCZOS)
        atl.paste(im, (cx * cella, (2 - cy) * cella))
    atl.resize((1024, 1024), Image.Resampling.LANCZOS).save(U / "pannelli.webp", "WEBP", quality=86, method=6)
    print(f"[webp] pannelli.webp: 1024x1024 ({(U / 'pannelli.webp').stat().st_size/1024:.0f} KB)")

# Se richiesto, componi app/public/intro/plancia.webp (1280×535) per l'ovale in alto a destra e il raccordo finale di H!
if D["fai_lente"] and (G / "plancia_lente_rgba.png").exists():
    fg = Image.open(G / "plancia_lente_rgba.png").convert("RGBA")
    W, H = fg.size
    # Sfondo spazio + fuso nero coerente con il visore di gioco (stelle fredde + massa nera sul lato destro dell'oblò)
    rng = np.random.default_rng(1972)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # Trova il centro e raggio del buco trasparente dell'oblò nella resa RGBA
    alfa = np.asarray(fg)[:, :, 3]
    buco = alfa < 160
    ys, xs = np.where(buco)
    if len(xs) > 100:
        cx, cy = float(xs.mean()), float(ys.mean())
        r_oblo = float(math.sqrt(len(xs) / math.pi))
    else:
        cx, cy, r_oblo = W * 0.585, H * 0.455, H * 0.145
    bg = np.zeros((H, W, 3), dtype=np.float32)
    # Blu notte profondo + scia morbida della Via Lattea diagonale
    u = (xx - cx) / max(r_oblo, 1.0)
    v = (yy - cy) / max(r_oblo, 1.0)
    banda = np.exp(-((u * 0.62 + v * 0.78 + 0.18) / 0.38) ** 2)
    bg[:, :, 0] = 4.0 + 18.0 * banda
    bg[:, :, 1] = 8.0 + 26.0 * banda
    bg[:, :, 2] = 16.0 + 44.0 * banda
    # Stelle fini nel campo dell'oblò
    for _ in range(380):
        sx = int(cx + rng.uniform(-1.15, 1.15) * r_oblo)
        sy = int(cy + rng.uniform(-1.15, 1.15) * r_oblo)
        if 0 <= sx < W and 0 <= sy < H:
            lum = float(min(255.0, 28.0 / max(rng.random(), 0.08)))
            tint = (0.86, 0.93, 1.0) if rng.random() > 0.15 else (1.0, 0.86, 0.72)
            bg[sy, sx, 0] = min(255.0, bg[sy, sx, 0] + lum * tint[0])
            bg[sy, sx, 1] = min(255.0, bg[sy, sx, 1] + lum * tint[1])
            bg[sy, sx, 2] = min(255.0, bg[sy, sx, 2] + lum * tint[2])
    # Il fuso nero (la massa aliena) che mangia le stelle dal fianco destro dell'oblò (identico al visore attuale!)
    fuso = ((u - 0.68) ** 2 / (0.85 ** 2) + (v + 0.06) ** 2 / (0.68 ** 2)) < 1.0
    bg[fuso] = 0.0
    # Riflesso freddo ad arco sul vetro curvo dell'oblò + leggera ombra del tubo sul bordo
    rad_n = np.hypot(u, v)
    ombra_bordo = np.clip((rad_n - 0.78) / 0.22, 0.0, 1.0) ** 2.2 * 0.72
    bg *= (1.0 - ombra_bordo)[..., None]
    arco = np.exp(-((np.hypot(u * 0.5 + 0.5 - 0.62, v * 0.5 + 0.5 - 0.70) - 0.62) / 0.055) ** 2) * np.clip((0.15 - u) / 0.6, 0.0, 1.0) * np.clip((0.15 - v) / 0.6, 0.0, 1.0)
    bg += arco[..., None] * np.array([22.0, 28.0, 34.0])
    sfondo = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
    comp = Image.alpha_composite(sfondo, fg).convert("RGB")
    out_lente = INTRO / "plancia.webp"
    comp.save(out_lente, "WEBP", quality=86, method=6)
    print(f"[webp] {out_lente}: {comp.size} ({out_lente.stat().st_size/1024:.0f} KB), oblo=({cx:.1f},{cy:.1f},r={r_oblo:.1f})")
''',
        encoding="utf-8",
    )
    subprocess.run(["python", str(script_post)], check=True)


def main():
    arg = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    campioni = int(arg[arg.index("--campioni") + 1]) if "--campioni" in arg else 96
    solo_lente = "--solo-lente" in arg
    fai_lente = "--lente" in arg or solo_lente

    bpy.ops.wm.open_mainfile(filepath=SORGENTE)
    attiva_cuda()
    punti_tasti = prepara_scena()
    if solo_lente:
        GREZZI.mkdir(parents=True, exist_ok=True)
        rendi_plancia_lente(None, [])
        comprimi_e_componi({}, True, solo_lente=True)
        print("[plancia] Vista dell'ovale rifatta.", flush=True)
        return
    estratte = raccogli_immagini_originali()
    forno, vetri_objs, nascosti = unisci_opachi_per_cottura()
    cuoci_tutte_le_mappe(forno, campioni_luce=campioni)
    esporta_binario(forno, vetri_objs, punti_tasti)
    if fai_lente:
        rendi_plancia_lente(forno, nascosti)
    comprimi_e_componi(estratte, fai_lente)
    print("[plancia] Esportazione completata.", flush=True)


if __name__ == "__main__":
    main()
