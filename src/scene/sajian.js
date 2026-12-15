import * as THREE from "three";
import { tween } from "../anim/tween.js";

// Animasi penyajian: menu "dibuat" di depan pengunjung saat pertama kali diketuk.
//  Gelas  : es batu dijatuhkan satu per satu (gravitasi + pantulan kecil) ke dasar gelas kosong,
//           lalu tiap lapisan dituang berurutan dari bawah. Permukaan cairan naik dengan mengubah
//           verteks LatheGeometry cairan tiap frame: verteks di atas level dipipihkan ke level itu
//           (jari-jari disesuaikan dengan dinding gelas) dan diwarnai warna lapisan yang sedang
//           dituang. Es ikut terangkat mengapung, aliran tuang (silinder tipis) jatuh dari atas,
//           busa naik, garnish jatuh, sedotan dimasukkan, uap muncul.
//  Cangkir: permukaan kopi naik dari dasar cangkir, lalu pola latte art memudar masuk dan uap muncul.
//  Piring : komponen makanan dijatuhkan satu per satu ke piring, dari yang paling bawah.
// Seluruh urutan = satu tween linear; tiap bagian adalah segmen waktu (mulai, durasi) di dalamnya.

const gerakDikurangi = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const klem = THREE.MathUtils.clamp;
const L = THREE.MathUtils.lerp;
const halus = (t) => t * t * (3 - 2 * t);
const keluarKubik = (t) => 1 - (1 - t) ** 3;

/** Jatuh dengan gravitasi (kuadrat) lalu memantul kecil satu kali. */
function jatuh(t) {
  if (t < 0.68) return (t / 0.68) ** 2;
  return 1 + 0.09 * Math.sin(Math.PI * ((t - 0.68) / 0.32));
}

let geoAliran = null;
function buatAliran(warna) {
  geoAliran ??= new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, -0.5, 0);
  const m = new THREE.Mesh(geoAliran, new THREE.MeshStandardMaterial({ color: warna, roughness: 0.25 }));
  m.name = "aliran-tuang";
  m.visible = false;
  return m;
}

/**
 * Aliran tuang dari yAtas ke permukaan yL. k = progres segmen 0..1:
 * ujung aliran turun di awal segmen, ekor aliran menyusul turun di akhir segmen.
 */
function aturAliran(aliran, k, yAtas, yL, r) {
  aliran.visible = k > 0 && k < 1;
  if (!aliran.visible) return;
  const ujung = L(yAtas, yL, klem(k / 0.12, 0, 1));
  const ekor = L(yAtas, yL, klem((k - 0.9) / 0.1, 0, 1));
  const panjang = Math.max(ekor - ujung, 0.0001);
  aliran.position.y = ekor;
  const goyang = 1 + 0.12 * Math.sin(k * 90);
  aliran.scale.set(r * goyang, panjang, r * goyang);
}

/* ---------- Gelas ---------- */
function rencanaGelas(b) {
  const { info, cairan, atas } = b;
  const seg = [];
  const geo = cairan.geometry;
  const pos = geo.attributes.position;
  const warna = geo.attributes.color;
  const pos0 = pos.array.slice();
  const warna0 = warna.array.slice();
  const c = new THREE.Color();

  function aturLevel(yL) {
    const rL = info.rDi(yL);
    c.copy(info.warnaDi(yL));
    const p = pos.array, w = warna.array;
    for (let i = 0; i < pos.count; i++) {
      const j = i * 3;
      const y = pos0[j + 1];
      if (y <= yL) {
        p[j] = pos0[j]; p[j + 1] = y; p[j + 2] = pos0[j + 2];
        w[j] = warna0[j]; w[j + 1] = warna0[j + 1]; w[j + 2] = warna0[j + 2];
        continue;
      }
      const r = Math.hypot(pos0[j], pos0[j + 2]);
      const s = r > 1e-6 ? rL / info.rDi(y) : 0;
      p[j] = pos0[j] * s; p[j + 1] = yL; p[j + 2] = pos0[j + 2] * s;
      w[j] = c.r; w[j + 1] = c.g; w[j + 2] = c.b;
    }
    pos.needsUpdate = true;
    warna.needsUpdate = true;
    cairan.visible = yL > info.y0 + 0.0005; // gelas kosong: tutup dasar cairan tidak digambar
  }

  let level = info.y0;
  let t = 0;

  // Es: dari atas gelas jatuh ke dasar, lalu mengapung mengikuti permukaan cairan
  const es = b.es ? b.esAsal.map((mat) => {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    mat.decompose(p, q, s);
    return { p, q, s, jatuhK: 0 };
  }) : [];
  const minY = Math.min(...es.map((e) => e.p.y));
  const tmpM = new THREE.Matrix4();
  const tmpP = new THREE.Vector3();
  function aturEs() {
    es.forEach((e, i) => {
      const dasar = info.y0 + 0.0115 + (e.p.y - minY);
      const apung = klem(e.p.y - (info.yAtas - level), dasar, e.p.y);
      const awal = info.u.tinggi + 0.06 + i * 0.012;
      tmpP.set(e.p.x, L(awal, apung, jatuh(e.jatuhK)), e.p.z);
      tmpM.compose(tmpP, e.q, e.s);
      b.es.setMatrixAt(i, tmpM);
    });
    if (b.es) {
      b.es.instanceMatrix.needsUpdate = true;
      b.es.visible = es.some((e) => e.jatuhK > 0);
    }
  }
  es.forEach((e, i) => {
    seg.push({ mulai: i * 0.11, durasi: 0.45, fn: (k) => { e.jatuhK = k; aturEs(); } });
  });
  if (es.length) t = (es.length - 1) * 0.11 + 0.4;

  // Tuang tiap lapisan dari bawah ke atas
  const aliran = buatAliran(info.lapisan[0].c);
  aliran.position.x = 0.006;
  atas.add(aliran);
  const yAtasAliran = info.u.tinggi + 0.07;
  info.lapisan.forEach((l, i) => {
    const ya = i === 0 ? info.y0 : info.batas[i - 1];
    const yb = info.batas[i];
    const krim = /krim|cream/.test(l.nama);
    const durasi = 0.3 + ((yb - ya) / (info.yAtas - info.y0)) * 1.5 + (krim ? 0.15 : 0);
    const rAliran = krim ? 0.0042 : 0.0028;
    seg.push({
      mulai: t,
      durasi,
      fn: (k) => {
        // lapisan yang belum mulai tidak boleh menyetel level (segmen dipanggil berurutan tiap frame)
        if (k === 0 && i > 0) return;
        if (k > 0 && k < 1) aliran.material.color.copy(l.c);
        // permukaan mulai naik setelah ujung aliran mencapai cairan
        level = L(ya, yb, halus(klem((k - 0.08) / 0.88, 0, 1)));
        aturLevel(level);
        aturEs();
        aturAliran(aliran, k, yAtasAliran, level, rAliran);
      },
    });
    t += durasi;
  });

  // Busa naik dari dalam cairan, garnish jatuh, sedotan masuk, uap muncul
  if (b.busa) {
    const y0 = b.busa.position.y;
    seg.push({ mulai: t - 0.1, durasi: 0.5, fn: (k) => {
      b.busa.visible = k > 0;
      b.busa.position.y = y0 - 0.009 * (1 - keluarKubik(k));
    } });
    t += 0.35;
  }
  if (b.garnish) {
    const y0 = b.garnish.position.y;
    seg.push({ mulai: t, durasi: 0.5, fn: (k) => {
      b.garnish.visible = k > 0;
      b.garnish.position.y = L(y0 + 0.1, y0, jatuh(k));
    } });
    t += 0.4;
  }
  if (b.sedotan) {
    const y0 = b.sedotan.position.y;
    seg.push({ mulai: t, durasi: 0.55, fn: (k) => {
      b.sedotan.visible = k > 0;
      b.sedotan.position.y = y0 + 0.13 * (1 - keluarKubik(k));
    } });
    t += 0.45;
  }
  if (b.uap) {
    seg.push({ mulai: t - 0.3, durasi: 0.9, fn: (k) => b.uap.scale.set(1, Math.max(k, 0.001), 1) });
    t += 0.6;
  }

  return {
    total: Math.max(...seg.map((s) => s.mulai + s.durasi)),
    seg,
    akhiri() {
      cairan.visible = true;
      pos.array.set(pos0);
      warna.array.set(warna0);
      pos.needsUpdate = warna.needsUpdate = true;
      level = info.yAtas;
      es.forEach((e) => (e.jatuhK = 1));
      aturEs();
      for (const o of [b.busa, b.garnish, b.sedotan]) if (o) o.visible = true;
      b.uap?.scale.set(1, 1, 1);
      aliran.removeFromParent();
      aliran.material.dispose();
    },
  };
}

/* ---------- Cangkir ---------- */
function rencanaCangkir(s) {
  const { permukaan, yPermukaan, yDasar, rDi, uap, matPolos, adaPola } = s;
  const matAsli = permukaan.material;
  const badan = permukaan.parent;
  const seg = [];
  const aliran = buatAliran(s.warna);
  aliran.position.x = 0.008;
  badan.add(aliran);

  permukaan.material = matPolos;
  const isi = 1.3;
  seg.push({ mulai: 0.05, durasi: isi, fn: (k) => {
    const y = L(yDasar, yPermukaan, halus(klem((k - 0.08) / 0.88, 0, 1)));
    permukaan.position.y = y;
    permukaan.visible = y > yDasar + 0.0005;
    const r = rDi(y);
    permukaan.scale.set(r, 1, r);
    aturAliran(aliran, k, s.yBibir + 0.07, y, 0.003);
  } });
  let t = 0.05 + isi;

  // latte art: salinan permukaan bermaterial pola yang memudar masuk sambil sedikit mengembang
  let pola = null;
  if (adaPola) {
    pola = permukaan.clone();
    pola.material = matAsli.clone();
    pola.material.transparent = true;
    pola.material.opacity = 0;
    pola.visible = false;
    badan.add(pola);
    seg.push({ mulai: t - 0.1, durasi: 0.7, fn: (k) => {
      pola.visible = k > 0;
      pola.position.y = yPermukaan + 0.0003;
      const r = rDi(yPermukaan) * L(0.55, 1, keluarKubik(k));
      pola.scale.set(r, 1, r);
      pola.rotation.y = permukaan.rotation.y + (1 - k) * 0.6;
      pola.material.opacity = k;
    } });
    t += 0.5;
  }
  seg.push({ mulai: t - 0.3, durasi: 0.9, fn: (k) => uap?.scale.set(1, Math.max(k, 0.001), 1) });

  return {
    total: Math.max(...seg.map((x) => x.mulai + x.durasi)),
    seg,
    akhiri() {
      permukaan.material = matAsli;
      permukaan.visible = true;
      permukaan.position.y = yPermukaan;
      const r = rDi(yPermukaan);
      permukaan.scale.set(r, 1, r);
      uap?.scale.set(1, 1, 1);
      aliran.removeFromParent();
      aliran.material.dispose();
      if (pola) {
        pola.removeFromParent();
        pola.material.dispose();
      }
    },
  };
}

/* ---------- Piring ---------- */
function rencanaPiring(isi) {
  // komponen = anak grup isi; grup model Blender (.glb) dipecah satu tingkat supaya
  // ayam, keju, wonton jatuh sendiri-sendiri
  const komponen = [];
  for (const anak of isi.children) {
    if (anak.isGroup && anak.children.length > 1) komponen.push(...anak.children);
    else komponen.push(anak);
  }
  const box = new THREE.Box3();
  isi.updateWorldMatrix(true, true);
  const data = komponen
    .map((o) => ({ o, y0: o.position.y, bawah: box.setFromObject(o).min.y }))
    .sort((a, b) => a.bawah - b.bawah);
  const seg = data.map((d, i) => ({
    mulai: 0.1 + i * 0.16,
    durasi: 0.55,
    fn: (k) => {
      d.o.visible = k > 0;
      d.o.position.y = L(d.y0 + 0.13, d.y0, jatuh(k));
    },
  }));
  return {
    total: Math.max(...seg.map((s) => s.mulai + s.durasi)),
    seg,
    akhiri() {
      for (const d of data) {
        d.o.visible = true;
        d.o.position.y = d.y0;
      }
    },
  };
}

export function bisaDisajikan(menu) {
  const u = menu?.userData.inti?.userData;
  return !!(u && (u.bagian || u.sajian || u.isi));
}

export function buatSajian(setup) {
  let aktif = null; // { menu, rencana, animasi }

  function selesai() {
    const a = aktif;
    if (!a) return;
    aktif = null;
    a.animasi.batal();
    a.rencana.akhiri();
    setup.perbaruiBayangan();
  }

  function mulai(menu, { tunda = 0 } = {}) {
    selesai();
    if (gerakDikurangi() || !bisaDisajikan(menu)) return;
    const u = menu.userData.inti.userData;
    const rencana = u.bagian ? rencanaGelas(u.bagian) : u.sajian ? rencanaCangkir(u.sajian) : rencanaPiring(u.isi);
    // keadaan awal (k = 0) langsung diterapkan supaya gelas tampak kosong selama tunda
    for (const s of rencana.seg) s.fn(0);
    const a = { menu, rencana };
    a.animasi = tween({
      durasi: rencana.total,
      tunda,
      easing: (k) => k,
      update: (k) => {
        if (menu.userData.keluar) return selesai();
        const t = k * rencana.total;
        for (const s of rencana.seg) s.fn(klem((t - s.mulai) / s.durasi, 0, 1));
      },
      selesai: () => {
        if (aktif === a) selesai();
      },
    });
    aktif = a;
  }

  return {
    mulai,
    selesai,
    get menu() {
      return aktif?.menu ?? null;
    },
  };
}
