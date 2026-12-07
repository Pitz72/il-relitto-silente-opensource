"""L'airlock 3D del finale «Vivi» (progettazione/43-le-scene-dei-finali.md): la camera di compensazione
della Santa Maria con una sola tuta e un solo casco rimasti (William ha appena tolto i propri), più la
caduta in prima persona (POV) verso la griglia metallica del pavimento su «Il pavimento si avvicina. Dormo.».

Si lancia dentro Blender, senza finestra:

    blender --background --python strumenti/finali/airlock.py -- [--solo-base] [--campioni N]

Apre il sorgente originale `airlock_camera_compensazione.blend` senza modificarlo, rimuove la tuta e il casco
anteriori (`Tuta_1_Anteriore`, `Casco_1_Anteriore`), salva la variante separata `airlock_finale_una_tuta.blend`
e rende in Cycles:
  - `app/public/finali/vivi/airlock-base.webp` (1920 × 804): vista POV in piedi nell'airlock;
  - `app/public/finali/vivi/airlock-caduta/000..059.webp` (1280 × 536): 60 fotogrammi 3D della caduta verso la griglia.
"""
import math
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

RADICE = Path(__file__).resolve().parents[2]
SRC_BLEND = Path(r"C:\Users\Utente\Downloads\TEST 3D\airlock_camera_compensazione.blend")
DST_BLEND = Path(r"C:\Users\Utente\Downloads\TEST 3D\airlock_finale_una_tuta.blend")
OUT_PUB = RADICE / "app" / "public" / "finali" / "vivi"
OUT_CADUTA = OUT_PUB / "airlock-caduta"
OUT_TMP = Path(__file__).resolve().parent / "uscita" / "airlock"

ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SOLO_BASE = "--solo-base" in ARG
SOLO_CADUTA = "--solo-caduta" in ARG
CAMPIONI_BASE = int(ARG[ARG.index("--campioni") + 1]) if "--campioni" in ARG else 128
CAMPIONI_CADUTA = int(ARG[ARG.index("--campioni-caduta") + 1]) if "--campioni-caduta" in ARG else 36
FOTOGRAMMI = 60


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


def rimuovi_prefissi(prefissi):
    da_togliere = set()
    for o in list(bpy.data.objects):
        if any(o.name.startswith(p) for p in prefissi):
            da_togliere.add(o)
            # Includi eventuali figli nella gerarchia
            pila = [o]
            while pila:
                cur = pila.pop()
                for ch in cur.children:
                    if ch not in da_togliere:
                        da_togliere.add(ch)
                        pila.append(ch)
    nomi = sorted(o.name for o in da_togliere)
    for o in da_togliere:
        bpy.data.objects.remove(o, do_unlink=True)
    print(f"[airlock] rimossi {len(nomi)} oggetti ({', '.join(prefissi)})")


def posa_pov(cam_obj, cam_data, u):
    """Posa della camera POV nell'airlock: u = 0 in piedi, u = 1 a terra sulla griglia metallica."""
    u = max(0.0, min(1.0, u))
    # Cedimento fisico sulle ginocchia: parte piano, poi accelera verso la griglia
    k = u ** 1.65
    # Leggero sbandamento iniziale della testa mentre manca l'equilibrio
    sbanda = math.sin(u * math.pi) * (1.0 - 0.5 * u)

    loc0 = Vector((0.06, -3.50, 1.48))
    loc1 = Vector((0.24, -2.35, 0.17))
    loc = loc0.lerp(loc1, k) + Vector((-0.07 * sbanda, 0.0, -0.04 * sbanda))

    tgt0 = Vector((-0.06, -0.10, 1.24))
    tgt1 = Vector((-0.24, -1.10, 0.04))
    tgt = tgt0.lerp(tgt1, k) + Vector((-0.06 * sbanda, 0.0, -0.08 * sbanda))

    cam_obj.location = loc
    q_look = (tgt - loc).to_track_quat("-Z", "Y")
    roll = math.radians(34.0 * k + 3.5 * sbanda)
    m_roll = Matrix.Rotation(roll, 4, "Z")
    cam_obj.rotation_euler = (q_look.to_matrix().to_4x4() @ m_roll).to_euler()

    # Profondità di campo: nitido in piedi, poi la vista si offusca fisicamente durante la caduta
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = 2.45 * (1.0 - k) + 0.32 * k
    cam_data.dof.aperture_fstop = 5.6 * (1.0 - k) + 0.95 * k


def converti_webp(src_png: Path, dst_webp: Path, q: int):
    dst_webp.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src_png), "-c:v", "libwebp", "-quality", str(q), str(dst_webp)],
        check=True,
    )


def main():
    bpy.ops.wm.open_mainfile(filepath=str(SRC_BLEND))
    sc = bpy.context.scene
    print("[airlock] scheda:", attiva_gpu(sc))

    # 1. Rimuovi la tuta anteriore e il suo casco (William li ha appena indossati fuori!)
    rimuovi_prefissi(("Tuta_1_Anteriore", "Casco_1_Anteriore"))

    # 2. Atmosfera cinematografica leggermente più raccolta, coerente con la plancia 3D del gioco
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = -0.32

    # 3. Camera POV dedicata (lasciando intatte le camere originali)
    cam_data = bpy.data.cameras.new("Camera_POV_Finale")
    cam_data.lens = 15.5
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.03
    cam_data.clip_end = 40.0
    cam_obj = bpy.data.objects.new("Camera_POV_Finale", cam_data)
    sc.collection.objects.link(cam_obj)
    posa_pov(cam_obj, cam_data, 0.0)
    sc.camera = cam_obj

    # Salva la nuova versione separata del file Blender
    bpy.ops.wm.save_as_mainfile(filepath=str(DST_BLEND))
    print("[airlock] salvata variante separata:", DST_BLEND)

    OUT_TMP.mkdir(parents=True, exist_ok=True)
    OUT_PUB.mkdir(parents=True, exist_ok=True)
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.022
    sc.cycles.seed = 1972
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.render.use_persistent_data = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "8"

    # 4. Render vista base POV ad alta definizione (2,39:1 = 1920 × 804)
    if not SOLO_CADUTA:
        sc.render.resolution_x, sc.render.resolution_y = 1920, 804
        sc.cycles.samples = CAMPIONI_BASE
        posa_pov(cam_obj, cam_data, 0.0)
        png_base = OUT_TMP / "airlock-base.png"
        sc.render.filepath = str(png_base)
        bpy.ops.render.render(write_still=True)
        converti_webp(png_base, OUT_PUB / "airlock-base.webp", 86)
        print("[airlock] pronto:", OUT_PUB / "airlock-base.webp", flush=True)

    if SOLO_BASE:
        # Rende anche metà caduta e fine caduta per verifica rapida inquadratura
        sc.render.resolution_x, sc.render.resolution_y = 1280, 536
        sc.cycles.samples = 36
        for tag, u in (("caduta_meta", 0.50), ("caduta_fine", 1.00)):
            posa_pov(cam_obj, cam_data, u)
            p = OUT_TMP / f"{tag}.png"
            sc.render.filepath = str(p)
            bpy.ops.render.render(write_still=True)
            print(f"[airlock] verifica {tag} -> {p}", flush=True)
        return

    # 5. Sequenza POV caduta 3D verso il pavimento (60 fotogrammi fluidi, 1280 × 536)
    OUT_CADUTA.mkdir(parents=True, exist_ok=True)
    (OUT_TMP / "caduta").mkdir(parents=True, exist_ok=True)
    sc.render.resolution_x, sc.render.resolution_y = 1280, 536
    sc.cycles.samples = CAMPIONI_CADUTA
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.adaptive_threshold = 0.025
    for i in range(FOTOGRAMMI):
        u = i / (FOTOGRAMMI - 1)
        posa_pov(cam_obj, cam_data, u)
        png_f = OUT_TMP / "caduta" / f"{i:03d}.png"
        sc.render.filepath = str(png_f)
        bpy.ops.render.render(write_still=True)
        converti_webp(png_f, OUT_CADUTA / f"{i:03d}.webp", 80)
        if i % 10 == 0 or i == FOTOGRAMMI - 1:
            print(f"[airlock] caduta {i + 1}/{FOTOGRAMMI} (u={u:.2f})", flush=True)
    print("[airlock] sequenza caduta pronta in:", OUT_CADUTA, flush=True)


if __name__ == "__main__":
    main()
