// Tween kecil tanpa library: dijalankan dari loop animasi utama (scene/setup.js).
// Dipakai untuk transformasi menu (geser/skala/rotasi), kamera fokus, dan view offset.

export const ease = {
  linear: (t) => t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => {
    const c1 = 1.4;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

const aktif = new Set();

/**
 * tween({ durasi, tunda, easing, update(k), selesai() })
 * update menerima k (0..1 sesudah easing). Mengembalikan objek dengan .batal().
 */
export function tween({ durasi = 0.6, tunda = 0, easing = ease.inOutCubic, update, selesai }) {
  const t = { waktu: -tunda, durasi: Math.max(durasi, 1e-4), easing, update, selesai, hidup: true };
  t.batal = () => {
    t.hidup = false;
    aktif.delete(t);
  };
  aktif.add(t);
  return t;
}

/** Dipanggil sekali per frame dengan delta detik. */
export function jalankanTween(dt) {
  for (const t of [...aktif]) {
    if (!t.hidup) continue;
    t.waktu += dt;
    if (t.waktu < 0) continue;
    const p = Math.min(t.waktu / t.durasi, 1);
    t.update?.(t.easing(p));
    if (p >= 1) {
      aktif.delete(t);
      t.hidup = false;
      t.selesai?.();
    }
  }
}

export const sedangAnimasi = () => aktif.size > 0;
