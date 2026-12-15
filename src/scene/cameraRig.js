import * as THREE from "three";
import { tween, ease } from "../anim/tween.js";
import { MEJA_Y } from "./setup.js";

// Kontrol kamera tingkat tinggi di atas OrbitControls:
//  - pandangan umum yang selalu muat semua menu (dihitung dari FOV & aspek layar)
//  - animasi fokus: kamera meluncur halus ke menu yang diketuk, lalu kembali
// Batas OrbitControls (jarak, sudut polar) ikut diubah supaya tidak menembus meja.

const SUDUT_UMUM = 0.78; // sudut polar pandangan umum (~45° dari vertikal)
const gerakDikurangi = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function buatKameraRig(setup) {
  const { camera, controls } = setup;
  let layout = { lebar: 0.3, dalam: 0.3, tinggi: 0.15, radius: 0.3 };
  let modus = "umum";
  let animasi = null;

  /** FOV vertikal (bagian layar di atas UI bawah) dan horizontal, dalam radian. */
  function fovTerlihat() {
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const h = window.innerHeight;
    const hTerlihat = setup.tinggiTerlihat;
    const tanV = Math.tan(vfov / 2);
    return {
      tanV: tanV * (hTerlihat / h),
      tanH: tanV * (window.innerWidth / h),
    };
  }

  /** Jarak terdekat agar lingkaran berjari-jari r muat di layar (untuk fokus satu menu). */
  function jarakMuat(r) {
    const { tanV, tanH } = fovTerlihat();
    return (r / Math.sin(Math.atan(Math.min(tanV, tanH)))) * 1.1;
  }

  /**
   * Jarak agar seluruh menu muat dari sudut polar phi: lebar (x) diukur terhadap FOV horizontal,
   * kedalaman (z) yang tampak memendek sebesar cos(phi) plus tinggi menu terhadap FOV vertikal.
   */
  function jarakUmum(phi) {
    const { tanV, tanH } = fovTerlihat();
    const margin = 0.03;
    const dH = (layout.lebar + margin) / tanH;
    const tampakV = layout.dalam * Math.cos(phi) + layout.tinggi * Math.sin(phi) * 0.6 + margin;
    const dV = tampakV / tanV + layout.dalam * Math.sin(phi) * 0.5;
    return Math.max(dH, dV, 0.45);
  }

  function poseUmum() {
    const target = new THREE.Vector3(0, MEJA_Y + 0.04, 0);
    const d = jarakUmum(SUDUT_UMUM);
    const pos = new THREE.Vector3().setFromSphericalCoords(d, SUDUT_UMUM, 0).add(target);
    return { target, pos, d };
  }

  function batasUmum(d) {
    controls.minDistance = Math.max(0.3, d * 0.4);
    controls.maxDistance = d * 1.35;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = 1.22;
  }

  function terbang(target, pos, durasi = 0.9) {
    animasi?.batal();
    const t0 = controls.target.clone();
    const p0 = camera.position.clone();
    // interpolasi bola (bukan garis lurus) supaya kamera tidak memotong menu saat berpindah
    const s0 = new THREE.Spherical().setFromVector3(p0.clone().sub(t0));
    const s1 = new THREE.Spherical().setFromVector3(pos.clone().sub(target));
    let dTheta = s1.theta - s0.theta;
    if (dTheta > Math.PI) dTheta -= Math.PI * 2;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    const tmp = new THREE.Spherical();
    controls.enabled = false;
    animasi = tween({
      durasi: gerakDikurangi() ? 0.01 : durasi,
      easing: ease.inOutCubic,
      update: (k) => {
        controls.target.lerpVectors(t0, target, k);
        tmp.set(
          THREE.MathUtils.lerp(s0.radius, s1.radius, k),
          THREE.MathUtils.lerp(s0.phi, s1.phi, k),
          s0.theta + dTheta * k,
        );
        camera.position.setFromSpherical(tmp).add(controls.target);
        camera.lookAt(controls.target);
      },
      selesai: () => {
        controls.enabled = true;
        animasi = null;
      },
    });
  }

  return {
    get modus() {
      return modus;
    },
    /** Dipanggil saat kategori berganti atau layar di-resize. */
    aturLayout(tataLetak, { langsung = false } = {}) {
      layout = tataLetak;
      if (modus !== "umum") return;
      const { target, pos, d } = poseUmum();
      batasUmum(d);
      if (langsung) {
        controls.target.copy(target);
        camera.position.copy(pos);
        controls.update();
      } else terbang(target, pos, 0.8);
    },
    /** Fokus ke satu menu: kamera mendekat dan sedikit lebih rendah agar lapisan minuman terlihat. */
    fokus(menu, { tambahTinggi = 0 } = {}) {
      modus = "fokus";
      const { jejak, item } = menu.userData;
      const tinggi = menu.userData.tinggi + tambahTinggi; // tampilan bongkar: model lebih tinggi
      // posisi akhir di meja (bukan posisi saat ini): menu yang diketuk saat masih meluncur masuk
      // setelah ganti kategori tetap terbidik dengan benar
      const target = menu.userData.posAsal?.clone() ?? menu.getWorldPosition(new THREE.Vector3());
      target.y += tinggi * 0.5;
      const minuman = item.model.jenis !== "piring";
      const d = Math.max(minuman ? 0.34 : 0.42, jarakMuat(Math.max(tinggi * 0.75, jejak * 1.05)));
      const phi = minuman ? 1.12 : 0.8;
      // pertahankan arah horizontal kamera sekarang, supaya gerakannya terasa "maju", bukan memutar
      const arah = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      const pos = new THREE.Vector3().setFromSphericalCoords(d, phi, arah.theta).add(target);
      controls.minDistance = d * 0.55;
      controls.maxDistance = d * 1.8;
      controls.maxPolarAngle = minuman ? 1.4 : 1.22;
      terbang(target, pos, 0.9);
    },
    kembali() {
      modus = "umum";
      const { target, pos, d } = poseUmum();
      batasUmum(d);
      terbang(target, pos, 0.85);
    },
  };
}
