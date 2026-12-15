import * as THREE from "three";

// Uap minuman panas: beberapa bidang (plane) dengan ShaderMaterial buatan sendiri.
//  - Vertex shader: billboard silindris. Bidang selalu menghadap kamera tetapi tetap tegak
//    (sumbu Y dunia), dihitung dari posisi pusat objek (modelMatrix) dan cameraPosition.
//    Verteks digoyang dengan dua gelombang sinus yang makin besar ke atas (uap berkelok)
//    dan melebar ke atas (uap menyebar).
//  - Fragment shader: fractal noise (fbm, 4 oktaf) yang digulir ke atas terhadap waktu,
//    dengan domain warping (koordinat noise digeser oleh noise lain) supaya bentuknya
//    bergulung seperti asap. Alfa dipudarkan di tepi kiri-kanan, pangkal, dan ujung atas.
// Satu material dipakai bersama semua uap: waktu cukup diperbarui sekali per frame.

const VERTEX = /* glsl */ `
attribute float aBenih;
uniform float uWaktu;
varying vec2 vUv;
varying float vBenih;

void main() {
  vUv = uv;
  vBenih = aBenih;
  vec3 pusat = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 sumbuY = modelMatrix[1].xyz;            // tegak, sudah termasuk skala induk
  float sx = length(modelMatrix[0].xyz);
  vec3 keKamera = cameraPosition - pusat;
  keKamera.y = 0.0;
  if (dot(keKamera, keKamera) < 1e-8) keKamera = vec3(0.0, 0.0, 1.0);
  vec3 kanan = normalize(cross(vec3(0.0, 1.0, 0.0), keKamera));

  float h = uv.y;
  float goyang = (sin(h * 4.0 + uWaktu * 1.5 + aBenih * 6.283) * 0.006
                + sin(h * 9.5 - uWaktu * 2.2 + aBenih * 3.1) * 0.002) * h;
  float x = position.x * (0.55 + 0.9 * h) + goyang;
  vec3 p = pusat + kanan * x * sx + sumbuY * position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uWaktu;
uniform float uKuat;
uniform vec3 uWarna;
varying vec2 vUv;
varying float vBenih;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main() {
  vec2 p = vec2(vUv.x * 2.0, vUv.y * 2.4 - uWaktu * 0.42) + vBenih * 13.0;
  vec2 warp = vec2(fbm(p + vec2(0.0, uWaktu * 0.12)), fbm(p + vec2(5.2, 1.3)));
  float n = fbm(p + warp * 1.7);
  float tepi = smoothstep(0.5, 0.12, abs(vUv.x - 0.5));
  float pangkal = smoothstep(0.0, 0.2, vUv.y);
  float ujung = 1.0 - smoothstep(0.35, 1.0, vUv.y);
  float a = smoothstep(0.4, 0.82, n) * tepi * pangkal * ujung * uKuat;
  if (a < 0.004) discard;
  // bagian tipis sedikit lebih gelap: uap tetap terbaca di depan dinding yang terang
  vec3 c = mix(uWarna * 0.8, uWarna, smoothstep(0.45, 0.8, n));
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

let material = null;
const cacheGeo = [];

export function materialUap() {
  material ??= new THREE.ShaderMaterial({
    name: "uap",
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uWaktu: { value: 0 },
      uKuat: { value: 0.6 },
      uWarna: { value: new THREE.Color("#fbf7f0") },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return material;
}

/** Geometri satu gumpalan uap (lebar 4,5 cm, tinggi 9 cm, pangkal di y = 0), benih berbeda per gumpalan. */
function geoUap(i) {
  if (cacheGeo[i]) return cacheGeo[i];
  const geo = new THREE.PlaneGeometry(0.045, 0.09, 1, 14).translate(0, 0.045, 0);
  geo.setAttribute("aBenih", new THREE.Float32BufferAttribute(new Array(geo.attributes.position.count).fill(i * 0.37 + 0.11), 1));
  cacheGeo[i] = geo;
  return geo;
}

/**
 * Tiga gumpalan uap yang saling tumpang di atas permukaan minuman berjari-jari r.
 * Grup diskalakan pada sumbu Y untuk memunculkan/menghilangkan uap (animasi penyajian).
 */
export function buatUap(r) {
  const g = new THREE.Group();
  g.name = "uap";
  const susunan = [
    [-0.25, 0.0, 1.0],
    [0.3, -0.15, 0.85],
    [0.0, 0.3, 0.7],
  ];
  susunan.forEach(([x, z, s], i) => {
    const m = new THREE.Mesh(geoUap(i), materialUap());
    m.position.set(x * r, 0.002, z * r);
    m.scale.set(s, s, s);
    m.renderOrder = 5; // setelah kaca & cairan
    m.frustumCulled = false; // posisi akhir dihitung di vertex shader
    g.add(m);
  });
  return g;
}

/** Waktu shader uap (dipanggil sekali per frame). */
export function majukanUap(dt) {
  if (material) material.uniforms.uWaktu.value += dt;
}

/** Uap lebih pekat di malam hari (latar gelap) dan tipis di siang hari (latar terang). */
export function aturKekuatanUap(mode) {
  materialUap().uniforms.uKuat.value = mode === "malam" ? 0.85 : 0.75;
}
