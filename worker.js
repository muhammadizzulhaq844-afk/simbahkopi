/* =====================================================================
   Kopi Simbah — worker.js (Freebuff Sites / Cloudflare Workers)
   - Menyajikan file statis dari ./public
   - API pembayaran online Midtrans Snap:
       GET  /api/payment-config     -> status & client key untuk snap.js
       POST /api/create-transaction -> buat transaksi Snap, kembalikan token
       POST /api/midtrans-webhook   -> terima notifikasi pembayaran Midtrans

   Variabel lingkungan (secret) yang dibutuhkan:
   - MIDTRANS_SERVER_KEY  (wajib, rahasia)
   - MIDTRANS_CLIENT_KEY  (wajib)
   - MIDTRANS_ENV         ("sandbox" atau "production", default "sandbox")
   ===================================================================== */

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

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function midtransConfig(env) {
  const production = String((env && env.MIDTRANS_ENV) || "sandbox").toLowerCase() === "production";
  return {
    production,
    serverKey: (env && env.MIDTRANS_SERVER_KEY) || "",
    clientKey: (env && env.MIDTRANS_CLIENT_KEY) || "",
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

function paymentConfig(env) {
  const cfg = midtransConfig(env);
  const enabled = Boolean(cfg.serverKey && cfg.clientKey);
  return json({
    enabled,
    environment: cfg.production ? "production" : "sandbox",
    clientKey: enabled ? cfg.clientKey : "",
  });
}

async function createTransaction(request, env) {
  const cfg = midtransConfig(env);
  if (!cfg.serverKey) {
    return json({ error: "Pembayaran online belum dikonfigurasi." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Format permintaan tidak valid." }, 400);
  }

  let order;
  try {
    order = priceOrder(body);
  } catch (err) {
    return json({ error: err.message }, err.status || 400);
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
        Authorization: "Basic " + btoa(cfg.serverKey + ":"),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return json({ error: "Tidak bisa terhubung ke Midtrans. Coba lagi." }, 502);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    const detail = data && Array.isArray(data.error_messages)
      ? data.error_messages.join(" ")
      : "";
    return json({ error: detail || "Gagal membuat transaksi Midtrans." }, 502);
  }

  return json({
    orderId,
    token: data.token,
    redirectUrl: data.redirect_url || "",
    grossAmount: order.amount,
  });
}

async function sha512Hex(text) {
  const digest = await crypto.subtle.digest("SHA-512", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function midtransWebhook(request, env) {
  const cfg = midtransConfig(env);
  if (!cfg.serverKey) {
    return json({ error: "Pembayaran online belum dikonfigurasi." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Format notifikasi tidak valid." }, 400);
  }

  const { order_id, status_code, gross_amount, signature_key, transaction_status } = body || {};
  if (!order_id || !status_code || !gross_amount || !signature_key) {
    return json({ error: "Data notifikasi tidak lengkap." }, 400);
  }

  /* signature_key = SHA512(order_id + status_code + gross_amount + ServerKey) */
  const expected = await sha512Hex(`${order_id}${status_code}${gross_amount}${cfg.serverKey}`);
  if (expected !== String(signature_key)) {
    return json({ error: "Tanda tangan notifikasi tidak valid." }, 401);
  }

  /* Belum ada penyimpanan data. Untuk sekarang status cukup dicatat di log.
     Balas 200 agar Midtrans menganggap notifikasi diterima. */
  console.log(`Notifikasi Midtrans ${order_id}: ${transaction_status}`);
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/payment-config" && request.method === "GET") {
      return paymentConfig(env);
    }
    if (url.pathname === "/api/create-transaction" && request.method === "POST") {
      return createTransaction(request, env);
    }
    if (url.pathname === "/api/midtrans-webhook" && request.method === "POST") {
      return midtransWebhook(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
