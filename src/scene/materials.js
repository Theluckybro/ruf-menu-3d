import * as THREE from "three";
import { buatTeksturTatakan, buatTeksturBlob, buatTeksturJerukKering, buatTeksturKertasRuf, buatTeksturEmbun } from "./textures.js";

// Material dibagi (shared) antar model supaya tidak ada program/uniform ganda.
// Daftar material yang dipakai (syarat "material berbeda"):
//  kaca      -> MeshPhysicalMaterial transmission (refraksi isi gelas)
//  kaca beku -> MeshPhysicalMaterial transmission + roughness tinggi (Dirty Latte, gelas didinginkan)
//  kaca embun-> kaca/kaca beku + normal map butir air + roughness map kabut (minuman es)
//  cairan    -> MeshStandardMaterial + vertexColors (gradasi antar lapisan)
//  keramik   -> MeshPhysicalMaterial clearcoat (cangkir toska, piring putih)
//  kayu      -> MeshStandardMaterial + map foto (meja) / CanvasTexture (tatakan)
//  es batu   -> MeshPhysicalMaterial opak berkilau (clearcoat), terlihat lewat refraksi kaca
//  busa      -> MeshStandardMaterial roughness tinggi (busa Purple Mood)
//  stainless -> MeshStandardMaterial metalness 1, memantulkan environment map (piring Mix Platter)

let cache = null;

export function materialBersama() {
  if (cache) return cache;
  const kaca = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.04,
    transmission: 1,
    thickness: 0.004,
    ior: 1.5,
    specularIntensity: 1,
    envMapIntensity: 1.2,
  });
  const kacaBeku = kaca.clone();
  kacaBeku.roughness = 0.32;
  kacaBeku.color.set(0xf2f6f8);
  kacaBeku.thickness = 0.006;

  // Gelas minuman dingin berembun: normal map membelokkan pantulan & refraksi di setiap butir air,
  // roughness map membuat kabut embun buram sementara butir dan jejak alirannya bening.
  const embun = buatTeksturEmbun();
  const kacaEmbun = kaca.clone();
  kacaEmbun.roughness = 1; // dikalikan nilai roughnessMap
  kacaEmbun.roughnessMap = embun.kasar;
  kacaEmbun.normalMap = embun.normal;
  kacaEmbun.normalScale.set(0.75, 0.75);
  const kacaBekuEmbun = kacaEmbun.clone();
  kacaBekuEmbun.color.copy(kacaBeku.color);
  kacaBekuEmbun.thickness = kacaBeku.thickness;
  kacaBekuEmbun.roughness = 1.15; // gelas didinginkan: kabut lebih tebal

  // Es dibuat OPAK: objek opak ikut dirender ke buffer transmission sehingga terlihat (terbiaskan)
  // dari balik kaca. Es transparan justru gagal uji kedalaman terhadap dinding kaca.
  const es = new THREE.MeshPhysicalMaterial({
    color: 0xe4f1f6,
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    sheen: 0.4,
    sheenColor: 0xffffff,
  });

  const cairan = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0,
  });

  const keramikToska = new THREE.MeshPhysicalMaterial({
    color: 0x7fc6c9,
    roughness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
  const keramikPutih = new THREE.MeshPhysicalMaterial({
    color: 0xf7f6f2,
    roughness: 0.4,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });

  const sedotan = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.45 });
  const kayuWalnut = new THREE.MeshStandardMaterial({ color: 0x4a2c1d, roughness: 0.62 });
  const tatakanAtas = new THREE.MeshStandardMaterial({ map: buatTeksturTatakan(), roughness: 0.6 });
  const kayuNampan = new THREE.MeshStandardMaterial({ color: 0xb48a5c, roughness: 0.6 });
  // Tatakan bulat kayu terang (foto 2026-12-02/04, Purple Mood)
  const kayuTerang = new THREE.MeshStandardMaterial({ color: 0xe4d6bb, roughness: 0.55 });
  // Busa minuman: putih keunguan, kasar (tidak memantul seperti cairan)
  const busa = new THREE.MeshStandardMaterial({ color: 0xeee8f0, roughness: 0.85 });
  const jerukKering = new THREE.MeshStandardMaterial({ map: buatTeksturJerukKering(), roughness: 0.7 });
  const kulitJerukKering = new THREE.MeshStandardMaterial({ color: 0x3b3324, roughness: 0.7 });
  // Piring oval stainless Mix Platter (foto 2026-12-02/01-02): logam, pantulan agak kabur
  const stainless = new THREE.MeshStandardMaterial({ color: 0xd4d7da, metalness: 1, roughness: 0.26, envMapIntensity: 2.2 });
  const kertasRuf = new THREE.MeshStandardMaterial({ map: buatTeksturKertasRuf(), roughness: 0.92, side: THREE.DoubleSide });

  const blob = new THREE.MeshBasicMaterial({
    map: buatTeksturBlob(),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });

  // Proxy klik: tidak dirender (visible=false pada mesh), material tetap perlu ada.
  const proxy = new THREE.MeshBasicMaterial({ visible: false });

  cache = {
    kaca, kacaBeku, kacaEmbun, kacaBekuEmbun, es, cairan, keramikToska, keramikPutih, sedotan, kayuWalnut, tatakanAtas, kayuNampan,
    kayuTerang, busa, jerukKering, kulitJerukKering, stainless, kertasRuf, blob, proxy,
  };
  return cache;
}

/** Material makanan diwarnai per bahan; disimpan di cache per warna. */
const cacheWarna = new Map();
export function materialWarna(hex, { roughness = 0.6, vertexColors = false } = {}) {
  const kunci = `${hex}|${roughness}|${vertexColors}`;
  if (!cacheWarna.has(kunci)) {
    cacheWarna.set(kunci, new THREE.MeshStandardMaterial({ color: hex, roughness, vertexColors }));
  }
  return cacheWarna.get(kunci);
}
