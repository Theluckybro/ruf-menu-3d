import { logoSvg } from "./logo.js";

// Antarmuka HTML di atas kanvas: layar pembuka, tab kategori, daftar menu, kartu info.
// Semua teks berbahasa Indonesia; harga diformat "Rp33.000".

const fmt = new Intl.NumberFormat("id-ID");
export const rupiah = (n) => `Rp${fmt.format(n)}`;

const $ = (id) => document.getElementById(id);

export function pasangLogo() {
  document.querySelector("[data-logo]").innerHTML = logoSvg({ kelas: "logo-kecil" });
  document.querySelector("[data-logo-besar]").innerHTML = logoSvg({ kelas: "logo-besar" });
  document.querySelector("[data-logo-kaki]").innerHTML = logoSvg({ kelas: "logo-kaki" });
  aturStatusBuka();
  pasangTombolInfo();
}

/* ---------- Layar pembuka ---------- */
export function tutupPembuka() {
  const el = $("pembuka");
  el.classList.add("selesai");
  el.addEventListener("transitionend", () => el.remove(), { once: true });
}

export function pembukaGagal(pesan) {
  const status = $("pembuka-status");
  status.innerHTML = "";
  const p = document.createElement("span");
  p.textContent = pesan;
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = "Muat ulang";
  b.addEventListener("click", () => location.reload());
  status.append(p, document.createElement("br"), b);
  status.style.opacity = 1;
}

/* ---------- Petunjuk gestur (sekali) ---------- */
export function tampilkanPetunjuk() {
  const el = $("petunjuk");
  el.hidden = false;
  let sudah = false;
  const sembunyi = () => {
    if (sudah) return;
    sudah = true;
    el.classList.add("pudar");
    setTimeout(() => (el.hidden = true), 600);
  };
  setTimeout(sembunyi, 7000);
  document.getElementById("scene").addEventListener("pointerdown", sembunyi, { once: true });
}

/* ---------- Tombol suasana siang/malam ---------- */
export function pasangTombolSuasana(suasana) {
  const b = $("tombol-suasana");
  const tulis = (mode) => {
    const malam = mode === "malam";
    b.setAttribute("aria-pressed", String(malam));
    b.title = malam ? "Ganti ke suasana siang" : "Ganti ke suasana malam";
  };
  tulis(suasana.mode);
  suasana.saatGanti(tulis);
  b.addEventListener("click", () => suasana.ganti());
}

/* ---------- Tab kategori ---------- */
export function buatTab(kategori, saatPilih) {
  const wadah = $("tab");
  const tombol = kategori.map((k, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.role = "tab";
    b.id = `tab-${k.id}`;
    b.textContent = k.label;
    b.setAttribute("aria-controls", "panel-menu");
    b.addEventListener("click", () => saatPilih(i));
    wadah.append(b);
    return b;
  });
  // panah kiri/kanan berpindah tab (pola ARIA tablist)
  wadah.addEventListener("keydown", (e) => {
    const i = tombol.indexOf(document.activeElement);
    if (i < 0) return;
    const j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (j === null) return;
    e.preventDefault();
    const k = (j + tombol.length) % tombol.length;
    tombol[k].focus();
    saatPilih(k);
  });
  return {
    aktifkan(i) {
      tombol.forEach((b, j) => {
        b.setAttribute("aria-selected", String(i === j));
        b.tabIndex = i === j ? 0 : -1;
      });
      tombol[i].scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      document.getElementById("panel-menu").setAttribute("aria-labelledby", tombol[i].id);
    },
  };
}

/* ---------- Daftar menu (chip) ---------- */
export function isiDaftar(items, saatPilih) {
  const ul = $("daftar");
  ul.innerHTML = "";
  ul.scrollLeft = 0;
  return items.map((item, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<span class="nama" translate="no"></span>${item.rekomendasi ? '<span class="bintang" aria-hidden="true">★</span><span class="sr-only">, rekomendasi</span>' : ""}<span class="harga"></span>`;
    b.querySelector(".nama").textContent = item.nama;
    b.querySelector(".harga").textContent = item.harga ? rupiah(item.harga) : "";
    b.addEventListener("click", () => saatPilih(i, b));
    li.append(b);
    ul.append(li);
    return b;
  });
}

export function tampilkanBawah(tampil) {
  document.querySelector(".bawah").classList.toggle("tersembunyi", !tampil);
}

export function tinggiBawah() {
  return document.querySelector(".bawah").getBoundingClientRect().height;
}

/* ---------- Kartu info ---------- */
const LABEL_SUHU = { ice: "Es", hot: "Panas" };

export function buatKartu({ extra, saatTutup, saatUbah, saatBongkar, saatSajikan }) {
  const el = $("kartu");
  const tutup = $("kartu-tutup");
  const tombolBongkar = $("aksi-bongkar");
  const tombolSajikan = $("aksi-sajikan");
  let itemAktif = null;
  let opsi = null;
  let pemicu = null;

  tutup.addEventListener("click", () => saatTutup());
  tombolBongkar.addEventListener("click", () => {
    const ya = tombolBongkar.getAttribute("aria-pressed") !== "true";
    saatBongkar?.(ya);
  });
  tombolSajikan.addEventListener("click", () => saatSajikan?.());
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape") saatTutup();
  });

  function hargaTotal() {
    if (!itemAktif.harga) return null;
    return itemAktif.harga + (opsi.oat ? extra.oat.harga : 0);
  }

  function tulisHarga() {
    const total = hargaTotal();
    $("kartu-harga").textContent = total ? rupiah(total) : "Tanya kasir";
    const catatan = [];
    if (itemAktif.hargaBesar) catatan.push(`Ukuran besar ${rupiah(itemAktif.hargaBesar)}.`);
    if (!itemAktif.hargaPasti) catatan.push("Harga masih perlu dicek ke kasir.");
    catatan.push("Belum termasuk pajak.");
    $("kartu-catatan").textContent = catatan.join(" ");
  }

  function isiPilihan() {
    const wadah = $("kartu-pilihan");
    wadah.innerHTML = "";
    const p = itemAktif.pilihan;
    const m = itemAktif.model;
    const sedangEs = opsi.suhu === "ice" || (m?.es && opsi.suhu !== "hot");

    if (p?.suhu?.length > 1) {
      const fs = document.createElement("fieldset");
      fs.className = "segmen";
      fs.innerHTML = "<legend>Penyajian</legend>";
      for (const s of p.suhu) {
        const label = document.createElement("label");
        label.innerHTML = `<input type="radio" name="suhu" value="${s}"><span>${LABEL_SUHU[s]}</span>`;
        const input = label.querySelector("input");
        input.checked = opsi.suhu === s;
        input.addEventListener("change", () => {
          opsi = { ...opsi, suhu: s }; // pilihan es tetap disimpan; minuman panas memang tanpa es (glass.js)
          isiPilihan(); // perbarui tampilan pilihan es saat Es <-> Panas diganti
          saatUbah(opsi);
        });
        fs.append(label);
      }
      wadah.append(fs);
    } else if (p?.suhu?.length === 1) {
      const info = document.createElement("p");
      info.className = "teks-kecil";
      info.style.margin = "0";
      info.textContent = p.suhu[0] === "ice" ? "Disajikan dingin dengan es." : "Disajikan panas.";
      wadah.append(info);
    }

    // Pilihan jumlah es untuk minuman dingin yang memakai es (bukan es krim/gelas beku tetap seperti Dirty Latte)
    if (m?.es && !m?.gelasBeku && sedangEs) {
      const fsEs = document.createElement("fieldset");
      fsEs.className = "segmen";
      fsEs.innerHTML = "<legend>Es batu</legend>";
      for (const [val, teks] of [[true, "Normal"], [false, "No ice"]]) {
        const label = document.createElement("label");
        label.innerHTML = `<input type="radio" name="es" value="${val}"><span>${teks}</span>`;
        const input = label.querySelector("input");
        input.checked = (opsi.es ?? true) === val;
        input.addEventListener("change", () => {
          opsi = { ...opsi, es: val };
          saatUbah(opsi);
        });
        fsEs.append(label);
      }
      wadah.append(fsEs);
    }

    if (p?.oat) {
      const label = document.createElement("label");
      label.className = "saklar";
      label.innerHTML = `<input type="checkbox" role="switch"><span>Ganti dengan oat milk <span class="teks-kecil">+${rupiah(extra.oat.harga)}</span></span>`;
      const input = label.querySelector("input");
      input.checked = opsi.oat;
      input.addEventListener("change", () => {
        opsi = { ...opsi, oat: input.checked };
        tulisHarga();
        saatUbah(opsi);
      });
      wadah.append(label);
    }
  }

  return {
    /** tanpa3d: menu dibuka dari daftar lengkap dan belum punya model (kartu saja, tanpa kamera). */
    buka(item, opsiAwal, elPemicu, { tanpa3d = false } = {}) {
      itemAktif = item;
      el.classList.toggle("kartu--tanpa3d", tanpa3d);
      $("kartu-tanpa3d").hidden = !tanpa3d;
      opsi = { ...opsiAwal };
      pemicu = elPemicu ?? null;
      $("kartu-nama").textContent = item.nama;
      $("kartu-rekom").hidden = !item.rekomendasi;
      $("kartu-komposisi").textContent = item.komposisiId || item.komposisi || "";
      isiPilihan();
      tulisHarga();
      el.hidden = false;
      requestAnimationFrame(() => el.classList.add("terbuka"));
      // fokus ke tombol tutup hanya bila dibuka lewat keyboard/daftar, supaya HP tidak memunculkan cincin fokus
      if (pemicu) tutup.focus({ preventScroll: true });
    },
    /**
     * Tombol aksi: bongkar = null (sembunyikan) | false | true (sedang terbongkar);
     * sajikan = tampilkan tombol "Sajikan ulang"; lapisan = teks pembaca layar.
     */
    aturAksi({ bongkar = null, sajikan = false, lapisan = "" } = {}) {
      tombolBongkar.hidden = bongkar === null;
      tombolBongkar.setAttribute("aria-pressed", String(!!bongkar));
      tombolBongkar.querySelector("span").textContent = bongkar ? "Tutup lapisan" : "Lihat lapisan";
      tombolSajikan.hidden = !sajikan;
      $("kartu-lapisan").textContent = lapisan ? `Lapisan dari bawah ke atas: ${lapisan}.` : "";
    },
    tutup() {
      el.classList.remove("terbuka");
      const selesai = () => {
        if (!el.classList.contains("terbuka")) el.hidden = true;
      };
      el.addEventListener("transitionend", selesai, { once: true });
      setTimeout(selesai, 500);
      pemicu?.focus({ preventScroll: true });
      itemAktif = null;
    },
    get terbuka() {
      return itemAktif !== null;
    },
    tinggi() {
      return el.getBoundingClientRect().height;
    },
  };
}

/* ---------- Daftar semua menu ---------- */
// Semua menu dari menu cetak (70 item), dikelompokkan per bagian seperti di menu cetak RUF.
// Menu yang punya model 3D diberi tanda "3D"; yang belum tetap bisa dibuka untuk harga & komposisi.
const LABEL_BAGIAN = {
  SGNTR: "Signature",
  Coffee: "Coffee",
  Matcha: "Matcha",
  Chocolate: "Chocolate",
  RFRSHMNT: "Refreshment",
  "Today Special": "Today Special · teh panas",
  WSTRN: "Western",
  Asians: "Asian",
  "Rice Bowl": "Rice Bowl",
  Snacks: "Snacks",
  Toast: "Toast",
  Dessert: "Dessert",
  Pastry: "Pastry",
};

const normal = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function buatDaftarSemua({ menu, kategori, saatPilih, saatTutup }) {
  const el = $("semua");
  const isi = $("semua-isi");
  const cari = $("semua-cari");
  const ket = $("semua-ket");
  let pemicu = null;
  let terbuka = false;

  // kelompokkan sesuai urutan kemunculan di menu cetak
  const grup = new Map();
  for (const item of menu) {
    if (!grup.has(item.bagian)) grup.set(item.bagian, []);
    grup.get(item.bagian).push(item);
  }

  const baris = [];
  for (const [bagian, items] of grup) {
    const sec = document.createElement("section");
    sec.className = "semua__grup";
    const h = document.createElement("h3");
    h.textContent = LABEL_BAGIAN[bagian] ?? bagian;
    const ul = document.createElement("ul");
    sec.append(h, ul);
    for (const item of items) {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "semua__menu";
      b.innerHTML =
        `<span class="semua__baris1"><span class="nama" translate="no"></span>` +
        (item.rekomendasi ? '<span class="bintang" aria-hidden="true">★</span><span class="sr-only">, rekomendasi</span>' : "") +
        (item.model ? '<span class="lencana3d">3D</span><span class="sr-only">, ada tampilan 3D</span>' : "") +
        `<span class="harga"></span></span><span class="semua__komposisi"></span>`;
      b.querySelector(".nama").textContent = item.nama;
      b.querySelector(".harga").textContent = item.harga ? rupiah(item.harga) + (item.hargaPasti ? "" : "?") : "–";
      const komposisi = item.komposisiId || item.komposisi;
      const k = b.querySelector(".semua__komposisi");
      if (komposisi) k.textContent = komposisi;
      else k.remove();
      b.addEventListener("click", () => saatPilih(item, b));
      li.append(b);
      ul.append(li);
      baris.push({ li, item, teks: normal(`${item.nama} ${item.komposisi} ${item.komposisiId ?? ""}`) });
    }
    isi.append(sec);
  }
  isi.append($("kaki")); // footer info cafe selalu di akhir daftar

  // Filter cepat: "Semua" mengosongkan filter; "Bisa dilihat 3D" dan satu kategori bisa digabung.
  const filter = { hanya3d: false, kategori: null };
  const chipFilter = [
    ["Semua", () => !filter.hanya3d && !filter.kategori, () => Object.assign(filter, { hanya3d: false, kategori: null })],
    ["Bisa dilihat 3D", () => filter.hanya3d, () => (filter.hanya3d = !filter.hanya3d)],
    ...kategori.map((k) => [k.label, () => filter.kategori === k.id, () => (filter.kategori = filter.kategori === k.id ? null : k.id)]),
  ].map(([label, aktif, ubah]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", () => {
      ubah();
      saring();
    });
    $("semua-filter").append(b);
    return { b, aktif };
  });

  function saring() {
    const teksCari = cari.value.trim();
    const q = normal(teksCari);
    const adaFilter = filter.hanya3d || filter.kategori;
    let n = 0;
    for (const r of baris) {
      const cocok = (!q || r.teks.includes(q)) && (!filter.hanya3d || r.item.model) && (!filter.kategori || r.item.kategori === filter.kategori);
      r.li.hidden = !cocok;
      if (cocok) n++;
    }
    for (const sec of isi.querySelectorAll(".semua__grup")) sec.hidden = ![...sec.querySelectorAll("li")].some((li) => !li.hidden);
    for (const { b, aktif } of chipFilter) b.setAttribute("aria-pressed", String(aktif()));
    const dengan = q ? ` dengan "${teksCari}"` : "";
    if (!q && !adaFilter) {
      ket.textContent = `${menu.length} menu, ${menu.filter((m) => m.model).length} di antaranya bisa dilihat 3D. Harga belum termasuk pajak.`;
    } else if (n) {
      ket.textContent = `${n} menu cocok${dengan}.`;
    } else {
      ket.textContent = `Tidak ada menu yang cocok${dengan}${adaFilter ? " pada filter ini. Coba pilih \u201cSemua\u201d" : ". Coba kata lain, mis. kopi atau coklat"}.`;
    }
  }
  cari.addEventListener("input", saring);
  saring();

  $("semua-tutup").addEventListener("click", () => saatTutup());
  el.addEventListener("keydown", (e) => {
    // Escape menutup daftar, kecuali sedang menutup kartu di atasnya (kartu menangani sendiri)
    if (e.key === "Escape" && !$("kartu").contains(e.target)) saatTutup();
  });

  return {
    buka(elPemicu) {
      pemicu = elPemicu ?? null;
      terbuka = true;
      el.hidden = false;
      requestAnimationFrame(() => el.classList.add("terbuka"));
      $("semua-judul").setAttribute("tabindex", "-1");
      $("semua-judul").focus({ preventScroll: true });
    },
    tutup({ kembalikanFokus = true } = {}) {
      terbuka = false;
      el.classList.remove("terbuka");
      const selesai = () => {
        if (!terbuka) el.hidden = true;
      };
      el.addEventListener("transitionend", selesai, { once: true });
      setTimeout(selesai, 500);
      if (kembalikanFokus) pemicu?.focus({ preventScroll: true });
    },
    get terbuka() {
      return terbuka;
    },
  };
}

/* ---------- Status buka (jam Surabaya, WIB) ---------- */
const JAM_BUKA = 8, JAM_TUTUP = 21;
function aturStatusBuka(el = document.querySelector("[data-status-buka]")) {
  if (!el) return;
  const jam = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()));
  const buka = jam >= JAM_BUKA && jam < JAM_TUTUP;
  el.textContent = buka ? "Buka sekarang · sampai 21.00" : "Tutup · buka lagi 08.00";
  el.classList.toggle("tutup", !buka);
}

/* ---------- Tombol info (header): kartu info cafe yang sama dengan footer daftar ---------- */
function pasangTombolInfo() {
  const dlg = document.getElementById("info");
  const tombol = document.getElementById("tombol-info");
  tombol.addEventListener("click", () => {
    dlg.querySelector(".kaki")?.remove();
    const kartu = document.getElementById("kaki").cloneNode(true);
    kartu.removeAttribute("id");
    aturStatusBuka(kartu.querySelector("[data-status-buka]")); // jam dihitung ulang saat dibuka
    dlg.append(kartu);
    dlg.showModal();
  });
  document.getElementById("info-tutup").addEventListener("click", () => dlg.close());
  // ketuk di luar kartu (backdrop) menutup
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => tombol.focus());
}
