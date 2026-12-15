"""Buat model 3D makanan RUF di Blender lalu ekspor ke .glb untuk aplikasi.

Jalankan (tanpa membuka jendela Blender):

    blender -b --factory-startup -P blender/buat-model.py -- public/models [folder/.blend] [--hanya nama,...]

--hanya membatasi model yang dibuat (parmigiana, mix-platter, banana-fry), mis.
    blender -b --factory-startup -P blender/buat-model.py -- public/models --hanya banana-fry
supaya .glb lain tidak ikut diekspor ulang.

Hasil:
  public/models/parmigiana.glb   3 potong ayam bertepung roti + mozzarella (Chicken Parmigiana)
  public/models/mix-platter.glb  4 pop chicken + 2 wonton goreng (Mix Platter 1)
  public/models/banana-fry.glb   5 potong pisang goreng + saus gula aren (Banana fry, PLACEHOLDER)
  (opsional) file .blend untuk dibuka dan diedit manual di Blender

Alur per objek (pipeline yang sama untuk semua):
  1. Geometri dari bmesh: bola ikosahedron / grid yang verteksnya digeser dengan rumus
     (superelipsoid, lancip di ujung) lalu noise Perlin (mathutils.noise) untuk remah/gumpalan.
  2. Decimate supaya ringan di HP, lalu UV dengan Smart UV Project.
  3. Material prosedural (Noise Texture, Map Range, Mix) untuk warna: remah, saus, gosong, gelembung.
  4. Bake warna (Cycles, Diffuse -> Color) ke tekstur gambar, lalu material diganti
     Principled BSDF + tekstur hasil bake (format yang bisa dibaca glTF / three.js).
  5. Ekspor GLB (Y ke atas, tekstur JPEG).

Ukuran dalam meter, mengikuti foto 2026-12-02 dan piring lonjong 25 x 15 cm yang diukur langsung.
Sumbu: Blender x = three.js x, Blender -y = three.js z, Blender z = three.js y (atas).
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector, noise

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
HANYA = None
if "--hanya" in argv:
    i = argv.index("--hanya")
    HANYA = set(argv[i + 1].split(","))
    argv = argv[:i] + argv[i + 2:]
OUT_DIR = os.path.abspath(argv[0] if argv else "public/models")
BLEND_DIR = os.path.abspath(argv[1]) if len(argv) > 1 else None
os.makedirs(OUT_DIR, exist_ok=True)


# ---------------------------------------------------------------- utilitas umum

def bersihkan():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 1  # bake warna saja: tidak butuh sampel banyak
    s.unit_settings.scale_length = 1.0


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def objek_dari_bmesh(nama, bm):
    me = bpy.data.meshes.new(nama)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(nama, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def jadikan_aktif(ob):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def decimate(ob, rasio):
    jadikan_aktif(ob)
    m = ob.modifiers.new("Decimate", "DECIMATE")
    m.ratio = rasio
    bpy.ops.object.modifier_apply(modifier=m.name)


def uv_smart(ob):
    jadikan_aktif(ob)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.01)
    bpy.ops.object.mode_set(mode="OBJECT")


def geser_noise(bm, skala, kuat, pusat=Vector((0, 0, 0)), seed=0.0):
    """Geser verteks sepanjang arah dari pusat dengan noise Perlin (-1..1)."""
    off = Vector((seed * 13.1, seed * 7.7, seed * 3.3))
    for v in bm.verts:
        n = noise.noise(v.co * skala + off)
        arah = (v.co - pusat)
        if arah.length > 1e-9:
            v.co += arah.normalized() * n * kuat


# ---------------------------------------------------------------- node shader

class Nodes:
    """Pembantu kecil membangun node tree material (supaya skrip mudah dibaca)."""

    def __init__(self, mat):
        if mat.node_tree is None:  # Blender < 5: node tree belum dibuat otomatis
            mat.use_nodes = True
        self.nt = mat.node_tree
        self.nt.nodes.clear()
        self.out = self.node("ShaderNodeOutputMaterial")
        self.bsdf = self.node("ShaderNodeBsdfPrincipled")
        self.link(self.bsdf.outputs["BSDF"], self.out.inputs["Surface"])
        self.coord = self.node("ShaderNodeTexCoord").outputs["Object"]

    def node(self, tipe, **props):
        n = self.nt.nodes.new(tipe)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.nt.links.new(a, b)

    def noise(self, skala, detail=4.0, kasar=0.55, w=0.0):
        n = self.node("ShaderNodeTexNoise", noise_dimensions="4D")
        n.inputs["Scale"].default_value = skala
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = kasar
        n.inputs["W"].default_value = w  # "seed" agar pola tiap tekstur berbeda
        self.link(self.coord, n.inputs["Vector"])
        return n.outputs["Fac"]

    def peta(self, nilai, dari0, dari1, ke0=0.0, ke1=1.0):
        """Map Range dengan smoothstep (seperti smooth() di JavaScript)."""
        m = self.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        self.link(nilai, m.inputs["Value"])
        m.inputs["From Min"].default_value = dari0
        m.inputs["From Max"].default_value = dari1
        m.inputs["To Min"].default_value = ke0
        m.inputs["To Max"].default_value = ke1
        return m.outputs["Result"]

    def math(self, op, a, b=None, nilai_b=0.0):
        m = self.node("ShaderNodeMath", operation=op)
        self.link(a, m.inputs[0])
        if b is not None:
            self.link(b, m.inputs[1])
        else:
            m.inputs[1].default_value = nilai_b
        return m.outputs[0]

    def xyz(self, sumber):
        s = self.node("ShaderNodeSeparateXYZ")
        self.link(sumber, s.inputs["Vector"])
        return s.outputs

    def normal(self):
        return self.node("ShaderNodeNewGeometry").outputs["Normal"]

    def campur(self, faktor, a, b):
        """Mix (RGBA). a/b boleh warna (tuple) atau socket."""
        m = self.node("ShaderNodeMix", data_type="RGBA")
        soket = {s.identifier: s for s in m.inputs}
        if isinstance(faktor, (int, float)):
            soket["Factor_Float"].default_value = faktor
        else:
            self.link(faktor, soket["Factor_Float"])
        for kunci, nilai in (("A_Color", a), ("B_Color", b)):
            if isinstance(nilai, tuple):
                soket[kunci].default_value = (*nilai, 1.0)
            else:
                self.link(nilai, soket[kunci])
        return next(s for s in m.outputs if s.identifier == "Result_Color")


def hex_lin(h):
    """'#rrggbb' (sRGB) -> warna linear untuk node Blender."""
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def material_bake(ob, nama, bangun_warna, roughness, ukuran):
    """Bangun warna prosedural, bake ke gambar, lalu ganti dengan material siap glTF."""
    mat = bpy.data.materials.new(nama)
    nd = Nodes(mat)
    nd.link(bangun_warna(nd), nd.bsdf.inputs["Base Color"])
    ob.data.materials.clear()
    ob.data.materials.append(mat)

    img = bpy.data.images.new(f"{nama}-warna", ukuran, ukuran, alpha=False)
    tex = nd.node("ShaderNodeTexImage")
    tex.image = img
    for n in nd.nt.nodes:
        n.select = False
    tex.select = True
    nd.nt.nodes.active = tex

    jadikan_aktif(ob)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, margin=6, use_clear=True)
    img.pack()

    # Material akhir: tekstur hasil bake -> Base Color (yang dibaca exporter glTF)
    mat.node_tree.nodes.clear()
    nd2 = Nodes.__new__(Nodes)
    nd2.nt = mat.node_tree
    out = nd2.node("ShaderNodeOutputMaterial")
    bsdf = nd2.node("ShaderNodeBsdfPrincipled")
    t2 = nd2.node("ShaderNodeTexImage")
    t2.image = img
    nd2.link(t2.outputs["Color"], bsdf.inputs["Base Color"])
    nd2.link(bsdf.outputs["BSDF"], out.inputs["Surface"])
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def salin_tertaut(ob, nama, lokasi, rot=(0, 0, 0), skala=1.0):
    """Duplikat bertaut (mesh dipakai bersama -> satu mesh di glTF, digambar beberapa kali)."""
    d = ob.copy()  # data mesh tidak disalin
    d.name = nama
    d.location = lokasi
    d.rotation_euler = rot
    d.scale = (skala, skala, skala)
    bpy.context.scene.collection.objects.link(d)
    return d


def ekspor(objek, nama_file):
    for o in bpy.context.view_layer.objects:
        o.select_set(o in objek)
    sifat = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    opsi = dict(
        filepath=os.path.join(OUT_DIR, nama_file), export_format="GLB", use_selection=True,
        export_apply=True, export_yup=True, export_image_format="JPEG", export_jpeg_quality=86,
        export_animations=False, export_cameras=False, export_lights=False,
        export_extras=False, export_texcoords=True, export_normals=True,
    )
    bpy.ops.export_scene.gltf(**{k: v for k, v in opsi.items() if k in sifat})
    print("ekspor", nama_file, os.path.getsize(opsi["filepath"]) // 1024, "KB")


# ---------------------------------------------------------------- Chicken Parmigiana

def buat_ayam_tepung():
    """Potongan dada ayam bertepung roti ±10 x 3,5 x 1,6 cm (foto 2026-12-02/03)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
    hx, hy, hz = 0.05, 0.0175, 0.008
    for v in bm.verts:
        x, y, z = v.co
        # superelipsoid: bola -> balok membulat (eksponen < 1 = sudut makin tegas)
        sx = math.copysign(abs(x) ** 0.45, x)
        sy = math.copysign(abs(y) ** 0.55, y)
        sz = math.copysign(abs(z) ** 0.6, z)
        lancip = 1 - 0.3 * abs(sx) ** 3  # ujung-ujung menyempit
        v.co = Vector((sx * hx, sy * hy * lancip, sz * hz * (0.85 + 0.15 * lancip) + hz))
    pusat = Vector((0, 0, hz))
    geser_noise(bm, 70, 0.0018, pusat, seed=1)    # gumpalan daging
    geser_noise(bm, 330, 0.0009, pusat, seed=2)   # remah tepung roti
    geser_noise(bm, 900, 0.00035, pusat, seed=3)  # butir remah halus
    bm.normal_update()
    ob = objek_dari_bmesh("ayam-tepung", bm)
    decimate(ob, 0.42)
    uv_smart(ob)

    def warna(nd):
        n1 = nd.noise(420, 6, 0.6, w=1.0)
        n2 = nd.noise(1100, 3, 0.5, w=2.0)
        dasar = nd.campur(nd.peta(n1, 0.35, 0.68), hex_lin("#d29447"), hex_lin("#8e4c1c"))
        dasar = nd.campur(nd.peta(n2, 0.62, 0.72), dasar, hex_lin("#ebbb72"))  # remah terang
        # saus tomat: permukaan atas, tidak sampai ujung, tepi tak beraturan
        atas = nd.peta(nd.xyz(nd.normal())[2], 0.55, 0.85)
        x = nd.xyz(nd.coord)[0]
        tengah = nd.peta(nd.math("ABSOLUTE", x), 0.026, 0.042, 1.0, 0.0)
        tepi = nd.peta(nd.noise(90, 3, 0.6, w=3.0), 0.42, 0.55)
        saus = nd.math("MULTIPLY", nd.math("MULTIPLY", atas, tengah), tepi)
        warna_saus = nd.campur(nd.peta(nd.noise(300, 4, 0.6, w=4.0), 0.3, 0.7), hex_lin("#b3361c"), hex_lin("#7a2312"))
        return nd.campur(saus, dasar, warna_saus)

    material_bake(ob, "ayam-tepung", warna, roughness=0.82, ukuran=1024)
    return ob


def buat_mozzarella():
    """Mozzarella meleleh dibakar: kubah pipih dengan tepi menetes dan bintik gosong."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        r = math.hypot(x, y)
        zz = z * 0.0075 if z > 0 else z * 0.0015
        tetes = smooth(0.7, 1.0, r) * (0.0015 + 0.005 * (noise.noise(Vector((x * 3, y * 3, 0.5))) * 0.5 + 0.5))
        v.co = Vector((x * 0.036, y * 0.03, zz - tetes))
    geser_noise(bm, 120, 0.0008, seed=5)
    bm.normal_update()
    ob = objek_dari_bmesh("mozzarella", bm)
    decimate(ob, 0.6)
    uv_smart(ob)

    def warna(nd):
        dasar = nd.campur(nd.peta(nd.noise(160, 4, 0.5, w=5.0), 0.3, 0.75), hex_lin("#f4ecd4"), hex_lin("#e2cc92"))
        z = nd.xyz(nd.coord)[2]
        atas = nd.peta(z, 0.002, 0.005)
        gosong = nd.math("MULTIPLY", nd.peta(nd.noise(520, 5, 0.65, w=6.0), 0.55, 0.64), atas)
        return nd.campur(gosong, dasar, hex_lin("#5a3218"))

    material_bake(ob, "mozzarella", warna, roughness=0.45, ukuran=512)
    return ob


def parmigiana():
    bersihkan()
    ayam = buat_ayam_tepung()
    keju = buat_mozzarella()
    # Susunan sama dengan versi prosedural (food.js buatParmigiana), dikonversi ke sumbu Blender.
    ayam.name = "ayam-tepung-1"
    ayam.location = (-0.02, 0.024, 0.0)
    ayam.rotation_euler = (0, 0, 0.62)
    a2 = salin_tertaut(ayam, "ayam-tepung-2", (-0.002, -0.024, 0.0), (0, 0, 0.3))
    a3 = salin_tertaut(ayam, "ayam-tepung-3", (-0.012, 0.0, 0.009), (0.06, -0.02, 0.48))
    keju.location = (0.016, -0.012, 0.0245)
    keju.rotation_euler = (0, 0, 0.46)
    ekspor([ayam, a2, a3, keju], "parmigiana.glb")
    if BLEND_DIR:
        os.makedirs(BLEND_DIR, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "parmigiana.blend"), compress=True)


# ---------------------------------------------------------------- Mix Platter 1

def buat_pop_chicken():
    """Ayam potong dadu bertepung renyah ±3 cm, kulit tepung bergerigi (foto 2026-12-02/01)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=0.014)
    for v in bm.verts:
        v.co = Vector((v.co.x * 1.1, v.co.y * 0.95, v.co.z * 0.75 + 0.0095))
    pusat = Vector((0, 0, 0.0095))
    geser_noise(bm, 55, 0.0045, pusat, seed=11)   # bentuk tak beraturan
    geser_noise(bm, 260, 0.0016, pusat, seed=12)  # serpih tepung
    geser_noise(bm, 700, 0.0006, pusat, seed=13)
    bm.normal_update()
    ob = objek_dari_bmesh("pop-chicken", bm)
    decimate(ob, 0.55)
    uv_smart(ob)

    def warna(nd):
        n = nd.noise(380, 6, 0.6, w=11.0)
        dasar = nd.campur(nd.peta(n, 0.3, 0.65), hex_lin("#dba455"), hex_lin("#b0702c"))
        return nd.campur(nd.peta(n, 0.66, 0.76), dasar, hex_lin("#7c4318"))  # celah tepung gelap

    material_bake(ob, "pop-chicken", warna, roughness=0.85, ukuran=512)
    return ob


def buat_wonton():
    """Kulit pangsit 6 x 6 cm digoreng: isi menggembung di tengah, sudut melengkung naik,
    tepi bergelombang, sedikit tebal (Solidify) supaya tidak tembus pandang dari bawah."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=44, y_segments=44, size=1.0)
    xs = [v.co.x for v in bm.verts]
    k = 0.03 / max(abs(min(xs)), abs(max(xs)))
    for v in bm.verts:
        x, y = v.co.x * k, v.co.y * k
        r = math.hypot(x, y)
        isi = 0.017 * math.exp(-(r * r) / (2 * 0.011 ** 2))
        sudut = max(abs(x), abs(y)) / 0.03
        lengkung = 0.015 * sudut ** 1.8
        gelombang = 0.0025 * math.sin(math.atan2(y, x) * 7) * sudut
        lipat = 0.004 * smooth(0, 0.02, x + y) if x + y > 0 else 0.0
        v.co = Vector((x, y, 0.002 + isi + lengkung + gelombang + lipat))
    for v in bm.verts:  # gelembung kecil pada kulit goreng
        v.co.z += max(0.0, noise.noise(Vector((v.co.x * 600, v.co.y * 600, 4.0)))) * 0.0007
    bm.normal_update()
    ob = objek_dari_bmesh("wonton", bm)
    jadikan_aktif(ob)
    m = ob.modifiers.new("Solidify", "SOLIDIFY")
    m.thickness = 0.0009
    bpy.ops.object.modifier_apply(modifier=m.name)
    decimate(ob, 0.5)
    uv_smart(ob)

    def warna(nd):
        x, y = nd.xyz(nd.coord)[0], nd.xyz(nd.coord)[1]
        tepi = nd.peta(nd.math("MAXIMUM", nd.math("ABSOLUTE", x), nd.math("ABSOLUTE", y)), 0.01, 0.028)
        dasar = nd.campur(tepi, hex_lin("#e0b46e"), hex_lin("#b07434"))
        dasar = nd.campur(nd.peta(nd.noise(200, 4, 0.5, w=21.0), 0.4, 0.8, 0.0, 0.35), dasar, hex_lin("#9c6228"))
        return nd.campur(nd.peta(nd.noise(750, 2, 0.4, w=22.0), 0.66, 0.72), dasar, hex_lin("#f0d29a"))

    material_bake(ob, "wonton", warna, roughness=0.55, ukuran=512)
    return ob


def mix_platter():
    bersihkan()
    ayam = buat_pop_chicken()
    w = buat_wonton()
    # Susunan sama dengan versi prosedural (food.js buatMixPlatter), dikonversi ke sumbu Blender.
    tata = [(-0.012, -0.022, 0.4, 1.0), (-0.006, 0.016, 2.1, 0.92), (-0.03, -0.002, 4.0, 1.05), (0.004, -0.004, 5.2, 0.85)]
    objek = []
    for i, (x, y, rz, s) in enumerate(tata):
        if i == 0:
            ayam.name, ayam.location, ayam.rotation_euler, ayam.scale = "pop-chicken-1", (x, y, 0), (0, 0, rz), (s, s, s)
            objek.append(ayam)
        else:
            objek.append(salin_tertaut(ayam, f"pop-chicken-{i + 1}", (x, y, 0), (0, 0, rz), s))
    w.name = "wonton-1"
    w.location = (-0.066, -0.02, 0.0)
    w.rotation_euler = (0.05, 0.08, 0.6)
    w2 = salin_tertaut(w, "wonton-2", (-0.06, 0.026, 0.002), (-0.06, -0.1, 2.3), 0.9)
    ekspor(objek + [w, w2], "mix-platter.glb")
    if BLEND_DIR:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "mix-platter.blend"), compress=True)


# ---------------------------------------------------------------- Banana fry

# PLACEHOLDER: ukuran, jumlah, dan susunan masih perkiraan sampai ada foto referensi/banana-fry/
# dan diameter piring bulat yang diukur. Harus sama dengan BANANA_FRY di src/models/food.js.
# tata: (x, z three.js, rotasi Y) -> di Blender lokasi (x, -z, 0), rotasi z = rotasi Y.
BANANA = dict(panjang=0.11, lebar=0.032, tebal=0.016, lengkung=0.008,
              tata=[(-0.006, -0.036, 0.08), (0.004, -0.018, -0.05), (-0.004, 0.0, 0.1),
                    (0.006, 0.018, -0.04), (-0.002, 0.036, 0.06)])


def buat_pisang_goreng():
    """Satu potong pisang goreng tepung: memanjang, pipih, ujung meruncing, sedikit melengkung."""
    b = BANANA
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        t = math.copysign(abs(x) ** 0.8, x)  # -1..1 sepanjang pisang, sedikit dirampingkan
        runcing = 1 - 0.45 * min(1.0, abs(t)) ** 2.5
        v.co = Vector((
            t * b["panjang"] / 2,
            y * b["lebar"] / 2 * runcing - b["lengkung"] * (1 - t * t),  # Blender -y = three.js z
            (z + 1) / 2 * b["tebal"] * (0.75 + 0.25 * runcing),
        ))
    pusat = Vector((0, 0, b["tebal"] / 2))
    geser_noise(bm, 90, 0.0016, pusat, seed=31)   # gumpalan adonan
    geser_noise(bm, 380, 0.0006, pusat, seed=32)  # permukaan renyah
    bm.normal_update()
    ob = objek_dari_bmesh("pisang-goreng", bm)
    decimate(ob, 0.4)
    uv_smart(ob)

    def warna(nd):
        z = nd.xyz(nd.coord)[2]
        n = nd.noise(260, 5, 0.6, w=31.0)
        dasar = nd.campur(nd.peta(n, 0.3, 0.75), hex_lin("#d9a44a"), hex_lin("#9a5a1e"))  # PLACEHOLDER
        # saus gula aren di bagian atas, tepi tidak rata
        atas = nd.math("MULTIPLY", nd.peta(z, b["tebal"] * 0.55, b["tebal"] * 0.95),
                       nd.peta(nd.noise(110, 3, 0.5, w=33.0), 0.3, 0.7))
        return nd.campur(nd.peta(atas, 0.4, 0.6), dasar, hex_lin("#5e2f12"))  # PLACEHOLDER

    material_bake(ob, "pisang-goreng", warna, roughness=0.6, ukuran=512)
    return ob


def banana_fry():
    bersihkan()
    pisang = buat_pisang_goreng()
    objek = []
    for i, (x, z, ry) in enumerate(BANANA["tata"]):
        lokasi = (x, -z, 0.0004 if i % 2 else 0.0)
        if i == 0:
            pisang.name, pisang.location, pisang.rotation_euler = "pisang-goreng-1", lokasi, (0, 0, ry)
            objek.append(pisang)
        else:
            objek.append(salin_tertaut(pisang, f"pisang-goreng-{i + 1}", lokasi, (0, 0, ry)))
    ekspor(objek, "banana-fry.glb")
    if BLEND_DIR:
        os.makedirs(BLEND_DIR, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "banana-fry.blend"), compress=True)


for nama, fn in [("parmigiana", parmigiana), ("mix-platter", mix_platter), ("banana-fry", banana_fry)]:
    if HANYA is None or nama in HANYA:
        fn()
print("selesai")
