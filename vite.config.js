import { defineConfig } from "vite";

// base "./" supaya hasil build bisa dipasang di subfolder (GitHub Pages) tanpa ubah path.
export default defineConfig({
  base: "./",
  server: { host: true, port: 5520 },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 900,
    // dua halaman: menu 3D (index) dan portofolio; Three.js jadi chunk bersama
    rollupOptions: { input: { index: "index.html", portofolio: "portofolio.html" } },
  },
});
