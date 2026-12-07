# TODO for Codex: finish the Indonesian version

Garry will hand this repo to Codex to finish the translation. Three things have to be true before
a viewer who follows the YouTube video sees the CRM in Indonesian.

## 1. Finish the interface translation

- The commit `933aeed` ("Indonesian interface by default, English fallback") added
  `lib/i18n/traducoes/id.json` and made Indonesian the default. Some screens still show
  Portuguese text (seen in a test install: "Responder falando", "Enviar nota de voz, não só texto"
  on the agent screen, and help text under AI agent settings).
- Find every user-facing string that isn't in the catalogue yet and add the `id` entry.
- `.github/workflows/deskcomm-id-manual.yml` already runs an inventory of untranslated text
  ("Inventaris kamus dan teks antarmuka") and only allows a build when the catalogue is complete.

## 2. Let the installer choose Indonesian

`hostgator-setup-kit/install.sh` only accepts Portuguese or Spanish:

- the prompt `APP_LOCALE|Idioma do sistema — 1) Português  2) Español`
- the normaliser around `case "${APP_LOCALE:-}"` (sets `pt-BR` or `es`)

Add `id` (Bahasa Indonesia) as an option, and make it the default in this fork. The
`garry-pasang-crm` skill writes `APP_LOCALE=id` once this works.

## 3. Publish Docker images from this fork

The installer does **not** build from source. It pulls prebuilt images from the original project
(`ghcr.io/melgarafael/deskcommcrm`, `deskcomm-worker`, `deskcomm-scheduler`). So a translation that
only lives in the source code never reaches a viewer's VPS.

- The `deskcomm-id-manual` workflow builds `deskcomm-id-app` and `deskcomm-id-worker` but does not
  publish them. Add a publish step to GHCR under this account (`ghcr.io/adplaymedia/...`), public,
  for amd64 and arm64, with a numbered tag (not only `latest` or `stable`). The scheduler image is
  needed too.
- Then fill in `garry-kit/images.env`. The `garry-pasang-crm` skill reads that file and puts those
  images in `.env` before running the installer.
- Keep `bootstrap`/migrations compatible with the upstream version the images are built from.

## Don't touch

- `garry-kit/`, `MULAI-DI-SINI.md` and the `garry-*` skills are the video's install flow. Change them
  only to keep them working with the steps above.
- How the AI agent engine works. The video's "setup agent" step uses the CRM's public API only.
