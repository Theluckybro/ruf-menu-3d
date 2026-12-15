import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { materialWarna } from "../scene/materials.js";
import { mulberry32 } from "../scene/textures.js";
import { noise3, geserNoise, warnaiVerteks, smooth } from "./util.js";
import { ambilGlb } from "./glb.js";

// Makanan prosedural sederhana. Setiap fungsi mengembalikan Group yang dasarnya di y = 0.
// Geometri dibuat sekali lalu di-cache karena menu yang sama bisa tampil berulang.

const cache = new Map();
const sekali = (kunci, fn) => {
  if (!cache.has(kunci)) cache.set(kunci, fn());
  return cache.get(kunci);
};

/* ---------------- Croissant ---------------- */
// Tabung melengkung (bulan sabit) dengan jari-jari berubah: tebal di tengah, lancip di ujung,
// dan bergelombang mengikuti lipatan adonan. Warna per-verteks: puncak lipatan lebih gelap.
function geoCroissant() {
  const NU = 72, NV = 20;
  const pos = [], idx = [];
  const Rarc = 0.042;
  const c = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    const th = Math.PI * (0.15 + 0.7 * u) + Math.PI; // busur ~126°
    c.set(Math.cos(th) * Rarc, 0, Math.sin(th) * Rarc + Rarc * 0.55);
    n.set(Math.cos(th), 0, Math.sin(th));
    const lipat = Math.abs(Math.cos(u * Math.PI * 6.5));
    const r = 0.003 + 0.026 * Math.pow(Math.sin(Math.PI * u), 0.75) * (0.82 + 0.18 * lipat);
    for (let j = 0; j <= NV; j++) {
      const v = (j / NV) * Math.PI * 2;
      let y = Math.sin(v) * r * 0.78;
      if (y < 0) y *= 0.3; // dasar rata
      pos.push(c.x + n.x * Math.cos(v) * r, y + r * 0.3, c.z + n.z * Math.cos(v) * r);
    }
  }
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j, d = a + NV + 1;
      idx.push(a, a + 1, d, a + 1, d + 1, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const terang = new THREE.Color("#e7b467"), sedang = new THREE.Color("#c98638"), gelap = new THREE.Color("#8d4e1a");
  warnaiVerteks(geo, (p, col, i) => {
    const u = Math.floor(i / (NV + 1)) / NU;
    const lipat = Math.abs(Math.cos(u * Math.PI * 6.5));
    const atas = smooth(0.004, 0.03, p.y);
    col.copy(terang).lerp(sedang, atas).lerp(gelap, atas * lipat * 0.6);
  });
  return geo;
}

export function buatCroissant() {
  const g = new THREE.Group();
  const geo = sekali("croissant", geoCroissant);
  const m = new THREE.Mesh(geo, materialWarna("#ffffff", { roughness: 0.55, vertexColors: true }));
  m.rotation.y = 0.3;
  m.scale.setScalar(1.35); // croissant etalase ±12 cm
  g.add(m);
  g.userData.tinggi = 0.05;
  return g;
}

/* ---------------- Spaghetti Bolognese ---------------- */
function geoMie() {
  const acak = mulberry32(11);
  const daftar = [];
  for (let k = 0; k < 26; k++) {
    const titik = [];
    const fase = acak() * Math.PI * 2;
    const rMax = 0.05 + acak() * 0.025;
    const putaran = 1.2 + acak() * 1.3;
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const a = fase + t * Math.PI * 2 * putaran;
      const r = rMax * (0.25 + 0.75 * Math.sin(t * Math.PI * 0.95 + 0.1));
      const h = 0.032 * Math.max(0, 1 - (r / 0.08) ** 2) + 0.004 + (acak() - 0.5) * 0.004;
      titik.push(new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r));
    }
    daftar.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik), 60, 0.0021, 5, false));
  }
  return mergeGeometries(daftar);
}

function geoSaus() {
  const geo = new THREE.IcosahedronGeometry(0.036, 4);
  geo.scale(1, 0.42, 1);
  geserNoise(geo, { skala: 90, kuat: 0.006 });
  return geo;
}

export function buatSpaghetti() {
  const g = new THREE.Group();
  const mie = new THREE.Mesh(sekali("mie", geoMie), materialWarna("#ebc878", { roughness: 0.42 }));
  const saus = new THREE.Mesh(sekali("saus", geoSaus), materialWarna("#8a2c17", { roughness: 0.5 }));
  saus.position.set(0.004, 0.034, -0.002);
  // roti bawang putih di sisi piring
  const geoRoti = sekali("roti-bawang", () => new RoundedBoxGeometry(0.055, 0.014, 0.04, 2, 0.006));
  const roti1 = new THREE.Mesh(geoRoti, materialWarna("#d49a52", { roughness: 0.8 }));
  roti1.position.set(0.075, 0.008, 0.03);
  roti1.rotation.set(0, 0.5, 0.06);
  const roti2 = roti1.clone();
  roti2.position.set(0.07, 0.012, -0.03);
  roti2.rotation.set(0.1, -0.3, 0.12);
  // taburan peterseli: titik-titik hijau di atas saus (InstancedMesh, 1 draw call)
  const geoDaun = sekali("daun", () => new THREE.SphereGeometry(0.0025, 5, 4));
  const daun = new THREE.InstancedMesh(geoDaun, materialWarna("#4f7a2a", { roughness: 0.7 }), 14);
  const acak = mulberry32(5);
  const mt = new THREE.Matrix4();
  for (let i = 0; i < 14; i++) {
    const a = acak() * Math.PI * 2, r = acak() * 0.03;
    mt.makeTranslation(Math.cos(a) * r, 0.046 + acak() * 0.004 - r * 0.25, Math.sin(a) * r);
    daun.setMatrixAt(i, mt);
  }
  g.add(mie, saus, roti1, roti2, daun);
  g.userData.tinggi = 0.05;
  return g;
}

/* ---------------- Nasi Goreng Jawa ---------------- */
function geoNasi() {
  const geo = new THREE.SphereGeometry(0.058, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.scale(1, 0.62, 1);
  geserNoise(geo, { skala: 260, kuat: 0.0018 }); // butiran nasi
  geserNoise(geo, { skala: 40, kuat: 0.004 }); // gumpalan
  const a = new THREE.Color("#a65a24"), b = new THREE.Color("#c8833f"), ayam = new THREE.Color("#e2b98a");
  warnaiVerteks(geo, (p, c) => {
    const n = noise3(p.x * 220, p.y * 220, p.z * 220);
    c.copy(a).lerp(b, n);
    if (noise3(p.x * 70 + 9, p.y * 70, p.z * 70) > 0.78) c.copy(ayam); // potongan ayam
  });
  return geo;
}

function geoPutihTelur() {
  const s = new THREE.Shape();
  const N = 22;
  const acak = mulberry32(21);
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 0.04 * (0.85 + acak() * 0.25);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i === 0 ? s.moveTo(x, y) : s.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 2, curveSegments: 4 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function geoKerupuk() {
  const geo = new THREE.CircleGeometry(0.034, 28, 0, Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, Math.sin(x * 120) * 0.003 + Math.cos(z * 90) * 0.003 + 0.004);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buatNasiGoreng() {
  const g = new THREE.Group();
  const nasi = new THREE.Mesh(sekali("nasi", geoNasi), materialWarna("#ffffff", { roughness: 0.7, vertexColors: true }));
  nasi.position.x = -0.01;
  const putih = new THREE.Mesh(sekali("putih-telur", geoPutihTelur), materialWarna("#fbf8f0", { roughness: 0.45 }));
  putih.position.set(-0.012, 0.034, 0.004);
  putih.rotation.set(-0.12, 0.3, 0.1);
  const geoKuning = sekali("kuning", () => new THREE.SphereGeometry(0.014, 20, 12).scale(1, 0.55, 1));
  const kuning = new THREE.Mesh(geoKuning, materialWarna("#f1a21a", { roughness: 0.25 }));
  kuning.position.set(-0.008, 0.039, 0.008);
  const geoKr = sekali("kerupuk", geoKerupuk);
  const matKr = materialWarna("#f2e4bf", { roughness: 0.75 });
  matKr.side = THREE.DoubleSide;
  const kr1 = new THREE.Mesh(geoKr, matKr);
  kr1.position.set(0.07, 0.002, -0.025);
  kr1.rotation.set(0.15, 0.4, 0.25);
  const kr2 = new THREE.Mesh(geoKr, matKr);
  kr2.position.set(0.062, 0.006, 0.035);
  kr2.rotation.set(-0.1, 1.2, 0.3);
  g.add(nasi, putih, kuning, kr1, kr2);
  g.userData.tinggi = 0.05;
  return g;
}

/* ---------------- Singaporean Toast ---------------- */
function geoSegitiga(tebal) {
  const s = new THREE.Shape();
  s.moveTo(-0.05, -0.04);
  s.lineTo(0.05, -0.04);
  s.lineTo(-0.05, 0.05);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: tebal, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0025, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function buatToast() {
  const g = new THREE.Group();
  const roti = sekali("roti", () => geoSegitiga(0.012));
  const kaya = sekali("kaya", () => geoSegitiga(0.003));
  // ExtrudeGeometry: grup 0 = permukaan (sisi potong / panggang), grup 1 = pinggir (kulit roti)
  const matRoti = [materialWarna("#d9a456", { roughness: 0.85 }), materialWarna("#8f5524", { roughness: 0.8 })];
  const matKaya = materialWarna("#8b6a2a", { roughness: 0.4 });
  const mentega = new THREE.Mesh(
    sekali("mentega", () => new RoundedBoxGeometry(0.03, 0.006, 0.018, 2, 0.0015)),
    materialWarna("#f4dd8e", { roughness: 0.35 }),
  );

  const susun = (x, z, ry) => {
    const s = new THREE.Group();
    const bawah = new THREE.Mesh(roti, matRoti);
    bawah.position.y = 0.002;
    const isi = new THREE.Mesh(kaya, matKaya);
    isi.position.y = 0.0165;
    isi.scale.setScalar(0.94);
    const m = mentega.clone();
    m.position.set(-0.012, 0.023, 0.004);
    const atas = new THREE.Mesh(roti, matRoti);
    atas.position.y = 0.025;
    s.add(bawah, isi, m, atas);
    s.position.set(x, 0, z);
    s.rotation.y = ry;
    return s;
  };
  g.add(susun(-0.022, 0.01, 0.2), susun(0.03, -0.012, Math.PI + 0.35));
  g.userData.tinggi = 0.045;
  return g;
}

/* ---------------- Kentang goreng (shoestring) ---------------- */
// Dipakai Chicken Parmigiana dan Mix Platter 1 (foto 2026-12-02): batang 6 mm, panjang 4,5-7 cm,
// bertabur parsley kering. Satu InstancedMesh untuk kentang + satu untuk taburan (2 draw call).
/**
 * @param {object} o  pusat {x, z}, jari-jari elips {rx, rz}, jumlah, seed, arah (rotasi Y dominan)
 */
export function buatKentang({ x = 0, z = 0, rx = 0.035, rz = 0.03, jumlah = 34, seed = 1, arah = null, tinggiTumpuk = 0.022, ikutLonjong = false } = {}) {
  const g = new THREE.Group();
  const geo = sekali("kentang", () => new RoundedBoxGeometry(0.006, 0.006, 0.058, 1, 0.0015));
  const kentang = new THREE.InstancedMesh(geo, materialWarna("#ffffff", { roughness: 0.62 }), jumlah);
  kentang.name = "kentang";
  const acak = mulberry32(seed);
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  const c = new THREE.Color(), dasar = new THREE.Color("#f1d47e"), gosong = new THREE.Color("#d9a650");
  const atas = [];
  for (let i = 0; i < jumlah; i++) {
    // makin ke tengah tumpukan makin tinggi (gundukan)
    const a = acak() * Math.PI * 2, r = Math.sqrt(acak());
    const lapis = (1 - r) * tinggiTumpuk * (0.6 + acak() * 0.4);
    const px = x + Math.cos(a) * r * rx, pz = z + Math.sin(a) * r * rz;
    // di piring lonjong, kentang di tepi bersandar ke dinding piring (tidak menembus/melayang)
    p.set(px, 0.003 + lapis + (ikutLonjong ? tinggiDindingLonjong(px, pz) : 0), pz);
    const ry = arah === null ? acak() * Math.PI : arah + (acak() - 0.5) * 1.3;
    e.set((acak() - 0.5) * 0.5, ry, (acak() - 0.5) * 0.35);
    q.setFromEuler(e);
    s.set(1, 1, 0.75 + acak() * 0.45);
    mt.compose(p, q, s);
    kentang.setMatrixAt(i, mt);
    kentang.setColorAt(i, c.copy(dasar).lerp(gosong, acak() * 0.6));
    if (lapis > tinggiTumpuk * 0.25) atas.push(p.clone());
  }
  // taburan parsley kering di kentang yang berada di atas
  const geoDaun = sekali("parsley", () => new THREE.BoxGeometry(0.0022, 0.0008, 0.0016));
  const nDaun = Math.min(60, atas.length * 4);
  const daun = new THREE.InstancedMesh(geoDaun, materialWarna("#4a6b2a", { roughness: 0.8 }), Math.max(nDaun, 1));
  for (let i = 0; i < nDaun; i++) {
    const t = atas[i % atas.length];
    e.set(0, acak() * Math.PI, 0);
    q.setFromEuler(e);
    p.set(t.x + (acak() - 0.5) * 0.02, t.y + 0.0034, t.z + (acak() - 0.5) * 0.02);
    mt.compose(p, q, s.set(1, 1, 1));
    daun.setMatrixAt(i, mt);
  }
  daun.count = nDaun;
  g.add(kentang, daun);
  return g;
}

/* ---------------- Chicken Parmigiana ---------------- */
// Foto 2026-12-02/03: tiga potong dada ayam berbalut tepung roti (±10 x 3,5 x 1,6 cm) ditumpuk
// serong, saus tomat di atasnya, mozzarella meleleh yang dibakar (bintik gosong), kentang goreng
// di kanan, slaw kol-wortel di kiri. Dirancang untuk piring lonjong 25 x 15 cm (tanpa skala).
function geoAyamTepung() {
  // segmen rapat (29 per sisi) supaya remah tepung dan olesan saus punya cukup verteks
  const geo = new RoundedBoxGeometry(0.1, 0.016, 0.035, 14, 0.0075);
  // lancipkan ujung-ujungnya supaya tidak seperti balok
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const k = 1 - 0.3 * Math.pow(Math.abs(x) / 0.05, 3);
    pos.setZ(i, pos.getZ(i) * k);
    pos.setY(i, pos.getY(i) * (0.85 + 0.15 * k));
  }
  geo.translate(0, 0.008, 0);
  geserNoise(geo, { skala: 320, kuat: 0.0016, pusat: new THREE.Vector3(0, 0.008, 0) }); // remah tepung roti
  geserNoise(geo, { skala: 70, kuat: 0.0018, pusat: new THREE.Vector3(0, 0.008, 0) }); // gumpalan
  const terang = new THREE.Color("#cf8d43"), gelap = new THREE.Color("#93501f"), remah = new THREE.Color("#e6b469");
  const saus = new THREE.Color("#a3301a");
  warnaiVerteks(geo, (p, c) => {
    const n = noise3(p.x * 400, p.y * 400, p.z * 400);
    c.copy(terang).lerp(gelap, n * 0.8);
    if (noise3(p.x * 900 + 3, p.y * 900, p.z * 900) > 0.72) c.copy(remah);
    // saus tomat dioles di permukaan atas, tidak sampai ke ujung
    const atas = smooth(0.011, 0.0145, p.y);
    const tengah = 1 - smooth(0.03, 0.046, Math.abs(p.x + 0.004));
    const tepi = noise3(p.x * 120, 7, p.z * 120);
    if (atas * tengah * (0.35 + tepi) > 0.72) c.copy(saus).lerp(gelap, noise3(p.x * 300, 1, p.z * 300) * 0.4);
  });
  return geo;
}

function geoMozzarella() {
  const geo = new THREE.SphereGeometry(0.03, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.scale(1.15, 0.24, 1);
  // tepi leleh yang menetes ke sisi potongan ayam
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x / 1.15, z) / 0.03;
    const tetes = smooth(0.75, 1, r) * (0.002 + 0.006 * noise3(x * 90, 0, z * 90));
    pos.setY(i, pos.getY(i) - tetes);
  }
  geserNoise(geo, { skala: 110, kuat: 0.0012 });
  const putih = new THREE.Color("#f3ead2"), krem = new THREE.Color("#e3cf98"), gosong = new THREE.Color("#5a3218");
  warnaiVerteks(geo, (p, c) => {
    c.copy(putih).lerp(krem, noise3(p.x * 150, 0, p.z * 150) * 0.6);
    const bintik = noise3(p.x * 520 + 11, 0, p.z * 520);
    if (p.y > 0.004 && bintik > 0.7) c.lerp(gosong, smooth(0.7, 0.86, bintik));
  });
  return geo;
}

/**
 * Tinggi permukaan dalam piring lonjong 25 x 15 cm di titik (x, z), relatif terhadap dasar
 * (yIsi). Mengikuti profil dalam profilLonjong() di plate.js: datar sampai rr 0,07, lalu dinding
 * naik. Dipakai supaya slaw di tepi menempel ke dinding piring, tidak menembus atau melayang.
 */
function tinggiDindingLonjong(x, z) {
  const rr = Math.hypot(x / (0.125 / 0.12), z / (0.075 / 0.12));
  const titik = [[0.07, 0], [0.085, 0.0008], [0.1, 0.0065], [0.117, 0.0162]];
  if (rr <= titik[0][0]) return 0;
  for (let i = 1; i < titik.length; i++) {
    const [r1, h1] = titik[i];
    if (rr <= r1) {
      const [r0, h0] = titik[i - 1];
      return h0 + ((rr - r0) / (r1 - r0)) * (h1 - h0);
    }
  }
  return titik[titik.length - 1][1];
}

function buatSlaw({ x, z, rx, rz, jumlah = 46, seed = 3 }) {
  const geo = sekali("slaw", () => new THREE.BoxGeometry(0.0026, 0.0011, 0.03));
  const slaw = new THREE.InstancedMesh(geo, materialWarna("#ffffff", { roughness: 0.55 }), jumlah);
  slaw.name = "slaw";
  const acak = mulberry32(seed);
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  const wortel = new THREE.Color("#ee8432"), kol = new THREE.Color("#e9eed2"), c = new THREE.Color();
  for (let i = 0; i < jumlah; i++) {
    const a = acak() * Math.PI * 2, r = Math.sqrt(acak());
    const px = x + Math.cos(a) * r * rx, pz = z + Math.sin(a) * r * rz;
    p.set(px, 0.001 + tinggiDindingLonjong(px, pz) + (1 - r) * 0.006 * acak(), pz);
    e.set((acak() - 0.5) * 0.4, acak() * Math.PI, (acak() - 0.5) * 0.4);
    q.setFromEuler(e);
    const isWortel = acak() < 0.55;
    s.set(isWortel ? 1.3 : 1.8, 1, 0.5 + acak() * 0.5); // panjang irisan 1,5–3 cm
    mt.compose(p, q, s);
    slaw.setMatrixAt(i, mt);
    slaw.setColorAt(i, c.copy(isWortel ? wortel : kol));
  }
  return slaw;
}

export function buatParmigiana() {
  const g = new THREE.Group();
  // kentang di kanan, memanjang searah sumbu panjang piring supaya ujungnya tidak keluar dari tepi
  g.add(buatKentang({ x: 0.06, z: 0.002, rx: 0.022, rz: 0.03, jumlah: 36, seed: 7, arah: Math.PI / 2 - 0.25, ikutLonjong: true }));
  // slaw di sisi kiri, di dalam dasar datar piring (dasar datar sampai x ≈ ±0,073)
  g.add(buatSlaw({ x: -0.07, z: 0.0, rx: 0.02, rz: 0.03 }));
  g.userData.tinggi = 0.04;
  g.userData.skalaLonjong = 1; // sudah seukuran piring lonjong asli

  // Ayam bertepung + mozzarella: model Blender (public/models/parmigiana.glb) bila tersedia
  const glb = ambilGlb("parmigiana");
  if (glb) {
    g.add(glb);
    return g;
  }
  const geo = sekali("ayam-tepung", geoAyamTepung);
  const mat = materialWarna("#ffffff", { roughness: 0.78, vertexColors: true });
  // tiga potong ditumpuk serong, yang tengah menindih dua lainnya
  const susunan = [
    { p: [-0.02, 0, -0.024], ry: 0.62, rz: 0.0, rx: 0.0 },
    { p: [-0.002, 0, 0.024], ry: 0.3, rz: 0.0, rx: 0.0 },
    { p: [-0.012, 0.009, 0.0], ry: 0.48, rz: 0.02, rx: 0.06 },
  ];
  for (const s of susunan) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...s.p);
    m.rotation.set(s.rx, s.ry, s.rz);
    g.add(m);
  }
  const mozza = new THREE.Mesh(sekali("mozzarella", geoMozzarella), materialWarna("#ffffff", { roughness: 0.42, vertexColors: true }));
  mozza.position.set(0.016, 0.0245, 0.012); // menutup ujung depan potongan, seperti di foto
  mozza.rotation.y = 0.46;
  g.add(mozza);
  return g;
}

/* ---------------- Mix Platter 1 ---------------- */
// Foto 2026-12-02/01-02: kentang goreng, pop chicken (ayam potong dadu bertepung renyah, ±3 cm),
// dan dua wonton goreng di atas kertas alas, di piring oval stainless.
function geoPopChicken() {
  const geo = new THREE.IcosahedronGeometry(0.014, 3);
  geo.scale(1.1, 0.75, 0.95);
  geserNoise(geo, { skala: 55, kuat: 0.0045 }); // bentuk tak beraturan
  geserNoise(geo, { skala: 260, kuat: 0.0018 }); // kulit tepung bergerigi
  geo.translate(0, 0.0095, 0);
  const terang = new THREE.Color("#d9a052"), sedang = new THREE.Color("#b5712c"), gelap = new THREE.Color("#7f4518");
  warnaiVerteks(geo, (p, c) => {
    const n = noise3(p.x * 380, p.y * 380, p.z * 380);
    c.copy(terang).lerp(sedang, n);
    if (n > 0.68) c.lerp(gelap, 0.6); // celah tepung lebih gelap
  });
  return geo;
}

function geoWonton() {
  // Kulit pangsit 8 x 8 cm dilipat: gundukan isi di tengah, sudut-sudut melengkung naik
  // dan tepi bergelombang (kulit yang mengembang saat digoreng).
  const geo = new THREE.PlaneGeometry(0.07, 0.07, 28, 28).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const isi = 0.013 * Math.exp(-(r * r) / (2 * 0.012 * 0.012));
    const sudut = Math.max(Math.abs(x), Math.abs(z)) / 0.035; // 0 tengah, 1 tepi
    const lengkung = 0.012 * Math.pow(sudut, 2.2);
    const gelombang = 0.0025 * Math.sin(Math.atan2(z, x) * 7) * sudut;
    // lipatan diagonal: setengah kulit sedikit lebih tinggi seperti tertangkup
    const lipat = x + z > 0 ? 0.004 * smooth(0, 0.02, x + z) : 0;
    pos.setY(i, 0.002 + isi + lengkung + gelombang + lipat);
  }
  geo.computeVertexNormals();
  const kulit = new THREE.Color("#dcae6a"), coklat = new THREE.Color("#b67b3c"), gelembung = new THREE.Color("#ecca8e");
  warnaiVerteks(geo, (p, c) => {
    const tepi = smooth(0.012, 0.03, Math.max(Math.abs(p.x), Math.abs(p.z)));
    c.copy(kulit).lerp(coklat, tepi * 0.7 + noise3(p.x * 200, 0, p.z * 200) * 0.25);
    if (noise3(p.x * 700, 3, p.z * 700) > 0.74) c.copy(gelembung); // gelembung minyak
  });
  return geo;
}

export function buatMixPlatter() {
  const g = new THREE.Group();
  // kentang di separuh kanan (foto: separuh atas piring)
  g.add(buatKentang({ x: 0.04, z: 0.0, rx: 0.042, rz: 0.042, jumlah: 46, seed: 13, arah: 0.15, tinggiTumpuk: 0.02 }));
  g.userData.tinggi = 0.04;

  // Pop chicken + wonton: model Blender (public/models/mix-platter.glb) bila tersedia
  const glb = ambilGlb("mix-platter");
  if (glb) {
    g.add(glb);
    return g;
  }

  const geoAyam = sekali("pop-chicken", geoPopChicken);
  const matAyam = materialWarna("#ffffff", { roughness: 0.85, vertexColors: true });
  const ayam = [
    [-0.012, 0.022, 0.4, 1.0],
    [-0.006, -0.016, 2.1, 0.92],
    [-0.03, 0.002, 4.0, 1.05],
    [0.004, 0.004, 5.2, 0.85],
  ];
  for (const [x, z, ry, s] of ayam) {
    const m = new THREE.Mesh(geoAyam, matAyam);
    m.position.set(x, 0, z);
    m.rotation.y = ry;
    m.scale.setScalar(s);
    g.add(m);
  }

  const geoW = sekali("wonton", geoWonton);
  const matW = materialWarna("#ffffff", { roughness: 0.55, vertexColors: true });
  matW.side = THREE.DoubleSide;
  const w1 = new THREE.Mesh(geoW, matW);
  w1.position.set(-0.062, 0.0, 0.016);
  w1.rotation.set(0.05, 0.6, -0.08);
  const w2 = new THREE.Mesh(geoW, matW);
  w2.position.set(-0.058, 0.003, -0.026);
  w2.rotation.set(-0.06, 2.3, 0.1);
  w2.scale.setScalar(0.92);
  g.add(w1, w2);
  return g;
}

/* ---------------- Banana fry ---------------- */
// PLACEHOLDER: ukuran, jumlah, dan warna di bawah masih perkiraan (belum ada foto & ukuran asli
// dari RUF). Ganti angka di BANANA_FRY setelah foto referensi/banana-fry/ dan pengukuran piring
// tersedia. Susunan yang sama dipakai blender/buat-model.py banana_fry() supaya GLB dan
// cadangan prosedural cocok.
// Menu: "Original with palm sugar; add on: cheese +5" -> pisang goreng tepung + saus gula aren.
export const BANANA_FRY = {
  panjang: 0.11, // PLACEHOLDER: panjang satu potong (m)
  lebar: 0.032, // PLACEHOLDER
  tebal: 0.016, // PLACEHOLDER
  lengkung: 0.008, // PLACEHOLDER: pisang sedikit melengkung
  // PLACEHOLDER: [x, z, rotasiY] tiap potong di piring bulat, dalam area dasar piring (r < 0,075)
  tata: [
    [-0.006, -0.036, 0.08],
    [0.004, -0.018, -0.05],
    [-0.004, 0.0, 0.1],
    [0.006, 0.018, -0.04],
    [-0.002, 0.036, 0.06],
  ],
  warnaTepung: "#d9a44a", // PLACEHOLDER: warna tepung goreng
  warnaGosong: "#9a5a1e", // PLACEHOLDER
  warnaGulaAren: "#5e2f12", // PLACEHOLDER: saus gula aren di permukaan atas
};

// Sama persis dengan blender/buat-model.py buat_pisang_goreng() (rumus bentuk & warna), supaya
// cadangan prosedural terlihat seperti model Blender. Sumbu: Blender (x, y, z) = three.js (x, -z, y).
function geoPisangGoreng() {
  const { panjang, lebar, tebal, lengkung } = BANANA_FRY;
  // padanan icosphere Blender (±8 ribu segitiga, setara hasil decimate 0,4); verteks digabung
  // supaya normal halus, bukan per sisi
  const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 20).deleteAttribute("normal").deleteAttribute("uv"));
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i), sy = pos.getY(i), sz = pos.getZ(i);
    const t = Math.sign(sx) * Math.pow(Math.abs(sx), 0.8); // -1..1 sepanjang pisang
    const runcing = 1 - 0.45 * Math.pow(Math.min(1, Math.abs(t)), 2.5);
    pos.setXYZ(
      i,
      (t * panjang) / 2,
      ((sy + 1) / 2) * tebal * (0.75 + 0.25 * runcing),
      ((sz * lebar) / 2) * runcing + lengkung * (1 - t * t),
    );
  }
  geo.computeVertexNormals();
  const pusat = new THREE.Vector3(0, tebal / 2, 0);
  geserNoise(geo, { skala: 90, kuat: 0.0016, pusat }); // gumpalan adonan
  geserNoise(geo, { skala: 380, kuat: 0.0006, pusat }); // permukaan renyah
  const tepung = new THREE.Color(BANANA_FRY.warnaTepung);
  const gosong = new THREE.Color(BANANA_FRY.warnaGosong);
  const gula = new THREE.Color(BANANA_FRY.warnaGulaAren);
  warnaiVerteks(geo, (p, c) => {
    // dasar: tepung -> gosong (Blender: peta(noise 260, 0,3..0,75))
    c.copy(tepung).lerp(gosong, smooth(0.3, 0.75, noise3(p.x * 260, p.y * 260, p.z * 260)));
    // saus gula aren di atas, tepi tidak rata (Blender: atas x peta(noise 110), lalu 0,4..0,6)
    const atas = smooth(tebal * 0.55, tebal * 0.95, p.y) * smooth(0.3, 0.7, noise3(p.x * 110, 5, p.z * 110));
    c.lerp(gula, smooth(0.4, 0.6, atas));
  });
  return geo;
}

export function buatBananaFry() {
  const g = new THREE.Group();
  g.userData.tinggi = BANANA_FRY.tebal + 0.01;

  // Model Blender (public/models/banana-fry.glb, dari blender/buat-model.py banana_fry())
  const glb = ambilGlb("banana-fry");
  if (glb) {
    g.add(glb);
    return g;
  }
  // Cadangan prosedural bila GLB gagal dimuat: satu geometri dipakai semua potong; tiap potong mesh terpisah supaya
  // animasi penyajian (sajian.js rencanaPiring) menjatuhkannya satu per satu.
  const geo = sekali("pisang-goreng", geoPisangGoreng);
  const mat = materialWarna("#ffffff", { roughness: 0.6, vertexColors: true });
  BANANA_FRY.tata.forEach(([x, z, ry], i) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = `pisang-goreng-${i + 1}`;
    m.position.set(x, i % 2 ? 0.0004 : 0, z);
    m.rotation.y = ry;
    g.add(m);
  });
  return g;
}
