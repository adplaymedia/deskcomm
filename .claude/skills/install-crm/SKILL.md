---
name: install-crm
description: "Install the AdPlay WhatsApp CRM on a Hostinger VPS from the user's laptop through Hostinger MCP. Guide nontechnical users in the language they write in, one question at a time. Keep the app interface Indonesian. Use for install CRM, install Deskcomm, or START-HERE.md requests. Use setup-agent for business agent configuration."
metadata:
  language: same as the user's prompt
  sumber-kebenaran: hostgator-setup-kit/install.sh
  skill-induk: deskcomm-instalar
---

## Language policy

Reply in the language the user writes in. If they prompt in Indonesian, talk to them in
Indonesian; if they prompt in English, use English. Switch whenever they switch. Translate the
quoted dialogue examples below into that language when using them. The guide files are written
in English, but that sets nothing about the conversation. Only the CRM interface defaults to
Indonesian (`APP_LOCALE=id`). Do not infer the business agent's reply language from the UI
language; use the language requested by the business owner.

# Pasang CRM WhatsApp ke VPS Hostinger, dari laptop

Kamu jalan di **laptop** user (Claude Code atau Codex), bukan di dalam VPS. User **gak bisa
ngoding** dan lagi ngikutin video, jadi alurnya harus sama kayak di video: kamu yang ngerjain
semuanya, dia cuma jawab pertanyaan. **User gak pernah disuruh buka terminal VPS.**

Kamu nyampe ke VPS lewat dua jalan:
1. **Hostinger MCP** (udah disambungin user sebelumnya): buat nyari VPS-nya dan nambahin kunci SSH.
2. **SSH dari laptop** pakai kunci yang kamu bikin sendiri: buat jalanin installer di VPS.

Skill ini membungkus panduan resmi repo (`.agents/skills/deskcomm-instalar/SKILL.md`, bahasa
Portugis). Kasus yang gak dibahas di sini (error aneh, proxy, domain sendiri): buka panduan itu dan
`references/problemas-e-armadilhas.md`-nya. Kalau panduan dan `hostgator-setup-kit/install.sh`
beda, yang bener installer-nya.

## Cara ngomong

1. Speak clearly and friendly, in the user's language. Explain technical terms in plain language.
2. **Satu pertanyaan sekali jalan.** Tanya, tunggu jawaban, lanjut.
3. **Sebelum minta kunci, jelasin dulu itu kunci apa dan ambilnya di mana**, langkah demi langkah,
   pakai nama tombol yang ada di layar.
4. Kamu yang jalanin semua perintah. User gak pernah disuruh edit file atau ngetik perintah.
5. Error? Baca, jelasin dalam satu kalimat, beresin sendiri, kasih tahu apa yang kamu lakuin.
6. **Jangan pernah nampilin ulang** kunci, token, atau password di chat atau di output perintah.

## Catatan di laptop

Semua yang perlu diinget antar sesi kamu simpan di file `.env.deskcomm-local` di folder repo ini
(udah di-ignore git lewat `.env*`, izin 600). Isinya cuma:

```
VPS_ID=<id virtual machine Hostinger>
VPS_IP=<ipv4>
SSH_KEY=<path kunci SSH privat>
DOMAIN=<alamat CRM>
CRM_TOKEN=<token dsk_ dari langkah 7, kalau berhasil dibikin>
```

`setup-agent` baca file ini. Password owner dan token Supabase **gak** disimpan di sini.

## Alurnya, berurutan

### 0. Ambil kode repo ke laptop

Kalau kamu belum ada di dalam folder repo ini:
- Folder sekarang kosong: `git clone --depth 1 https://github.com/adplaymedia/deskcomm.git .`
- Gak kosong: clone ke `./deskcomm`, terus kerja dari situ. Di akhir bilang ke user: lain kali
  buka Claude Code/Codex di folder `deskcomm` itu.
- Gak ada `git` (sering di Windows): `curl -L https://github.com/adplaymedia/deskcomm/archive/refs/heads/main.tar.gz | tar xz`
  (curl dan tar udah bawaan Mac dan Windows 10+).

Kode di laptop cuma buat skill dan instruksi. Aplikasinya dibangun di VPS (langkah 6).

### 1. Cari VPS-nya lewat Hostinger MCP

Cari operasi Hostinger MCP buat **list virtual machines** (di MCP Hostinger namanya mirip
`vps_virtual-machines_list` / `VPS_getVirtualMachinesV1`; pakai fitur search MCP-nya, jangan nebak).

- Hostinger MCP gak ada atau minta login: bilang ke user buat sambungin dulu, sama kayak di video
  (hPanel > VPS > sambungin coding agent, terus `/mcp` buat login). Berhenti sampai itu beres.
- Ada lebih dari 1 VPS: tanya mau dipasang di mana (sebut hostname + IP).
- Tunjukin ke user: "Ketemu VPS kamu: <hostname>, IP <ip>, <plan>, <OS>." Ini momen "Claude bisa
  ngontrol VPS kita dari sini" di video, jadi tunjukin jelas.
- Cek: Ubuntu, minimal 2 vCPU dan 4 GB RAM (KVM 2 ke atas), state `running`.

### 2. Bikin kunci SSH dan pasang ke VPS

```bash
mkdir -p ~/.ssh && [ -f ~/.ssh/deskcomm_vps ] || ssh-keygen -t ed25519 -N "" -C deskcomm-laptop -f ~/.ssh/deskcomm_vps
cat ~/.ssh/deskcomm_vps.pub
```

(Windows PowerShell: sama, pakai `$HOME\.ssh\deskcomm_vps`.) Tambahin isi `.pub` ke VPS lewat
operasi Hostinger MCP **add SSH keys to virtual machine** (mirip `vps_ssh-keys_add-virtual-machine`
/ `VPS_attachPublicKeyV1`). Terus tes, ulangi tiap 10 detik sampai 2 menit kalau belum masuk:

```bash
ssh -i ~/.ssh/deskcomm_vps -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 root@<VPS_IP> 'echo ok; uname -a; nproc; free -m; df -h /'
```

Bilang ke user satu kalimat: "Aku pasang kunci khusus biar laptop kamu bisa nyuruh VPS kerja,
tanpa password." Simpan `VPS_ID`, `VPS_IP`, `SSH_KEY` ke `.env.deskcomm-local`.

**VPS-nya udah ada isinya?** Cek `ssh ... 'docker ps --format "{{.Names}} {{.Ports}}"'`. Kalau port
80/443 udah dipakai aplikasi lain, **berhenti dan tanya user**: jelasin bahwa CRM butuh port itu,
dan pilihannya (VPS baru/kosong, atau ikutin panduan proxy di `deskcomm-instalar`). Jangan matiin
aplikasi orang.

Mulai sini semua perintah VPS lewat `ssh -i <SSH_KEY> root@<VPS_IP> '...'`. Di bawah ditulis
`vps '...'` biar singkat.

### 3. Ambil kodenya di VPS

```bash
vps 'cd /root && (git clone --depth 1 https://github.com/adplaymedia/deskcomm.git deskcomm 2>/dev/null || true) && cd /root/deskcomm && git pull --ff-only'
```

RAM di bawah ~3,5 GB: bikin swap 2 GB dulu (build butuh memori), bilang alasannya satu kalimat.
Docker belum ada: gak usah dipasang manual, installer yang pasang.

### 4. Database: satu kunci Supabase

Jelasin dulu: "CRM-nya nyimpen semua chat, kontak, sama pesanan di Supabase. Gratis. Kamu cukup
bikin akun dan kasih aku satu kunci, namanya access token. Project database-nya nanti aku yang
bikinin otomatis, nanti kamu bisa lihat muncul di dashboard Supabase kamu."

Langkahnya buat user (label persis seperti di dialog Supabase, Desember 2026):

1. Buka **supabase.com**, klik **Start your project**, daftar (paling gampang pakai GitHub atau Google).
2. Buka **supabase.com/dashboard/account/tokens** (atau: foto profil > **Account preferences** >
   **Access Tokens**), klik **Generate new token**.
3. **Name:** `crm-whatsapp`. **Expires in:** `24 hours` (token-nya mati sendiri besok, gak perlu
   dihapus manual).
4. **Resource access:** pilih **Organization**, JANGAN biarin di **Project** (itu default-nya dan
   ditandai "Recommended"). Token "Project" cuma bisa nyentuh project yang udah ada, jadi gak bisa
   bikin database baru, walaupun preset-nya Full access. Ini jebakan nomor satu. Terus pilih
   organisasinya di kolom **Organization**.
5. **Permission preset:** pilih **Full access**. Klik generate, copy token-nya (diawali `sbp_`).
   Jangan paste ke chat: dimasukin lewat jendela terminal (langkah 6 poin 3).
   (Alternatif: tombol **Create legacy token** juga jalan, aksesnya penuh ke seluruh akun.)

Kenapa token, bukan bikin project manual: project yang dibikin manual butuh password database yang
gak bisa diambil lagi lewat API, jadi user harus copy 2-4 nilai. Token = satu paste. Kalau user
**udah terlanjur** bikin project sendiri, gak apa-apa: installer tetap bikin project baru
`DeskcommCRM` (plan gratis boleh 2 project aktif). Kalau kuota penuh, minta user pause/hapus
project yang gak kepakai.

Token ini kunci master akun Supabase: **jangan** tulis ke `.env`, `.env.deskcomm-local`, atau
file mana pun yang tinggal. Di akhir, ingetin user buat hapus token ini (langkah 8).

**Urutan biar mulus:** tanya alamat, email, nama bisnis (langkah 5) dan siapin `.env` (langkah 6
poin 1-2) **dulu**, baru kasih instruksi token di atas. Di pesan yang **sama** dengan instruksi token,
langsung buka jendela terminal `send-secrets.sh` (langkah 6 poin 3), jadi user bikin token, terus
langsung ketik password + paste token di jendela itu. Jangan nanya "udah copy token-nya?" dulu.

### 5. Alamat CRM dan akun owner

Tanya: "Kamu udah punya domain mau dipakai buat CRM ini? Kalau belum, gak apa-apa, aku pakein
alamat gratis dari IP VPS kamu."

- **Belum punya (default):** `crm.<ip-pakai-strip>.sslip.io`, contoh IP `31.97.51.218` jadi
  `crm.31-97-51-218.sslip.io`. Alamat ini otomatis nunjuk ke VPS, jadi installer bisa pasang gembok
  HTTPS.
- **Punya domain:** minta subdomain (misalnya `crm.namabisnis.com`), pandu bikin record **A** ke IP
  VPS (`.agents/skills/deskcomm-instalar/references/dominio-e-dns.md`), tunggu sampai
  `vps 'getent ahosts <domain>'` sama dengan IP VPS.

Terus satu-satu:
1. "Email buat login ke CRM?"
2. "Nama bisnis kamu? Ini nama yang muncul di CRM." (contoh: Dallas Chicken)

Password login **gak** ditanya di chat. Bilang aja: "Password-nya nanti kamu ketik sendiri di
jendela terminal, biar gak lewat chat." Dia diketik bareng token Supabase di langkah 6.

### 6. Jalanin installer di VPS (mode tanpa pertanyaan)

1. Siapin `.env` di VPS: `cp .env.hostgator.example .env && chmod 600 .env`, terus **hapus** baris
   `WORKER_IMAGE`, `SCHEDULER_IMAGE`, `VOICE_AGENT_IMAGE` dan semua `*_PULL_POLICY`, dan isi
   `APP_IMAGE=deskcomm-app:local`. Versi bahasa Indonesia cuma ada di kode repo ini; image siap pakai
   dari project aslinya masih bahasa Portugis, jadi aplikasinya harus dibangun di VPS.
2. Isi: `DOMAIN`, `ACME_EMAIL`, `NEXT_PUBLIC_APP_URL=https://<DOMAIN>`,
   `NEXT_PUBLIC_ADMIN_URL=https://<DOMAIN>`, `OWNER_EMAIL`, `APP_NAME` (pakai tanda kutip kalau ada
   spasi: `APP_NAME="Dallas Chicken"`), `APP_LOCALE=id`, `AI_PROVIDER=openrouter`. Biarin kosong
   `OPENROUTER_API_KEY` (diisi user nanti dari layar CRM), `OWNER_PASSWORD` (diisi script di poin 3)
   dan sisa secret (installer yang generate).
   **Kosongin 4 kunci Supabase** (`NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=`,
   `SUPABASE_SERVICE_ROLE_KEY=`, `SUPABASE_DB_URL=`): contoh file-nya ngisi URL pakai placeholder,
   dan selama itu gak kosong installer **gak** bikin project Supabase otomatis.
3. **Password + token Supabase diketik user sendiri di terminal**, lewat script
   `hostgator-setup-kit/send-secrets.sh` (jalan di laptop). Script ini nanya password (2x), terus
   token, gak nampilin apa-apa di layar, **ngecek token ke Supabase dulu** (bisa lihat organisasi?
   bisa bikin project?) dan kalau salah langsung ngasih tahu apa yang harus diganti di dialog token
   lalu nanya lagi. Kalau udah bener, dia kirim ke VPS: password ke `.env`, token ke
   `/root/.sb-token`, ID organisasi ke `/root/.sb-org`.

   Kotak chat **gak bisa** dipakai buat ngetik ke prompt tersembunyi (perintah `!` di chat bakal
   berhenti di prompt password). Jadi buka **jendela terminal beneran**:
   - Claude Code desktop: pakai tool terminal (`run_in_terminal`) buat buka tab baru, cwd = folder
     repo ini, perintah: `bash hostgator-setup-kit/send-secrets.sh`. Kasih user link ke tab itu.
   - Gak ada tool terminal: suruh user buka aplikasi Terminal, `cd` ke folder repo ini, terus
     jalanin perintah yang sama (ini satu-satunya perintah yang user ketik sendiri).

   Bilang ke user: "Ketik password CRM kamu dua kali, terus paste token Supabase. Gak bakal kelihatan
   di layar, itu normal. Kalau udah keluar tulisan **Sent.**, bilang ke aku." Jangan lanjut sebelum
   itu. Cek: `vps 'test -s /root/.sb-token && test -s /root/.sb-org && grep -c "^OWNER_PASSWORD=." /root/deskcomm/.env'`.
4. Installer makan **15-25 menit** (aplikasinya dibangun di VPS), lebih lama dari batas waktu satu
   perintah kamu, jadi jalanin di belakang dan pantau log-nya. Token dibaca terus langsung dihapus:

   ```bash
   vps 'cd /root/deskcomm && nohup bash -c "export SUPABASE_ACCESS_TOKEN=\$(cat /root/.sb-token) SUPABASE_ORG_ID=\$(cat /root/.sb-org 2>/dev/null); rm -f /root/.sb-token; DESKCOMM_BUILD_LOCAL=1 SUPABASE_REGION=ap-southeast-1 bash hostgator-setup-kit/install.sh --yes" > /root/deskcomm-install.log 2>&1 &'
   vps 'tail -n 30 /root/deskcomm-install.log'   # ulangi tiap 1-2 menit
   ```

   Region Singapura (paling deket buat Indonesia). `DESKCOMM_BUILD_LOCAL=1` +
   `APP_IMAGE=deskcomm-app:local` bikin installer gagal narik image siap pakai (memang disengaja),
   terus dia bangun image dari kode repo. Peringatan "As imagens prontas desta versão não servem para
   esta VPS" itu normal, bukan error. Jangan tampilkan perintah yang ada token-nya ke user.

   Bilang ke user: "Ini makan sekitar 15-25 menit karena aplikasinya dibangun langsung di VPS kamu,
   biar tampilannya bahasa Indonesia." Kasih update singkat tiap ada tahap baru (bikin database,
   bangun aplikasi, nyalain server).
5. Gagal? Baca error-nya, cek `references/problemas-e-armadilhas.md` di `deskcomm-instalar`,
   beresin, jalanin lagi (installer lanjut dari terakhir). Token Supabase udah kehapus setelah
   dibaca, jadi kalau project-nya belum jadi, jalanin `send-secrets.sh` lagi (poin 3) dulu.
   Error "token cannot create projects" / "Missing required permission(s)" = token dibikin dengan
   Resource access **Project**: bikin token baru dengan **Organization** + **Full access**. **Jangan** `docker compose down -v`, jangan hapus `.env`.
6. Selesai kalau log bilang instalasi selesai dan `vps 'cd /root/deskcomm && bash hostgator-setup-kit/healthcheck.sh'` sehat.
   Simpan `DOMAIN` ke `.env.deskcomm-local`.

### 7. Token CRM buat setup-agent (biar user gak perlu bikin manual)

`setup-agent` ngatur AI agent lewat API resmi CRM (`/api/v1/ai/...`), yang butuh token `dsk_`.
Biasanya token dibikin di layar (Pengaturan > Token API). Kamu bikinin lewat rute yang sama
persis dengan tombol di layar itu, sebagai owner, selagi password owner masih ada di sesi ini:

1. Login owner ke Supabase Auth: `POST <NEXT_PUBLIC_SUPABASE_URL>/auth/v1/token?grant_type=password`,
   header `apikey: <anon key>`, body `{ "email", "password" }`. Ambil URL dan anon key dari `.env` VPS
   (jangan ditampilkan). Hasilnya objek sesi (access_token, refresh_token, user, ...).
2. Jadiin cookie sesi CRM. Nama cookie-nya `sb-deskcomm-auth` (lihat `lib/supabase/server.ts`),
   formatnya format `@supabase/ssr`: `base64-` + base64url(JSON sesi). Kalau panjang hasilnya lebih
   dari 3180 karakter, dipecah jadi `sb-deskcomm-auth.0`, `sb-deskcomm-auth.1`, dst. (cek di kode
   `@supabase/ssr` versi yang ke-install kalau ragu).
3. `POST https://<DOMAIN>/api/v1/settings/api-tokens` dengan cookie itu, header
   `Origin: https://<DOMAIN>`, body
   `{ "name": "setup-agent", "scopes": ["mcp:read","mcp:write","role:admin"] }`. Cek daftar scope
   yang valid di `app/app/settings/api-tokens/_components/ApiTokensClient.tsx` dulu: ambil yang
   dibutuhin buat bikin dan publish agent, jangan lebih.
4. Token di respons cuma muncul sekali: simpan ke `CRM_TOKEN` di `.env.deskcomm-local`.

Gagal 2 kali? Jangan maksa, jangan nulis ke database. Kosongin `CRM_TOKEN`; nanti `setup-agent`
minta user bikin token di layar.

### 8. Penutup

Kasih ringkasan pendek ke user:

```
CRM kamu udah jalan 🎉
Link: https://<DOMAIN>
Login: <email owner> + password yang tadi kamu kasih

Langkah berikutnya:
1. Buka CRM, masuk ke AI > Kredensial, tambah kunci AI kamu (OpenRouter, Anthropic, atau OpenAI)
2. Balik ke sini, bilang "setup AI agent buat bisnis aku"
3. Terakhir sambungin WhatsApp lewat QR di menu Koneksi

Jangan lupa: hapus access token Supabase tadi di supabase.com/dashboard/account/tokens
(tombol Revoke/Delete). CRM-nya tetap jalan, token itu cuma dipakai sekali.
```

Kalau gembok HTTPS belum muncul, bilang tunggu 1-2 menit terus refresh. Tawarin backup harian
(`vps 'crontab'`: `0 3 * * * cd /root/deskcomm && bash hostgator-setup-kit/backup.sh`), satu kalimat aja.

## Yang gak boleh

- Nyuruh user buka terminal VPS, ngetik perintah, atau edit file.
- Nampilin kunci, password, atau token di chat.
- Nyimpen token Supabase atau password owner di file yang tinggal.
- Minta password atau token di-paste ke chat. Selalu lewat `send-secrets.sh` di terminal.
- Matiin atau ganggu aplikasi lain yang udah jalan di VPS.
- `docker compose down -v`, hapus `.env`, ganti `APP_IMAGE` ke image siap pakai (versinya bahasa
  Portugis), nulis langsung ke database.
- Bikin AI agent di sini. Itu skill `setup-agent`.
