import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Model .glb hasil Blender (blender/buat-model.py), dimuat sekali saat layar pembuka.
// Model prosedural di food.js tetap jadi cadangan kalau file gagal dimuat (mis. jaringan putus).

const DAFTAR = {
  parmigiana: "models/parmigiana.glb",
  "mix-platter": "models/mix-platter.glb",
  "banana-fry": "models/banana-fry.glb",
};

const cache = new Map();

/** Muat semua model .glb. Tidak pernah melempar error: yang gagal dilewati (pakai prosedural). */
export async function muatModelGlb(manager) {
  const loader = new GLTFLoader(manager);
  await Promise.all(
    Object.entries(DAFTAR).map(async ([kunci, path]) => {
      try {
        const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}${path}`);
        cache.set(kunci, gltf.scene);
      } catch (e) {
        console.warn(`Model ${path} gagal dimuat, memakai model prosedural.`, e);
      }
    }),
  );
}

/** Salinan model (geometri, material, dan tekstur dipakai bersama), atau null bila tidak ada. */
export function ambilGlb(kunci) {
  return cache.get(kunci)?.clone() ?? null;
}
