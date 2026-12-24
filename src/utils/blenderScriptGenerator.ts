import { type HouseParams, computeRoofPitchDeg } from './houseConfig';

function hexToLinearTuple(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2) || '80', 16) / 255;
  const g = parseInt(clean.slice(2, 4) || '80', 16) / 255;
  const b = parseInt(clean.slice(4, 6) || '80', 16) / 255;
  const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return `(${toLin(r).toFixed(4)}, ${toLin(g).toFixed(4)}, ${toLin(b).toFixed(4)}, 1.0)`;
}

/**
 * Generates a complete, self-contained, idempotent Blender 4.x Python (bpy) script
 * modeling the 1-story 6.00 × 10.00 m house per AR-01, AR-03, and the existing photo.
 */
export function generateBlenderScript(params: HouseParams): string {
  const pitchDeg = computeRoofPitchDeg(params).toFixed(2);
  const f = (n: number) => Number(n).toFixed(3);
  const isGolden = params.lightingPreset === 'golden_hour';

  return `"""
================================================================================
RUMAH TINGGAL 1 LANTAI (6,00 x 10,00 m) — SCRIPT BLENDER 4.x / 5.x (bpy)
================================================================================
Acuan:
  - Denah AR-01 (tata ruang & perabot CAM_Denah)
  - Tampak Depan AR-03 (dimensi struktur, elevasi, kemiringan atap)
  - Foto Eksisting (warna, material, taman depan, tali air, detail fasad)

Koordinat:
  - Unit: Meter (skala 1:1)
  - Origin (0, 0, 0): Sudut depan-kiri lahan
  - +X = Kanan (0 .. ${f(params.lotWidth)})
  - +Y = Ke Belakang (0 .. ${f(params.lotDepth)})
  - +Z = Atas (Z=0.000 = Muka Tanah)

ASUMSI DESAIN (ditetapkan sebelum pemodelan):
  1. Kedalaman ruang kanan mengikuti brief eksplisit:
     K. Tidur 1 (Y=3.20–5.60), K. Tidur 2 (Y=5.60–8.00), K. Mandi (Y=8.00–10.00).
     (AR-01 mencantumkan 2.50 / 2.50 / 1.80 — variabel di bawah mudah diubah.)
  2. Area depan kanan mengikuti foto eksisting berupa taman rumput + bak beton
     ekspos (bukan teras bermeja-kursi seperti gambar konsep AR-01).
  3. Elevasi lantai utama +${f(params.floorZ)} m (sesuai AR-03 & brief);
     lantai K. Mandi turun ${f(Math.abs(params.bathroomStep))} m menjadi +${f(params.floorZ + params.bathroomStep)} m.
  4. Tali air kanan terdiri dari 1 garis horizontal di Z=+${f(params.ringBalkZ)} m
     dan 6 garis vertikal (termasuk tepi sudut X=3.00 m dan tepi kolom kanan)
     mengikuti kemiringan atap (${pitchDeg}°).
  5. Jendela kanan berukuran ~0.60 x 2.00 m ditempatkan di dekat kolom kanan
     (jarak ~0.20 m dari tepi dalam kolom kanan).
  6. Plat nomor rumah dan plat motor dibuat polos tanpa teks/merek asli.
  7. HDRI menggunakan fallback Sky Texture (Nishita) jika HDRI_PATH tidak ada.
  8. Script idempoten: menjalankan ulang akan membersihkan koleksi proyek lama
     tanpa membuat objek duplikat.

Cara menjalankan di Blender 4.x:
  1. Buka Scripting tab -> New / Open file .py ini.
  2. Sesuaikan variabel konfigurasi (terutama HDRI_PATH & LIGHTING_PRESET).
  3. Tekan Run Script (Alt+P).
  4. Untuk merender semua kamera otomatis ke PNG, ubah RENDER_ALL = True.
================================================================================
"""

import bpy
import bmesh
import math
import os
import random
from mathutils import Vector, Matrix, Euler

# ==============================================================================
# 01. VARIABEL DIMENSI, MATERIAL & KONFIGURASI RENDER
# ==============================================================================

LOT_W = ${f(params.lotWidth)}             # Lebar lahan (X)
LOT_D = ${f(params.lotDepth)}            # Panjang lahan (Y)

Z_GROUND = 0.000             # Muka tanah
Z_FLOOR = ${f(params.floorZ)}            # Lantai rumah & teras (+0.25)
Z_BATH_OFFSET = ${f(params.bathroomStep)}       # Penurunan lantai kamar mandi (-0.05)
Z_RING_BALK = ${f(params.ringBalkZ)}        # Ring balk / bawah kanopi (+3.20)
Z_COL_TOP = ${f(params.colTopZ)}          # Puncak kolom fasad (+3.70)
Z_RIDGE = ${f(params.ridgeZ)}            # Nok atap (+5.80)

WALL_T = ${f(params.wallThick)}             # Tebal dinding standar
PORTAL_W = ${f(params.portalWidth)}           # Lebar muka portal emas-zaitun
PORTAL_FRONT_Y = ${f(params.portalFrontY)}     # Bidang depan portal
CANOPY_T = ${f(params.canopyThick)}           # Tebal kanopi beton kiri
DADO_H = ${f(params.dadoHeight)}             # Tinggi lis terakota dari muka tanah

Y_LIVING_FRONT = ${f(params.livingFrontY)}     # Dinding depan ruang tamu
Y_BED1_FRONT = ${f(params.bed1FrontY)}       # Dinding depan kamar tidur 1
Y_BED_SPLIT = 5.600          # Dinding pemisah K. Tidur 1 & 2
Y_REAR_SPLIT = 8.000         # Dinding pemisah R. Tamu/KT2 dengan Dapur/KM
X_MID = 3.000                # Garis tengah rumah & nok atap
X_BATH_SPLIT = 4.200         # Dinding pemisah Dapur & K. Mandi

ROOF_OVERHANG_FRONT = 0.140  # Overstek genteng di depan portal
ROOF_OVERHANG_SIDE = 0.080   # Overstek samping genteng terhadap kolom luar
ROOF_OVERHANG_BACK = 0.350   # Overstek atap belakang
ROOF_SLOPE_RAD = math.atan2(Z_RIDGE - Z_COL_TOP, X_MID)  # ~${pitchDeg} deg
BEVEL_W = 0.004              # Bevel 4 mm (rentang 3–5 mm) untuk semua tepi keras

# Warna material (Hex)
HEX_PORTAL = "${params.colorPortal}"
HEX_WHITE = "${params.colorWhite}"
HEX_TERRACOTTA = "${params.colorTerracotta}"
HEX_ROOF = "${params.colorRoofTile}"
HEX_MAHOGANY = "${params.colorMahogany}"

# Pencahayaan & Render
LIGHTING_PRESET = "${isGolden ? 'golden_hour' : 'daylight'}"  # "daylight" atau "golden_hour"
HDRI_PATH = r"${params.hdriPath}"  # Ganti dengan path lokal file .hdr / .exr Anda
RENDER_SAMPLES = ${Math.round(params.samples)}
RES_X = ${Math.round(params.resX)}
RES_Y = ${Math.round(params.resY)}
CUTAWAY_Z = ${f(params.cutawayZ)}            # Elevasi potongan CAM_Denah
USE_GEONODES_GRASS = ${params.useGeoNodesGrass ? 'True' : 'False'}
RENDER_ALL = False           # Set True untuk batch render 7 PNG otomatis
OUTPUT_DIR = bpy.path.abspath("//renders_rumah_6x10")

ROOT_COL_NAME = "RUMAH_6x10_PROJECT"
COLLECTION_NAMES = [
    "00_Site_Context",
    "01_Structure_Walls",
    "02_Portal_Roof",
    "03_Doors_Windows",
    "04_Interior_Furniture",
    "05_Landscape_Grass",
    "06_Props_Scooter",
    "07_Lighting",
    "08_Cameras",
]

random.seed(42)

# ==============================================================================
# 02. UTILITAS & PEMBERSIHAN IDEMPOTEN
# ==============================================================================

def hex_to_linear(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


def remove_collection_tree(col):
    for child in list(col.children):
        remove_collection_tree(child)
    for obj in list(col.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(col)


def setup_collections():
    existing = bpy.data.collections.get(ROOT_COL_NAME)
    if existing:
        remove_collection_tree(existing)
    # Bersihkan data orphan dari run sebelumnya agar file tetap ringan
    for datablocks in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights, bpy.data.curves):
        for db in list(datablocks):
            if db.users == 0 and db.name.startswith(("R610_", "MAT_", "CAM_", "SUN_", "LIGHT_")):
                datablocks.remove(db)

    root = bpy.data.collections.new(ROOT_COL_NAME)
    bpy.context.scene.collection.children.link(root)
    cols = {}
    for name in COLLECTION_NAMES:
        c = bpy.data.collections.new(name)
        root.children.link(c)
        cols[name] = c
    return cols


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_bsdf_input(bsdf, names, value):
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


def add_bevel(bm, width=BEVEL_W, segments=2):
    if width <= 0 or len(bm.edges) == 0:
        return
    try:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=width,
            segments=segments,
            profile=0.5,
            affect='EDGES',
            clamp_overlap=True,
        )
    except Exception:
        pass


def make_box(name, x0, x1, y0, y1, z0, z1, mat, col, bevel=BEVEL_W, segs=2):
    if abs(x1 - x0) < 1e-4 or abs(y1 - y0) < 1e-4 or abs(z1 - z0) < 1e-4:
        return None
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    cx, cy, cz = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5
    sx, sy, sz = abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    if bevel > 0:
        add_bevel(bm, min(bevel, min(sx, sy, sz) * 0.22), segs)
    mesh = bpy.data.meshes.new(f"R610_{name}")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, col)


def make_prism_y(name, pts_xz, y0, y1, mat, col, bevel=BEVEL_W):
    """Extrusi poligon 2D (bidang X-Z) sepanjang sumbu Y dari y0 ke y1."""
    bm = bmesh.new()
    front_verts = [bm.verts.new((x, y0, z)) for (x, z) in pts_xz]
    face_front = bm.faces.new(front_verts)
    res = bmesh.ops.extrude_face_region(bm, geom=[face_front])
    extruded_verts = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0.0, y1 - y0, 0.0), verts=extruded_verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        add_bevel(bm, bevel, 2)
    mesh = bpy.data.meshes.new(f"R610_{name}")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, col)


def make_cylinder(name, loc, radius, depth, rot_euler, mat, col, verts=24, bevel=0.002):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=verts,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    if bevel > 0:
        add_bevel(bm, min(bevel, radius * 0.25, depth * 0.25), 2)
    mesh = bpy.data.meshes.new(f"R610_{name}")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot_euler
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, col)


def roof_z_at_x(x):
    return Z_RIDGE - abs(x - X_MID) * math.tan(ROOF_SLOPE_RAD)


# ==============================================================================
# 03. MATERIAL PROSEDURAL (PRINCIPLED BSDF — BLENDER 4.x)
# ==============================================================================

def build_materials():
    mats = {}

    def new_mat(name):
        m = bpy.data.materials.new(name)
        if bpy.app.version < (5, 0, 0) and hasattr(m, "use_nodes"):
            m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (600, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (250, 0)
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return m, nt, bsdf, out

    def add_world_coord(nt, scale=(1.0, 1.0, 1.0)):
        tc = nt.nodes.new("ShaderNodeTexCoord")
        tc.location = (-900, 0)
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.location = (-700, 0)
        mp.inputs["Scale"].default_value = scale
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        return mp.outputs["Vector"]

    # 1. Cat Portal Emas-Zaitun (#8A6D32, roughness 0.75, bump halus)
    m, nt, bsdf, _ = new_mat("MAT_Portal_OliveGold")
    vec = add_world_coord(nt, (2.5, 2.5, 2.5))
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 42.0
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.65
    nt.links.new(vec, noise.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs[0].default_value = 0.14
    mix.inputs[6].default_value = hex_to_linear(HEX_PORTAL)
    mix.inputs[7].default_value = tuple(c * 0.80 for c in hex_to_linear(HEX_PORTAL)[:3]) + (1.0,)
    nt.links.new(noise.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.75
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["portal"] = m

    # 2. Cat Putih Plester Tipis (#ECEBE6, roughness 0.80)
    m, nt, bsdf, _ = new_mat("MAT_Wall_White")
    vec = add_world_coord(nt, (1.0, 1.0, 1.0))
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 28.0
    noise.inputs["Detail"].default_value = 8.0
    nt.links.new(vec, noise.inputs["Vector"])
    noise_fine = nt.nodes.new("ShaderNodeTexNoise")
    noise_fine.inputs["Scale"].default_value = 180.0
    noise_fine.inputs["Detail"].default_value = 4.0
    nt.links.new(vec, noise_fine.inputs["Vector"])
    base = hex_to_linear(HEX_WHITE)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value = base
    mix.inputs[7].default_value = tuple(c * 0.94 for c in base[:3]) + (1.0,)
    nt.links.new(noise.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.80
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(noise_fine.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["white"] = m

    # 3. Cat Terakota (#A0592F, roughness 0.75)
    m, nt, bsdf, _ = new_mat("MAT_Wall_Terracotta")
    vec = add_world_coord(nt, (1.5, 1.5, 1.5))
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 34.0
    noise.inputs["Detail"].default_value = 6.0
    nt.links.new(vec, noise.inputs["Vector"])
    tcol = hex_to_linear(HEX_TERRACOTTA)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value = tcol
    mix.inputs[7].default_value = tuple(c * 0.84 for c in tcol[:3]) + (1.0,)
    nt.links.new(noise.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.75
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["terracotta"] = m

    # 4. Genteng Beton Flat Abu Gelap (#44474D, roughness 0.55)
    m, nt, bsdf, _ = new_mat("MAT_Roof_Tile")
    vec = add_world_coord(nt, (3.0, 3.0, 3.0))
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 18.0
    noise.inputs["Detail"].default_value = 8.0
    nt.links.new(vec, noise.inputs["Vector"])
    rcol = hex_to_linear(HEX_ROOF)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value = rcol
    mix.inputs[7].default_value = tuple(c * 0.72 for c in rcol[:3]) + (1.0,)
    nt.links.new(noise.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.48
    mr.inputs["To Max"].default_value = 0.66
    nt.links.new(noise.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.003
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["roof"] = m

    # 5. Kayu Mahoni (#4A1F14, serat searah panjang, roughness 0.35)
    m, nt, bsdf, _ = new_mat("MAT_Wood_Mahogany")
    vec = add_world_coord(nt, (8.0, 1.4, 1.0))
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.inputs["Scale"].default_value = 12.0
    wave.inputs["Distortion"].default_value = 5.5
    wave.inputs["Detail"].default_value = 6.0
    nt.links.new(vec, wave.inputs["Vector"])
    wcol = hex_to_linear(HEX_MAHOGANY)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value = wcol
    mix.inputs[7].default_value = tuple(c * 1.45 for c in wcol[:3]) + (1.0,)
    nt.links.new(wave.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.35
    set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], 0.25)
    set_bsdf_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.18)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.0015
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["mahogany"] = m

    # 6. Kaca Gelap Reflektif (IOR 1.45, Transmission tinggi)
    m, nt, bsdf, _ = new_mat("MAT_Glass_Dark")
    bsdf.inputs["Base Color"].default_value = (0.04, 0.05, 0.055, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.04
    bsdf.inputs["IOR"].default_value = 1.45
    set_bsdf_input(bsdf, ["Transmission Weight", "Transmission"], 0.85)
    set_bsdf_input(bsdf, ["Specular IOR Level", "Specular"], 0.75)
    mats["glass"] = m

    # 7. Beton Ekspos Abu (noise, noda, variasi roughness)
    m, nt, bsdf, _ = new_mat("MAT_Concrete_Exposed")
    vec = add_world_coord(nt, (1.0, 1.0, 1.0))
    n_big = nt.nodes.new("ShaderNodeTexNoise")
    n_big.inputs["Scale"].default_value = 2.8
    n_big.inputs["Detail"].default_value = 9.0
    n_big.inputs["Roughness"].default_value = 0.70
    nt.links.new(vec, n_big.inputs["Vector"])
    n_small = nt.nodes.new("ShaderNodeTexNoise")
    n_small.inputs["Scale"].default_value = 42.0
    n_small.inputs["Detail"].default_value = 6.0
    nt.links.new(vec, n_small.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value = (0.28, 0.27, 0.25, 1.0)
    mix.inputs[7].default_value = (0.48, 0.45, 0.40, 1.0)
    nt.links.new(n_big.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.65
    mr.inputs["To Max"].default_value = 0.92
    nt.links.new(n_big.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(n_small.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["concrete"] = m

    # 8. Rabat Beton Carport & Jalan (lebih hangat & berpasir)
    m, nt, bsdf, _ = new_mat("MAT_Concrete_Paving")
    vec = add_world_coord(nt, (1.2, 1.2, 1.2))
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 4.5
    n.inputs["Detail"].default_value = 8.0
    nt.links.new(vec, n.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value = (0.45, 0.40, 0.34, 1.0)
    mix.inputs[7].default_value = (0.58, 0.52, 0.44, 1.0)
    nt.links.new(n.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.85
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.14
    bump.inputs["Distance"].default_value = 0.003
    nt.links.new(n.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["paving"] = m

    # 9. Keramik Putih (roughness 0.2)
    m, nt, bsdf, _ = new_mat("MAT_Ceramic_White")
    bsdf.inputs["Base Color"].default_value = (0.86, 0.85, 0.82, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.20
    set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], 0.35)
    mats["ceramic_white"] = m

    # 10. Stainless Steel (metallic 1.0, roughness 0.25)
    m, nt, bsdf, _ = new_mat("MAT_Stainless")
    bsdf.inputs["Base Color"].default_value = (0.78, 0.79, 0.80, 1.0)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.25
    mats["stainless"] = m

    # 11. Material Pendukung (tanah, rumput, tanaman, motor, perabot, lampu)
    def simple_mat(name, color, roughness=0.65, metallic=0.0, coat=0.0, emission=None, em_str=0.0):
        m, nt, bsdf, _ = new_mat(name)
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if coat > 0:
            set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], coat)
        if emission and em_str > 0:
            set_bsdf_input(bsdf, ["Emission Color", "Emission"], emission)
            set_bsdf_input(bsdf, ["Emission Strength"], em_str)
        return m

    mats["soil"] = simple_mat("MAT_Soil", (0.12, 0.085, 0.055, 1.0), 0.95)
    mats["grass"] = simple_mat("MAT_Grass", (0.14, 0.29, 0.07, 1.0), 0.72)
    mats["leaf_green"] = simple_mat("MAT_Leaf_Green", (0.12, 0.26, 0.07, 1.0), 0.55)
    mats["leaf_red"] = simple_mat("MAT_Leaf_Red", (0.34, 0.06, 0.05, 1.0), 0.52)
    mats["leaf_variegata"] = simple_mat("MAT_Leaf_Variegata", (0.45, 0.52, 0.24, 1.0), 0.55)
    mats["bark"] = simple_mat("MAT_Bark", (0.16, 0.11, 0.07, 1.0), 0.88)
    mats["pot_black"] = simple_mat("MAT_Pot_Black", (0.04, 0.042, 0.045, 1.0), 0.45)
    mats["pot_mint"] = simple_mat("MAT_Pot_Mint", (0.50, 0.64, 0.58, 1.0), 0.35)
    mats["doormat"] = simple_mat("MAT_Doormat", (0.06, 0.06, 0.065, 1.0), 0.95)
    mats["scooter_black"] = simple_mat("MAT_Scooter_Black", (0.025, 0.026, 0.03, 1.0), 0.18, 0.25, coat=0.9)
    mats["scooter_trim"] = simple_mat("MAT_Scooter_Trim", (0.72, 0.72, 0.74, 1.0), 0.25, 0.1)
    mats["scooter_seat"] = simple_mat("MAT_Scooter_Seat", (0.045, 0.045, 0.048, 1.0), 0.78)
    mats["rubber"] = simple_mat("MAT_Rubber", (0.02, 0.02, 0.022, 1.0), 0.88)
    mats["tail_red"] = simple_mat("MAT_TailLight_Red", (0.55, 0.02, 0.02, 1.0), 0.15, emission=(0.7, 0.03, 0.02, 1.0), em_str=0.4)
    mats["cable"] = simple_mat("MAT_Cable_Black", (0.025, 0.025, 0.028, 1.0), 0.60)
    mats["meter_box"] = simple_mat("MAT_Meter_Box", (0.52, 0.51, 0.49, 1.0), 0.42, 0.2)
    mats["sofa_fabric"] = simple_mat("MAT_Sofa_Fabric", (0.34, 0.33, 0.30, 1.0), 0.88)
    mats["bed_linen"] = simple_mat("MAT_Bed_Linen", (0.85, 0.84, 0.80, 1.0), 0.85)
    mats["wood_light"] = simple_mat("MAT_Wood_Light", (0.48, 0.33, 0.20, 1.0), 0.55)
    mats["bath_tile"] = simple_mat("MAT_Bath_Tile", (0.74, 0.75, 0.73, 1.0), 0.28)
    mats["neighbor_wall"] = simple_mat("MAT_Neighbor_Wall", (0.44, 0.45, 0.46, 1.0), 0.86)
    mats["neighbor_cream"] = simple_mat("MAT_Neighbor_Cream", (0.76, 0.72, 0.56, 1.0), 0.82)

    bulb_em = (1.0, 0.82, 0.56, 1.0)
    mats["bulb_emissive"] = simple_mat(
        "MAT_Bulb_3000K",
        (1.0, 0.96, 0.88, 1.0),
        0.15,
        emission=bulb_em,
        em_str=18.0 if LIGHTING_PRESET == "golden_hour" else 0.8,
    )
    return mats


# ==============================================================================
# 04. LAHAN, RABAT BETON, SALURAN AIR, JALAN & KONTEKS TETANGGA
# ==============================================================================

def build_site_and_context(mats, col):
    # Tanah dasar luas
    make_box("Ground_Base", -24.0, 30.0, -14.0, 26.0, -0.35, -0.02, mats["soil"], col, bevel=0.0)

    # Jalan beton di depan (Y = -4.6 .. -0.60)
    make_box("Road_Concrete", -20.0, 26.0, -4.60, -0.60, -0.18, -0.04, mats["paving"], col, bevel=0.005)
    # Garis nat ekspansi jalan beton
    for gx in (-6.0, -3.0, 0.0, 3.0, 6.0, 9.0, 12.0):
        make_box(f"Road_Joint_{gx:.0f}", gx - 0.012, gx + 0.012, -4.60, -0.60, -0.042, -0.036, mats["concrete"], col, bevel=0.0)

    # Saluran air terbuka di depan taman (X = 3.0..6.0, Y = -0.60..0.00)
    make_box("Drain_Bottom", 3.00, 6.05, -0.60, 0.00, -0.34, -0.22, mats["concrete"], col, bevel=0.003)
    make_box("Drain_FrontLip", 3.00, 6.05, -0.62, -0.50, -0.24, -0.02, mats["concrete"], col, bevel=0.004)
    make_box("Drain_BackWall", 3.00, 6.05, -0.10, 0.02, -0.24, 0.00, mats["concrete"], col, bevel=0.004)

    # Rabat beton carport dengan grid nat 3 x 4
    carport_y_cuts = [0.00, 0.98, 1.98, 2.98, 4.00]
    carport_x_cuts = [0.00, 1.00, 2.00, 3.00]
    gap = 0.016
    for i in range(len(carport_x_cuts) - 1):
        for j in range(len(carport_y_cuts) - 1):
            make_box(
                f"Carport_Slab_{i}_{j}",
                carport_x_cuts[i] + gap * 0.5, carport_x_cuts[i + 1] - gap * 0.5,
                carport_y_cuts[j] + gap * 0.5, carport_y_cuts[j + 1] - gap * 0.5,
                -0.08, 0.00, mats["paving"], col, bevel=0.004,
            )
    # Dasar nat gelap di bawah slab carport
    make_box("Carport_Subbase", 0.00, 3.00, 0.00, 4.00, -0.14, -0.012, mats["concrete"], col, bevel=0.0)

    # Ramp beton dari carport (Y=0, Z=0) ke jalan (Y=-1.10, Z=-0.04)
    bm = bmesh.new()
    pts_yz = [(-1.10, -0.04), (0.00, 0.00), (0.00, -0.18), (-1.10, -0.18)]
    vs = [bm.verts.new((-0.18, y, z)) for (y, z) in pts_yz]
    f_l = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f_l])
    ev = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(3.20, 0.0, 0.0), verts=ev)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add_bevel(bm, 0.005, 2)
    rmesh = bpy.data.meshes.new("R610_Carport_Ramp")
    bm.to_mesh(rmesh)
    bm.free()
    link_obj(bpy.data.objects.new("Carport_Ramp", rmesh), col).data.materials.append(mats["paving"])

    # Tembok pembatas beton ekspos kiri dan kanan
    make_box("Boundary_Wall_Left", 0.00, WALL_T, 0.00, PORTAL_FRONT_Y, -0.10, 0.72, mats["concrete"], col, bevel=0.005)
    make_box("Boundary_Wall_Right", LOT_W - WALL_T, LOT_W, 0.00, PORTAL_FRONT_Y, -0.10, 0.68, mats["concrete"], col, bevel=0.005)

    # Bak taman depan (X=3.0..6.0, Y=0.0..3.2)
    make_box("Planter_Curb_Front", 3.00, 6.00, 0.00, 0.16, -0.10, 0.36, mats["concrete"], col, bevel=0.005)
    make_box("Planter_Curb_Left", 3.00, 3.16, 0.00, 3.20, -0.10, 0.36, mats["concrete"], col, bevel=0.005)
    make_box("Planter_Soil", 3.16, LOT_W - WALL_T, 0.16, Y_BED1_FRONT, -0.05, 0.27, mats["soil"], col, bevel=0.0)


# ==============================================================================
# 05. STRUKTUR DINDING, LANTAI, LIS TERAKOTA, KANOPI & TALI AIR
# ==============================================================================

def build_structure_and_walls(mats, col):
    # Pelat lantai utama rumah (+0.25) dan K. Mandi (+0.20)
    make_box("Floor_Living_Bedrooms", 0.0, LOT_W, Y_BED1_FRONT, Y_REAR_SPLIT, 0.0, Z_FLOOR, mats["ceramic_white"], col, bevel=0.003)
    make_box("Floor_Kitchen", 0.0, X_BATH_SPLIT, Y_REAR_SPLIT, LOT_D, 0.0, Z_FLOOR, mats["ceramic_white"], col, bevel=0.003)
    make_box("Floor_Bathroom", X_BATH_SPLIT, LOT_W, Y_REAR_SPLIT, LOT_D, 0.0, Z_FLOOR + Z_BATH_OFFSET, mats["bath_tile"], col, bevel=0.003)

    # Anak tangga keramik putih di depan pintu masuk
    make_box("Entrance_Step_White", 1.92, X_MID, 3.45, Y_LIVING_FRONT, 0.00, Z_FLOOR, mats["ceramic_white"], col, bevel=0.004)
    make_box("Entrance_Step_Nosing", 1.92, X_MID, 3.43, 3.47, Z_FLOOR - 0.04, Z_FLOOR, mats["ceramic_white"], col, bevel=0.004)

    # --- Dinding Fasad Kiri (mundur di Y=4.00) dengan bukaan jendela+pintu ---
    # Bukaan total: X = 1.00 .. 2.86, Z = 0.25 .. 2.45
    open_x0, open_x1 = 1.00, 2.86
    open_z0, open_z1 = Z_FLOOR, Z_FLOOR + 2.20
    # Terakota bawah kiri dan kanan bukaan (mulai di WALL_T agar sisi luar kiri putih mulus)
    make_box("Wall_FrontL_DadoL", WALL_T, open_x0, Y_LIVING_FRONT, Y_LIVING_FRONT + WALL_T, 0.0, DADO_H, mats["terracotta"], col)
    make_box("Wall_FrontL_DadoR", open_x1, X_MID, Y_LIVING_FRONT, Y_LIVING_FRONT + WALL_T, 0.0, DADO_H, mats["terracotta"], col)
    # Putih atas kiri, kanan, lintel
    make_box("Wall_FrontL_WhiteL", WALL_T, open_x0, Y_LIVING_FRONT, Y_LIVING_FRONT + WALL_T, DADO_H, Z_RING_BALK, mats["white"], col)
    make_box("Wall_FrontL_WhiteR", open_x1, X_MID, Y_LIVING_FRONT, Y_LIVING_FRONT + WALL_T, DADO_H, Z_RING_BALK, mats["white"], col)
    make_box("Wall_FrontL_Lintel", open_x0, open_x1, Y_LIVING_FRONT, Y_LIVING_FRONT + WALL_T, open_z1, Z_RING_BALK, mats["white"], col)
    # Dinding segitiga gable putih mundur di atas kanopi kiri (Y=4.00)
    gable_l_pts = [(PORTAL_W * 0.9, Z_RING_BALK), (X_MID, Z_RING_BALK), (X_MID, roof_z_at_x(X_MID) - 0.15), (PORTAL_W * 0.9, roof_z_at_x(PORTAL_W * 0.9) - 0.15)]
    make_prism_y("Wall_Gable_Left_Recess", gable_l_pts, Y_LIVING_FRONT, Y_LIVING_FRONT + WALL_T, mats["white"], col, bevel=0.003)

    # Dinding samping dalam kiri teras (mulai dari WALL_T ke PORTAL_W agar sisi luar tetap putih penuh)
    make_box("Wall_PorchL_Dado", WALL_T, PORTAL_W, PORTAL_FRONT_Y, Y_LIVING_FRONT + WALL_T, 0.0, DADO_H, mats["terracotta"], col)
    make_box("Wall_PorchL_White", WALL_T, PORTAL_W, PORTAL_FRONT_Y, Y_LIVING_FRONT + WALL_T, DADO_H, Z_RING_BALK, mats["white"], col)

    # Kanopi beton datar putih kiri (tebal 0.15 m di Z=+3.20)
    make_box("Canopy_Left_White", PORTAL_W - 0.05, X_MID + 0.02, PORTAL_FRONT_Y + 0.12, Y_LIVING_FRONT + WALL_T, Z_RING_BALK - CANOPY_T, Z_RING_BALK, mats["white"], col, bevel=0.004)

    # --- Dinding Fasad Kanan (maju di Y=3.20) dengan jendela tinggi 0.60 x 2.00 ---
    win_r_x0, win_r_x1 = 4.65, 5.25
    win_r_z0, win_r_z1 = 0.65, 2.65
    # Bagian terakota bawah (Z=0..1.00)
    make_box("Wall_FrontR_DadoL", X_MID, win_r_x0, Y_BED1_FRONT, Y_BED1_FRONT + WALL_T, 0.0, DADO_H, mats["terracotta"], col)
    make_box("Wall_FrontR_DadoSill", win_r_x0, win_r_x1, Y_BED1_FRONT, Y_BED1_FRONT + WALL_T, 0.0, win_r_z0, mats["terracotta"], col)
    make_box("Wall_FrontR_DadoR", win_r_x1, LOT_W - WALL_T, Y_BED1_FRONT, Y_BED1_FRONT + WALL_T, 0.0, DADO_H, mats["terracotta"], col)
    # Bagian putih utama (Z=1.00..3.20)
    make_box("Wall_FrontR_WhiteL", X_MID, win_r_x0, Y_BED1_FRONT, Y_BED1_FRONT + WALL_T, DADO_H, Z_RING_BALK, mats["white"], col)
    make_box("Wall_FrontR_WhiteR", win_r_x1, LOT_W - WALL_T, Y_BED1_FRONT, Y_BED1_FRONT + WALL_T, DADO_H, Z_RING_BALK, mats["white"], col)
    make_box("Wall_FrontR_Lintel", win_r_x0, win_r_x1, Y_BED1_FRONT, Y_BED1_FRONT + WALL_T, win_r_z1, Z_RING_BALK, mats["white"], col)
    # Dinding balik kanan (menutup sudut X=3.00 dari Y=3.20+WALL_T ke Y=4.00+WALL_T)
    make_box("Wall_Corner_Return_Dado", X_MID - WALL_T, X_MID, Y_BED1_FRONT + WALL_T, Y_LIVING_FRONT + WALL_T, 0.0, DADO_H, mats["terracotta"], col)
    make_box("Wall_Corner_Return_White", X_MID - WALL_T, X_MID, Y_BED1_FRONT + WALL_T, Y_LIVING_FRONT + WALL_T, DADO_H, Z_RING_BALK, mats["white"], col)

    # Segitiga gable putih fasad kanan (di atas Z=3.20 sampai bawah atap)
    x_right_in = LOT_W - PORTAL_W + 0.04
    gable_r_pts = [
        (X_MID, Z_RING_BALK),
        (x_right_in, Z_RING_BALK),
        (x_right_in, roof_z_at_x(x_right_in) - 0.14),
        (X_MID, roof_z_at_x(X_MID) - 0.14),
    ]
    make_prism_y("Wall_Gable_Right_Main", gable_r_pts, Y_BED1_FRONT, Y_BED1_FRONT + WALL_T, mats["white"], col, bevel=0.003)
    # Dinding penutup samping sudut tengah atas (X=3.00, Y=3.20..4.00)
    corner_up_pts = [(3.20, Z_RING_BALK), (4.05, Z_RING_BALK), (4.05, Z_RIDGE - 0.25), (3.20, Z_RIDGE - 0.25)]
    bm = bmesh.new()
    vs = [bm.verts.new((X_MID, y, z)) for (y, z) in corner_up_pts]
    f0 = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f0])
    ev = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(-WALL_T, 0.0, 0.0), verts=ev)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add_bevel(bm, 0.003, 2)
    cm = bpy.data.meshes.new("R610_Corner_Upper_Return")
    bm.to_mesh(cm)
    bm.free()
    link_obj(bpy.data.objects.new("Corner_Upper_Return", cm), col).data.materials.append(mats["white"])

    # Tali Air Emas-Zaitun Fasad Kanan: 1 Horizontal + 6 Vertikal mengikuti atap
    groove_w = 0.026
    groove_d = 0.016
    # 1 Horizontal pada Z = ring balk
    make_box("TaliAir_H_01", X_MID - 0.006, x_right_in, Y_BED1_FRONT - groove_d, Y_BED1_FRONT + 0.004, Z_RING_BALK - groove_w * 0.5, Z_RING_BALK + groove_w * 0.5, mats["portal"], col, bevel=0.002)
    # 6 Vertikal tersebar merata dari X_MID hingga tepi kolom kanan
    num_v = 6
    for i in range(num_v):
        t = i / (num_v - 1)
        gx = X_MID + t * (x_right_in - X_MID - 0.06)
        gz_top = roof_z_at_x(gx) - 0.17
        if gz_top > Z_RING_BALK + 0.05:
            make_box(
                f"TaliAir_V_0{i + 1}",
                gx - groove_w * 0.5, gx + groove_w * 0.5,
                Y_BED1_FRONT - groove_d, Y_BED1_FRONT + 0.004,
                Z_RING_BALK, gz_top,
                mats["portal"], col, bevel=0.002,
            )

    # Plat nomor rumah kecil polos (tanpa teks asli) di dinding kanan
    make_box("House_Number_Plate", 3.06, 3.26, Y_BED1_FRONT - 0.018, Y_BED1_FRONT, 2.38, 2.50, mats["stainless"], col, bevel=0.002)
    make_box("House_Number_Plate_Trim", 3.055, 3.265, Y_BED1_FRONT - 0.010, Y_BED1_FRONT, 2.375, 2.505, mats["roof"], col, bevel=0.001)

    # --- Dinding Perimeter & Partisi Interior sesuai Denah AR-01 ---
    # Dinding luar kiri & kanan tertutup penuh dari muka belakang portal hingga belakang & naik penuh ke puncak kolom (+3.70)
    make_box("Wall_Ext_Left", 0.0, WALL_T, PORTAL_FRONT_Y, LOT_D, 0.0, Z_COL_TOP, mats["white"], col)
    make_box("Wall_Ext_Right", LOT_W - WALL_T, LOT_W, PORTAL_FRONT_Y, LOT_D, 0.0, Z_COL_TOP, mats["white"], col)
    # Dinding belakang (Y=9.85..10.00)
    make_box("Wall_Ext_Rear", WALL_T, LOT_W - WALL_T, LOT_D - WALL_T, LOT_D, 0.0, Z_RING_BALK, mats["white"], col)

    # Partisi tengah K. Tidur 1 (mulai di belakang tebal dinding depan agar tidak tumpang tindih)
    make_box("Wall_Part_Bed1_A", X_MID - WALL_T * 0.5, X_MID + WALL_T * 0.5, Y_BED1_FRONT + WALL_T, 4.55, Z_FLOOR, Z_RING_BALK, mats["white"], col)
    make_box("Wall_Part_Bed1_B", X_MID - WALL_T * 0.5, X_MID + WALL_T * 0.5, 5.40, Y_BED_SPLIT, Z_FLOOR, Z_RING_BALK, mats["white"], col)
    # Partisi pemisah K. Tidur 1 & 2 (Y=5.60)
    make_box("Wall_Part_BedSplit", X_MID, LOT_W - WALL_T, Y_BED_SPLIT - WALL_T * 0.5, Y_BED_SPLIT + WALL_T * 0.5, Z_FLOOR, Z_RING_BALK, mats["white"], col)
    # Partisi tengah K. Tidur 2 (dengan bukaan pintu)
    make_box("Wall_Part_Bed2_A", X_MID - WALL_T * 0.5, X_MID + WALL_T * 0.5, Y_BED_SPLIT, 5.95, Z_FLOOR, Z_RING_BALK, mats["white"], col)
    make_box("Wall_Part_Bed2_B", X_MID - WALL_T * 0.5, X_MID + WALL_T * 0.5, 6.80, Y_REAR_SPLIT, Z_FLOOR, Z_RING_BALK, mats["white"], col)

    # Partisi belakang R. Tamu / Dapur (Y=8.00) dengan bukaan ke dapur & K. mandi
    make_box("Wall_Part_Rear_TV", WALL_T, 2.05, Y_REAR_SPLIT - WALL_T * 0.5, Y_REAR_SPLIT + WALL_T * 0.5, Z_FLOOR, Z_RING_BALK, mats["white"], col)
    make_box("Wall_Part_Rear_Mid", 3.00, 4.30, Y_REAR_SPLIT - WALL_T * 0.5, Y_REAR_SPLIT + WALL_T * 0.5, Z_FLOOR, Z_RING_BALK, mats["white"], col)
    make_box("Wall_Part_Rear_Bath", 5.05, LOT_W - WALL_T, Y_REAR_SPLIT - WALL_T * 0.5, Y_REAR_SPLIT + WALL_T * 0.5, Z_FLOOR, Z_RING_BALK, mats["white"], col)
    # Partisi pemisah Dapur & K. Mandi (X=4.20)
    make_box("Wall_Part_Bath", X_BATH_SPLIT - WALL_T * 0.5, X_BATH_SPLIT + WALL_T * 0.5, Y_REAR_SPLIT, LOT_D - WALL_T, Z_FLOOR + Z_BATH_OFFSET, Z_RING_BALK, mats["white"], col)

    # Dinding segitiga gable belakang (Y=9.85..10.00)
    gable_back_pts = [(0.0, Z_RING_BALK), (LOT_W, Z_RING_BALK), (LOT_W, Z_COL_TOP), (X_MID, Z_RIDGE - 0.08), (0.0, Z_COL_TOP)]
    make_prism_y("Wall_Gable_Rear", gable_back_pts, LOT_D - WALL_T, LOT_D, mats["white"], col, bevel=0.003)

    # Kotak meteran listrik & kabel melengkung di dinding dalam kiri teras
    mx, my, mz = PORTAL_W + 0.04, 3.45, 1.88
    make_box("Utility_Meter_Box", PORTAL_W, PORTAL_W + 0.10, my - 0.10, my + 0.10, mz - 0.14, mz + 0.14, mats["meter_box"], col, bevel=0.004)
    make_box("Utility_Meter_Window", PORTAL_W + 0.095, PORTAL_W + 0.106, my - 0.05, my + 0.05, mz + 0.01, mz + 0.09, mats["glass"], col, bevel=0.001)
    # Pipa kabel naik ke plafon kanopi
    c_data = bpy.data.curves.new("R610_Meter_Conduit", type='CURVE')
    c_data.dimensions = '3D'
    c_data.bevel_depth = 0.012
    c_data.bevel_resolution = 4
    spl = c_data.splines.new('BEZIER')
    pts = [
        Vector((PORTAL_W + 0.05, my, mz + 0.14)),
        Vector((PORTAL_W + 0.04, my, 2.75)),
        Vector((PORTAL_W + 0.06, my - 0.25, 3.04)),
        Vector((PORTAL_W + 0.20, my - 0.45, 3.05)),
    ]
    spl.bezier_points.add(len(pts) - 1)
    for idx, p in enumerate(pts):
        bp = spl.bezier_points[idx]
        bp.co = p
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    c_obj = bpy.data.objects.new("Utility_Meter_Cable", c_data)
    c_obj.data.materials.append(mats["cable"])
    link_obj(c_obj, col)


# ==============================================================================
# 06. PORTAL EMAS-ZAITUN, RANGKA ATAP, GENTENG PER KEPING & BUBUNGAN
# ==============================================================================

def build_portal_and_roof(mats, col):
    # Portal berbentuk rumah menyatu (2 kolom + 2 bidang miring)
    # Muka depan di Y = 2.60, kedalaman portal ke Y = 3.22 (kolom menyatu ke fasad)
    inner_drop = PORTAL_W / math.cos(ROOF_SLOPE_RAD) * 0.88
    outer_pts = [
        (0.0, 0.0),
        (PORTAL_W, 0.0),
        (PORTAL_W, Z_COL_TOP - inner_drop * 0.22),
        (X_MID, Z_RIDGE - inner_drop * 0.90),
        (LOT_W - PORTAL_W, Z_COL_TOP - inner_drop * 0.22),
        (LOT_W - PORTAL_W, 0.0),
        (LOT_W, 0.0),
        (LOT_W, Z_COL_TOP),
        (X_MID, Z_RIDGE),
        (0.0, Z_COL_TOP),
    ]
    # Extrusi portal menyatu sebagai 1 mesh bersih
    make_prism_y("Facade_Portal_OliveGold", outer_pts, PORTAL_FRONT_Y, PORTAL_FRONT_Y + 0.62, mats["portal"], col, bevel=0.004)

    # Bidang dek bawah atap (rangka kaso/lisplang gelap di bawah genteng)
    y_roof_0 = PORTAL_FRONT_Y - ROOF_OVERHANG_FRONT
    y_roof_1 = LOT_D + ROOF_OVERHANG_BACK
    roof_deck_t = 0.075
    for side in (-1, 1):
        x_eave = -ROOF_OVERHANG_SIDE if side == -1 else LOT_W + ROOF_OVERHANG_SIDE
        z_eave = roof_z_at_x(x_eave)
        pts = [
            (X_MID, Z_RIDGE),
            (x_eave, z_eave),
            (x_eave, z_eave - roof_deck_t),
            (X_MID, Z_RIDGE - roof_deck_t),
        ]
        make_prism_y(f"Roof_Deck_{'L' if side == -1 else 'R'}", pts, y_roof_0, y_roof_1, mats["roof"], col, bevel=0.003)

    # Genteng beton flat abu gelap dimodelkan per keping dengan overlap
    tile_w = 0.34   # Lebar sepanjang sumbu Y
    tile_l = 0.39   # Panjang miring sepanjang atap (termasuk overlap)
    tile_step = 0.31
    tile_h = 0.032

    # Buat 1 mesh template genteng berbevel, lalu instansiasi via shared mesh data
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(tile_l, tile_w, tile_h), verts=bm.verts)
    add_bevel(bm, 0.004, 2)
    tile_mesh = bpy.data.meshes.new("R610_Roof_Tile_Unit")
    bm.to_mesh(tile_mesh)
    bm.free()
    tile_mesh.materials.append(mats["roof"])

    slope_len = math.hypot(X_MID + ROOF_OVERHANG_SIDE, Z_RIDGE - roof_z_at_x(-ROOF_OVERHANG_SIDE))
    num_courses = int(slope_len / tile_step) + 1
    num_cols = int((y_roof_1 - y_roof_0) / tile_w) + 1

    tile_idx = 0
    for side in (-1, 1):
        # Arah turun sepanjang kemiringan atap
        angle_y = -ROOF_SLOPE_RAD if side == -1 else ROOF_SLOPE_RAD
        tilt_overlap = math.radians(2.8) * side
        for r in range(num_courses):
            dist_from_ridge = 0.08 + r * tile_step
            if dist_from_ridge > slope_len + 0.06:
                continue
            x_center = X_MID + side * dist_from_ridge * math.cos(ROOF_SLOPE_RAD)
            z_center = Z_RIDGE - dist_from_ridge * math.sin(ROOF_SLOPE_RAD) + 0.032
            for c in range(num_cols):
                y_center = y_roof_0 + tile_w * 0.5 + c * tile_w
                if y_center > y_roof_1 + 0.05:
                    continue
                t_obj = bpy.data.objects.new(f"RoofTile_{tile_idx:04d}", tile_mesh)
                t_obj.location = (x_center, y_center, z_center)
                t_obj.rotation_euler = (0.0, angle_y + tilt_overlap, 0.0)
                link_obj(t_obj, col)
                tile_idx += 1

    # Bubungan (nok setengah bulat per segmen sepanjang Y)
    ridge_seg_l = 0.36
    num_ridge = int((y_roof_1 - y_roof_0) / ridge_seg_l) + 1
    for i in range(num_ridge):
        ry = y_roof_0 + ridge_seg_l * 0.5 + i * ridge_seg_l
        make_cylinder(
            f"Roof_RidgeCap_{i:02d}",
            (X_MID, ry, Z_RIDGE + 0.075),
            0.105,
            ridge_seg_l + 0.025,
            (math.pi * 0.5, 0.0, 0.0),
            mats["roof"],
            col,
            verts=14,
            bevel=0.005,
        )


# ==============================================================================
# 07. PINTU KAYU SOLID, JENDELA MULTI-PANEL, HANDLE STAINLESS & KESET
# ==============================================================================

def build_doors_and_windows(mats, col):
    def make_window_panel(prefix, x0, x1, y_mid, z0, z1, frame_t=0.055, transom_z=None):
        d = 0.11
        make_box(f"{prefix}_FrameL", x0, x0 + frame_t, y_mid - d * 0.5, y_mid + d * 0.5, z0, z1, mats["mahogany"], col, bevel=0.003)
        make_box(f"{prefix}_FrameR", x1 - frame_t, x1, y_mid - d * 0.5, y_mid + d * 0.5, z0, z1, mats["mahogany"], col, bevel=0.003)
        make_box(f"{prefix}_FrameB", x0, x1, y_mid - d * 0.5, y_mid + d * 0.5, z0, z0 + frame_t, mats["mahogany"], col, bevel=0.003)
        make_box(f"{prefix}_FrameT", x0, x1, y_mid - d * 0.5, y_mid + d * 0.5, z1 - frame_t, z1, mats["mahogany"], col, bevel=0.003)
        if transom_z is not None:
            make_box(f"{prefix}_Transom", x0 + frame_t, x1 - frame_t, y_mid - d * 0.45, y_mid + d * 0.45, transom_z - 0.028, transom_z + 0.028, mats["mahogany"], col, bevel=0.003)
            make_box(f"{prefix}_GlassLow", x0 + frame_t, x1 - frame_t, y_mid - 0.008, y_mid + 0.008, z0 + frame_t, transom_z - 0.028, mats["glass"], col, bevel=0.0)
            make_box(f"{prefix}_GlassTop", x0 + frame_t, x1 - frame_t, y_mid - 0.008, y_mid + 0.008, transom_z + 0.028, z1 - frame_t, mats["glass"], col, bevel=0.0)
        else:
            make_box(f"{prefix}_Glass", x0 + frame_t, x1 - frame_t, y_mid - 0.008, y_mid + 0.008, z0 + frame_t, z1 - frame_t, mats["glass"], col, bevel=0.0)

    y_win_l = Y_LIVING_FRONT + WALL_T * 0.5
    # Jendela multi-panel kiri bersambung langsung ke kusen pintu (X = 1.00 .. 1.96)
    make_window_panel("Win_Left_A", 1.00, 1.40, y_win_l, Z_FLOOR, Z_FLOOR + 2.20, transom_z=DADO_H)
    make_window_panel("Win_Left_B", 1.40, 1.96, y_win_l, Z_FLOOR, Z_FLOOR + 2.20, transom_z=DADO_H)

    # Pintu kayu solid utama (±0.90 x 2.20) di X = 1.96 .. 2.86
    dx0, dx1 = 1.96, 2.86
    dz0, dz1 = Z_FLOOR, Z_FLOOR + 2.20
    # Kusen pintu
    make_box("Door_FrameL", dx0, dx0 + 0.06, y_win_l - 0.065, y_win_l + 0.065, dz0, dz1, mats["mahogany"], col, bevel=0.003)
    make_box("Door_FrameR", dx1 - 0.06, dx1, y_win_l - 0.065, y_win_l + 0.065, dz0, dz1, mats["mahogany"], col, bevel=0.003)
    make_box("Door_FrameT", dx0, dx1, y_win_l - 0.065, y_win_l + 0.065, dz1 - 0.06, dz1, mats["mahogany"], col, bevel=0.003)
    # Daun pintu solid dengan tekstur panel timbul sederhana
    make_box("Door_Leaf_Main", dx0 + 0.062, dx1 - 0.062, y_win_l - 0.024, y_win_l + 0.024, dz0 + 0.008, dz1 - 0.062, mats["mahogany"], col, bevel=0.004)
    for k, (pz0, pz1) in enumerate(((0.40, 0.90), (1.02, 1.56), (1.68, 2.22))):
        make_box(f"Door_Panel_Inset_{k}", dx0 + 0.17, dx1 - 0.17, y_win_l - 0.032, y_win_l - 0.022, pz0, pz1, mats["mahogany"], col, bevel=0.003)

    # Handle stainless lever + escutcheon
    hx = dx0 + 0.13
    hy = y_win_l - 0.038
    make_box("Door_Handle_Plate", hx - 0.018, hx + 0.018, hy, hy + 0.014, 1.01, 1.21, mats["stainless"], col, bevel=0.003)
    make_cylinder("Door_Handle_Stem", (hx, hy - 0.032, 1.13), 0.010, 0.065, (math.pi * 0.5, 0.0, 0.0), mats["stainless"], col, 16)
    make_box("Door_Handle_Lever", hx - 0.005, hx + 0.125, hy - 0.068, hy - 0.052, 1.122, 1.138, mats["stainless"], col, bevel=0.003)

    # Keset hitam di depan pintu
    make_box("Entrance_Doormat", 2.08, 2.74, 3.55, 3.92, Z_FLOOR, Z_FLOOR + 0.016, mats["doormat"], col, bevel=0.004)

    # Jendela tinggi sempit kanan (±0.60 x 2.00) di dekat kolom kanan
    make_window_panel("Win_Right_Tall", 4.65, 5.25, Y_BED1_FRONT + WALL_T * 0.5, 0.65, 2.65, transom_z=DADO_H)


# ==============================================================================
# 08. PERABOT INTERIOR SESUAI DENAH AR-01 (TERLIHAT DI CAM_Denah)
# ==============================================================================

def build_interior_furniture(mats, col):
    z0 = Z_FLOOR

    # R. TAMU: Sofa L di dinding kiri, meja kopi, TV console di dinding Y=8.00
    make_box("Sofa_Base_Main", 0.22, 0.96, 4.95, 6.75, z0, z0 + 0.42, mats["sofa_fabric"], col, bevel=0.025)
    make_box("Sofa_Back_Main", 0.22, 0.40, 4.95, 6.75, z0 + 0.42, z0 + 0.85, mats["sofa_fabric"], col, bevel=0.025)
    make_box("Sofa_Base_L", 0.96, 1.72, 4.95, 5.65, z0, z0 + 0.42, mats["sofa_fabric"], col, bevel=0.025)
    make_box("Sofa_Back_L", 0.22, 1.72, 4.95, 5.12, z0 + 0.42, z0 + 0.85, mats["sofa_fabric"], col, bevel=0.025)
    make_box("Coffee_Table", 1.25, 1.85, 5.95, 6.75, z0, z0 + 0.42, mats["wood_light"], col, bevel=0.01)
    make_box("TV_Cabinet", 0.55, 1.85, 7.45, 7.88, z0, z0 + 0.48, mats["wood_light"], col, bevel=0.008)
    make_box("TV_Screen", 0.72, 1.68, 7.72, 7.78, z0 + 0.62, z0 + 1.22, mats["pot_black"], col, bevel=0.005)

    # K. TIDUR 1 (X=3..6, Y=3.2..5.6): Ranjang ganda, nakas, lemari
    make_box("Bed1_Frame", 4.15, 5.82, 3.65, 5.15, z0, z0 + 0.30, mats["wood_light"], col, bevel=0.01)
    make_box("Bed1_Mattress", 4.20, 5.80, 3.70, 5.10, z0 + 0.30, z0 + 0.52, mats["bed_linen"], col, bevel=0.03)
    make_box("Bed1_Pillow1", 5.38, 5.72, 3.85, 4.32, z0 + 0.52, z0 + 0.66, mats["white"], col, bevel=0.04)
    make_box("Bed1_Pillow2", 5.38, 5.72, 4.48, 4.95, z0 + 0.52, z0 + 0.66, mats["white"], col, bevel=0.04)
    make_box("Bed1_Wardrobe", 3.12, 3.72, 3.38, 4.28, z0, z0 + 1.95, mats["wood_light"], col, bevel=0.008)

    # K. TIDUR 2 (X=3..6, Y=5.6..8.0): Ranjang ganda, lemari
    make_box("Bed2_Frame", 4.15, 5.82, 6.08, 7.58, z0, z0 + 0.30, mats["wood_light"], col, bevel=0.01)
    make_box("Bed2_Mattress", 4.20, 5.80, 6.13, 7.53, z0 + 0.30, z0 + 0.52, mats["bed_linen"], col, bevel=0.03)
    make_box("Bed2_Pillow1", 5.38, 5.72, 6.28, 6.75, z0 + 0.52, z0 + 0.66, mats["white"], col, bevel=0.04)
    make_box("Bed2_Pillow2", 5.38, 5.72, 6.91, 7.38, z0 + 0.52, z0 + 0.66, mats["white"], col, bevel=0.04)
    make_box("Bed2_Wardrobe", 3.12, 3.72, 6.95, 7.85, z0, z0 + 1.95, mats["wood_light"], col, bevel=0.008)

    # DAPUR (X=0..4.2, Y=8.0..10.0): Meja L, sink, kompor 2 tungku, kulkas
    make_box("Kitchen_Counter_Rear", 0.16, 3.10, 9.20, 9.84, z0, z0 + 0.85, mats["concrete"], col, bevel=0.008)
    make_box("Kitchen_Counter_Left", 0.16, 0.78, 8.20, 9.20, z0, z0 + 0.85, mats["concrete"], col, bevel=0.008)
    make_box("Kitchen_Sink", 0.95, 1.85, 9.32, 9.74, z0 + 0.84, z0 + 0.87, mats["stainless"], col, bevel=0.004)
    make_box("Kitchen_Stove", 0.24, 0.72, 8.40, 8.95, z0 + 0.85, z0 + 0.90, mats["stainless"], col, bevel=0.004)
    make_box("Kitchen_Fridge", 3.25, 3.98, 9.12, 9.82, z0, z0 + 1.65, mats["stainless"], col, bevel=0.015)

    # K. MANDI (X=4.2..6.0, Y=8.0..10.0, lantai -0.05)
    zb = Z_FLOOR + Z_BATH_OFFSET
    make_box("Bath_Vanity", 4.55, 5.15, 9.38, 9.82, zb, zb + 0.78, mats["ceramic_white"], col, bevel=0.01)
    make_box("Bath_Toilet_Tank", 5.38, 5.80, 9.52, 9.80, zb + 0.36, zb + 0.78, mats["ceramic_white"], col, bevel=0.015)
    make_box("Bath_Toilet_Bowl", 5.36, 5.80, 9.02, 9.52, zb, zb + 0.40, mats["ceramic_white"], col, bevel=0.04)
    make_cylinder("Bath_Shower_Head", (5.68, 8.55, zb + 1.85), 0.11, 0.03, (0.0, 0.0, 0.0), mats["stainless"], col, 20)


# ==============================================================================
# 09. TAMAN, RUMPUT GEOMETRY NODES (3-8 CM), POT, SEMAK & POHON LATAR
# ==============================================================================

def create_grass_clump_mesh(name, mat):
    bm = bmesh.new()
    for b in range(7):
        ang = b * (2 * math.pi / 7) + random.uniform(-0.25, 0.25)
        r = random.uniform(0.0, 0.04)
        h = random.uniform(0.03, 0.08)
        w = random.uniform(0.006, 0.010)
        lean = random.uniform(0.01, 0.03)
        bx, by = math.cos(ang) * r, math.sin(ang) * r
        px, py = -math.sin(ang) * w, math.cos(ang) * w
        v1 = bm.verts.new((bx - px, by - py, 0.0))
        v2 = bm.verts.new((bx + px, by + py, 0.0))
        v3 = bm.verts.new((bx + math.cos(ang) * lean + px * 0.25, by + math.sin(ang) * lean + py * 0.25, h))
        v4 = bm.verts.new((bx + math.cos(ang) * lean - px * 0.25, by + math.sin(ang) * lean - py * 0.25, h))
        bm.faces.new((v1, v2, v3, v4))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    return mesh


def build_landscape(mats, col):
    # Permukaan rumput untuk sebaran Geometry Nodes (X=3.18..5.82, Y=0.18..3.16)
    bm = bmesh.new()
    v1 = bm.verts.new((3.18, 0.18, 0.275))
    v2 = bm.verts.new((5.82, 0.18, 0.275))
    v3 = bm.verts.new((5.82, 3.16, 0.275))
    v4 = bm.verts.new((3.18, 3.16, 0.275))
    bm.faces.new((v1, v2, v3, v4))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=12, use_grid_fill=True)
    lawn_mesh = bpy.data.meshes.new("R610_Lawn_Surface")
    bm.to_mesh(lawn_mesh)
    bm.free()
    lawn_obj = bpy.data.objects.new("Garden_Lawn_Grass", lawn_mesh)
    lawn_obj.data.materials.append(mats["grass"])
    link_obj(lawn_obj, col)

    clump_mesh = create_grass_clump_mesh("R610_Grass_Clump_Unit", mats["grass"])
    clump_obj = bpy.data.objects.new("Grass_Clump_Template", clump_mesh)
    clump_obj.location = (0.0, 0.0, -5.0)
    clump_obj.hide_render = True
    clump_obj.hide_viewport = True
    link_obj(clump_obj, col)

    if USE_GEONODES_GRASS:
        try:
            mod = lawn_obj.modifiers.new("Grass_GeoNodes", type='NODES')
            ng = bpy.data.node_groups.new("R610_Grass_Scatter", 'GeometryNodeTree')
            mod.node_group = ng
            ng.interface.new_socket("Geometry", in_out='INPUT', socket_type='NodeSocketGeometry')
            ng.interface.new_socket("Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry')

            gi = ng.nodes.new("NodeGroupInput")
            go = ng.nodes.new("NodeGroupOutput")
            dist = ng.nodes.new("GeometryNodeDistributePointsOnFaces")
            dist.inputs["Density"].default_value = 95.0
            dist.inputs["Seed"].default_value = 17
            obj_info = ng.nodes.new("GeometryNodeObjectInfo")
            obj_info.inputs["Object"].default_value = clump_obj
            inst = ng.nodes.new("GeometryNodeInstanceOnPoints")
            rand_scale = ng.nodes.new("FunctionNodeRandomValue")
            rand_scale.inputs["Min"].default_value = 0.72
            rand_scale.inputs["Max"].default_value = 1.45
            rand_rot = ng.nodes.new("FunctionNodeRandomValue")
            rand_rot.data_type = 'FLOAT_VECTOR'
            rand_rot.inputs["Max"].default_value = (0.15, 0.15, math.tau)
            join = ng.nodes.new("GeometryNodeJoinGeometry")

            ng.links.new(gi.outputs["Geometry"], dist.inputs["Mesh"])
            ng.links.new(dist.outputs["Points"], inst.inputs["Points"])
            ng.links.new(obj_info.outputs["Geometry"], inst.inputs["Instance"])
            ng.links.new(rand_scale.outputs["Value"], inst.inputs["Scale"])
            ng.links.new(rand_rot.outputs["Value"], inst.inputs["Rotation"])
            ng.links.new(gi.outputs["Geometry"], join.inputs["Geometry"])
            ng.links.new(inst.outputs["Instances"], join.inputs["Geometry"])
            ng.links.new(join.outputs["Geometry"], go.inputs["Geometry"])
        except Exception:
            pass

    def make_shrub(name, loc, radius, height, mat):
        for k in range(5):
            ang = k * (math.tau / 5) + random.uniform(-0.3, 0.3)
            ox = math.cos(ang) * radius * 0.42
            oy = math.sin(ang) * radius * 0.42
            oz = height * (0.45 + random.uniform(0.0, 0.35))
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=radius * random.uniform(0.45, 0.70), location=(loc[0] + ox, loc[1] + oy, loc[2] + oz))
            sp = bpy.context.active_object
            sp.name = f"{name}_{k}"
            sp.scale = (1.0, 1.0, 0.75)
            sp.data.materials.append(mat)
            link_obj(sp, col)

    def make_pot_plant(name, loc, pot_r, pot_h, pot_mat, leaf_mat, palm=False):
        make_cylinder(f"{name}_Pot", (loc[0], loc[1], loc[2] + pot_h * 0.5), pot_r, pot_h, (0, 0, 0), pot_mat, col, 18, 0.004)
        make_cylinder(f"{name}_Soil", (loc[0], loc[1], loc[2] + pot_h - 0.02), pot_r * 0.90, 0.03, (0, 0, 0), mats["soil"], col, 16, 0.0)
        if palm:
            for j in range(11):
                ang = j * (math.tau / 11) + random.uniform(-0.15, 0.15)
                tilt = math.radians(random.uniform(22, 52))
                stem_len = random.uniform(0.48, 0.76)
                cx = loc[0] + math.cos(ang) * math.sin(tilt) * stem_len * 0.5
                cy = loc[1] + math.sin(ang) * math.sin(tilt) * stem_len * 0.5
                cz = loc[2] + pot_h + math.cos(tilt) * stem_len * 0.5
                fr = make_box(f"{name}_Frond_{j}", -0.04, 0.04, -stem_len * 0.5, stem_len * 0.5, -0.006, 0.006, leaf_mat, col, bevel=0.002)
                fr.location = (cx, cy, cz)
                fr.rotation_euler = (tilt, 0.0, ang + math.pi * 0.5)
        else:
            make_shrub(f"{name}_Foliage", (loc[0], loc[1], loc[2] + pot_h), pot_r * 1.15, 0.34, leaf_mat)

    # Pot hitam berisi palem kecil di dekat pintu
    make_pot_plant("Pot_Palm_Door", (1.76, 3.62, 0.0), 0.16, 0.28, mats["pot_black"], mats["leaf_green"], palm=True)
    # Pot sudut depan bak taman & pot dekat jendela kanan
    make_pot_plant("Pot_Front_LeftCorner", (3.18, 0.22, 0.36), 0.14, 0.24, mats["pot_black"], mats["leaf_green"], palm=False)
    make_pot_plant("Pot_Near_RightWin", (5.38, 2.95, 0.28), 0.13, 0.22, mats["pot_mint"], mats["leaf_green"], palm=False)
    make_pot_plant("Pot_Back_Garden", (3.32, 2.95, 0.28), 0.12, 0.20, mats["pot_mint"], mats["leaf_red"], palm=False)

    # Tanaman daun merah, variegata, dan semak hias di sepanjang bak taman
    make_shrub("Shrub_RedLeaf_A", (3.65, 2.92, 0.27), 0.26, 0.32, mats["leaf_red"])
    make_shrub("Shrub_RedLeaf_B", (4.05, 2.86, 0.27), 0.22, 0.28, mats["leaf_red"])
    make_shrub("Shrub_Bonsai_Mid", (4.42, 2.75, 0.27), 0.28, 0.42, mats["leaf_green"])
    make_shrub("Shrub_Bonsai_R", (4.85, 2.65, 0.27), 0.24, 0.35, mats["leaf_green"])
    make_shrub("Shrub_Variegata_FR", (5.25, 1.35, 0.27), 0.30, 0.42, mats["leaf_variegata"])
    make_shrub("Shrub_RedTip_FR", (5.15, 1.15, 0.27), 0.22, 0.65, mats["leaf_red"])
    make_shrub("Shrub_Corner_FR", (5.68, 0.42, 0.27), 0.24, 0.50, mats["leaf_green"])

    # Pepohonan sederhana di latar kiri & kanan
    tree_spots = [
        (-2.6, 5.2, 0.0, 4.6, 1.4),
        (-4.5, 8.8, 0.0, 5.4, 1.8),
        (7.2, 4.4, 0.0, 4.2, 1.3),
        (7.8, 7.6, 0.0, 5.0, 1.6),
        (9.2, 2.8, 0.0, 4.0, 1.2),
    ]
    for i, (tx, ty, tz, th, cr) in enumerate(tree_spots):
        make_cylinder(f"Tree_Trunk_{i}", (tx, ty, tz + th * 0.38), 0.11, th * 0.76, (0, 0, 0), mats["bark"], col, 10)
        make_shrub(f"Tree_Canopy_{i}", (tx, ty, tz + th * 0.62), cr, cr * 1.1, mats["leaf_green"])


# ==============================================================================
# 10. OBJEK PENDUKUNG: MOTOR MATIC HITAM, LAMPU TERAS & KABEL UDARA
# ==============================================================================

def build_props_and_scooter(mats, col):
    # Motor matic hitam di carport (X=0.92, Y=2.85, tanpa merek & plat asli)
    sx, sy, sz = 0.96, 2.95, 0.00
    s_root = bpy.data.objects.new("Scooter_Matic_Black", None)
    s_root.location = (sx, sy, sz)
    s_root.rotation_euler = (0.0, 0.0, math.radians(-16.0))
    link_obj(s_root, col)

    def add_part(obj):
        obj.parent = s_root
        return obj

    # Roda belakang & depan
    for lbl, wy in (("Rear", -0.58), ("Front", 0.58)):
        add_part(make_cylinder(f"Scooter_Tire_{lbl}", (0.0, wy, 0.235), 0.235, 0.095, (0.0, math.pi * 0.5, 0.0), mats["rubber"], col, 24, 0.015))
        add_part(make_cylinder(f"Scooter_Rim_{lbl}", (0.0, wy, 0.235), 0.145, 0.105, (0.0, math.pi * 0.5, 0.0), mats["stainless"], col, 16, 0.005))

    # Bodi utama, dek, jok, sayap depan, spakbor, lampu belakang & plat polos
    add_part(make_box("Scooter_Floorboard", -0.17, 0.17, -0.25, 0.32, 0.22, 0.30, mats["rubber"], col, bevel=0.015))
    add_part(make_box("Scooter_RearBody", -0.20, 0.20, -0.78, -0.05, 0.36, 0.72, mats["scooter_black"], col, bevel=0.045))
    add_part(make_box("Scooter_BodyAccent", -0.21, 0.21, -0.68, -0.16, 0.50, 0.59, mats["scooter_trim"], col, bevel=0.015))
    add_part(make_box("Scooter_Seat", -0.16, 0.16, -0.74, -0.02, 0.70, 0.82, mats["scooter_seat"], col, bevel=0.04))
    add_part(make_box("Scooter_FrontShield", -0.19, 0.19, 0.25, 0.52, 0.30, 0.94, mats["scooter_black"], col, bevel=0.04))
    add_part(make_box("Scooter_RearFender", -0.10, 0.10, -0.90, -0.68, 0.24, 0.52, mats["rubber"], col, bevel=0.015))
    add_part(make_box("Scooter_TailLight", -0.11, 0.11, -0.82, -0.77, 0.62, 0.70, mats["tail_red"], col, bevel=0.012))
    # Plat kosong tanpa teks
    add_part(make_box("Scooter_Plate_Blank", -0.105, 0.105, -0.89, -0.875, 0.44, 0.56, mats["scooter_black"], col, bevel=0.003))
    # Stang & spion
    add_part(make_cylinder("Scooter_Handlebar", (0.0, 0.34, 0.98), 0.022, 0.66, (0.0, math.pi * 0.5, 0.0), mats["scooter_black"], col, 12))
    add_part(make_box("Scooter_HeadCowl", -0.14, 0.14, 0.28, 0.46, 0.90, 1.04, mats["scooter_black"], col, bevel=0.025))
    for side in (-1, 1):
        add_part(make_cylinder(f"Scooter_MirrorStem_{side}", (side * 0.26, 0.34, 1.08), 0.006, 0.18, (0.0, side * 0.35, 0.0), mats["stainless"], col, 8))
        add_part(make_box(f"Scooter_Mirror_{side}", side * 0.30 - 0.045, side * 0.30 + 0.045, 0.32, 0.35, 1.13, 1.21, mats["scooter_black"], col, bevel=0.012))
    # Knalpot kanan
    add_part(make_cylinder("Scooter_Exhaust", (0.20, -0.52, 0.28), 0.042, 0.52, (math.radians(78), 0.0, 0.0), mats["stainless"], col, 16))

    # Lampu bohlam gantung di bawah kanopi kiri (1 buah sesuai foto)
    bx, by, bz = 1.82, 3.25, Z_RING_BALK - CANOPY_T
    make_cylinder("Porch_Lamp_Socket", (bx, by, bz - 0.045), 0.038, 0.09, (0, 0, 0), mats["white"], col, 16)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.042, location=(bx, by, bz - 0.11))
    bulb = bpy.context.active_object
    bulb.name = "Porch_Lamp_Bulb"
    bulb.data.materials.append(mats["bulb_emissive"])
    link_obj(bulb, col)

    # Kabel udara melengkung dari sudut kanan atas ke langit kanan
    wc = bpy.data.curves.new("R610_Overhead_Cable", type='CURVE')
    wc.dimensions = '3D'
    wc.bevel_depth = 0.009
    wc.bevel_resolution = 3
    sp = wc.splines.new('BEZIER')
    c_pts = [
        Vector((LOT_W - 0.08, PORTAL_FRONT_Y + 0.30, Z_COL_TOP + 0.08)),
        Vector((7.8, -0.4, 4.95)),
        Vector((11.2, -3.2, 6.95)),
    ]
    sp.bezier_points.add(len(c_pts) - 1)
    for idx, p in enumerate(c_pts):
        bp = sp.bezier_points[idx]
        bp.co = p
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    w_obj = bpy.data.objects.new("Overhead_Utility_Cable", wc)
    w_obj.data.materials.append(mats["cable"])
    link_obj(w_obj, col)


# ==============================================================================
# 11. PENCAHAYAAN (HDRI + FALLBACK SKY TEXTURE, DAYLIGHT 50° / GOLDEN HOUR 12°)
# ==============================================================================

def setup_lighting(col):
    scene = bpy.context.scene
    world = scene.world
    if not world:
        world = bpy.data.worlds.new("World_Rumah")
        scene.world = world
    if bpy.app.version < (5, 0, 0) and hasattr(world, "use_nodes"):
        world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    out.location = (600, 0)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.location = (300, 0)
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    elev_deg = 12.0 if LIGHTING_PRESET == "golden_hour" else 50.0
    azim_deg = -42.0  # Dari depan kiri

    if HDRI_PATH and os.path.exists(bpy.path.abspath(HDRI_PATH)):
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.location = (-100, 0)
        env.image = bpy.data.images.load(bpy.path.abspath(HDRI_PATH), check_existing=True)
        bg.inputs["Strength"].default_value = 0.65 if LIGHTING_PRESET == "golden_hour" else 1.0
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        sky = nt.nodes.new("ShaderNodeTexSky")
        sky.location = (-100, 0)
        sky_items = {item.identifier for item in sky.bl_rna.properties["sky_type"].enum_items}
        for candidate in ("NISHITA", "MULTIPLE_SCATTERING", "SINGLE_SCATTERING", "HOSEK_WILKIE"):
            if candidate in sky_items:
                sky.sky_type = candidate
                break
        if hasattr(sky, "sun_disc"):
            sky.sun_disc = False
        if hasattr(sky, "sun_elevation"):
            sky.sun_elevation = math.radians(elev_deg)
        if hasattr(sky, "sun_rotation"):
            sky.sun_rotation = math.radians(azim_deg)
        if hasattr(sky, "air_density"):
            sky.air_density = 1.6 if LIGHTING_PRESET == "golden_hour" else 1.15
        if hasattr(sky, "dust_density"):
            sky.dust_density = 1.8 if LIGHTING_PRESET == "golden_hour" else 1.0
        elif hasattr(sky, "aerosol_density"):
            sky.aerosol_density = 1.8 if LIGHTING_PRESET == "golden_hour" else 1.0
        bg.inputs["Strength"].default_value = 0.35 if LIGHTING_PRESET == "golden_hour" else 0.72
        nt.links.new(sky.outputs["Color"], bg.inputs["Color"])

    # Sun Lamp utama: angle 2 deg untuk bayangan lembut
    sun_data = bpy.data.lights.new("SUN_Key", type='SUN')
    sun_data.angle = math.radians(2.0)
    if LIGHTING_PRESET == "golden_hour":
        sun_data.energy = 3.2
        sun_data.color = (1.0, 0.70, 0.44)
    else:
        sun_data.energy = 4.5
        sun_data.color = (1.0, 0.94, 0.86)
    sun_obj = bpy.data.objects.new("SUN_Key", sun_data)
    sun_obj.location = (-8.0, -9.0, 12.0)
    sun_obj.rotation_euler = (math.radians(90.0 - elev_deg), 0.0, math.radians(-38.0))
    link_obj(sun_obj, col)

    # Lampu teras & interior 3000K (menyala terang pada varian golden_hour)
    is_gh = LIGHTING_PRESET == "golden_hour"
    porch_light_data = bpy.data.lights.new("LIGHT_Porch_3000K", type='POINT')
    porch_light_data.energy = 110.0 if is_gh else 2.0
    porch_light_data.color = (1.0, 0.72, 0.42)
    porch_light_data.shadow_soft_size = 0.14
    porch_light = bpy.data.objects.new("LIGHT_Porch_3000K", porch_light_data)
    porch_light.location = (1.82, 3.25, Z_RING_BALK - CANOPY_T - 0.18)
    link_obj(porch_light, col)

    interior_spots = [
        ("LIGHT_Living_3000K", (1.65, 5.80, 2.75), 140.0 if is_gh else 0.0),
        ("LIGHT_Bed1_3000K", (4.55, 4.40, 2.75), 95.0 if is_gh else 0.0),
        ("LIGHT_Bed2_3000K", (4.55, 6.80, 2.75), 80.0 if is_gh else 0.0),
    ]
    for name, loc, energy in interior_spots:
        ld = bpy.data.lights.new(name, type='AREA')
        ld.size = 0.9
        ld.energy = energy
        ld.color = (1.0, 0.74, 0.45)
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        link_obj(lo, col)


# ==============================================================================
# 12. 8 KAMERA BERPENAMAAN JELAS
# ==============================================================================

def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def build_cameras(col):
    cams = {}
    specs = [
        # (name, type, lens/ortho_scale, loc, target, shift_y)
        ("CAM_Foto", 'PERSP', 35.0, (3.00, -7.40, 1.60), (3.00, 2.80, 1.60), 0.08),
        ("CAM_Tampak", 'ORTHO', 8.80, (3.00, -10.50, 2.85), (3.00, 3.00, 2.85), 0.0),
        ("CAM_Kiri", 'PERSP', 35.0, (-3.80, -5.80, 2.10), (2.80, 3.40, 2.10), 0.0),
        ("CAM_Kanan", 'PERSP', 35.0, (9.80, -5.80, 2.10), (3.10, 3.20, 2.10), 0.0),
        ("CAM_Detail", 'PERSP', 70.0, (2.25, -1.65, 1.38), (2.05, 4.00, 1.35), 0.0),
        ("CAM_Drone", 'PERSP', 28.0, (-4.60, -8.80, 9.40), (3.10, 4.60, 2.10), 0.0),
        ("CAM_TanpaAtap", 'PERSP', 28.0, (-3.80, -5.80, 10.80), (3.00, 5.20, 1.30), 0.0),
        ("CAM_Denah", 'ORTHO', 13.0, (3.00, 5.00, 14.00), (3.00, 5.00, 0.25), 0.0),
    ]
    for name, ctype, val, loc, tgt, shift_y in specs:
        cd = bpy.data.cameras.new(name)
        cd.type = ctype
        cd.sensor_width = 36.0
        cd.shift_y = shift_y
        if ctype == 'PERSP':
            cd.lens = val
        else:
            cd.ortho_scale = val
        if name == "CAM_Denah":
            # Potongan tepat di Z = +1.50 m dari kamera Z = 14.00 m
            cd.clip_start = 14.00 - CUTAWAY_Z
            cd.clip_end = 25.0
        co = bpy.data.objects.new(name, cd)
        co.location = loc
        if name == "CAM_Denah":
            co.rotation_euler = (0.0, 0.0, 0.0)
        else:
            look_at(co, tgt)
        link_obj(co, col)
        cams[name] = co

    bpy.context.scene.camera = cams["CAM_Foto"]
    return cams


# ==============================================================================
# 13. PENGATURAN RENDER CYCLES, AgX, DENOISE & BATCH EXPORT PNG
# ==============================================================================

def configure_render():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    if hasattr(scene, "cycles"):
        cycles_addon = bpy.context.preferences.addons.get("cycles")
        has_gpu = bool(
            cycles_addon
            and getattr(cycles_addon.preferences, "compute_device_type", "NONE") != "NONE"
        )
        scene.cycles.device = 'GPU' if has_gpu else 'CPU'
        scene.cycles.samples = RENDER_SAMPLES
        if hasattr(scene.cycles, "use_adaptive_sampling"):
            scene.cycles.use_adaptive_sampling = True
        if hasattr(scene.cycles, "use_denoising"):
            scene.cycles.use_denoising = True
        try:
            scene.cycles.denoiser = 'OPENIMAGEDENOISE'
        except Exception:
            pass

    scene.render.resolution_x = RES_X
    scene.render.resolution_y = RES_Y
    scene.render.resolution_percentage = 100
    if hasattr(scene.render.image_settings, "media_type"):
        try:
            scene.render.image_settings.media_type = 'IMAGE'
        except Exception:
            pass
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

    # AgX Color Management (Blender 4.x / 5.x)
    try:
        vt_items = {item.identifier for item in scene.view_settings.bl_rna.properties["view_transform"].enum_items}
        if 'AgX' in vt_items:
            scene.view_settings.view_transform = 'AgX'
            look_items = {item.identifier for item in scene.view_settings.bl_rna.properties["look"].enum_items}
            if 'AgX - Medium High Contrast' in look_items:
                scene.view_settings.look = 'AgX - Medium High Contrast'
        elif 'Filmic' in vt_items:
            scene.view_settings.view_transform = 'Filmic'
    except Exception:
        pass
    scene.view_settings.exposure = -0.15 if LIGHTING_PRESET == "golden_hour" else 0.0


def set_denah_cutaway(active):
    roof_col = bpy.data.collections.get("02_Portal_Roof")
    if roof_col:
        roof_col.hide_render = active
        roof_col.hide_viewport = active


def set_no_roof_view(active):
    """Sembunyikan atap, portal, gunung-gunung, kanopi, lampu gantung & kabel udara agar interior terlihat jelas."""
    roof_col = bpy.data.collections.get("02_Portal_Roof")
    if roof_col:
        roof_col.hide_render = active
        roof_col.hide_viewport = active
    exact_names = {
        "Wall_Gable_Left_Recess",
        "Wall_Gable_Right_Main",
        "Corner_Upper_Return",
        "Wall_Gable_Rear",
        "Canopy_Left_White",
        "Porch_Lamp_Socket",
        "Porch_Lamp_Bulb",
        "Overhead_Utility_Cable",
    }
    for obj in bpy.data.objects:
        if obj.name in exact_names or obj.name.startswith("TaliAir_"):
            obj.hide_render = active
            obj.hide_viewport = active


def render_all_cameras(cams):
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    scene = bpy.context.scene
    for name, cam_obj in cams.items():
        if name == "CAM_Denah":
            set_no_roof_view(False)
            set_denah_cutaway(True)
        elif name == "CAM_TanpaAtap":
            set_denah_cutaway(False)
            set_no_roof_view(True)
        else:
            set_no_roof_view(False)
            set_denah_cutaway(False)
        scene.camera = cam_obj
        scene.render.filepath = os.path.join(OUTPUT_DIR, f"{name}_{LIGHTING_PRESET}.png")
        bpy.ops.render.render(write_still=True)
    set_no_roof_view(False)
    set_denah_cutaway(False)
    scene.camera = cams["CAM_Foto"]


# ==============================================================================
# MAIN
# ==============================================================================

def main():
    cols = setup_collections()
    mats = build_materials()
    build_site_and_context(mats, cols["00_Site_Context"])
    build_structure_and_walls(mats, cols["01_Structure_Walls"])
    build_portal_and_roof(mats, cols["02_Portal_Roof"])
    build_doors_and_windows(mats, cols["03_Doors_Windows"])
    build_interior_furniture(mats, cols["04_Interior_Furniture"])
    build_landscape(mats, cols["05_Landscape_Grass"])
    build_props_and_scooter(mats, cols["06_Props_Scooter"])
    setup_lighting(cols["07_Lighting"])
    cams = build_cameras(cols["08_Cameras"])
    configure_render()

    print(f"[ArsiScript] Selesai membangun Rumah 6x10 m | Preset: {LIGHTING_PRESET} | Kemiringan atap: {math.degrees(ROOF_SLOPE_RAD):.2f} deg")
    if RENDER_ALL:
        render_all_cameras(cams)


if __name__ == "__main__":
    main()
`;
}

export interface ScriptSection {
  id: string;
  label: string;
  marker: string;
}

export const SCRIPT_SECTIONS: ScriptSection[] = [
  { id: 'vars', label: '01. Variabel & Dimensi', marker: '# 01. VARIABEL DIMENSI' },
  { id: 'utils', label: '02. Utilitas & Bevel', marker: '# 02. UTILITAS &' },
  { id: 'mats', label: '03. Material BSDF', marker: '# 03. MATERIAL PROSEDURAL' },
  { id: 'site', label: '04. Lahan & Rabat', marker: '# 04. LAHAN, RABAT BETON' },
  { id: 'walls', label: '05. Dinding & Tali Air', marker: '# 05. STRUKTUR DINDING' },
  { id: 'roof', label: '06. Portal & Genteng', marker: '# 06. PORTAL EMAS-ZAITUN' },
  { id: 'doors', label: '07. Pintu & Jendela', marker: '# 07. PINTU KAYU SOLID' },
  { id: 'interior', label: '08. Interior AR-01', marker: '# 08. PERABOT INTERIOR' },
  { id: 'garden', label: '09. Taman & Rumput GN', marker: '# 09. TAMAN, RUMPUT' },
  { id: 'scooter', label: '10. Motor & Lampu', marker: '# 10. OBJEK PENDUKUNG' },
  { id: 'light', label: '11. Pencahayaan', marker: '# 11. PENCAHAYAAN' },
  { id: 'cams', label: '12. 8 Kamera', marker: '# 12. 8 KAMERA' },
  { id: 'render', label: '13. Cycles & Export', marker: '# 13. PENGATURAN RENDER' },
];

export { hexToLinearTuple };
