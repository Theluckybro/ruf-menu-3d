import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { materialBersama } from "../scene/materials.js";
import { buatTatakan, buatTatakanBulat, TATAKAN, TATAKAN_BULAT } from "./coaster.js";
import { lerp, smooth, noise3 } from "./util.js";
import { mulberry32 as mulberry } from "../scene/textures.js";

// Gelas kaca tinggi (foto 22-24): tinggi 15 cm, mulut Ø7 cm, dasar Ø5,8 cm, dasar tebal.
// Isi gelas = SATU LatheGeometry dengan warna per-verteks: tiap lapisan (susu, espresso,
// krim, dll.) punya warna sendiri dan batasnya dibaurkan halus (seperti espresso yang meresap).
//
// Gelas rocks (foto 2026-12-02/04-05, Purple Mood): diameter luar Ø7,5 cm (diukur langsung), tinggi ±8,6 cm,
// dinding luar bergaris vertikal (flute) yang ujung atasnya melengkung seperti busur.

const UKURAN = {
  normal: { tinggi: 0.15, rBawah: 0.029, rAtas: 0.035, dinding: 0.0024, dasar: 0.009 },
  pendek: { tinggi: 0.1, rBawah: 0.033, rAtas: 0.037, dinding: 0.0024, dasar: 0.008 },
  rocks: { tinggi: 0.086, rBawah: 0.0355, rAtas: 0.0375, dinding: 0.0028, dasar: 0.011, flute: 22 },
};
const SEGMEN = 40;

const cacheGeoGelas = new Map();
function geoGelas(u) {
  const kunci = `${u.tinggi}|${u.flute ?? 0}`;
  if (cacheGeoGelas.has(kunci)) return cacheGeoGelas.get(kunci);
  const { tinggi: H, rBawah: rb, rAtas: rt, dinding: w, dasar: b } = u;
  // Dinding luar dipecah jadi banyak titik bila bergaris, supaya alur bisa memudar di ujung atasnya
  const nDinding = u.flute ? 24 : 1;
  const dindingLuar = [];
  for (let k = 0; k <= nDinding; k++) {
    const y = lerp(0.004, H - 0.001, k / nDinding);
    dindingLuar.push([lerp(rb, rt, (y - 0.004) / (H - 0.005)), y]);
  }
  // Profil (x = jari-jari, y = tinggi), dari pusat dasar luar -> dinding luar -> bibir -> dinding dalam -> dasar dalam
  const titik = [
    [0, 0],
    [rb - 0.003, 0],
    [rb - 0.0005, 0.0012],
    ...dindingLuar,
    [rt - w * 0.25, H],
    [rt - w * 0.75, H],
    [rt - w, H - 0.001],
    [rb - w, b + 0.003],
    [rb - w - 0.003, b],
    [0, b],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(titik, u.flute ? u.flute * 6 : SEGMEN);
  if (u.flute) ukirFlute(geo, u, titik.length, 3, 3 + nDinding);
  cacheGeoGelas.set(kunci, geo);
  return geo;
}

/**
 * Alur vertikal pada dinding luar: verteks profil ke-[j0..j1] digeser ke dalam sebesar
 * kedalaman(sudut) x pudar(tinggi). Tengah alur berakhir paling tinggi -> ujung atas berbentuk busur.
 */
function ukirFlute(geo, u, nProfil, j0, j1) {
  const pos = geo.attributes.position;
  const DALAM = 0.0011;
  const yAlur = u.tinggi * 0.66; // alur berhenti di 2/3 tinggi, sisanya pita polos (foto 04)
  for (let i = 0; i < pos.count; i++) {
    const j = i % nProfil;
    if (j < j0 || j > j1) continue;
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const sudut = Math.atan2(x, z);
    const g = 0.5 * (1 - Math.cos(sudut * u.flute)); // 0 = punggung, 1 = tengah alur
    const ujung = yAlur + 0.007 * Math.sqrt(g);
    const k = g * (1 - smooth(ujung - 0.005, ujung, y)) * smooth(0.002, 0.008, y);
    const s = 1 - (DALAM * k) / Math.hypot(x, z);
    pos.setXYZ(i, x * s, y, z * s);
  }
  geo.computeVertexNormals();
}

/** Jari-jari dalam gelas pada ketinggian y (meruncing ke bawah). */
function rDalam(u, y) {
  const k = THREE.MathUtils.clamp(y / u.tinggi, 0, 1);
  return lerp(u.rBawah, u.rAtas, k) - u.dinding - 0.0007;
}

/** Ubah warna lapisan bila pakai oat milk: susu jadi krem kecokelatan. */
export function warnaLapisan(lapisan, { oat = false } = {}) {
  return lapisan.map((l) => {
    const c = new THREE.Color(l.warna);
    if (oat && /susu|latte/.test(l.nama)) c.lerp(new THREE.Color("#dcc59c"), l.nama.includes("latte") ? 0.25 : 0.55);
    return { ...l, c };
  });
}

function geoCairan(u, lapisan, isi) {
  const y0 = u.dasar + 0.0004;
  const ruang = u.tinggi - u.dasar - 0.012; // sisakan ruang di bibir
  const yAtas = y0 + ruang * isi;
  const titik = [new THREE.Vector2(0, y0)];
  const LANGKAH = 0.0025;
  for (let y = y0; y <= yAtas + 1e-6; y += LANGKAH) titik.push(new THREE.Vector2(rDalam(u, y), y));
  titik.push(new THREE.Vector2(rDalam(u, yAtas), yAtas));
  titik.push(new THREE.Vector2(0, yAtas));
  const geo = new THREE.LatheGeometry(titik, SEGMEN);

  // batas-batas lapisan (dalam satuan y)
  const batas = [];
  let acc = y0;
  for (const l of lapisan) {
    acc += ruang * l.t;
    batas.push(acc);
  }
  const warnaDi = (y) => {
    let i = batas.findIndex((b) => y <= b);
    if (i < 0) i = lapisan.length - 1;
    const c = lapisan[i].c.clone();
    // baurkan dengan lapisan atas/bawah di sekitar batas (lebar 4 mm)
    const lebar = 0.004;
    if (i < lapisan.length - 1) {
      const k = smooth(batas[i] - lebar, batas[i] + lebar, y);
      c.lerp(lapisan[i + 1].c, k * 0.5);
    }
    if (i > 0) {
      const k = 1 - smooth(batas[i - 1] - lebar, batas[i - 1] + lebar, y);
      c.lerp(lapisan[i - 1].c, k * 0.5);
    }
    return c;
  };

  const pos = geo.attributes.position;
  const warna = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = warnaDi(pos.getY(i));
    warna.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(warna, 3));
  return { geo, yAtas };
}

let geoEs = null;
let geoSedotan = null;
let geoJeruk = null;

/** Lapisan busa di atas cairan: tutup Lathe yang sedikit cembung, permukaan atas bergelembung (noise). */
function buatBusa(u, yBawah, tebal) {
  const yAtas = yBawah + tebal;
  const titik = [new THREE.Vector2(0, yBawah - 0.0005)];
  titik.push(new THREE.Vector2(rDalam(u, yBawah), yBawah - 0.0005));
  titik.push(new THREE.Vector2(rDalam(u, yAtas - 0.0015), yAtas - 0.0015));
  for (let k = 0; k <= 6; k++) {
    const r = rDalam(u, yAtas) * (1 - k / 6);
    titik.push(new THREE.Vector2(Math.max(r, 0.0001), yAtas + 0.0025 * Math.sin((k / 6) * Math.PI * 0.5)));
  }
  const geo = new THREE.LatheGeometry(titik, 48);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y < yAtas - 0.001) continue;
    const n = noise3(x * 260, 0, z * 260) * 0.7 + noise3(x * 700, 5, z * 700) * 0.3;
    pos.setY(i, y + (n - 0.5) * 0.0024);
  }
  geo.computeVertexNormals();
  return { geo, yAtas: yAtas + 0.0025 };
}

/** Irisan jeruk nipis kering: silinder tipis, sisi = kulit, atas/bawah = tekstur irisan. */
function buatJerukKering() {
  const m = materialBersama();
  geoJeruk ??= new THREE.CylinderGeometry(0.0165, 0.0165, 0.0022, 40);
  const j = new THREE.Mesh(geoJeruk, [m.kulitJerukKering, m.jerukKering, m.jerukKering]);
  j.name = "jeruk-kering";
  j.castShadow = true;
  return j;
}

/**
 * spec: model dari menu.json ({ jenis:'gelas', lapisan, es, gelasBeku, pendek,
 *       gelas:'rocks', tatakan:'bulat', busa:{ tebal }, garnish:'jeruk-kering' })
 * opsi: { suhu: 'ice'|'hot', oat }
 */
export function buatGelas(spec, opsi = {}) {
  const m = materialBersama();
  const rocks = spec.gelas === "rocks";
  const u = rocks ? UKURAN.rocks : spec.pendek ? UKURAN.pendek : UKURAN.normal;
  const g = new THREE.Group();
  g.name = "gelas";

  const bulat = spec.tatakan === "bulat";
  g.add(bulat ? buatTatakanBulat() : buatTatakan());
  const tebalTatakan = bulat ? TATAKAN_BULAT.tebal : TATAKAN.tebal;

  const atas = new THREE.Group(); // semua yang berdiri di atas tatakan
  atas.position.y = tebalTatakan;
  g.add(atas);

  const lapisan = warnaLapisan(spec.lapisan, opsi);
  const isi = Math.min(0.97, spec.lapisan.reduce((s, l) => s + l.t, 0));
  const { geo, yAtas } = geoCairan(u, lapisan, isi);
  const cairan = new THREE.Mesh(geo, m.cairan);
  cairan.name = "cairan";
  cairan.castShadow = true;
  atas.add(cairan);

  // Busa dan garnish (Purple Mood): busa menutup cairan, irisan jeruk kering mengapung miring
  let yPermukaan = yAtas;
  if (spec.busa) {
    const busa = buatBusa(u, yAtas, spec.busa.tebal);
    const mesh = new THREE.Mesh(busa.geo, m.busa);
    mesh.name = "busa";
    mesh.castShadow = true;
    atas.add(mesh);
    yPermukaan = busa.yAtas;
  }
  if (spec.garnish === "jeruk-kering") {
    const j = buatJerukKering();
    j.position.set(-0.006, yPermukaan + 0.0012, -0.009);
    j.rotation.set(0.12, 0.4, -0.08);
    atas.add(j);
  }

  const kaca = new THREE.Mesh(geoGelas(u), spec.gelasBeku ? m.kacaBeku : m.kaca);
  kaca.name = "kaca";
  kaca.renderOrder = 2;
  atas.add(kaca);

  // Es batu: satu InstancedMesh (1 draw call untuk semua kubus)
  if (spec.es && opsi.suhu !== "hot") {
    geoEs ??= new RoundedBoxGeometry(0.021, 0.021, 0.021, 2, 0.004);
    const N = 5;
    const es = new THREE.InstancedMesh(geoEs, m.es, N);
    es.name = "es";
    const acak = mulberry(spec.lapisan.length * 31 + Math.round(isi * 100));
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let i = 0; i < N; i++) {
      const sudut = (i / N) * Math.PI * 2 + acak() * 0.5;
      const lapisKe = i < 3 ? 0 : 1;
      // sebagian menyembul di atas cairan; bila ada busa, es tenggelam di bawahnya dan hanya membentuk tonjolan
      const y = yAtas + (spec.busa ? -0.0025 : 0.003) - lapisKe * 0.012 - acak() * 0.003;
      const r = rDalam(u, y) - 0.014;
      e.set(acak() * 1.2, acak() * 3, acak() * 1.2);
      q.setFromEuler(e);
      mat.compose(new THREE.Vector3(Math.cos(sudut) * r, y, Math.sin(sudut) * r), q, new THREE.Vector3(1, 0.9 + acak() * 0.2, 1));
      es.setMatrixAt(i, mat);
    }
    atas.add(es);
  }

  // Sedotan hitam miring (foto 22)
  if (!spec.pendek && !rocks && opsi.suhu !== "hot") {
    geoSedotan ??= new THREE.CylinderGeometry(0.0035, 0.0035, 0.21, 10, 1, true);
    const s = new THREE.Mesh(geoSedotan, m.sedotan);
    s.name = "sedotan";
    s.position.set(0.008, u.dasar + 0.105, 0.0);
    s.rotation.z = -0.2;
    s.castShadow = true;
    atas.add(s);
  }

  g.userData.tinggi = tebalTatakan + u.tinggi;
  g.userData.jejak = bulat ? TATAKAN_BULAT.r + 0.006 : 0.068;
  return g;
}
