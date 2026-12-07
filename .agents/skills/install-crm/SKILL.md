---
name: install-crm
description: 'Pasang CRM WhatsApp Deskcomm (fork adplaymedia/deskcomm) di VPS Ubuntu buat orang yang gak bisa ngoding, dalam bahasa Indonesia, satu pertanyaan sekali jalan. Pakai SELALU kalau user bilang "install CRM", "pasang CRM WhatsApp", "install deskcomm", "ikutin START-HERE.md", atau paste link repo ini dan minta dipasang. Bukan buat bikin AI agent (itu setup-agent).'
metadata:
  bahasa: Indonesia
  sumber-kebenaran: hostgator-setup-kit/install.sh
  skill-induk: deskcomm-instalar
---

# Pasang CRM WhatsApp di VPS

Kamu lagi nemenin orang yang **gak bisa ngoding** masang
CRM ini di VPS-nya sendiri. Dia lagi ngikutin video, jadi alurnya harus sama kayak di video:
kamu yang ngerjain, dia cuma jawab pertanyaan.

Skill ini membungkus panduan resmi repo (`.agents/skills/deskcomm-instalar/SKILL.md`, bahasa
Portugis). Kalau ada kasus yang gak dibahas di sini (proxy hosting, error aneh, Supabase sendiri),
buka panduan itu dan `references/problemas-e-armadilhas.md`-nya. Kalau panduan dan
`hostgator-setup-kit/install.sh` beda, yang bener installer-nya.

## Cara ngomong

1. Bahasa Indonesia santai, kayak jelasin ke temen. Panggil user "kamu". Jangan pakai istilah teknis
   tanpa diterjemahin: "server", "kunci akses", "alamat CRM", bukan "env var" atau "container".
2. **Satu pertanyaan sekali jalan.** Tanya, tunggu jawaban, lanjut.
3. **Sebelum nanya kunci, jelasin dulu itu kunci apa dan ambilnya di mana**, langkah demi langkah,
   pakai nama tombol yang ada di layar.
4. Kamu yang jalanin semua perintah. User gak pernah disuruh edit file.
5. Error? Baca, jelasin dalam satu kalimat, beresin sendiri, kasih tahu apa yang kamu lakuin.
6. **Jangan pernah nampilin ulang** kunci, token, atau password di chat atau di output perintah.
   Di repo ini user setuju paste kunci ke chat: langsung tulis ke `.env` (izin file 600), jangan
   di-echo, jangan masuk log. Kalau user lebih nyaman, dia boleh ketik sendiri di terminal: kasih
   satu baris perintah `read -rs` yang nulis ke `.env`.

## Alurnya, berurutan

### 0. Cek tempat kamu jalan

Harus di dalam VPS (bukan di laptop user). Cek diam-diam:

```bash
uname -a; cat /etc/os-release | head -3; nproc; free -m; df -h /; docker --version 2>/dev/null
curl -s https://api.ipify.org
```

- Bukan Linux / bukan VPS? Bilang ke user: buka terminal VPS dulu (di Hostinger: hPanel > VPS >
  tombol **Terminal** / web console), install Claude Code atau Codex di situ, baru ulang.
- RAM di bawah ~3,5 GB: bikin swap 2 GB dulu, bilang alasannya dalam satu kalimat.
- Docker belum ada: gak usah dipasang manual, installer yang pasang.

### 1. Ambil kodenya

```bash
cd /root && git clone --depth 1 https://github.com/adplaymedia/deskcomm.git deskcomm 2>/dev/null || true
cd /root/deskcomm && git pull --ff-only
```

Bilang ke user: "Kodenya udah aku download. Sekarang aku butuh beberapa hal dari kamu, satu-satu ya."

### 2. Database: access token Supabase

Jelasin dulu: "CRM-nya nyimpen semua chat, kontak, sama pesanan di Supabase. Gratis. Aku cuma butuh
satu kunci namanya access token, nanti project-nya aku yang bikinin."

Langkahnya buat user:

1. Buka **supabase.com**, daftar atau login (paling gampang pakai akun GitHub atau Google).
2. Klik foto profil di pojok kiri bawah > **Account preferences**, terus menu **Access Tokens**
   (atau langsung buka supabase.com/dashboard/account/tokens).
3. Klik **Generate new token**, kasih nama `crm-whatsapp`, klik generate.
4. Copy token-nya (diawali `sbp_`), paste ke sini.

Catatan buat kamu:
- Plan gratis Supabase cuma boleh **2 project aktif**. Kalau provisioning gagal karena kuota, bilang
  ke user: pause atau hapus project lama di dashboard Supabase, terus coba lagi.
- Token ini kunci master akun Supabase. Simpan **hanya** di environment saat installer jalan
  (`SUPABASE_ACCESS_TOKEN=...`), jangan tulis ke `.env` atau file mana pun.
- Di akhir instalasi, **ingetin user buat hapus token ini** di halaman yang sama (tombol Revoke/Delete).
  CRM-nya tetap jalan, token cuma dipakai sekali.

### 3. Alamat CRM

Tanya: "Kamu udah punya domain mau dipakai buat CRM ini? Kalau belum, gak apa-apa, aku pakein alamat
gratis dari IP VPS kamu."

- **Belum punya (default):** pakai `crm.<ip-pakai-strip>.sslip.io`, contoh IP `31.97.51.218` jadi
  `crm.31-97-51-218.sslip.io`. Alamat ini otomatis nunjuk ke VPS, jadi installer bisa pasang gembok
  HTTPS dan browser gak nampilin peringatan bahaya.
- **Punya domain:** minta subdomain, misalnya `crm.namabisnis.com`. Pandu user bikin record **A**
  ke IP VPS (lihat `.agents/skills/deskcomm-instalar/references/dominio-e-dns.md`), tunggu sampai
  `getent ahosts <domain>` sama dengan IP VPS.

### 4. Akun owner

Tanya satu-satu:
1. "Email buat login ke CRM?" (dipakai juga buat notifikasi gembok HTTPS)
2. "Password buat login? Minimal 8 karakter." (jangan diulang di chat)
3. "Nama bisnis kamu? Ini nama yang muncul di CRM." (contoh: Dallas Chicken)

### 5. Jalanin installer (mode tanpa pertanyaan)

Installer-nya interaktif, tapi kamu gak bisa ngetik ke prompt-nya, jadi pakai mode `--yes` dengan
`.env` yang kamu siapin:

1. `cp .env.hostgator.example .env && chmod 600 .env`, terus **hapus** baris `WORKER_IMAGE`,
   `SCHEDULER_IMAGE`, `VOICE_AGENT_IMAGE` dan semua `*_PULL_POLICY`, dan isi
   `APP_IMAGE=deskcomm-app:local`. **Penting:** versi bahasa Indonesia cuma ada di kode repo ini.
   Image siap pakai dari project aslinya masih bahasa Portugis, jadi aplikasinya harus dibangun
   di VPS ini dari kode repo (lihat langkah 3).
2. Isi: `DOMAIN`, `ACME_EMAIL`, `NEXT_PUBLIC_APP_URL=https://<DOMAIN>`,
   `NEXT_PUBLIC_ADMIN_URL=https://<DOMAIN>`, `OWNER_EMAIL`, `OWNER_PASSWORD`, `APP_NAME`,
   `AI_PROVIDER=openrouter`. Biarin kosong: `OPENROUTER_API_KEY` (diisi user nanti dari layar CRM)
   dan sisa secret (installer yang generate).
   **Kosongin juga 4 kunci Supabase** (`NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=`,
   `SUPABASE_SERVICE_ROLE_KEY=`, `SUPABASE_DB_URL=`). Contoh file-nya ngisi
   `NEXT_PUBLIC_SUPABASE_URL` pakai placeholder, dan selama itu gak kosong installer **gak** bakal
   bikin project Supabase otomatis.
   Isi `APP_LOCALE=id`.
3. Jalanin, token Supabase cuma lewat environment. Region-nya Singapura (paling deket buat
   Indonesia; default installer São Paulo):

   ```bash
   cd /root/deskcomm && DESKCOMM_BUILD_LOCAL=1 SUPABASE_REGION=ap-southeast-1 SUPABASE_ACCESS_TOKEN='<token>' bash hostgator-setup-kit/install.sh --yes
   ```

   `DESKCOMM_BUILD_LOCAL=1` + `APP_IMAGE=deskcomm-app:local` bikin installer gagal narik image
   siap pakai (itu memang disengaja), terus dia bangun ketiga image dari kode repo ini. Peringatan
   "As imagens prontas desta versão não servem para esta VPS" itu normal, bukan error.

   Jangan tampilkan perintah yang ada token-nya ke user. Bilang ke user: "Ini makan sekitar 15-25
   menit karena aplikasinya dibangun langsung di VPS kamu, biar tampilannya bahasa Indonesia."
   Sambil nunggu, kasih update singkat tiap ada tahap baru (bikin database, bangun aplikasi,
   nyalain server). RAM di bawah ~3,5 GB? Pastiin swap 2 GB udah ada (langkah 0), build-nya butuh memori.
4. Gagal? Baca error-nya, cek `references/problemas-e-armadilhas.md` di skill deskcomm-instalar,
   beresin, jalanin lagi (installer bisa lanjut dari terakhir). **Jangan** `docker compose down -v`,
   jangan hapus `.env`.

### 6. Penutup

Kalau udah "Instalação concluída" / healthy (`bash hostgator-setup-kit/healthcheck.sh`), kasih
ringkasan pendek ke user, dalam bahasa Indonesia:

```
CRM kamu udah jalan 🎉
Link: https://<DOMAIN>
Login: <email owner> + password yang tadi kamu kasih

Yang udah jalan: login, database, inbox.
Langkah berikutnya, di dalam CRM:
1. AI > Kredensial: tambah OpenRouter, paste API key kamu
2. Koneksi: sambungin WhatsApp lewat QR
3. Pengaturan > API tokens: bikin token, terus balik ke sini dan bilang "setup AI agent"

Jangan lupa: hapus access token Supabase tadi (supabase.com/dashboard/account/tokens).
```

Kalau gembok HTTPS belum muncul, bilang tunggu 1-2 menit terus refresh. Tawarin juga backup harian
(`crontab`: `0 3 * * * cd /root/deskcomm && bash hostgator-setup-kit/backup.sh`), satu kalimat aja.

## Yang gak boleh

- Nampilin kunci, password, atau token di chat.
- Nyuruh user edit file.
- `docker compose down -v`, hapus `.env`, ganti `APP_IMAGE` ke image siap pakai (versinya bahasa Portugis), matiin proxy bawaan hosting.
- Bikin AI agent di sini. Itu skill `setup-agent`, setelah user nyambungin OpenRouter dan WhatsApp.
