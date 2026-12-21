/* =====================================================================
   Kopi Simbah — script.js
   Ganti placeholder pada objek CONFIG di bawah sebelum publish.
   ===================================================================== */

const CONFIG = {
  waNumber: "[NOMOR_WA]",    // contoh: "6281234567890" — kode negara, tanpa "+" atau spasi
  city: "[Kota/Kecamatan]",  // kota/kecamatan tujuan pada draft pesan ongkir
  qty: 1,                    // jumlah default yang ditulis di draft pesan
};

const MESSAGES = {
  default: "Halo Kopi Simbah, saya mau tanya tentang produk dan pemesanan.",
  order(variant, grind) {
    const grindPart = grind ? ` (gilingan: ${grind})` : "";
    return `Halo Kopi Simbah, saya mau pesan ${variant}${grindPart} sejumlah ${CONFIG.qty}. Mohon info ongkir ke ${CONFIG.city} ya.`;
  },
};

function waUrl(message) {
  return `https://wa.me/${CONFIG.waNumber}?text=${encodeURIComponent(message)}`;
}

/* ---------- Header: keadaan saat halaman digulir ---------- */
const header = document.getElementById("site-header");

if (header) {
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

/* ---------- Menu mobile ---------- */
const navToggle = document.querySelector(".nav-toggle");
const primaryNav = document.getElementById("primary-nav");

if (header && navToggle && primaryNav) {
  const setOpen = (open) => {
    header.classList.toggle("nav-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
  };

  navToggle.addEventListener("click", () => {
    setOpen(!header.classList.contains("nav-open"));
  });

  primaryNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });

  const desktop = window.matchMedia("(min-width: 960px)");
  desktop.addEventListener("change", (event) => {
    if (event.matches) setOpen(false);
  });
}

/* ---------- Katalog: pemilih gilingan -> draft WhatsApp ---------- */
const productCards = Array.from(document.querySelectorAll(".product"));

function setCardGrind(card, grind) {
  card.dataset.grind = grind;

  card.querySelectorAll(".product-grind .chip").forEach((chip) => {
    const active = chip.dataset.grind === grind;
    chip.classList.toggle("is-active", active);
    chip.setAttribute("aria-pressed", String(active));
  });

  const link = card.querySelector(".product-wa");
  if (link) link.href = waUrl(MESSAGES.order(card.dataset.variant, grind));
}

productCards.forEach((card) => {
  const activeChip = card.querySelector(".product-grind .chip.is-active");
  const initialGrind = card.dataset.grind || (activeChip ? activeChip.dataset.grind : "");
  setCardGrind(card, initialGrind);

  card.querySelectorAll(".product-grind .chip").forEach((chip) => {
    chip.addEventListener("click", () => setCardGrind(card, chip.dataset.grind));
  });
});

/* Chip global: mengubah gilingan semua varian sekaligus (override per item tetap bisa) */
const globalChips = Array.from(document.querySelectorAll("[data-global-grind]"));

globalChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const grind = chip.dataset.globalGrind;

    globalChips.forEach((other) => {
      const active = other === chip;
      other.classList.toggle("is-active", active);
      other.setAttribute("aria-pressed", String(active));
    });

    productCards.forEach((card) => {
      if (card.querySelector(".product-grind")) setCardGrind(card, grind);
    });
  });
});

/* ---------- Tautan WhatsApp lain (header, hero, penutup, footer) ---------- */
document.querySelectorAll('a[data-wa="product"]').forEach((link) => {
  if (link.closest(".product")) return; // sudah diisi oleh logika katalog
  link.href = waUrl(MESSAGES.order(link.dataset.variant, link.dataset.grind || ""));
});

document.querySelectorAll('a[data-wa="default"]').forEach((link) => {
  link.href = waUrl(MESSAGES.default);
});

/* Tampilkan nomor WA dari CONFIG di footer */
document.querySelectorAll("[data-wa-number]").forEach((el) => {
  el.textContent = CONFIG.waNumber;
});
