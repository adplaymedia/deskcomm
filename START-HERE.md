# Mulai di sini: CRM WhatsApp + AI Agent di VPS kamu

Repo ini bikin CRM WhatsApp lengkap (inbox, kontak, pipeline, AI agent yang bales chat customer)
jalan di VPS kamu sendiri. Kamu gak perlu ngoding: AI coding agent (Claude Code atau Codex) yang
install semuanya, kamu tinggal jawab pertanyaannya satu-satu.

## Yang kamu butuhin

| Apa | Buat apa | Kapan ditanya |
|---|---|---|
| VPS Ubuntu 24.04 (minimal 2 vCPU dan 4 GB RAM, misalnya Hostinger KVM 2) | tempat CRM-nya jalan 24 jam | sebelum mulai |
| Claude Code atau Codex, di-install di terminal VPS | yang ngerjain instalasinya | sebelum mulai |
| Akun Supabase (gratis) + 1 access token | database CRM-nya | pas instalasi |
| Email + password buat login CRM | akun owner | pas instalasi |
| Akun OpenRouter + 1 API key | otak AI agent-nya | setelah CRM kebuka |
| HP dengan WhatsApp Business | nomor yang dibalesin AI | setelah CRM kebuka |

Domain gak wajib. Kalau belum punya, instalasi otomatis pakai alamat gratis dari IP VPS kamu
(contoh: `crm.31-97-51-218.sslip.io`), lengkap dengan gembok HTTPS.

## Langkah 1: install CRM-nya

Di terminal VPS (web console di hPanel Hostinger juga bisa), buka Claude Code atau Codex, terus paste:

```
Install CRM WhatsApp dari https://github.com/adplaymedia/deskcomm di VPS ini. Clone repo-nya, baca START-HERE.md, terus ikutin skill install-crm. Tanya aku satu-satu dalam bahasa Indonesia, dan jelasin tiap kunci itu ambilnya dari mana.
```

Agent-nya bakal nanya satu-satu: access token Supabase, email sama password login, dan mau pakai
domain sendiri atau alamat gratis. Instalasinya sekitar 15-25 menit, karena aplikasinya dibangun
langsung di VPS kamu dari kode repo ini (biar tampilannya bahasa Indonesia). Di akhir dia kasih link CRM-nya.

## Langkah 2: di dalam CRM

1. Buka link CRM-nya, login.
2. **Kunci AI:** masuk menu AI > Kredensial (Credentials), tambah OpenRouter, paste API key kamu.
3. **WhatsApp:** masuk Koneksi (Connections) > Hubungkan WhatsApp baru > QR Code. Di HP buka
   WhatsApp Business > Perangkat tertaut (Linked devices) > scan.
4. **API token buat agent:** masuk Pengaturan (Settings) > API tokens, bikin token baru. Copy, nanti
   ditanya di langkah 3.

> ⚠️ **Soal QR WhatsApp.** Sambung lewat QR itu sama kayak login WhatsApp Web: jalur gak resmi.
> Nomornya bisa kena banned, apalagi kalau dipakai kirim pesan massal. Buat nyoba, pakai nomor kedua.
> Buat nomor utama bisnis, pakai WhatsApp Business Platform (Cloud API) resmi dari Meta:
> https://developers.facebook.com/docs/whatsapp/cloud-api/get-started

## Langkah 3: bikin AI agent buat bisnis kamu

Balik ke terminal, paste:

```
Setup AI agent buat bisnis aku di CRM ini. Ikutin skill setup-agent. Tanya aku satu-satu dalam bahasa Indonesia.
```

Agent-nya bakal nanya soal bisnis kamu (menu atau produk, harga, jam buka, cara pesan, gaya
ngomong, kapan harus oper ke manusia), terus dia bikinin AI agent-nya di CRM, nyambungin ke nomor
WhatsApp kamu, ngetes, dan publish.

## Kalau ada masalah

Bilang aja ke agent-nya: "ada error, tolong cek". Panduan lengkap buat agent ada di
`.agents/skills/install-crm/SKILL.md` dan `.agents/skills/setup-agent/SKILL.md`
(Claude Code juga baca dari `.claude/skills/`).
