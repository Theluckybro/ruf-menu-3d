import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { materialBersama, materialWarna } from "../scene/materials.js";
import { aturBayangan } from "./util.js";
import { buatCroissant, buatSpaghetti, buatNasiGoreng, buatToast } from "./food.js";

// Piring keramik putih bertepi lebar (foto 26-27), Ø24 cm, cekung dangkal.
// Croissant disajikan di nampan kayu kecil berlapis kertas roti, seperti di etalase (foto 17).

const SEG = 48;
let geoPiring = null;
let geoNampan = null;
let geoKertas = null;

export const PIRING = { r: 0.12, yIsi: 0.007 };

function profilPiring() {
  return [
    [0, 0.003], [0.062, 0.003], [0.066, 0], [0.071, 0], [0.074, 0.003],
    [0.112, 0.017], [0.12, 0.02], [0.121, 0.0215], [0.119, 0.0225],
    [0.088, 0.0145], [0.072, 0.0085], [0.06, 0.007], [0, 0.007],
  ].map(([x, y]) => new THREE.Vector2(x, y));
}

const ISI = {
  croissant: buatCroissant,
  spaghetti: buatSpaghetti,
  "nasi-goreng": buatNasiGoreng,
  toast: buatToast,
};

export function buatPiring(spec) {
  const m = materialBersama();
  const g = new THREE.Group();
  g.name = "piring";
  let yIsi;
  if (spec.nampan) {
    geoNampan ??= new RoundedBoxGeometry(0.19, 0.014, 0.13, 2, 0.005);
    geoKertas ??= new THREE.PlaneGeometry(0.15, 0.11).rotateX(-Math.PI / 2);
    const nampan = new THREE.Mesh(geoNampan, m.kayuNampan);
    nampan.position.y = 0.007;
    const kertas = new THREE.Mesh(geoKertas, materialWarna("#f4efe4", { roughness: 0.9 }));
    kertas.position.y = 0.0142;
    kertas.rotation.y = 0.12;
    g.add(nampan, kertas);
    yIsi = 0.0145;
    g.userData.jejak = 0.11;
  } else {
    geoPiring ??= new THREE.LatheGeometry(profilPiring(), SEG);
    g.add(new THREE.Mesh(geoPiring, m.keramikPutih));
    yIsi = PIRING.yIsi;
    g.userData.jejak = PIRING.r + 0.005;
  }
  const isi = ISI[spec.isi]?.();
  if (isi) {
    isi.position.y = yIsi;
    g.add(isi);
  }
  aturBayangan(g, true, true);
  g.userData.tinggi = yIsi + (isi?.userData.tinggi ?? 0.03);
  return g;
}
