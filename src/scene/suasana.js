import * as THREE from "three";
import { tween, ease } from "../anim/tween.js";
import { MEJA_Y } from "./setup.js";

// Suasana siang dan malam di RUF.
//  - Siang: cahaya matahari hangat masuk dari jendela depan (DirectionalLight serong),
//    ruangan terang, lampu dinding hanya menyala redup.
//  - Malam: di luar gelap, cahaya ruangan kebiruan lemah; cahaya utama berasal dari lampu
//    gantung kuning di atas meja (DirectionalLight yang sama dipindah ke atas meja, jadi
//    bayangan menu berpindah dari serong menjadi pendek di bawah benda), lampu dinding lebih terang.
// Pergantian = interpolasi (lerp) semua parameter cahaya, warna latar, kabut, IBL, dan eksposur
// selama ±1,4 detik, jadi pengunjung melihat bayangan bergeser dan ruangan meredup.

const PRESET = {
  siang: {
    latar: "#f2f1ec",
    langit: "#fff6ea", tanah: "#bfa684", hemi: 1.1,
    warnaUtama: "#ffe4c2", utama: 2.4, posUtama: [0.8, MEJA_Y + 1.8, 1.1], bayangan: 0.8,
    warnaBohlam: "#ffc68a", bohlam: 3.2, pijar: 1.6,
    ibl: 0.42, eksposur: 1.0,
    kabut: [1.4, 6],
  },
  malam: {
    latar: "#1d1b1f",
    langit: "#7d8bb0", tanah: "#3b2d22", hemi: 0.32,
    warnaUtama: "#ffbe7a", utama: 2.7, posUtama: [-0.12, MEJA_Y + 1.6, 0.3], bayangan: 0.9,
    warnaBohlam: "#ffb469", bohlam: 7.5, pijar: 3.2,
    ibl: 0.2, eksposur: 1.08,
    kabut: [1.1, 4.2],
  },
};

const KUNCI_SIMPAN = "ruf-suasana";
const gerakDikurangi = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Suasana awal: pilihan terakhir pengunjung, atau menurut jam HP (18.00–05.59 = malam). */
export function suasanaAwal() {
  try {
    const simpan = localStorage.getItem(KUNCI_SIMPAN);
    if (simpan === "siang" || simpan === "malam") return simpan;
  } catch {
    /* mode privat: localStorage bisa ditolak */
  }
  const jam = new Date().getHours();
  return jam >= 18 || jam < 6 ? "malam" : "siang";
}

/** Ubah preset (string warna) menjadi objek THREE supaya bisa di-lerp. */
function siapkan(p) {
  return {
    ...p,
    latar: new THREE.Color(p.latar),
    langit: new THREE.Color(p.langit),
    tanah: new THREE.Color(p.tanah),
    warnaUtama: new THREE.Color(p.warnaUtama),
    warnaBohlam: new THREE.Color(p.warnaBohlam),
    posUtama: new THREE.Vector3(...p.posUtama),
  };
}

export function buatSuasana(setup, ruang) {
  const { scene, renderer } = setup;
  const { hemi, utama, bohlam } = ruang.cahaya;
  const matLampu = ruang.lampu.material;
  const preset = { siang: siapkan(PRESET.siang), malam: siapkan(PRESET.malam) };
  let mode = null;
  let animasi = null;
  const pendengar = new Set();

  /** Keadaan cahaya saat ini, dibaca dari objek scene (titik awal interpolasi). */
  function potret() {
    return {
      latar: scene.background.clone(),
      langit: hemi.color.clone(), tanah: hemi.groundColor.clone(), hemi: hemi.intensity,
      warnaUtama: utama.color.clone(), utama: utama.intensity, posUtama: utama.position.clone(),
      bayangan: utama.shadow.intensity,
      warnaBohlam: bohlam.color.clone(), bohlam: bohlam.intensity, pijar: matLampu.emissiveIntensity,
      ibl: scene.environmentIntensity, eksposur: renderer.toneMappingExposure,
      kabut: [scene.fog.near, scene.fog.far],
    };
  }

  const L = THREE.MathUtils.lerp;
  function terapkan(a, b, k) {
    scene.background.lerpColors(a.latar, b.latar, k);
    scene.fog.color.copy(scene.background);
    scene.fog.near = L(a.kabut[0], b.kabut[0], k);
    scene.fog.far = L(a.kabut[1], b.kabut[1], k);
    hemi.color.lerpColors(a.langit, b.langit, k);
    hemi.groundColor.lerpColors(a.tanah, b.tanah, k);
    hemi.intensity = L(a.hemi, b.hemi, k);
    utama.color.lerpColors(a.warnaUtama, b.warnaUtama, k);
    utama.intensity = L(a.utama, b.utama, k);
    // posisi cahaya utama bergerak di busur (bukan garis lurus) supaya bayangan berayun halus
    utama.position.lerpVectors(a.posUtama, b.posUtama, k);
    utama.position.y += Math.sin(k * Math.PI) * 0.25;
    utama.shadow.intensity = L(a.bayangan, b.bayangan, k);
    bohlam.color.lerpColors(a.warnaBohlam, b.warnaBohlam, k);
    bohlam.intensity = L(a.bohlam, b.bohlam, k);
    matLampu.emissiveIntensity = L(a.pijar, b.pijar, k);
    scene.environmentIntensity = L(a.ibl, b.ibl, k);
    renderer.toneMappingExposure = L(a.eksposur, b.eksposur, k);
  }

  function atur(baru, { langsung = false } = {}) {
    if (baru === mode) return;
    mode = baru;
    try {
      localStorage.setItem(KUNCI_SIMPAN, baru);
    } catch {
      /* abaikan */
    }
    document.documentElement.classList.toggle("malam", baru === "malam");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", baru === "malam" ? "#16151a" : "#1f2d4f");
    for (const fn of pendengar) fn(baru);

    animasi?.batal();
    const a = potret();
    const b = preset[baru];
    if (langsung || gerakDikurangi()) {
      terapkan(a, b, 1);
      setup.perbaruiBayangan();
      return;
    }
    animasi = tween({
      durasi: 1.4,
      easing: ease.inOutCubic,
      update: (k) => terapkan(a, b, k),
      selesai: () => {
        animasi = null;
        setup.perbaruiBayangan();
      },
    });
  }

  return {
    atur,
    ganti: () => atur(mode === "malam" ? "siang" : "malam"),
    get mode() {
      return mode;
    },
    /** fn(mode) dipanggil tiap kali suasana berganti (mis. uap lebih terlihat di malam hari). */
    saatGanti: (fn) => pendengar.add(fn),
  };
}
