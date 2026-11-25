import * as THREE from "three";

// Utilitas geometri prosedural untuk model sementara (nanti bisa diganti .glb dari Blender).

/** Value noise 3D sederhana (deterministik) untuk menggeser verteks: nasi, saus, permukaan roti. */
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (a, b, c) => {
    let n = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}

/** Geser setiap verteks sepanjang arah dari pusat (bentuk "menggumpal"). */
export function geserNoise(geo, { skala = 40, kuat = 0.004, pusat = new THREE.Vector3() } = {}) {
  const pos = geo.attributes.position;
  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const n = noise3(p.x * skala, p.y * skala, p.z * skala) - 0.5;
    d.copy(p).sub(pusat).normalize();
    p.addScaledVector(d, n * kuat * 2);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Isi atribut warna per-verteks dari fungsi (posisi) -> THREE.Color. */
export function warnaiVerteks(geo, fn) {
  const pos = geo.attributes.position;
  const warna = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    fn(p, c, i);
    warna.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(warna, 3));
  return geo;
}

export const lerp = THREE.MathUtils.lerp;
export const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

/** Atur bayangan untuk seluruh mesh di dalam grup. */
export function aturBayangan(obj, cast = true, receive = true) {
  obj.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
  return obj;
}
