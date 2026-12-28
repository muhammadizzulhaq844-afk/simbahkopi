/* =====================================================================
   Kopi Simbah — script.js
   Ganti placeholder pada objek CONFIG di bawah sebelum publish.
   ===================================================================== */

const CONFIG = {
  waNumber: "6281328689715",  // kode negara, tanpa "+" atau spasi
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
const orderHint = document.getElementById("order-hint");
const orderStepDetail = document.getElementById("order-step-detail");
const orderStepLoading = document.getElementById("order-step-loading");
const orderStepSuccess = document.getElementById("order-step-success");
const orderSuccessSummary = document.getElementById("order-success-summary");
const orderSuccessClose = document.getElementById("order-success-close");
const orderStatus = document.getElementById("order-status");
const payMethodButtons = Array.from(document.querySelectorAll("[data-pay-method]"));

let activeCard = null;

function formatRupiah(amount) {
  return "Rp" + Math.round(amount).toLocaleString("id-ID");
}

let selectedPaymentMethod = "";
let paying = false;

function setPayEnabled(enabled) {
  if (!orderSubmit) return;
  orderSubmit.classList.toggle("is-disabled", !enabled);
  if (enabled) orderSubmit.removeAttribute("aria-disabled");
  else orderSubmit.setAttribute("aria-disabled", "true");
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
    setPayEnabled(false);
    return;
  }

  orderPriceRow.hidden = false;
  orderPriceHint.hidden = true;

  if (withWeight) {
    const priceEl = activeCard.querySelector(".price");
    const basePrice = parseInt((priceEl ? priceEl.textContent : "").replace(/[^\d]/g, ""), 10);
    const grams = Number(weight);
    if (!Number.isNaN(basePrice) && grams) {
      orderPrice.textContent = formatRupiah(basePrice * (grams / BASE_WEIGHT));
      orderUnit.textContent = `/ ${weightLabel(grams)}`;
    }
  }

  setPayEnabled(selectedPaymentMethod !== "");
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
  selectedPaymentMethod = "";
  if (orderHint) {
    orderHint.textContent = withWeight
      ? "Pilih berat dan metode pembayaran untuk melanjutkan."
      : "Pilih metode pembayaran untuk melanjutkan.";
  }
  payMethodButtons.forEach((btn) => {
    btn.classList.remove("is-active");
    btn.setAttribute("aria-pressed", "false");
  });
  showOrderStep("detail");
  if (withGrind) setOrderGrind(card.dataset.grind || "Sedang");
  updateOrderSummary();

  orderModal.showModal();
  document.body.classList.add("modal-open");
}

function closeOrder() {
  paying = false;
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

  orderSubmit.addEventListener("click", () => {
    if (orderSubmit.getAttribute("aria-disabled") === "true" || paying) return;
    startPayment();
  });

  payMethodButtons.forEach((btn) => {
    btn.addEventListener("click", () => setPaymentMethod(btn.dataset.payMethod));
  });

  if (orderSuccessClose) orderSuccessClose.addEventListener("click", closeOrder);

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
    showOrderStep("detail");
    if (orderSuccessSummary) orderSuccessSummary.innerHTML = "";
  });

  if (orderSuccessClose) {}
}

/* ---------- Simulasi pembayaran ---------- */
const PAY_METHOD_LABELS = {
  "bank-bca": "BCA",
  "bank-bni": "BNI",
  "bank-mandiri": "Mandiri",
  "bank-bri": "BRI",
  "ewallet-gopay": "GoPay",
  "ewallet-ovo": "OVO",
  "ewallet-dana": "DANA",
  "ewallet-shopeepay": "ShopeePay",
};

function setOrderStatus(message, tone) {
  if (!orderStatus) return;
  orderStatus.textContent = message || "";
  orderStatus.hidden = !message;
  orderStatus.classList.toggle("is-success", tone === "success");
  orderStatus.classList.toggle("is-error", tone === "error");
}

function showOrderStep(step) {
  if (orderStepDetail) orderStepDetail.hidden = step !== "detail";
  if (orderStepLoading) orderStepLoading.hidden = step !== "loading";
  if (orderStepSuccess) orderStepSuccess.hidden = step !== "success";
}

function setPaymentMethod(method) {
  selectedPaymentMethod = method;
  payMethodButtons.forEach((btn) => {
    const active = btn.dataset.payMethod === method;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  setOrderStatus("");
  updateOrderSummary();
}

function startPayment() {
  if (!activeCard || paying) return;
  if (orderSubmit.getAttribute("aria-disabled") === "true") return;

  paying = true;
  showOrderStep("loading");
  // Simulasi proses pembayaran
  window.setTimeout(() => {
    showPaymentSuccess();
  }, 1600);
}

function showPaymentSuccess() {
  if (!activeCard) {
    paying = false;
    return;
  }
  const variant = activeCard.dataset.variant;
  const grind = activeCard.dataset.grind || "";
  const withWeight = activeCard.hasAttribute("data-weight");
  const weight = activeCard.dataset.weight || "";
  const methodLabel = PAY_METHOD_LABELS[selectedPaymentMethod] || selectedPaymentMethod;

  let priceText = "";
  if (withWeight && weight) {
    const priceEl = activeCard.querySelector(".price");
    const basePrice = parseInt((priceEl ? priceEl.textContent : "").replace(/[^\d]/g, ""), 10);
    const grams = Number(weight);
    if (!Number.isNaN(basePrice) && grams) {
      priceText = formatRupiah(basePrice * (grams / BASE_WEIGHT));
    }
  } else {
    const priceEl = activeCard.querySelector(".price");
    priceText = priceEl ? priceEl.textContent.trim() : "";
  }

  const details = [];
  details.push(`<div class="success-row"><span>Produk</span><span>${variant}</span></div>`);
  if (grind) details.push(`<div class="success-row"><span>Gilingan</span><span>${grind}</span></div>`);
  if (withWeight && weight) details.push(`<div class="success-row"><span>Berat</span><span>${weightLabel(Number(weight))}</span></div>`);
  details.push(`<div class="success-row"><span>Metode</span><span>${methodLabel}</span></div>`);
  if (priceText) details.push(`<div class="success-row success-row-total"><span>Total</span><span>${priceText}</span></div>`);

  if (orderSuccessSummary) orderSuccessSummary.innerHTML = details.join("");
  paying = false;
  showOrderStep("success");
}


/* ---------- Transisi & animasi saat menggulir ---------- */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const heroSection = document.querySelector(".hero");

/* Pecah judul menjadi kata-kata agar bisa naik satu per satu */
function splitHeading(el) {
  let index = 0;

  const walk = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const raw = child.textContent;
        const words = raw.trim().split(/\s+/).filter(Boolean);
        if (!words.length) return;

        const frag = document.createDocumentFragment();
        if (/^\s/.test(raw)) frag.appendChild(document.createTextNode(" "));
        words.forEach((wordText, i) => {
          if (i > 0) frag.appendChild(document.createTextNode(" "));
          const word = document.createElement("span");
          word.className = "word";
          const inner = document.createElement("span");
          inner.className = "word-inner";
          inner.style.setProperty("--i", String(index++));
          inner.textContent = wordText;
          word.appendChild(inner);
          frag.appendChild(word);
        });
        if (/\s$/.test(raw)) frag.appendChild(document.createTextNode(" "));
        node.replaceChild(frag, child);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== "BR") {
        walk(child);
      }
    });
  };

  walk(el);
}

if (!reduceMotion) {
  document.querySelectorAll("[data-split]").forEach(splitHeading);
}

/* Jeda berurutan untuk item di dalam satu grup */
document.querySelectorAll("[data-reveal-group]").forEach((group) => {
  const items = Array.from(group.querySelectorAll(":scope > [data-reveal]"));
  items.forEach((item, i) => item.style.setProperty("--reveal-delay", `${i * 90}ms`));
});

const revealTargets = Array.from(document.querySelectorAll("[data-reveal], [data-split]"));

if (reduceMotion || !("IntersectionObserver" in window)) {
  revealTargets.forEach((el) => el.classList.add("is-revealed"));
} else {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

  revealTargets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      /* Elemen yang sudah terlihat saat halaman dibuka langsung tampil */
      window.requestAnimationFrame(() => el.classList.add("is-revealed"));
    } else {
      revealObserver.observe(el);
    }
  });
}

/* Garis kemajuan baca + efek hero mengikuti guliran */
let scrollTick = false;

function updateScrollEffects() {
  scrollTick = false;
  const root = document.documentElement;
  const maxScroll = root.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
  root.style.setProperty("--scroll-progress", progress.toFixed(4));

  if (heroSection && !reduceMotion) {
    const heroProgress = Math.min(1, Math.max(0, window.scrollY / Math.max(1, heroSection.offsetHeight)));
    heroSection.style.setProperty("--hp", heroProgress.toFixed(4));
  }
}

function requestScrollEffects() {
  if (scrollTick) return;
  scrollTick = true;
  window.requestAnimationFrame(updateScrollEffects);
}

window.addEventListener("scroll", requestScrollEffects, { passive: true });
window.addEventListener("resize", requestScrollEffects);
updateScrollEffects();

/* ---------- Tautan WhatsApp lain (header, penutup, footer) ---------- */
document.querySelectorAll('a[data-wa="default"]').forEach((link) => {
  link.href = waUrl(MESSAGES.default);
});

/* Tampilkan nomor WA dari CONFIG di footer */
const waDisplay = CONFIG.waNumber.replace(/^62/, "0").replace(/(\d{4})(\d{4})(\d+)/, "$1-$2-$3");
document.querySelectorAll("[data-wa-number]").forEach((el) => {
  el.textContent = waDisplay;
});
