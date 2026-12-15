---
name: setup-agent
description: "Configure and publish a WhatsApp AI agent in an installed AdPlay CRM through its official API, without changing app source. Guide the user in the language they write in. The app UI remains Indonesian. Use for setup AI agent, configure my agent, or business agent requests."
metadata:
  language: same as the user's prompt
  syarat: CRM jalan (install-crm), kunci AI tersimpan di AI > Kredensial
  referensi: .agents/skills/deskcomm-cliente-novo, .agents/skills/deskcomm-prompt
---

## Language policy

Reply in the language the user writes in. If they prompt in Indonesian, talk to them in
Indonesian; if they prompt in English, use English. Switch whenever they switch. Translate the
quoted dialogue examples below into that language when using them. The guide files are written
in English, but that sets nothing about the conversation. Only the CRM interface defaults to
Indonesian (`APP_LOCALE=id`). Do not infer the business agent's reply language from the UI
language; use the language requested by the business owner.

# Setup AI agent bisnis, dari laptop

User udah punya CRM yang jalan di VPS-nya, dan udah nyimpen kunci AI di layar CRM. Sekarang dia
mau AI yang bales chat WhatsApp customer pakai info bisnisnya. Di layar bisa diisi manual
(menu Agen), tapi kamu yang ngerjain: ngobrol sama user soal bisnisnya, nulis instruksinya, bikin
agent lewat API CRM, ngetes, terus nyalain begitu WhatsApp-nya kesambung.

**Aturan paling penting: jangan ubah kode sumber CRM.** Semua perubahan lewat API resmi
(`/api/v1/ai/...`), sama persis kayak tombol di layar. Baca database boleh (buat nyari ID), tulis
langsung ke database **gak boleh**.

Use the user's language, ask one question at a time, and never display keys or tokens in chat.

## 0. Cek syarat (diam-diam, laporin yang kurang aja)

Baca `.env.deskcomm-local` di folder repo (dibikin `install-crm`): `VPS_IP`, `SSH_KEY`, `DOMAIN`,
`CRM_TOKEN`. Gak ada file-nya? Tanya user alamat CRM-nya, terus sambung ke VPS lewat Hostinger MCP
dan kunci SSH kayak langkah 1-2 di `install-crm`.

Baca database dari VPS: `ssh -i <SSH_KEY> root@<VPS_IP> 'cd /root/deskcomm && set -a && . ./.env && psql "$SUPABASE_DB_URL" -Atc "..."'`
(pasang `postgresql-client` kalau `psql` belum ada). **Cek dulu nama kolomnya**
(`\d ai_provider_credentials_safe`, `\d channel_sessions`), jangan nebak.

| Syarat | Cara cek | Kalau belum |
|---|---|---|
| Kunci AI tersimpan dan valid | `ai_provider_credentials_safe`: ada yang `is_active` dan `validated_at` terisi (OpenRouter, Anthropic, OpenAI, dll.) | "Buka CRM > AI > Kredensial, tambah kunci AI kamu (OpenRouter, Anthropic, atau OpenAI), paste. Bilang kalau udah." |
| Token CRM | `CRM_TOKEN` di `.env.deskcomm-local`, tes `GET https://<DOMAIN>/api/v1/ai/agents` dengan `Authorization: Bearer <token>` dapet 200 | Coba bikin ulang kayak langkah 7 `install-crm` (butuh password owner: tanya user). Masih gagal: "Buka CRM > Pengaturan > Token API, bikin token baru, centang akses MCP baca, tulis, dan admin. Copy, paste ke sini." |
| WhatsApp | `channel_sessions`: ada yang connected/working? | **Gak wajib sekarang.** Agent dibikin dulu sebagai draft, nyala setelah QR di-scan (langkah 5). |

Kalau ada lebih dari 1 kunci AI atau lebih dari 1 nomor WhatsApp, tanya mau pakai yang mana.

## 1. Kenalan sama bisnisnya (santai, satu-satu)

Buka dengan: "Oke, sekarang aku mau kenalan sama bisnis kamu biar AI-nya bisa jawab kayak admin
kamu sendiri. Cerita aja bebas, gak usah rapi."

Pertanyaannya terbuka, biar user tinggal cerita. Tanya satu, tunggu, lanjut:

1. "Ceritain bisnis kamu: jualan apa, dan harganya berapa aja? Boleh paste daftar menu, atau kasih
   link (website, GrabFood, GoFood, Instagram)."
   Kalau link: kamu buka dan baca sendiri, terus tunjukin daftar yang kamu dapet buat dicek.
   **Jangan nebak harga.** Yang gak jelas tulis `[TANYA ADMIN]`.
2. "Buka jam berapa, hari apa aja, dan lokasinya di mana?" (link Google Maps kalau ada)
3. "Customer biasanya pesan sama bayar gimana?" (ambil sendiri, diantar, ongkir, transfer, QRIS, ...)
4. "Kalau admin kamu bales chat, gaya ngomongnya kayak gimana? Kalau ada contoh chat asli, paste aja."
5. "Kapan AI-nya harus berhenti dan oper ke kamu? Terus ada yang gak boleh diomongin?"
   (contoh: komplain, pesanan gede, minta diskon, promo yang udah lewat)

Jawaban yang pendek atau gak lengkap gak apa-apa: isi dari jawaban lain, sisanya `[TANYA ADMIN]`.
Kalau penting banget (harga gak ada sama sekali), tanya sekali lagi aja.

Terus rangkum dalam satu pesan pendek dan tanya: "Udah bener semua? Ada yang mau ditambah?"

## 2. Tulis instruksinya

Write `system_prompt` in the business owner's requested customer language. Include:

- Siapa dia: admin WhatsApp <nama bisnis>, tugasnya jawab pertanyaan dan nerima pesanan.
- Info bisnis lengkap dari obrolan tadi (produk dan harga persis, jam, lokasi, cara pesan dan bayar).
- Gaya ngomong, pakai contoh dari user. Balasan pendek, kayak chat WhatsApp beneran.
- Alur pesan: konfirmasi item dan jumlah, ambil atau antar, nama (dan alamat kalau antar), ulang
  ringkasan pesanan, baru dicatat setelah customer bilang oke.
- **Cuma jawab pakai info di atas.** Kalau gak ada: bilang admin bakal bales, terus oper ke manusia.
  Jangan pernah ngarang harga, promo, stok, atau waktu antar.
- Kapan oper ke manusia dan yang gak boleh diomongin (jawaban nomor 5).

Sebelum nulis, baca `.agents/skills/deskcomm-prompt/SKILL.md` dan pola nicho "loja" / "serviços" di
`.agents/skills/deskcomm-cliente-novo/` buat struktur prompt yang cocok sama mesin agent CRM ini
(mesinnya udah nambahin aturan sendiri; prompt kamu cuma satu lapis). Batas panjang 20.000 karakter.

## 3. Bikin agent (draft) lewat API

Field yang valid **selalu** dibaca dari kode di repo, jangan dari ingatan:
`lib/ai/agents/validation.ts` (`agentMcpCreateSchema`, skema `version`, `publishSchema`) dan
`lib/ai/guardrails-schema.ts` (`operation_mode`). Rute-rutenya:

| Langkah | Request |
|---|---|
| Bikin agent + versi draft | `POST https://<DOMAIN>/api/v1/ai/agents` body `{ name, description, version: {...} }` |
| Ubah versi draft | `PATCH /api/v1/ai/agents/<id>/versions/<vid>` (cek rutenya di `app/api/v1/ai/agents/[id]/versions/`) |
| Tes versi draft | `POST /api/v1/ai/agents/<id>/versions/<vid>/test` body `{ sample_message, ... }` |
| Publish | `POST /api/v1/ai/agents/<id>/publish` body `{ version_id }` |
| Mode otomatis | `PATCH /api/v1/ai/agents/<id>` body `{ operation_mode: "automatic" }` |

Semua pakai header `Authorization: Bearer <CRM_TOKEN>`. Isi versinya:

- `system_prompt`: dari langkah 2.
- `provider` + `credential_id`: dari kunci AI di langkah 0.
- `model`:
  - **OpenRouter:** tanya sekali: "Mau pakai model gratis dulu buat nyoba, atau model berbayar yang
    lebih pinter (biayanya per chat, kecil banget)?" Pilih dari katalog CRM (`ai_models` provider
    `openrouter`), **wajib `supports_tools = true`** (agent CRM kerja pakai tools; model tanpa tools
    cuma ngarang jawaban). Gratis = id yang diakhiri `:free`. Bilang jujur: model gratis ada batas
    chat per hari dari OpenRouter dan kadang lambat, cocok buat nyoba. Lihat
    `lib/ai/agents/escolher-modelo.ts` buat aturan pilihnya.
  - **Anthropic / OpenAI / lainnya:** pakai pilihan default katalog (`escolherModeloNoCatalogo`).
  - Jangan ngarang nama model.
- `channel_session_id`: ID nomor WhatsApp kalau udah ada; kalau belum, `null` (draft tetap bisa
  disimpan dan dites, cuma belum bisa publish).
- Sisanya biarin default skema.

Nama agent: `<Nama bisnis> - Admin WhatsApp`. Deskripsi satu kalimat.

Error 400/422? Baca pesan validasinya, benerin body, kirim ulang. 401/403? Token salah atau
scope kurang: bikin ulang token (langkah 0). Jangan pernah "beresin" dengan nulis ke database.

## 4. Tes dulu

Jalanin 3 tes ke versi draft dan tunjukin balasannya ke user:

1. Pertanyaan produk: "kak, menunya apa aja?"
2. Pesanan: satu pesanan wajar dari produk yang dikasih user.
3. Di luar info: "bisa pesen 50 porsi buat acara kantor besok?" (harus oper ke admin)

Tanya: "Udah oke jawabannya? Kalau ada yang mau diubah, bilang aja." Revisi = ubah versi draft,
tes lagi. Model gratis kena limit atau error 402/429? Jelasin satu kalimat, tawarin model gratis
lain atau model berbayar.

## 5. Nyalain begitu WhatsApp kesambung

**WhatsApp udah connected:** isi `channel_session_id`, publish, nyalain mode otomatis, lanjut ke 6.

**Belum:** bilang ke user:

```
Agent kamu udah siap, tinggal disambungin ke WhatsApp.
Buka CRM > Koneksi, tambah nomor baru, pilih Kode QR, terus scan dari HP:
WhatsApp > Perangkat tertaut > Tautkan perangkat.

Catatan: sambungan lewat QR ini bukan jalur resmi Meta, jadi ada risiko nomornya dibatasi
WhatsApp kalau dipakai spam atau broadcast massal. Buat bisnis yang serius, jalur resminya
WhatsApp Cloud API: developers.facebook.com/docs/whatsapp/cloud-api/get-started

Aku tungguin di sini. Begitu kesambung, aku langsung nyalain agent-nya.
```

Terus cek `channel_sessions` tiap 15 detik (maksimal 15 menit, satu perintah gak boleh lebih dari
beberapa menit: ulangi perintahnya). Begitu ada yang working/connected: isi `channel_session_id` di
versi draft, publish, nyalain mode otomatis. Lewat 15 menit belum juga: bilang "bilang aku kalau
udah ke-scan ya", dan berhenti nunggu.

## 6. Penutup

```
AI agent kamu udah aktif 🎉
Nama: <nama agent>
Nomor: <nomor WhatsApp, 4 digit terakhir aja>
Mode: otomatis (bales sendiri)

Coba chat nomor bisnis kamu dari HP lain kayak customer biasa.
Kalau ada chat yang mau kamu pegang sendiri, buka Inbox di CRM, klik "Ambil alih".
Mau ganti info (harga naik, menu baru)? Bilang aja ke aku "update info bisnis", nanti aku bikinin versi baru.
```

## Yang gak boleh

- Ngubah kode sumber CRM atau nulis langsung ke database.
- Ngarang harga, menu, atau model AI.
- Publish sebelum user lihat hasil tes.
- Nampilin token atau kunci di chat.
