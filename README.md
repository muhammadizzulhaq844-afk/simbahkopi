# simbahkopi

Situs statis Kopi Simbah (HTML/CSS/JS) dengan dua sasaran deploy:

- **Freebuff Sites** (Cloudflare Worker): `worker.js` + file statis di `public/`
- **Vercel**: file statis `public/` + fungsi serverless di `api/`

## Pembayaran online (Midtrans Snap)

Di kotak pesanan ada tombol **Bayar Online via Midtrans** di samping tombol WhatsApp.
Tombol ini hanya muncul bila variabel lingkungan Midtrans sudah diisi.

### Variabel lingkungan

| Nama | Wajib | Keterangan |
| --- | --- | --- |
| `MIDTRANS_SERVER_KEY` | ya | Server Key dari dashboard Midtrans (rahasia, jangan ditulis di kode) |
| `MIDTRANS_CLIENT_KEY` | ya | Client Key dari dashboard Midtrans |
| `MIDTRANS_ENV` | tidak | `sandbox` (default) atau `production` |

Ambil kedua kunci di https://dashboard.midtrans.com → menu **Settings → Access Keys**.
Kunci `SB-...` berarti masih sandbox.

- Freebuff Sites: tambahkan sebagai secret di panel Sites (atau lewat `sites_setup`).
- Vercel: tambahkan di Project Settings → Environment Variables, lalu redeploy.

### Endpoint

| Metode | Path | Fungsi |
| --- | --- | --- |
| GET | `/api/payment-config` | Memberi tahu halaman apakah pembayaran online aktif, plus Client Key dan lingkungannya |
| POST | `/api/create-transaction` | Membuat transaksi Snap dari `{ variant, weight, grind }`; harga dihitung di server |
| POST | `/api/midtrans-webhook` | Menerima notifikasi pembayaran; memeriksa `signature_key` (SHA512) |

Daftarkan URL webhook di dashboard Midtrans: `https://<domain-anda>/api/midtrans-webhook`.
Saat ini webhook baru memeriksa tanda tangan dan mencatat status ke log; belum menyimpan data.

### Catatan

- Harga produk di `worker.js` dan `api/_lib.js` harus sama dengan harga di `public/index.html`.
- Ongkir belum termasuk dalam nominal Midtrans; ongkir dihitung terpisah lewat WhatsApp.
- Untuk uji coba sandbox, pakai nomor kartu uji dari dokumentasi Midtrans
  (mis. `4811 1111 1111 1114`) dan pilih metode yang aktif di akun Anda.
