# Mulai di sini: CRM WhatsApp + AI Agent di VPS kamu

Repo ini bikin CRM WhatsApp lengkap (inbox, kontak, pipeline, AI agent yang bales chat customer)
jalan di VPS kamu sendiri. Kamu gak perlu ngoding dan gak perlu buka terminal VPS: Claude Code
atau Codex di laptop kamu yang ngerjain semuanya lewat Hostinger, kamu tinggal jawab pertanyaannya.

## Yang kamu butuhin

| Apa | Buat apa | Kapan dipakai |
|---|---|---|
| VPS Hostinger, Ubuntu 24.04, minimal 2 vCPU dan 4 GB RAM (KVM 2 ke atas). Sebaiknya VPS yang masih kosong | tempat CRM-nya jalan 24 jam | sebelum mulai |
| Claude Code atau Codex di laptop, udah disambungin ke Hostinger | yang ngerjain instalasinya | sebelum mulai |
| Akun Supabase (gratis) + 1 access token | database CRM-nya | pas instalasi |
| Email + password buat login CRM | akun owner | pas instalasi |
| Kunci AI: OpenRouter (ada model gratis), Anthropic, atau OpenAI | otak AI agent-nya | setelah CRM kebuka |
| HP dengan WhatsApp (Business) | nomor yang dibalesin AI | paling akhir |

Domain gak wajib. Kalau belum punya, instalasi otomatis pakai alamat gratis dari IP VPS kamu
(contoh: `crm.31-97-51-218.sslip.io`), lengkap dengan gembok HTTPS.

## Langkah 1: sambungin Claude Code / Codex ke Hostinger

Di hPanel Hostinger, buka VPS kamu dan sambungin coding agent kamu (Claude Code atau Codex), terus
login lewat `/mcp`. Buka Claude Code atau Codex di **folder kosong** di laptop, terus tes:

```
Cek VPS Hostinger aku
```

Kalau dia bisa nyebutin VPS kamu (nama, IP, paket), berarti laptop kamu udah bisa ngontrol VPS.

## Langkah 2: install CRM-nya

Masih di folder yang sama, paste:

```
Install CRM WhatsApp dari github.com/adplaymedia/deskcomm ke VPS Hostinger aku
```

Dia bakal download repo ini ke folder kamu, nyari VPS kamu, terus nanya satu-satu:

1. **Access token Supabase** (satu-satunya kunci yang kamu paste). Daftar di supabase.com, buka
   supabase.com/dashboard/account/tokens, klik **Generate new token**, copy, paste. Project
   database-nya dibikinin otomatis.
2. Mau pakai domain sendiri atau alamat gratis.
3. Email, password, dan nama bisnis buat login CRM.

Instalasinya sekitar 15-25 menit, karena aplikasinya dibangun langsung di VPS kamu dari kode repo
ini (biar tampilannya bahasa Indonesia). Di akhir dia kasih link CRM-nya. Abis itu hapus token
Supabase tadi di halaman yang sama, udah gak dipakai.

## Langkah 3: sambungin AI di dalam CRM

1. Buka link CRM-nya, login.
2. Masuk **AI > Kredensial**, tambah kunci AI kamu, paste:
   - **OpenRouter** (rekomendasi): satu kunci buat ratusan model, ada yang gratis buat nyoba.
     Bikin di openrouter.ai/keys.
   - Atau **Anthropic** (console.anthropic.com/settings/keys) atau **OpenAI** (platform.openai.com/api-keys).

Di menu **Agen** kamu bisa bikin agent sendiri (nulis instruksi, pilih model, dll.). Tapi lebih
gampang minta Claude yang bikinin, di langkah 4.

## Langkah 4: bikin AI agent buat bisnis kamu

Balik ke Claude Code / Codex, paste:

```
Setup AI agent buat bisnis aku
```

Dia bakal ngobrol soal bisnis kamu (jualan apa dan harganya, jam buka dan lokasi, cara pesan dan
bayar, gaya ngomong admin kamu, kapan harus oper ke kamu). Cerita aja bebas. Terus dia bikinin AI
agent-nya di CRM dan ngetes jawabannya bareng kamu.

## Langkah 5: sambungin WhatsApp

Di CRM, masuk **Koneksi**, tambah nomor baru, pilih **Kode QR**. Di HP: WhatsApp > **Perangkat
tertaut** > **Tautkan perangkat** > scan. Claude yang dari tadi nungguin langsung nyalain agent-nya.
Coba chat nomor bisnis kamu dari HP lain.

> ⚠️ **Soal QR WhatsApp.** Sambung lewat QR itu sama kayak login WhatsApp Web: bukan jalur resmi.
> Nomornya bisa dibatasi atau kena banned, apalagi kalau dipakai kirim pesan massal. Buat nyoba,
> pakai nomor kedua. Buat nomor utama bisnis, pakai WhatsApp Business Platform (Cloud API) resmi
> dari Meta: https://developers.facebook.com/docs/whatsapp/cloud-api/get-started

## Kalau ada masalah

Bilang aja ke Claude / Codex: "ada error, tolong cek". Panduan lengkap buat agent ada di
`.agents/skills/install-crm/SKILL.md` dan `.agents/skills/setup-agent/SKILL.md`
(Claude Code juga baca dari `.claude/skills/`).
