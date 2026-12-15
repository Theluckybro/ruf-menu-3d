import * as THREE from "three";
import { tween, ease } from "../anim/tween.js";
import { geoIrisan } from "../models/glass.js";
import { materialBersama } from "./materials.js";

// Tampilan bongkar lapisan (exploded view) untuk minuman bergelas.
// Cairan utuh disembunyikan dan diganti irisan per lapisan (satu LatheGeometry per lapisan),
// lalu setiap bagian ditranslasikan menjauh dengan parameter k (0 = utuh, 1 = terbongkar):
//   irisan ke-i      : naik i x CELAH
//   busa, garnish    : naik di atas irisan teratas
//   es batu          : matriks tiap instance digeser keluar secara radial dan sedikit naik
//   sedotan          : terangkat keluar dari gelas
//   gelas kaca       : diganti material transparan tipis ("bayangan" gelas)
// Label nama lapisan adalah elemen HTML yang posisinya dihitung dari proyeksi titik 3D ke layar
// (Vector3.project) setiap kali frame digambar, jadi tetap menempel saat kamera diputar.

const CELAH = 0.02; // jarak antar irisan (m)
const gerakDikurangi = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Menu bisa dibongkar bila modelnya gelas berlapis (cangkir dan piring belum). */
export function bisaDibongkar(menu) {
  return !!menu?.userData.inti?.userData.bagian;
}

/** Tambahan tinggi model saat terbongkar penuh (untuk kamera). */
export function tinggiTambahan(menu) {
  const b = menu.userData.inti.userData.bagian;
  const n = b.info.lapisan.length;
  return (n - 1) * CELAH + (b.busa || b.garnish ? CELAH : 0) + (b.sedotan ? 0.03 : 0);
}

const huruf = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function siapkanBagian(menu) {
  const b = menu.userData.inti.userData.bagian;
  if (b.irisan) return b;
  const { info } = b;
  const m = materialBersama();
  const oat = menu.userData.opsi?.oat;
  b.irisan = info.lapisan.map((l, i) => {
    const ya = i === 0 ? info.y0 : info.batas[i - 1];
    const yb = info.batas[i];
    const mesh = new THREE.Mesh(geoIrisan(info, ya, yb, { warnaTetap: true }), m.cairan);
    mesh.name = "cairan-irisan";
    mesh.castShadow = true;
    mesh.visible = false;
    const nama = oat && /susu|latte/.test(l.nama) ? l.nama.replace(/susu|latte/, "oat milk") : l.nama;
    mesh.userData = { titik: new THREE.Vector3(0, (ya + yb) / 2, 0), r: info.rDi((ya + yb) / 2), nama: huruf(nama) };
    b.atas.add(mesh);
    return mesh;
  });
  b.asal = new Map();
  for (const o of [b.sedotan, b.busa, b.garnish, b.uap]) if (o) b.asal.set(o, o.position.clone());
  return b;
}

export function buatBongkar(setup) {
  const { camera } = setup;
  const wadahLabel = document.getElementById("label-bongkar");
  let aktif = null; // { menu, b, k, labels, hantu, matKaca, animasi }

  const p = new THREE.Vector3();
  const kanan = new THREE.Vector3();
  const tmpM = new THREE.Matrix4();
  const tmpP = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();

  function terapkan(s) {
    const { b, k } = s;
    const n = b.irisan.length;
    b.irisan.forEach((m, i) => (m.position.y = i * CELAH * k));
    const naikAtas = ((n - 1) * CELAH + CELAH) * k;
    if (b.busa) b.busa.position.y = b.asal.get(b.busa).y + naikAtas;
    if (b.garnish) b.garnish.position.y = b.asal.get(b.garnish).y + naikAtas + (b.busa ? CELAH * 0.5 * k : 0);
    if (b.uap) b.uap.position.y = b.asal.get(b.uap).y + (n - 1) * CELAH * k;
    if (b.sedotan) b.sedotan.position.y = b.asal.get(b.sedotan).y + ((n - 1) * CELAH + 0.03) * k;
    if (b.es) {
      b.esAsal.forEach((mat, i) => {
        mat.decompose(tmpP, tmpQ, tmpS);
        const r = Math.hypot(tmpP.x, tmpP.z) || 1;
        tmpP.x += (tmpP.x / r) * 0.05 * k;
        tmpP.z += (tmpP.z / r) * 0.05 * k;
        tmpP.y += (n - 1) * CELAH * 0.6 * k;
        tmpM.compose(tmpP, tmpQ, tmpS);
        b.es.setMatrixAt(i, tmpM);
      });
      b.es.instanceMatrix.needsUpdate = true;
      b.es.computeBoundingSphere();
    }
    if (s.hantu) s.hantu.opacity = THREE.MathUtils.lerp(0.35, 0.12, k);
  }

  function buatLabel(teks) {
    const el = document.createElement("div");
    el.className = "label-bongkar__item";
    el.innerHTML = '<span class="label-bongkar__garis"></span><span class="label-bongkar__teks"></span>';
    el.querySelector(".label-bongkar__teks").textContent = teks;
    wadahLabel.append(el);
    return el;
  }

  function daftarLabel(b) {
    const labels = b.irisan.map((m) => ({ obj: m, titik: m.userData.titik, r: m.userData.r, el: buatLabel(m.userData.nama) }));
    const rAtas = b.info.rDi(b.info.yAtas);
    if (b.busa) labels.push({ obj: b.busa, titik: new THREE.Vector3(0, b.info.yAtas + 0.004, 0), r: rAtas, el: buatLabel("Busa") });
    // es & garnish di sisi kiri supaya tidak berebut tempat dengan label lapisan teratas
    if (b.garnish) labels.push({ obj: b.garnish, titik: new THREE.Vector3(), r: 0.016, el: buatLabel("Jeruk kering"), kiri: true });
    if (b.es) labels.push({ obj: b.es, titik: null, r: 0.012, el: buatLabel("Es batu"), kiri: true });
    return labels;
  }

  /** Posisi label = proyeksi titik di tepi kanan (arah kanan kamera) bagian itu ke koordinat layar. */
  function posisikanLabel() {
    if (!aktif) return;
    const { labels, menu, k } = aktif;
    const tampak = menu.visible && !menu.userData.keluar && menu.parent;
    wadahLabel.style.opacity = tampak ? String(k) : "0";
    if (!tampak) return;
    kanan.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    const w = window.innerWidth, h = window.innerHeight;
    const skala = menu.scale.x;
    const arah = new THREE.Vector3();
    const posisi = [];
    for (const l of labels) {
      arah.copy(kanan).multiplyScalar(l.kiri ? -1 : 1);
      if (l.titik) p.copy(l.titik);
      else {
        // es batu: titik = kubus yang paling jauh ke sisi label di layar
        let terbaik = -Infinity;
        for (let i = 0; i < l.obj.count; i++) {
          l.obj.getMatrixAt(i, tmpM);
          tmpP.setFromMatrixPosition(tmpM);
          l.obj.localToWorld(tmpP);
          const d = tmpP.dot(arah);
          if (d > terbaik) {
            terbaik = d;
            p.copy(tmpP);
          }
        }
        l.obj.worldToLocal(p);
      }
      l.obj.localToWorld(p);
      const jarakTepi = l.r * skala + 0.004;
      const keLayar = (tanda) => {
        const ndc = p.clone().addScaledVector(kanan, tanda * jarakTepi).project(camera);
        return [(ndc.x + 1) * 0.5 * w, (1 - ndc.y) * 0.5 * h];
      };
      const lebar = l.el.offsetWidth;
      let kiri = !!l.kiri;
      let [x, y] = keLayar(kiri ? -1 : 1);
      // label tidak muat di layar: pindah ke sisi seberang
      if (!kiri && x + lebar > w - 8) [kiri, [x, y]] = [true, keLayar(-1)];
      else if (kiri && x - lebar < 8) [kiri, [x, y]] = [false, keLayar(1)];
      posisi.push({ l, x, y, kiri, lebar });
    }
    // label di sisi yang sama tidak boleh bertumpuk: geser berurutan dari atas ke bawah
    const JARAK_MIN = 30;
    for (const sisi of [true, false]) {
      const kel = posisi.filter((q) => q.kiri === sisi).sort((a, c) => a.y - c.y);
      for (let i = 1; i < kel.length; i++) kel[i].y = Math.max(kel[i].y, kel[i - 1].y + JARAK_MIN);
    }
    for (const { l, x, y, kiri, lebar } of posisi) {
      l.el.classList.toggle("label-bongkar__item--kiri", kiri);
      l.el.style.transform = `translate(${(kiri ? x - lebar : x).toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }
  setup.setelahRender(posisikanLabel);

  function selesaikan(s) {
    // kembali utuh: cairan utuh tampil lagi, irisan & label dibuang dari tampilan
    s.b.cairan.visible = true;
    for (const m of s.b.irisan) m.visible = false;
    s.b.kaca.material = s.matKaca;
    s.hantu?.dispose();
    for (const l of s.labels) l.el.remove();
    if (aktif === s) {
      aktif = null;
      wadahLabel.hidden = true;
    }
    setup.perbaruiBayangan();
  }

  function buka(menu) {
    if (!bisaDibongkar(menu)) return;
    if (aktif) tutup({ langsung: true });
    const b = siapkanBagian(menu);
    const matKaca = b.kaca.material;
    const hantu = new THREE.MeshStandardMaterial({
      color: 0xdfe9ee, roughness: 0.15, transparent: true, opacity: 0.35, depthWrite: false,
    });
    b.kaca.material = hantu;
    b.cairan.visible = false;
    for (const m of b.irisan) m.visible = true;
    const s = { menu, b, k: 0, labels: daftarLabel(b), hantu, matKaca, animasi: null };
    aktif = s;
    wadahLabel.hidden = false;
    s.animasi = tween({
      durasi: gerakDikurangi() ? 0.01 : 0.9,
      easing: ease.outCubic,
      update: (k) => {
        s.k = k;
        terapkan(s);
      },
      selesai: () => setup.perbaruiBayangan(),
    });
  }

  function tutup({ langsung = false } = {}) {
    const s = aktif;
    if (!s) return;
    s.animasi?.batal();
    const k0 = s.k;
    if (langsung || gerakDikurangi()) {
      s.k = 0;
      terapkan(s);
      selesaikan(s);
      return;
    }
    s.animasi = tween({
      durasi: 0.55,
      easing: ease.inOutCubic,
      update: (k) => {
        s.k = k0 * (1 - k);
        terapkan(s);
      },
      selesai: () => selesaikan(s),
    });
  }

  return {
    buka,
    tutup,
    get menu() {
      return aktif?.menu ?? null;
    },
    /** Nama lapisan dari bawah ke atas (untuk teks pembaca layar). */
    get ringkasan() {
      return aktif ? aktif.labels.map((l) => l.el.textContent).join(", ") : "";
    },
  };
}
