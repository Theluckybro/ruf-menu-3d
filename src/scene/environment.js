import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { MEJA_Y } from "./setup.js";
import { buatTeksturLantai, buatTeksturDinding, buatTeksturKartuMeja } from "./textures.js";

// Ruang cafe RUF: meja kayu pinus bersudut bulat (foto 21), kaki besi abu (foto 26),
// lantai keramik krem (foto 18), dinding putih berlis biru (foto 13/19), lampu dinding bulat.

export const MEJA = { panjang: 1.5, lebar: 0.85, tebal: 0.035, radius: 0.2 };

export function buatRuang(setup, teksturMeja) {
  const { scene, renderer } = setup;
  const ruang = new THREE.Group();
  ruang.name = "ruang";

  /* --- Meja: Shape persegi panjang bersudut bulat, di-extrude --- */
  const { panjang: P, lebar: L, tebal: T, radius: R } = MEJA;
  const s = new THREE.Shape();
  s.moveTo(-P / 2 + R, -L / 2);
  s.lineTo(P / 2 - R, -L / 2);
  s.quadraticCurveTo(P / 2, -L / 2, P / 2, -L / 2 + R);
  s.lineTo(P / 2, L / 2 - R);
  s.quadraticCurveTo(P / 2, L / 2, P / 2 - R, L / 2);
  s.lineTo(-P / 2 + R, L / 2);
  s.quadraticCurveTo(-P / 2, L / 2, -P / 2, L / 2 - R);
  s.lineTo(-P / 2, -L / 2 + R);
  s.quadraticCurveTo(-P / 2, -L / 2, -P / 2 + R, -L / 2);
  const geoMeja = new THREE.ExtrudeGeometry(s, {
    depth: T - 0.006,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.004,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geoMeja.rotateX(-Math.PI / 2); // tutup atas menghadap +Y

  // UV tutup ExtrudeGeometry = koordinat Shape dalam meter -> petakan ke 0..1 lewat repeat/offset.
  teksturMeja.repeat.set(1 / P, 1 / L);
  teksturMeja.offset.set(0.5, 0.5);
  const matAtas = new THREE.MeshStandardMaterial({ map: teksturMeja, roughness: 0.48, metalness: 0 });
  const matTepi = new THREE.MeshStandardMaterial({ color: "#c08c55", roughness: 0.6 });
  const meja = new THREE.Mesh(geoMeja, [matAtas, matTepi]);
  meja.position.y = MEJA_Y - T + 0.003;
  meja.receiveShadow = true; // bayangan meja ke lantai berada di luar kamera bayangan: tidak perlu cast
  meja.name = "meja";
  ruang.add(meja);

  // Kaki besi abu (4 batang)
  const matBesi = new THREE.MeshStandardMaterial({ color: "#8d9196", roughness: 0.45, metalness: 0.6 });
  const geoKaki = new THREE.BoxGeometry(0.035, MEJA_Y - T, 0.035);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const k = new THREE.Mesh(geoKaki, matBesi);
    k.position.set(x * (P / 2 - 0.12), (MEJA_Y - T) / 2, z * (L / 2 - 0.1));
    ruang.add(k);
  }

  /* --- Lantai keramik 60 x 60 cm --- */
  const texLantai = buatTeksturLantai();
  const luasLantai = 12;
  texLantai.repeat.set(luasLantai / 0.6, luasLantai / 0.6);
  texLantai.anisotropy = renderer.capabilities.getMaxAnisotropy() >= 4 ? 4 : 1;
  const lantai = new THREE.Mesh(
    new THREE.PlaneGeometry(luasLantai, luasLantai).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: texLantai, roughness: 0.25, metalness: 0 }),
  );
  lantai.receiveShadow = true;
  lantai.name = "lantai";
  ruang.add(lantai);

  /* --- Dinding belakang & samping: putih dengan lis biru di bawah --- */
  const texDinding = buatTeksturDinding();
  const tinggiDinding = 3;
  const matDinding = new THREE.MeshStandardMaterial({ map: texDinding, roughness: 0.9 });
  const dBelakang = new THREE.Mesh(new THREE.PlaneGeometry(8, tinggiDinding), matDinding);
  dBelakang.position.set(0, tinggiDinding / 2, -1.9);
  const dKiri = new THREE.Mesh(new THREE.PlaneGeometry(8, tinggiDinding), matDinding);
  dKiri.position.set(-2.4, tinggiDinding / 2, 0);
  dKiri.rotation.y = Math.PI / 2;
  // lis biru setinggi bangku (0,9 m): atur repeat vertikal supaya pita biru = 30% bawah
  texDinding.repeat.set(8, 1);
  dBelakang.receiveShadow = dKiri.receiveShadow = true;
  ruang.add(dBelakang, dKiri);

  /* --- Lampu dinding bulat (foto 13) --- */
  const lampu = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: "#fff3df", emissive: "#ffd9a0", emissiveIntensity: 1.6 }),
  );
  lampu.position.set(-0.45, 1.55, -1.89);
  ruang.add(lampu);

  /* --- Kartu menu meja (seperti "Scan for MENU", foto 28) --- */
  const kartu = new THREE.Group();
  const geoKartu = new RoundedBoxGeometry(0.1, 0.15, 0.004, 2, 0.0015);
  const matKartu = [
    new THREE.MeshStandardMaterial({ color: "#efe6d6", roughness: 0.8 }),
  ];
  const muka = new THREE.Mesh(
    new THREE.PlaneGeometry(0.096, 0.144),
    new THREE.MeshStandardMaterial({ map: buatTeksturKartuMeja(), roughness: 0.75 }),
  );
  muka.position.z = 0.0021;
  const papan = new THREE.Mesh(geoKartu, matKartu[0]);
  const akrilik = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.012, 0.05),
    // transparan biasa, BUKAN transmission: kalau ada satu saja material transmission di layar,
    // renderer menggambar ulang semua objek opak ke buffer refraksi (draw call ~1,5x)
    new THREE.MeshStandardMaterial({ color: "#e8f0f2", roughness: 0.1, transparent: true, opacity: 0.35 }),
  );
  akrilik.position.y = -0.075 + 0.006;
  papan.add(muka);
  papan.rotation.x = -0.12;
  kartu.add(papan, akrilik);
  kartu.position.set(-0.52, MEJA_Y + 0.075, -0.25);
  kartu.rotation.y = 0.45;
  kartu.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  ruang.add(kartu);

  // ruang tidak pernah bergerak: matriks dihitung sekali, tidak tiap frame
  ruang.updateMatrixWorld(true);
  ruang.traverse((o) => (o.matrixAutoUpdate = false));
  scene.add(ruang);

  /* --- Cahaya --- */
  // 1) Hemisphere: cahaya ruangan dari plafon putih + pantulan lantai krem (isi bayangan)
  const hemi = new THREE.HemisphereLight("#fff6ea", "#bfa684", 1.1);
  // 2) Directional: cahaya utama hangat dari jendela depan (foto 09), satu-satunya yang membuat bayangan
  const utama = new THREE.DirectionalLight("#ffe4c2", 2.4);
  utama.position.set(0.8, MEJA_Y + 1.8, 1.1);
  utama.target.position.set(0, MEJA_Y, 0);
  utama.castShadow = true;
  utama.shadow.mapSize.set(1024, 1024);
  const sc = utama.shadow.camera;
  sc.left = -0.75;
  sc.right = 0.75;
  sc.top = 0.6;
  sc.bottom = -0.6;
  sc.near = 0.5;
  sc.far = 4;
  sc.updateProjectionMatrix();
  utama.shadow.radius = 4; // pinggir bayangan lembut
  utama.shadow.bias = -0.0004;
  utama.shadow.normalBias = 0.012;
  utama.shadow.intensity = 0.8;
  // 3) Point: lampu dinding bulat yang hangat, memberi kilau di sisi kiri kaca/keramik
  const bohlam = new THREE.PointLight("#ffc68a", 3.2, 4, 2);
  bohlam.position.set(-0.45, 1.5, -1.7);

  scene.add(hemi, utama, utama.target, bohlam);

  // 4) Image-based lighting dari RoomEnvironment: memberi pantulan pada kaca & keramik
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.42;
  room.dispose();
  pmrem.dispose();

  renderer.shadowMap.needsUpdate = true;
  return { ruang, meja, lampu, cahaya: { hemi, utama, bohlam } };
}
