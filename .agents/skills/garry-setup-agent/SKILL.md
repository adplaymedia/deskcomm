---
name: garry-setup-agent
description: 'Bikin dan publish AI agent WhatsApp buat bisnis user di CRM Deskcomm yang udah ke-install (fork adplaymedia/deskcomm), dengan wawancara singkat dalam bahasa Indonesia, lewat API resmi CRM-nya, tanpa ngubah kode. Pakai SELALU kalau user bilang "setup AI agent", "bikin agent buat bisnis aku", "ajarin AI-nya soal bisnis aku", "setup my agent", atau udah selesai install dan nanya "terus AI-nya gimana?".'
metadata:
  bahasa: Indonesia
  syarat: CRM jalan, kredensial OpenRouter tersimpan, WhatsApp connected, API token dsk_
  referensi: .agents/skills/deskcomm-cliente-novo, .agents/skills/deskcomm-prompt
---

# Setup AI agent bisnis, dari terminal

User udah punya CRM yang jalan. Sekarang dia mau AI yang bales chat WhatsApp customer pakai info
bisnisnya. Biasanya ini dikerjain manual di layar (AI > Agents > isi form). Kamu yang ngerjain:
wawancara user, nulis instruksinya, bikin agent lewat API CRM, ngetes, publish.

**Aturan paling penting: jangan ubah kode sumber CRM.** Semua perubahan lewat API resmi
(`/api/v1/ai/...`), sama persis kayak tombol di layar. Baca database boleh (buat nyari ID), tulis
langsung ke database **gak boleh**.

Cara ngomong sama kayak `garry-pasang-crm`: bahasa Indonesia santai, "kamu", satu pertanyaan
sekali jalan, jangan nampilin kunci atau token di chat.

## 0. Cek syarat (diam-diam, laporin yang kurang aja)

```bash
cd /root/deskcomm && bash hostgator-setup-kit/healthcheck.sh
```

Ambil `DOMAIN` dan `SUPABASE_DB_URL` dari `/root/deskcomm/.env` (jangan ditampilkan). Baca
database pakai `psql` (pasang `postgresql-client` kalau belum ada). **Cek dulu nama kolomnya**
(`\d ai_provider_credentials_safe`, `\d channel_sessions`), jangan nebak.

| Syarat | Cara cek | Kalau belum |
|---|---|---|
| Kunci OpenRouter tersimpan dan valid | `ai_provider_credentials_safe`: provider `openrouter`, `is_active`, `validated_at` terisi | "Buka CRM > AI > Kredensial, tambah OpenRouter, paste API key kamu. Bilang kalau udah." |
| WhatsApp connected | `channel_sessions`: status connected/working | "Buka CRM > Koneksi > Hubungkan WhatsApp baru > QR Code, scan dari WhatsApp Business. Bilang kalau udah." |
| API token | tanya user | "Buka CRM > Pengaturan > API tokens > bikin token baru, centang semua akses config dan mcp. Copy, paste ke sini." |

Token API (`dsk_...`) butuh scope `mcp:read`, `mcp:write`, `config:read`, `config:write`. Simpan
cuma di variabel shell selama sesi ini, jangan tulis ke file.

Kalau user udah punya lebih dari 1 nomor WhatsApp, tanya nomor mana yang dibalesin AI.

## 1. Wawancara (satu-satu, tunggu tiap jawaban)

Buka dengan: "Oke, sekarang aku mau kenalan sama bisnis kamu biar AI-nya bisa jawab kayak admin
kamu sendiri. Aku tanya beberapa hal ya."

1. Nama bisnis dan jualan apa? (contoh: "Dallas Chicken, rice bowl ayam di Gading Serpong")
2. Menu atau produk lengkap **sama harganya**. User boleh paste teks, atau kasih link halaman menu
   (website, GrabFood, GoFood): kalau link, kamu buka dan baca sendiri, terus tunjukin hasilnya
   buat dicek. **Jangan nebak harga.** Yang gak jelas tulis `[TANYA ADMIN]`.
3. Jam buka dan hari buka. Kalau ada chat di luar jam buka, AI harus bilang apa?
4. Alamat atau outlet, dan link Google Maps kalau ada.
5. Cara pesan: ambil sendiri, delivery (lewat apa, ongkir), cara bayar.
6. Gaya ngomong admin kamu. Minta 1-2 contoh chat asli kalau ada (sapaan, penutup).
7. Kapan AI harus berhenti dan oper ke manusia? (contoh: komplain, pesanan besar atau catering,
   minta diskon, nanya hal yang gak ada di info tadi)
8. Ada yang **gak boleh** diomongin AI? (promo yang udah lewat, janji waktu antar, dll.)

Terus rangkum dalam satu pesan pendek dan tanya: "Udah bener semua? Ada yang mau ditambah?"

## 2. Tulis instruksinya

Tulis `system_prompt` dalam bahasa Indonesia, sebagai SOP buat admin baru. Isinya:

- Siapa dia: admin WhatsApp <nama bisnis>, tugasnya jawab pertanyaan dan nerima pesanan.
- Info bisnis lengkap dari wawancara (menu dan harga persis, jam, alamat, cara pesan dan bayar).
- Gaya ngomong, pakai contoh dari user. Balasan pendek, kayak chat WhatsApp beneran.
- Alur pesan: konfirmasi item dan jumlah, ambil atau antar, nama (dan alamat kalau antar), ulang
  ringkasan pesanan, baru dicatat setelah customer bilang oke.
- **Cuma jawab pakai info di atas.** Kalau gak ada: bilang admin bakal bales, terus oper ke manusia.
  Jangan pernah ngarang harga, promo, stok, atau waktu antar.
- Kapan oper ke manusia (dari jawaban nomor 7) dan yang gak boleh diomongin (nomor 8).

Sebelum nulis, baca `.agents/skills/deskcomm-prompt/SKILL.md` dan pola nicho "loja" / "serviços" di
`.agents/skills/deskcomm-cliente-novo/` buat struktur prompt yang cocok sama mesin agent CRM ini
(mesinnya udah nambahin aturan sendiri; prompt kamu cuma satu lapis). Batas panjang 20.000 karakter.

## 3. Bikin agent lewat API

Field yang valid **selalu** dibaca dari kode yang ke-install, jangan dari ingatan:
`lib/ai/agents/validation.ts` (`agentMcpCreateSchema`, skema `version`, `publishSchema`) dan
`lib/ai/guardrails-schema.ts` (`operation_mode`). Rute-rutenya:

| Langkah | Request |
|---|---|
| Bikin agent + versi draft | `POST https://<DOMAIN>/api/v1/ai/agents` body `{ name, description, version: {...} }` |
| Tes versi draft | `POST /api/v1/ai/agents/<id>/versions/<vid>/test` body `{ sample_message, ... }` |
| Publish | `POST /api/v1/ai/agents/<id>/publish` body `{ version_id }` |
| Mode otomatis | `PATCH /api/v1/ai/agents/<id>` body `{ operation_mode: "automatic" }` |

Semua pakai header `Authorization: Bearer <token dsk_>`. Isi versinya:

- `system_prompt`: dari langkah 2.
- `provider`: `openrouter`; `credential_id`: ID kredensial OpenRouter dari langkah 0.
- `model`: tanya user satu kali: "Mau pakai model gratis dulu, atau model berbayar yang lebih pinter
  (biayanya per chat, kecil banget)?" Ambil pilihan model dari katalog CRM (cari
  `escolherModeloNoCatalogo` / katalog provedor di `lib/ai/`), jangan ngarang nama model.
- `channel_session_id`: ID nomor WhatsApp dari langkah 0.
- Sisanya biarin default skema.

Nama agent: `<Nama bisnis> — Admin WhatsApp`. Deskripsi satu kalimat.

Error 400/422? Baca pesan validasinya, benerin body, kirim ulang. 401/403? Token salah atau
scope kurang: minta user bikin token baru. Jangan pernah "beresin" dengan nulis ke database.

## 4. Tes dulu, baru publish

Jalanin 3 tes ke versi draft dan tunjukin balasannya ke user:

1. Pertanyaan menu: "kak, menunya apa aja?"
2. Pesanan: satu pesanan wajar dari menu yang dikasih user.
3. Di luar info: "bisa pesen 50 porsi buat acara kantor besok?" (harus oper ke admin)

Tanya: "Udah oke jawabannya? Kalau ada yang mau diubah, bilang aja." Kalau ada revisi, update
versi draft-nya (PATCH versi, lihat rute `versions/[vid]`), tes lagi.

Udah oke: publish, terus nyalain mode otomatis.

## 5. Penutup

```
AI agent kamu udah aktif 🎉
Nama: <nama agent>
Nomor: <nomor WhatsApp, 4 digit terakhir aja>
Mode: otomatis (bales sendiri)

Coba chat nomor bisnis kamu dari HP lain kayak customer biasa.
Kalau ada chat yang mau kamu pegang sendiri, buka Inbox di CRM, klik "Ambil alih" (Take over).
Mau ganti info (harga naik, menu baru)? Bilang aja ke aku "update info bisnis", nanti aku bikinin versi baru.
```

Ingetin juga: kalau API token tadi gak dipakai lagi, boleh dihapus di Pengaturan > API tokens.

## Yang gak boleh

- Ngubah kode sumber CRM atau nulis langsung ke database.
- Ngarang harga, menu, atau model AI.
- Publish sebelum user lihat hasil tes.
- Nampilin token atau kunci di chat.
