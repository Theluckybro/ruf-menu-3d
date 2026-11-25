import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { materialWarna } from "../scene/materials.js";
import { mulberry32 } from "../scene/textures.js";
import { noise3, geserNoise, warnaiVerteks, smooth } from "./util.js";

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
