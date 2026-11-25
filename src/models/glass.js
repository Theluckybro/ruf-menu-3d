import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { materialBersama } from "../scene/materials.js";
import { buatTatakan, TATAKAN } from "./coaster.js";
import { lerp, smooth } from "./util.js";
import { mulberry32 as mulberry } from "../scene/textures.js";

// Gelas kaca tinggi (foto 22-24): tinggi 15 cm, mulut Ø7 cm, dasar Ø5,8 cm, dasar tebal.
// Isi gelas = SATU LatheGeometry dengan warna per-verteks: tiap lapisan (susu, espresso,
// krim, dll.) punya warna sendiri dan batasnya dibaurkan halus (seperti espresso yang meresap).

const UKURAN = {
  normal: { tinggi: 0.15, rBawah: 0.029, rAtas: 0.035, dinding: 0.0024, dasar: 0.009 },
  pendek: { tinggi: 0.1, rBawah: 0.033, rAtas: 0.037, dinding: 0.0024, dasar: 0.008 },
};
const SEGMEN = 40;

const cacheGeoGelas = new Map();
function geoGelas(u) {
  const kunci = `${u.tinggi}`;
  if (cacheGeoGelas.has(kunci)) return cacheGeoGelas.get(kunci);
  const { tinggi: H, rBawah: rb, rAtas: rt, dinding: w, dasar: b } = u;
  // Profil (x = jari-jari, y = tinggi), dari pusat dasar luar -> dinding luar -> bibir -> dinding dalam -> dasar dalam
  const titik = [
    [0, 0],
    [rb - 0.003, 0],
    [rb - 0.0005, 0.0012],
    [rb, 0.004],
    [rt, H - 0.001],
    [rt - w * 0.25, H],
    [rt - w * 0.75, H],
    [rt - w, H - 0.001],
    [rb - w, b + 0.003],
    [rb - w - 0.003, b],
    [0, b],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(titik, SEGMEN);
  cacheGeoGelas.set(kunci, geo);
  return geo;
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

/**
 * spec: model dari menu.json ({ jenis:'gelas', lapisan, es, gelasBeku, pendek })
 * opsi: { suhu: 'ice'|'hot', oat }
 */
export function buatGelas(spec, opsi = {}) {
  const m = materialBersama();
  const u = spec.pendek ? UKURAN.pendek : UKURAN.normal;
  const g = new THREE.Group();
  g.name = "gelas";

  const tatakan = buatTatakan();
  g.add(tatakan);

  const atas = new THREE.Group(); // semua yang berdiri di atas tatakan
  atas.position.y = TATAKAN.tebal;
  g.add(atas);

  const lapisan = warnaLapisan(spec.lapisan, opsi);
  const isi = Math.min(0.97, spec.lapisan.reduce((s, l) => s + l.t, 0));
  const { geo, yAtas } = geoCairan(u, lapisan, isi);
  const cairan = new THREE.Mesh(geo, m.cairan);
  cairan.name = "cairan";
  cairan.castShadow = true;
  atas.add(cairan);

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
      const y = yAtas + 0.003 - lapisKe * 0.012 - acak() * 0.003; // sebagian menyembul di atas cairan
      const r = rDalam(u, y) - 0.014;
      e.set(acak() * 1.2, acak() * 3, acak() * 1.2);
      q.setFromEuler(e);
      mat.compose(new THREE.Vector3(Math.cos(sudut) * r, y, Math.sin(sudut) * r), q, new THREE.Vector3(1, 0.9 + acak() * 0.2, 1));
      es.setMatrixAt(i, mat);
    }
    atas.add(es);
  }

  // Sedotan hitam miring (foto 22)
  if (!spec.pendek && opsi.suhu !== "hot") {
    geoSedotan ??= new THREE.CylinderGeometry(0.0035, 0.0035, 0.21, 10, 1, true);
    const s = new THREE.Mesh(geoSedotan, m.sedotan);
    s.name = "sedotan";
    s.position.set(0.008, u.dasar + 0.105, 0.0);
    s.rotation.z = -0.2;
    s.castShadow = true;
    atas.add(s);
  }

  g.userData.tinggi = TATAKAN.tebal + u.tinggi;
  g.userData.jejak = 0.068;
  return g;
}
