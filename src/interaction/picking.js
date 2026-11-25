import * as THREE from "three";

// Raycasting ketuk/klik pada menu. Membedakan "ketuk" dari "geser untuk memutar kamera":
// dianggap ketuk bila jari bergerak < 10 px dan dilepas < 450 ms.

export function pasangPicking({ canvas, camera, ambilProxy, saatKetuk, saatKetukKosong, saatHover }) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let awal = null;

  function kenaMenu(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(ambilProxy(), false)[0];
    return hit ? hit.object.userData.menu : null;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary) return;
    awal = { x: e.clientX, y: e.clientY, t: performance.now() };
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!e.isPrimary || !awal) return;
    const geser = Math.hypot(e.clientX - awal.x, e.clientY - awal.y);
    const lama = performance.now() - awal.t;
    awal = null;
    if (geser > 10 || lama > 450) return;
    const menu = kenaMenu(e);
    if (menu) saatKetuk(menu);
    else saatKetukKosong?.();
  });

  canvas.addEventListener("pointercancel", () => (awal = null));

  // Kursor tangan di desktop saat melewati menu
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons) return;
    const menu = kenaMenu(e);
    canvas.style.cursor = menu ? "pointer" : "grab";
    saatHover?.(menu);
  });
}
