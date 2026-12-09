import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { materialBersama } from "../scene/materials.js";

// Tatakan kayu walnut persegi (foto 22-24): 10 x 10 cm, tebal 1,2 cm, sudut membulat.
// Permukaan atas memakai CanvasTexture berisi serat kayu + logo R·U·F digrafir.

export const TATAKAN = { sisi: 0.1, tebal: 0.012 };

let geoBadan = null;
let geoAtas = null;

export function buatTatakan() {
  const m = materialBersama();
  geoBadan ??= new RoundedBoxGeometry(TATAKAN.sisi, TATAKAN.tebal, TATAKAN.sisi, 2, 0.005);
  geoAtas ??= new THREE.PlaneGeometry(TATAKAN.sisi - 0.01, TATAKAN.sisi - 0.01).rotateX(-Math.PI / 2);

  const g = new THREE.Group();
  g.name = "tatakan";
  const badan = new THREE.Mesh(geoBadan, m.kayuWalnut);
  badan.position.y = TATAKAN.tebal / 2;
  badan.receiveShadow = true;
  badan.castShadow = true;
  const atas = new THREE.Mesh(geoAtas, m.tatakanAtas);
  atas.position.y = TATAKAN.tebal + 0.0003;
  atas.receiveShadow = true;
  g.add(badan, atas);
  return g;
}

// Tatakan bulat kayu terang (foto 2026-12-02/04, Purple Mood): Ø10 cm (diukur langsung), tebal 0,8 cm.
export const TATAKAN_BULAT = { r: 0.05, tebal: 0.008 };

let geoBulat = null;

export function buatTatakanBulat() {
  const m = materialBersama();
  geoBulat ??= new THREE.CylinderGeometry(TATAKAN_BULAT.r, TATAKAN_BULAT.r * 0.97, TATAKAN_BULAT.tebal, 48).translate(
    0,
    TATAKAN_BULAT.tebal / 2,
    0,
  );
  const badan = new THREE.Mesh(geoBulat, m.kayuTerang);
  badan.name = "tatakan";
  badan.receiveShadow = true;
  badan.castShadow = true;
  return badan;
}
