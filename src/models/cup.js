import * as THREE from "three";
import { materialBersama } from "../scene/materials.js";
import { buatTeksturLatteArt } from "../scene/textures.js";
import { aturBayangan } from "./util.js";
import { buatUap } from "./uap.js";

// Cangkir keramik toska di atas lepek (foto 12: deretan cangkir biru muda di mesin espresso).
// Bentuk tulip: kaki kecil, melebar ke atas. Permukaan minuman = lingkaran bertekstur latte art.

const SEG = 40;
let geoCangkir = null;
let geoLepek = null;
let geoGagang = null;

const U = { tinggi: 0.064, rKaki: 0.022, rAtas: 0.046, dinding: 0.0035 };

function profilCangkir() {
  const { tinggi: H, rKaki: rk, rAtas: rt, dinding: w } = U;
  const luar = [];
  // dinding luar: kurva cembung dari kaki ke bibir
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    const r = rk + (rt - rk) * Math.sin((k * Math.PI) / 2) ** 0.9;
    luar.push([r, 0.004 + k * (H - 0.004)]);
  }
  const dalam = [];
  for (let i = 12; i >= 0; i--) {
    const k = i / 12;
    const r = rk - w + (rt - rk) * Math.sin((k * Math.PI) / 2) ** 0.9;
    dalam.push([Math.max(r, 0.004), 0.008 + k * (H - 0.009)]);
  }
  return [[0, 0], [rk - 0.002, 0], [rk, 0.002], ...luar, [rt - w / 2, H + 0.001], ...dalam, [0, 0.008]].map(
    ([x, y]) => new THREE.Vector2(x, y),
  );
}

function rDalamDi(y) {
  const { tinggi: H, rKaki: rk, rAtas: rt, dinding: w } = U;
  const k = THREE.MathUtils.clamp((y - 0.008) / (H - 0.009), 0, 1);
  return rk - w + (rt - rk) * Math.sin((k * Math.PI) / 2) ** 0.9;
}

function profilLepek() {
  return [
    [0, 0], [0.042, 0], [0.047, 0.002], [0.061, 0.008], [0.065, 0.011], [0.062, 0.012],
    [0.051, 0.008], [0.03, 0.005], [0.027, 0.0055], [0, 0.0055],
  ].map(([x, y]) => new THREE.Vector2(x, y));
}

const cacheLatte = new Map();
const cacheMat = new Map();
let geoPermukaan = null;
function teksturLatte(warna, pola) {
  const k = `${warna}|${pola}`;
  if (!cacheLatte.has(k)) cacheLatte.set(k, buatTeksturLatteArt(warna, pola));
  return cacheLatte.get(k);
}

/**
 * spec: { permukaan: '#hex', latteArt, kecil, busa }
 */
export function buatCangkir(spec) {
  const m = materialBersama();
  geoCangkir ??= new THREE.LatheGeometry(profilCangkir(), SEG);
  geoLepek ??= new THREE.LatheGeometry(profilLepek(), SEG);
  geoGagang ??= new THREE.TorusGeometry(0.016, 0.0045, 10, 24, Math.PI * 1.25);

  const g = new THREE.Group();
  g.name = "cangkir";
  const skala = spec.kecil ? 0.78 : 1;

  const lepek = new THREE.Mesh(geoLepek, m.keramikToska);
  g.add(lepek);

  const badan = new THREE.Group();
  badan.position.y = 0.0055;
  badan.scale.setScalar(skala);
  g.add(badan);

  const cangkir = new THREE.Mesh(geoCangkir, m.keramikToska);
  badan.add(cangkir);

  const gagang = new THREE.Mesh(geoGagang, m.keramikToska);
  gagang.rotation.set(0, 0, -Math.PI * 0.62);
  gagang.position.set(U.rAtas - 0.002, U.tinggi * 0.55, 0);
  // putar gagang ke kanan-belakang supaya bentuk cangkir terbaca dari kamera depan
  const pivotGagang = new THREE.Group();
  pivotGagang.rotation.y = -0.7;
  pivotGagang.add(gagang);
  badan.add(pivotGagang);

  // permukaan minuman
  const yPermukaan = U.tinggi * 0.86;
  const r = rDalamDi(yPermukaan);
  const tex = spec.latteArt
    ? teksturLatte(spec.permukaan, spec.busa ? "rosetta" : "hati")
    : teksturLatte(spec.permukaan, "polos");
  const kunciMat = `${tex.uuid}|${spec.busa}`;
  if (!cacheMat.has(kunciMat)) cacheMat.set(kunciMat, new THREE.MeshStandardMaterial({ map: tex, roughness: spec.busa ? 0.75 : 0.35 }));
  const matPermukaan = cacheMat.get(kunciMat);
  geoPermukaan ??= new THREE.CircleGeometry(1, SEG).rotateX(-Math.PI / 2);
  const permukaan = new THREE.Mesh(geoPermukaan, matPermukaan);
  permukaan.scale.set(r, 1, r);
  permukaan.position.y = yPermukaan;
  permukaan.rotation.y = 0.4;
  badan.add(permukaan);

  aturBayangan(g, true, true);

  // uap ditambahkan sesudah aturBayangan: bidang uap tidak boleh membuat bayangan
  const uap = buatUap(r);
  uap.position.y = yPermukaan;
  badan.add(uap);
  g.userData.uap = uap;
  // untuk animasi penyajian: permukaan naik dari dasar cangkir, warna polos dulu, latte art belakangan
  const kunciPolos = `${spec.permukaan}|polos`;
  if (!cacheMat.has(kunciPolos)) cacheMat.set(kunciPolos, new THREE.MeshStandardMaterial({ map: teksturLatte(spec.permukaan, "polos"), roughness: 0.35 }));
  g.userData.sajian = {
    jenis: "cangkir",
    permukaan,
    yPermukaan,
    yDasar: 0.012,
    rDi: rDalamDi,
    uap,
    matPolos: cacheMat.get(kunciPolos),
    adaPola: !!spec.latteArt,
    warna: spec.permukaan,
    yBibir: U.tinggi,
  };

  g.userData.tinggi = 0.0055 + U.tinggi * skala;
  g.userData.jejak = 0.068;
  return g;
}
