import * as THREE from "three";
import { gambarLogo } from "../ui/logo.js";

// Semua tekstur dibuat/di-load di sini supaya mudah diaudit (ukuran, colorSpace, jumlah).
// Aturan: tekstur warna -> SRGBColorSpace; tekstur data (bump/roughness) -> default (NoColorSpace).

let maxAniso = 1;
export function aturAnisotropy(renderer) {
  // Anisotropy 4 cukup untuk meja yang dilihat miring; lebih tinggi tidak terasa di HP.
  maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
}

function kanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function teksturKanvas(c, { warna = true, ulang = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  if (ulang) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}

/** Meja kayu pinus dari foto 21 (dipotong bagian bersih, 1024x768, ~70 KB). */
export async function muatTeksturMeja(manager) {
  const loader = new THREE.TextureLoader(manager);
  const t = await loader.loadAsync(`${import.meta.env.BASE_URL}textures/meja-pinus.jpg`);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  return t;
}

/** Lantai keramik krem 60x60 (foto 09/11/18), dibuat prosedural: 1 ubin = 1 kanvas, di-repeat. */
export function buatTeksturLantai() {
  const [c, ctx] = kanvas(256, 256);
  ctx.fillStyle = "#e7ddcc";
  ctx.fillRect(0, 0, 256, 256);
  // bintik halus seperti keramik glossy
  const rnd = mulberry32(7);
  for (let i = 0; i < 1400; i++) {
    const a = 0.03 + rnd() * 0.05;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(120,100,80,${a})`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  // nat (grout) di tepi
  ctx.strokeStyle = "#c9bda9";
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 253, 253);
  const t = teksturKanvas(c, { ulang: true });
  return t;
}

/** Dinding putih dengan lis/bangku biru di bawah (foto 13, 19). Satu kanvas memanjang. */
export function buatTeksturDinding() {
  const [c, ctx] = kanvas(64, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#f6f6f2");
  g.addColorStop(0.62, "#f1f1ec");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  ctx.fillStyle = "#5b7bb5"; // lis biru
  ctx.fillRect(0, 512 * 0.8, 64, 512 * 0.2);
  ctx.fillStyle = "#4d6aa0";
  ctx.fillRect(0, 512 * 0.8, 64, 5);
  const t = teksturKanvas(c, { ulang: true });
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Permukaan atas tatakan: kayu walnut gelap dengan logo R·U·F digrafir terang. */
export function buatTeksturTatakan() {
  const [c, ctx] = kanvas(256, 256);
  ctx.fillStyle = "#4a2c1d";
  ctx.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(3);
  for (let i = 0; i < 46; i++) {
    const y = rnd() * 256;
    ctx.strokeStyle = `rgba(${rnd() > 0.5 ? "30,15,8" : "110,70,45"},${0.25 + rnd() * 0.3})`;
    ctx.lineWidth = 1 + rnd() * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(80, y + rnd() * 8 - 4, 170, y + rnd() * 8 - 4, 256, y + rnd() * 6 - 3);
    ctx.stroke();
  }
  // ceruk (recess) tempat gelas: lingkaran sedikit lebih gelap
  ctx.fillStyle = "rgba(20,10,5,0.28)";
  ctx.beginPath();
  ctx.arc(128, 118, 84, 0, Math.PI * 2);
  ctx.fill();
  // logo grafir di tepi depan
  gambarLogo(ctx, 128 - 34, 214, 68, "rgba(214,178,140,0.85)");
  return teksturKanvas(c);
}

/** Latte art di permukaan cangkir (crema + pola hati / rosetta). */
export function buatTeksturLatteArt(warnaDasar = "#c79b6c", pola = "hati") {
  const [c, ctx] = kanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, warnaDasar);
  g.addColorStop(1, gelapkan(warnaDasar, 0.72));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#f6efe3";
  if (pola === "hati") {
    ctx.beginPath();
    ctx.moveTo(128, 196);
    ctx.bezierCurveTo(40, 140, 52, 64, 104, 70);
    ctx.bezierCurveTo(120, 72, 128, 86, 128, 96);
    ctx.bezierCurveTo(128, 86, 136, 72, 152, 70);
    ctx.bezierCurveTo(204, 64, 216, 140, 128, 196);
    ctx.fill();
  } else if (pola === "rosetta") {
    // rosetta: deret daun mengecil + garis tengah
    for (let i = 0; i < 7; i++) {
      const y = 70 + i * 18;
      const w = 70 - i * 8;
      ctx.beginPath();
      ctx.ellipse(128, y, w, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(126, 60, 4, 140);
  }
  return teksturKanvas(c);
}

/** Kartu meja "Scan for MENU" (foto 28) versi aplikasi: logo + tulisan. */
export function buatTeksturKartuMeja() {
  const [c, ctx] = kanvas(256, 384);
  ctx.fillStyle = "#efe6d6";
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = "#1f2d4f";
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 356);
  gambarLogo(ctx, 128 - 70, 58, 140, "#1f2d4f");
  ctx.fillStyle = "#1f2d4f";
  ctx.textAlign = "center";
  ctx.font = "500 20px Jost, sans-serif";
  ctx.fillText("COFFEE & EATERY", 128, 150);
  ctx.font = "800 64px 'Big Shoulders Display', sans-serif";
  ctx.fillText("MENU", 128, 250);
  ctx.font = "500 18px Jost, sans-serif";
  ctx.fillText("Menu 3D di HP kamu", 128, 300);
  return teksturKanvas(c);
}

/** Bayangan kontak lembut (blob) di bawah tiap menu: murah, menambah kesan menapak. */
export function buatTeksturBlob() {
  const [c, ctx] = kanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(40,25,10,0.55)");
  g.addColorStop(0.55, "rgba(40,25,10,0.22)");
  g.addColorStop(1, "rgba(40,25,10,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = teksturKanvas(c);
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

// --- util ---
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gelapkan(hex, f) {
  const c = new THREE.Color(hex);
  return `#${c.multiplyScalar(f).getHexString()}`;
}

/** Irisan jeruk nipis kering (foto 2026-12-02/05): kulit gelap, 10 juring cokelat keabuan, serat krem. */
export function buatTeksturJerukKering() {
  const [c, ctx] = kanvas(256, 256);
  const pusat = 128;
  const rnd = mulberry32(11);
  // kulit luar + lapisan putih (albedo)
  ctx.fillStyle = "#3b3324";
  ctx.beginPath();
  ctx.arc(pusat, pusat, 127, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#cdbf98";
  ctx.beginPath();
  ctx.arc(pusat, pusat, 116, 0, Math.PI * 2);
  ctx.fill();
  // juring: cokelat keabuan dengan bintik daging buah kering
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2 + 0.05;
    const a1 = ((i + 1) / N) * Math.PI * 2 - 0.05;
    const g = ctx.createRadialGradient(pusat, pusat, 8, pusat, pusat, 110);
    g.addColorStop(0, "#8a7b5c");
    g.addColorStop(0.5, "#5e5442");
    g.addColorStop(1, "#4a4334");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(pusat + Math.cos((a0 + a1) / 2) * 10, pusat + Math.sin((a0 + a1) / 2) * 10);
    ctx.arc(pusat, pusat, 108, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 14 + rnd() * 92;
    ctx.fillStyle = rnd() > 0.5 ? "rgba(30,26,18,0.35)" : "rgba(190,175,135,0.3)";
    ctx.beginPath();
    ctx.ellipse(pusat + Math.cos(a) * r, pusat + Math.sin(a) * r, 1 + rnd() * 3, 1 + rnd() * 1.5, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // serat (membran antar juring) dan inti
  ctx.strokeStyle = "#e2d6b2";
  ctx.lineWidth = 3;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(pusat + Math.cos(a) * 8, pusat + Math.sin(a) * 8);
    ctx.lineTo(pusat + Math.cos(a) * 112, pusat + Math.sin(a) * 112);
    ctx.stroke();
  }
  ctx.fillStyle = "#e6dcbc";
  ctx.beginPath();
  ctx.arc(pusat, pusat, 9, 0, Math.PI * 2);
  ctx.fill();
  return teksturKanvas(c);
}

/**
 * Kertas alas Mix Platter (foto 2026-12-02/01): kertas putih bermotif baris-baris biru
 * "R·U·F" dan "ARE U FINE ?" yang miring. 512 px, sekali pakai (tidak di-repeat).
 */
export function buatTeksturKertasRuf() {
  const [c, ctx] = kanvas(512, 512);
  ctx.fillStyle = "#f6f6f1";
  ctx.fillRect(0, 0, 512, 512);
  const biru = "#2f5ca8";
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(-Math.PI / 2 + 0.02);
  ctx.translate(-380, -380);
  ctx.fillStyle = biru;
  ctx.font = "600 30px Jost, 'Century Gothic', sans-serif";
  ctx.textBaseline = "middle";
  for (let baris = 0; baris < 12; baris++) {
    const y = 40 + baris * 64;
    let x = (baris % 2) * -90;
    while (x < 760) {
      gambarLogo(ctx, x, y - 14, 74, biru);
      ctx.fillText("·  ARE U FINE ?", x + 92, y);
      x += 330;
    }
  }
  ctx.restore();
  // serat kertas tipis
  const rnd = mulberry32(17);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(120,120,110,${0.03 + rnd() * 0.04})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1);
  }
  return teksturKanvas(c);
}

/**
 * Embun pada gelas minuman dingin: dua tekstur data 512x512 yang bisa diulang (seamless),
 * dipakai bersama oleh semua gelas es. 1 tile = 10 x 10 cm permukaan gelas (0,2 mm/piksel).
 *  - normal map: dibangun dari medan tinggi (height field) butir-butir air berbentuk kubah
 *    (tinggi = sqrt(1 - d²) x jari-jari), lalu diturunkan dengan selisih terpusat. Butir besar
 *    meninggalkan jejak aliran ke bawah.
 *  - roughness map (kanal G): kabut embun halus = kasar (refraksi kaca jadi buram),
 *    butir air dan jejak aliran = licin dan bening, dengan cincin kering tipis di sekeliling butir.
 */
let cacheEmbun = null;
export function buatTeksturEmbun() {
  if (cacheEmbun) return cacheEmbun;
  const N = 512;
  const tinggi = new Float32Array(N * N);
  const bening = new Float32Array(N * N); // 0 = kabut, 1 = bening
  const rnd = mulberry32(2026);
  const idx = (x, y) => (((y % N) + N) % N) * N + (((x % N) + N) % N);

  function butir(cx, cy, r, rx = r) {
    const ry = r;
    const jangkau = Math.ceil(Math.max(rx, ry) * 1.7);
    for (let dy = -jangkau; dy <= jangkau; dy++) {
      for (let dx = -jangkau; dx <= jangkau; dx++) {
        const d = Math.hypot(dx / rx, dy / ry);
        const i = idx(Math.round(cx + dx), Math.round(cy + dy));
        if (d < 1) tinggi[i] = Math.max(tinggi[i], Math.sqrt(1 - d * d) * ry);
        if (d < 1.6) bening[i] = Math.max(bening[i], d < 1 ? 1 : 0.75 * (1 - (d - 1) / 0.6));
      }
    }
  }

  // butir kecil rapat, sedang, dan besar (yang besar agak lonjong karena tertarik ke bawah)
  for (let k = 0; k < 2600; k++) butir(rnd() * N, rnd() * N, 0.9 + rnd() * 1.6);
  for (let k = 0; k < 380; k++) butir(rnd() * N, rnd() * N, 2.8 + rnd() * 3.2);
  const besar = [];
  for (let k = 0; k < 46; k++) {
    const r = 6 + rnd() * 6;
    const b = { x: rnd() * N, y: rnd() * N, r };
    besar.push(b);
    butir(b.x, b.y, r, r * 0.88);
  }
  // jejak aliran: butir besar yang meluncur turun (v kecil = bawah gelas) meninggalkan alur
  // bening yang berkelok sedikit, makin tipis ke bawah, dengan butir kecil sisa di sepanjang alur
  for (const b of besar.slice(0, 14)) {
    const panjang = 50 + rnd() * 110;
    let x = b.x;
    for (let t = 0; t < panjang; t++) {
      x += (rnd() - 0.5) * 0.6;
      const lebar = b.r * 0.45 * (1 - (t / panjang) * 0.5);
      for (let dx = -Math.ceil(lebar * 1.6); dx <= Math.ceil(lebar * 1.6); dx++) {
        const d = Math.abs(dx) / lebar;
        const i = idx(Math.round(x + dx), Math.round(b.y - b.r * 0.6 - t));
        if (d < 1) tinggi[i] = Math.max(tinggi[i], Math.sqrt(1 - d * d) * lebar * 0.55);
        if (d < 1.6) bening[i] = Math.max(bening[i], d < 1 ? 1 : 0.8 * (1 - (d - 1) / 0.6));
      }
      if (rnd() < 0.05) butir(x + (rnd() - 0.5) * 3, b.y - t, 1 + rnd() * 1.5);
    }
  }

  const dataNormal = new Uint8Array(N * N * 4);
  const dataKasar = new Uint8Array(N * N * 4);
  const KUAT = 0.55;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const nx = -(tinggi[idx(x + 1, y)] - tinggi[idx(x - 1, y)]) * KUAT;
      const ny = -(tinggi[idx(x, y + 1)] - tinggi[idx(x, y - 1)]) * KUAT;
      const l = Math.hypot(nx, ny, 1);
      dataNormal[i * 4] = ((nx / l) * 0.5 + 0.5) * 255;
      dataNormal[i * 4 + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      dataNormal[i * 4 + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      dataNormal[i * 4 + 3] = 255;
      // kabut: roughness 0,3 dengan variasi halus; bening: 0,04
      const kabut = 0.27 + 0.06 * rnd();
      const r = kabut + (0.04 - kabut) * bening[i];
      dataKasar[i * 4] = dataKasar[i * 4 + 1] = dataKasar[i * 4 + 2] = r * 255;
      dataKasar[i * 4 + 3] = 255;
    }
  }
  const jadikan = (data) => {
    const t = new THREE.DataTexture(data, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = maxAniso;
    t.needsUpdate = true;
    return t;
  };
  cacheEmbun = { normal: jadikan(dataNormal), kasar: jadikan(dataKasar) };
  return cacheEmbun;
}
