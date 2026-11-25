// Logo R·U·F digambar ulang secara geometris (garis + titik bulat), meniru huruf timbul
// di fasad dan dinding cafe (foto 03, 04). Satu sumber path dipakai untuk:
//  - SVG di layar pembuka dan header (HTML)
//  - CanvasTexture di tatakan gelas dan kartu meja (scene/textures.js)

export const LOGO_VIEWBOX = { w: 265, h: 100 };
export const LOGO_STROKE_WIDTH = 11;

// Garis huruf (di-stroke)
export const LOGO_STROKE = [
  // R: batang, mangkuk, kaki melengkung turun
  "M20 92 V8 H44 A21 21 0 0 1 44 50 H20 M44 50 Q64 50 64 72 V92",
  // U
  "M112 8 V64 A25 25 0 0 0 162 64 V8",
  // F
  "M206 92 V8 H248 M206 48 H240",
].join(" ");

// Titik di antara huruf (di-fill)
export const LOGO_DOTS = [
  { x: 89, y: 50, r: 7 },
  { x: 185, y: 50, r: 7 },
];

/** String SVG untuk disisipkan ke HTML. `kelas` untuk styling/animasi. */
export function logoSvg({ warna = "currentColor", kelas = "", label = "RUF Coffee & Eatery" } = {}) {
  const dots = LOGO_DOTS.map((d) => `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="${warna}"/>`).join("");
  return `<svg class="${kelas}" viewBox="0 0 ${LOGO_VIEWBOX.w} ${LOGO_VIEWBOX.h}" role="img" aria-label="${label}">
    <path d="${LOGO_STROKE}" fill="none" stroke="${warna}" stroke-width="${LOGO_STROKE_WIDTH}" stroke-linejoin="miter" pathLength="1"/>
    ${dots}
  </svg>`;
}

/** Gambar logo ke canvas 2D dengan lebar `lebar` px, kiri-atas di (x, y). */
export function gambarLogo(ctx, x, y, lebar, warna) {
  const s = lebar / LOGO_VIEWBOX.w;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = warna;
  ctx.fillStyle = warna;
  ctx.lineWidth = LOGO_STROKE_WIDTH;
  ctx.lineJoin = "miter";
  ctx.stroke(new Path2D(LOGO_STROKE));
  for (const d of LOGO_DOTS) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
