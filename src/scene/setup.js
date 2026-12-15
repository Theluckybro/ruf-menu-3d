import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { jalankanTween, sedangAnimasi } from "../anim/tween.js";

// Renderer, kamera, OrbitControls, resize, dan loop animasi.
// Loop memakai "render saat perlu": frame hanya digambar bila kamera/tween/model bergerak,
// supaya HP tidak panas dan baterai awet saat pengunjung hanya membaca kartu.

export const MEJA_Y = 0.75; // tinggi permukaan meja (m)

export function buatSetup(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // Batasi pixel ratio: layar HP 3x menggandakan beban fragment tanpa beda yang terlihat.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping; // warna merek (navy/krem) tetap setia
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // diperbarui manual saat ada yang bergerak
  // Pass transmission (kaca) dirender di setengah resolusi: hemat di HP, beda tak terlihat.
  if ("transmissionResolutionScale" in renderer) renderer.transmissionResolutionScale = 0.5;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f2f1ec");
  scene.fog = new THREE.Fog("#f2f1ec", 1.4, 6); // dinding jauh memudar: fokus ke meja

  const camera = new THREE.PerspectiveCamera(45, 1, 0.02, 20);
  camera.position.set(0, MEJA_Y + 0.9, 1.0);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, MEJA_Y + 0.03, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false; // geser satu jari = putar, cubit = zoom; tanpa pan supaya tidak "hilang"
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.9;
  controls.minPolarAngle = 0.2; // hampir tegak dari atas
  controls.maxPolarAngle = 1.22; // ~70°: kamera tidak pernah turun ke bawah permukaan meja
  controls.minDistance = 0.3;
  controls.maxDistance = 2.2;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

  const timer = new THREE.Timer();
  timer.connect(document);

  let perlu = true;
  const mintaRender = () => (perlu = true);
  controls.addEventListener("change", mintaRender);

  const tiapFrame = new Set();
  const setelahRender = new Set(); // mis. label HTML yang menempel pada titik 3D
  let offsetBawah = 0; // px yang tertutup UI di bawah (bar kategori / kartu)
  const OFFSET_ATAS = 56; // px header logo

  function ukur() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    terapkanOffset();
    mintaRender();
    for (const fn of resizeCb) fn(w, h);
  }

  // View offset: geser pusat proyeksi ke atas sebesar setengah area yang tertutup UI,
  // sehingga objek yang difokus tetap di tengah bagian layar yang terlihat.
  function terapkanOffset() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const geser = (offsetBawah - OFFSET_ATAS) / 2;
    if (Math.abs(geser) > 0.5) camera.setViewOffset(w, h, 0, geser, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  const resizeCb = new Set();
  window.addEventListener("resize", ukur);

  // Satu langkah loop. Dipisah supaya bisa dipanggil manual saat pengujian
  // (tab latar belakang tidak menjalankan requestAnimationFrame).
  function langkah(dt) {
    const adaTween = sedangAnimasi();
    jalankanTween(dt);
    let gerak = adaTween;
    for (const fn of tiapFrame) gerak = fn(dt) || gerak;
    controls.update(dt); // memicu "change" saat damping masih berjalan
    if (gerak) perlu = true;
    if (!perlu) return;
    if (gerak) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    for (const fn of setelahRender) fn();
    perlu = false;
  }

  // Resolusi adaptif: bila rata-rata frame saat bergerak > 28 ms (< ~35 fps) selama 1,5 detik,
  // turunkan pixel ratio sekali. HP kelas menengah tetap lancar meski sedikit kurang tajam.
  let sampel = 0, total = 0, sudahTurun = false;
  renderer.setAnimationLoop(() => {
    timer.update();
    const dtAsli = timer.getDelta();
    langkah(Math.min(dtAsli, 0.05));
    if (!sudahTurun && sedangAnimasi() && dtAsli > 0 && dtAsli < 0.5) {
      total += dtAsli;
      if (++sampel >= 90) {
        if (total / sampel > 0.028) {
          sudahTurun = true;
          renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() * 0.7));
          ukur();
          console.info(`[RUF] Frame lambat, pixel ratio diturunkan ke ${renderer.getPixelRatio().toFixed(2)}`);
        }
        sampel = 0;
        total = 0;
      }
    }
  });

  ukur();

  return {
    langkah,
    renderer,
    scene,
    camera,
    controls,
    mintaRender,
    /** fn(dt) dipanggil tiap frame; kembalikan true bila ada yang bergerak. */
    tiapFrame: (fn) => tiapFrame.add(fn),
    saatResize: (fn) => resizeCb.add(fn),
    /** fn() dipanggil setiap kali frame selesai digambar. */
    setelahRender: (fn) => setelahRender.add(fn),
    aturOffsetBawah(px) {
      offsetBawah = px;
      terapkanOffset();
      mintaRender();
    },
    get offsetBawah() {
      return offsetBawah;
    },
    /** Tinggi layar (px) yang benar-benar terlihat di antara header dan UI bawah. */
    get tinggiTerlihat() {
      return Math.max(window.innerHeight - offsetBawah - OFFSET_ATAS, 1);
    },
    perbaruiBayangan() {
      renderer.shadowMap.needsUpdate = true;
      mintaRender();
    },
  };
}
