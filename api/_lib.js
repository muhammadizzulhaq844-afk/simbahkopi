/* Logika bersama untuk fungsi serverless Vercel (Midtrans Snap).
   Variabel lingkungan: MIDTRANS_SERVER_KEY, MIDTRANS_CLIENT_KEY, MIDTRANS_ENV. */

const crypto = require("node:crypto");

const BASE_WEIGHT = 200;
const WEIGHTS = [200, 400, 600, 800, 1000];
const GRINDS = ["Biji Utuh", "Kasar", "Sedang", "Halus"];

/* Harga harus sama dengan yang tampil di halaman (public/index.html) */
const PRODUCTS = {
  "Coffee Ebtighit": { price: 28000, perWeight: true },
  "Light Roast": { price: 45000, perWeight: true },
  "Arabika Sidikalang": { price: 35000, perWeight: true },
  "Houvattit Coforee": { price: 32000, perWeight: false },
};

function midtransConfig() {
  const production = String(process.env.MIDTRANS_ENV || "sandbox").toLowerCase() === "production";
  return {
    production,
    serverKey: process.env.MIDTRANS_SERVER_KEY || "",
    clientKey: process.env.MIDTRANS_CLIENT_KEY || "",
    snapApi: production
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions",
  };
}

function weightLabel(grams) {
  return Number(grams) >= 1000 ? "1 kg" : `${grams} gr`;
}

/* Hitung harga di server agar nominal tidak bisa diubah dari browser */
function priceOrder(input) {
  const variant = String((input && input.variant) || "");
  const product = PRODUCTS[variant];
  if (!product) {
    const err = new Error("Produk tidak dikenal.");
    err.status = 400;
    throw err;
  }

  if (!product.perWeight) {
    return { variant, weight: 0, grind: "", amount: product.price };
  }

  const grams = Number(input.weight);
  if (!WEIGHTS.includes(grams)) {
    const err = new Error("Pilih berat yang tersedia.");
    err.status = 400;
    throw err;
  }

  const grind = String(input.grind || "");
  if (!GRINDS.includes(grind)) {
    const err = new Error("Pilih tingkat gilingan yang tersedia.");
    err.status = 400;
    throw err;
  }

  return { variant, weight: grams, grind, amount: product.price * (grams / BASE_WEIGHT) };
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return null;
}

async function createTransaction(req) {
  const cfg = midtransConfig();
  if (!cfg.serverKey) {
    return { status: 503, body: { error: "Pembayaran online belum dikonfigurasi." } };
  }

  const body = readBody(req);
  if (!body) return { status: 400, body: { error: "Format permintaan tidak valid." } };

  let order;
  try {
    order = priceOrder(body);
  } catch (err) {
    return { status: err.status || 400, body: { error: err.message } };
  }

  const orderId =
    "KS-" +
    Date.now().toString(36).toUpperCase() +
    "-" +
    Math.random().toString(36).slice(2, 6).toUpperCase();

  const itemName = (order.weight
    ? `${order.variant} ${weightLabel(order.weight)}`
    : order.variant
  ).slice(0, 50);

  const payload = {
    transaction_details: { order_id: orderId, gross_amount: order.amount },
    item_details: [
      { id: orderId, price: order.amount, quantity: 1, name: itemName },
    ],
    credit_card: { secure: true },
  };

  let res;
  try {
    res = await fetch(cfg.snapApi, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: "Basic " + Buffer.from(cfg.serverKey + ":").toString("base64"),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return { status: 502, body: { error: "Tidak bisa terhubung ke Midtrans. Coba lagi." } };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    const detail = data && Array.isArray(data.error_messages)
      ? data.error_messages.join(" ")
      : "";
    return { status: 502, body: { error: detail || "Gagal membuat transaksi Midtrans." } };
  }

  return {
    status: 200,
    body: {
      orderId,
      token: data.token,
      redirectUrl: data.redirect_url || "",
      grossAmount: order.amount,
    },
  };
}

function midtransWebhook(req) {
  const cfg = midtransConfig();
  if (!cfg.serverKey) {
    return { status: 503, body: { error: "Pembayaran online belum dikonfigurasi." } };
  }

  const body = readBody(req);
  if (!body) return { status: 400, body: { error: "Format notifikasi tidak valid." } };

  const { order_id, status_code, gross_amount, signature_key, transaction_status } = body;
  if (!order_id || !status_code || !gross_amount || !signature_key) {
    return { status: 400, body: { error: "Data notifikasi tidak lengkap." } };
  }

  /* signature_key = SHA512(order_id + status_code + gross_amount + ServerKey) */
  const expected = crypto
    .createHash("sha512")
    .update(`${order_id}${status_code}${gross_amount}${cfg.serverKey}`)
    .digest("hex");
  if (expected !== String(signature_key)) {
    return { status: 401, body: { error: "Tanda tangan notifikasi tidak valid." } };
  }

  /* Belum ada penyimpanan data. Untuk sekarang status cukup dicatat di log.
     Balas 200 agar Midtrans menganggap notifikasi diterima. */
  console.log(`Notifikasi Midtrans ${order_id}: ${transaction_status}`);
  return { status: 200, body: { ok: true } };
}

function paymentConfig() {
  const cfg = midtransConfig();
  const enabled = Boolean(cfg.serverKey && cfg.clientKey);
  return {
    status: 200,
    body: {
      enabled,
      environment: cfg.production ? "production" : "sandbox",
      clientKey: enabled ? cfg.clientKey : "",
    },
  };
}

module.exports = { createTransaction, midtransWebhook, paymentConfig };
