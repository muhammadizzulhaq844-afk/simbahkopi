/* =====================================================================
   Kopi Simbah — script.js
   Ganti placeholder pada objek CONFIG di bawah sebelum publish.
   ===================================================================== */

const CONFIG = {
  waNumber: "[NOMOR_WA]",    // contoh: "6281234567890" — kode negara, tanpa "+" atau spasi
  city: "[Kota/Kecamatan]",  // kota/kecamatan tujuan pada draft pesan ongkir
  qty: 1,                    // jumlah default yang ditulis di draft pesan
};

const BASE_WEIGHT = 200;     // harga di kartu berlaku untuk 200 gram

function weightLabel(grams) {
  return Number(grams) >= 1000 ? "1 kg" : `${grams} gr`;
}

const MESSAGES = {
  default: "Halo Kopi Simbah, saya mau tanya tentang produk dan pemesanan.",
  order(variant, grind, weight) {
    const details = [];
    if (grind) details.push(`gilingan: ${grind}`);
    if (weight) details.push(weightLabel(weight));
    const detailText = details.length ? ` (${details.join(", ")})` : "";
    return `Halo Kopi Simbah, saya mau pesan ${variant}${detailText} sejumlah ${CONFIG.qty}. Mohon info ongkir ke ${CONFIG.city} ya.`;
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

/* ---------- Katalog + kotak pesanan ---------- */
const productCards = Array.from(document.querySelectorAll(".product"));

const orderModal = document.getElementById("order-modal");
const orderImage = document.getElementById("order-image");
const orderTag = document.getElementById("order-tag");
const orderTitle = document.getElementById("order-title");
const orderPrice = document.getElementById("order-price");
const orderUnit = document.getElementById("order-unit");
const orderPriceRow = orderPrice ? orderPrice.closest(".order-price") : null;
const orderPriceHint = document.getElementById("order-price-hint");
const orderWeightBox = document.getElementById("order-weight");
const orderGrindBox = document.getElementById("order-grind");
const orderNote = document.getElementById("order-note");
const orderSubmit = document.getElementById("order-submit");
const orderWeightButtons = Array.from(document.querySelectorAll("[data-order-weight]"));
const orderGrindButtons = Array.from(document.querySelectorAll("[data-order-grind]"));

let activeCard = null;

function formatRupiah(amount) {
  return "Rp" + Math.round(amount).toLocaleString("id-ID");
}

function updateOrderSummary() {
  if (!activeCard) return;

  const variant = activeCard.dataset.variant;
  const grind = activeCard.dataset.grind || "";
  const withWeight = activeCard.hasAttribute("data-weight");
  const weight = activeCard.dataset.weight || "";

  /* Produk berbasis berat: harga & tombol pesan menunggu pembeli memilih berat */
  if (withWeight && !weight) {
    orderPriceRow.hidden = true;
    orderPriceHint.hidden = false;
    orderSubmit.removeAttribute("href");
    orderSubmit.classList.add("is-disabled");
    orderSubmit.setAttribute("aria-disabled", "true");
    return;
  }

  orderPriceRow.hidden = false;
  orderPriceHint.hidden = true;
  orderSubmit.classList.remove("is-disabled");
  orderSubmit.removeAttribute("aria-disabled");
  orderSubmit.href = waUrl(MESSAGES.order(variant, grind, withWeight ? weight : ""));

  if (!withWeight) return;

  const priceEl = activeCard.querySelector(".price");
  const basePrice = parseInt((priceEl ? priceEl.textContent : "").replace(/[^\d]/g, ""), 10);
  const grams = Number(weight);
  if (Number.isNaN(basePrice) || !grams) return;

  orderPrice.textContent = formatRupiah(basePrice * (grams / BASE_WEIGHT));
  orderUnit.textContent = `/ ${weightLabel(grams)}`;
}

function setOrderGrind(grind) {
  orderGrindButtons.forEach((btn) => {
    const active = btn.dataset.orderGrind === grind;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  if (!activeCard) return;
  activeCard.dataset.grind = grind;
  updateOrderSummary();
}

function setOrderWeight(grams) {
  orderWeightButtons.forEach((btn) => {
    const active = btn.dataset.orderWeight === grams;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  if (!activeCard) return;
  activeCard.dataset.weight = grams;
  updateOrderSummary();
}

function openOrder(card) {
  if (!card || !orderModal) return;
  activeCard = card;

  const img = card.querySelector(".product-media img");
  const tag = card.querySelector(".tag");
  const price = card.querySelector(".price");
  const unit = card.querySelector(".price-unit");

  orderImage.src = img ? img.getAttribute("src") : "";
  orderImage.alt = img ? img.getAttribute("alt") || "" : "";
  orderTag.textContent = tag ? tag.textContent.trim() : "";
  orderTag.hidden = !tag;
  orderTitle.textContent = card.dataset.variant;
  orderPrice.textContent = price ? price.textContent.trim() : "";
  orderUnit.textContent = unit ? unit.textContent.trim() : "";

  const withGrind = card.dataset.grind !== "";
  const withWeight = card.hasAttribute("data-weight");
  orderGrindBox.hidden = !withGrind;
  orderWeightBox.hidden = !withWeight;
  orderNote.hidden = withGrind;

  if (withWeight) {
    const savedWeight = card.dataset.weight || "";
    orderWeightButtons.forEach((btn) => {
      const active = savedWeight !== "" && btn.dataset.orderWeight === savedWeight;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  if (withGrind) setOrderGrind(card.dataset.grind || "Sedang");
  updateOrderSummary();

  orderModal.showModal();
  document.body.classList.add("modal-open");
}

function closeOrder() {
  if (orderModal && orderModal.open) orderModal.close();
}

if (orderModal) {
  document.querySelectorAll("[data-order-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const variant = btn.dataset.orderVariant;
      const card = variant
        ? productCards.find((item) => item.dataset.variant === variant)
        : btn.closest(".product");
      openOrder(card);
    });
  });

  orderWeightButtons.forEach((btn) => {
    btn.addEventListener("click", () => setOrderWeight(btn.dataset.orderWeight));
  });

  orderGrindButtons.forEach((btn) => {
    btn.addEventListener("click", () => setOrderGrind(btn.dataset.orderGrind));
  });

  orderSubmit.addEventListener("click", (event) => {
    if (orderSubmit.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      return;
    }
    closeOrder();
  });

  orderModal.querySelectorAll("[data-order-close]").forEach((btn) => {
    btn.addEventListener("click", closeOrder);
  });

  orderModal.addEventListener("click", (event) => {
    if (event.target === orderModal) closeOrder();
  });

  orderModal.addEventListener("close", () => {
    if (orderModal.open) return;
    document.body.classList.remove("modal-open");
    activeCard = null;
  });
}

/* ---------- Tautan WhatsApp lain (header, penutup, footer) ---------- */
document.querySelectorAll('a[data-wa="default"]').forEach((link) => {
  link.href = waUrl(MESSAGES.default);
});

/* Tampilkan nomor WA dari CONFIG di footer */
document.querySelectorAll("[data-wa-number]").forEach((el) => {
  el.textContent = CONFIG.waNumber;
});
