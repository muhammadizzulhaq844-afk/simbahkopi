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
const orderPay = document.getElementById("order-pay");
const orderPayButton = document.getElementById("order-pay-button");
const orderPayText = document.getElementById("order-pay-text");
const orderStatus = document.getElementById("order-status");

let activeCard = null;

function formatRupiah(amount) {
  return "Rp" + Math.round(amount).toLocaleString("id-ID");
}

function setOrderActionsDisabled(disabled) {
  [orderSubmit, orderPayButton].forEach((btn) => {
    if (!btn) return;
    btn.classList.toggle("is-disabled", disabled);
    if (disabled) btn.setAttribute("aria-disabled", "true");
    else btn.removeAttribute("aria-disabled");
  });
  if (orderSubmit && disabled) orderSubmit.removeAttribute("href");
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
    setOrderActionsDisabled(true);
    return;
  }

  orderPriceRow.hidden = false;
  orderPriceHint.hidden = true;
  setOrderActionsDisabled(false);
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
  setOrderStatus("");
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
  setOrderStatus("");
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

  setOrderStatus("");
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
    setOrderStatus("");
  });

  if (orderPayButton) orderPayButton.addEventListener("click", payOnline);
}

/* ---------- Pembayaran online (Midtrans Snap) ---------- */
const PAY_LABEL = "Bayar Online via Midtrans";
let paymentConfig = null;
let snapPromise = null;
let paying = false;

function setOrderStatus(message, tone) {
  if (!orderStatus) return;
  orderStatus.textContent = message || "";
  orderStatus.hidden = !message;
  orderStatus.classList.toggle("is-success", tone === "success");
  orderStatus.classList.toggle("is-error", tone === "error");
}

function loadSnap(cfg) {
  if (window.snap) return Promise.resolve();
  if (snapPromise) return snapPromise;

  snapPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = cfg.environment === "production"
      ? "https://app.midtrans.com/snap/snap.js"
      : "https://app.sandbox.midtrans.com/snap/snap.js";
    script.setAttribute("data-client-key", cfg.clientKey);
    script.onload = () => resolve();
    script.onerror = () => {
      snapPromise = null;
      reject(new Error("Gagal memuat Midtrans. Periksa koneksi internet Anda."));
    };
    document.head.appendChild(script);
  });

  return snapPromise;
}

function resetPayButton() {
  paying = false;
  if (orderPayText) orderPayText.textContent = PAY_LABEL;
  updateOrderSummary();
}

async function payOnline() {
  if (!paymentConfig || !activeCard || paying) return;
  if (orderPayButton.getAttribute("aria-disabled") === "true") return;

  const withWeight = activeCard.hasAttribute("data-weight");
  const payload = {
    variant: activeCard.dataset.variant,
    weight: withWeight ? Number(activeCard.dataset.weight) : null,
    grind: activeCard.dataset.grind || "",
  };

  paying = true;
  setOrderStatus("");
  if (orderPayText) orderPayText.textContent = "Memuat pembayaran…";
  orderPayButton.classList.add("is-disabled");
  orderPayButton.setAttribute("aria-disabled", "true");

  try {
    const res = await fetch("/api/create-transaction", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.token) {
      throw new Error(data.error || "Gagal membuat transaksi pembayaran.");
    }

    await loadSnap(paymentConfig);

    window.snap.pay(data.token, {
      onSuccess: () => {
        resetPayButton();
        setOrderStatus(`Pembayaran berhasil. Terima kasih! Pesanan ${data.orderId} segera kami proses.`, "success");
      },
      onPending: () => {
        resetPayButton();
        setOrderStatus(`Pembayaran ${data.orderId} menunggu diselesaikan. Selesaikan pembayaran Anda, lalu cek kembali.`, "pending");
      },
      onError: () => {
        resetPayButton();
        setOrderStatus("Pembayaran gagal. Silakan coba lagi.", "error");
      },
      onClose: () => {
        resetPayButton();
        if (orderStatus && orderStatus.hidden) {
          setOrderStatus("Jendela pembayaran ditutup. Tekan Bayar Online untuk mencoba lagi.");
        }
      },
    });
  } catch (err) {
    resetPayButton();
    setOrderStatus(err && err.message ? err.message : "Pembayaran online sedang tidak tersedia.", "error");
  }
}

async function initPaymentConfig() {
  if (!orderPay || !orderPayButton) return;
  try {
    const res = await fetch("/api/payment-config", { headers: { Accept: "application/json" } });
    if (!res.ok) return;
    const cfg = await res.json();
    if (!cfg || !cfg.enabled) return;
    paymentConfig = cfg;
    orderPay.hidden = false;
    updateOrderSummary();
  } catch {
    /* Pembayaran online tidak tersedia; pesanan lewat WhatsApp tetap jalan. */
  }
}

initPaymentConfig();

/* ---------- Tautan WhatsApp lain (header, penutup, footer) ---------- */
document.querySelectorAll('a[data-wa="default"]').forEach((link) => {
  link.href = waUrl(MESSAGES.default);
});

/* Tampilkan nomor WA dari CONFIG di footer */
document.querySelectorAll("[data-wa-number]").forEach((el) => {
  el.textContent = CONFIG.waNumber;
});
