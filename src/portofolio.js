import "@fontsource/jost/latin-400.css";
import "@fontsource/jost/latin-500.css";
import "@fontsource/big-shoulders-display/latin-800";
import "./portofolio.css";

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import data from "./data/menu.json";
import { buatModelMenu } from "./models/index.js";
import { logoSvg } from "./ui/logo.js";

// Halaman portofolio: entri Vite terpisah, jadi bundel halaman menu tidak ikut membesar.
// Pratinjau 3D kecil memakai pabrik model yang sama dengan aplikasi (buatModelMenu).

document.querySelector("[data-logo]").innerHTML = logoSvg({ kelas: "logo" });

const kanvas = document.getElementById("pratinjau");
const diam = matchMedia("(prefers-reduced-motion: reduce)").matches;

try {
  const renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#efe6d6"); // krem: latar kaca transmission harus opak
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight("#fff6ea", "#bfa684", 1.1));
  const utama = new THREE.DirectionalLight("#ffe4c2", 2.4);
  utama.position.set(0.8, 1.8, 1.1);
  scene.add(utama);

  const menu = buatModelMenu(data.menu.find((m) => m.id === "ichigo-matcha"));
  scene.add(menu);
  const { tinggi, putar } = menu.userData;
  putar.rotation.y = -0.5;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 10);
  camera.position.set(0, tinggi * 1.15, tinggi * 3.4);
  camera.lookAt(0, tinggi * 0.45, 0);

  const gambar = () => renderer.render(scene, camera);
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = kanvas;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    gambar();
  }).observe(kanvas);

  // Render hanya saat kanvas terlihat; reduced-motion: satu frame diam saja.
  const timer = new THREE.Timer();
  const putarTiapFrame = () => {
    timer.update();
    putar.rotation.y += timer.getDelta() * 0.5;
    gambar();
  };
  new IntersectionObserver(([e]) => {
    if (diam) return e.isIntersecting && gambar();
    timer.reset();
    renderer.setAnimationLoop(e.isIntersecting ? putarTiapFrame : null);
  }).observe(kanvas);
} catch (err) {
  // tanpa WebGL: pratinjau disembunyikan, sisa halaman tetap terbaca
  console.warn(err);
  kanvas.closest("figure").classList.add("tanpa-webgl");
}
