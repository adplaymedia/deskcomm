# TODO: translate the whole interface to Indonesian

Goal: after a fresh install, every screen of the app is in Bahasa Indonesia. Translate text only.
Don't change how anything works.

The install flow already builds the app from this repo's code on the VPS (the `install-crm`
skill), so whatever is pushed here is what users get. Nothing needs to be published.

## 1. Translate every screen

- Commit `933aeed` started this: `lib/i18n/traducoes/id.json` exists and Indonesian is the
  default (`IDIOMA_PADRAO = "id"` in `lib/i18n/idiomas.ts`). The main screens are done; the rest
  falls back to English, and some text is still Portuguese (for example "Responder falando" and
  "Enviar nota de voz, não só texto" on the AI agent screen).
- That commit was never typechecked, built or tested. Check it first.
- Find every user-facing string that isn't in Indonesian yet and add it to `id.json`.
  `.github/workflows/deskcomm-id-manual.yml` has an inventory of untranslated text you can use.
- Tone: casual, clear Indonesian ("kamu", not "Anda"). Keep tech words people already use in
  English (WhatsApp, inbox, pipeline, AI agent, API key, token).

## 2. Let the installer pick Indonesian

`hostgator-setup-kit/install.sh` only accepts Portuguese or Spanish (the `APP_LOCALE` prompt, and
the `case "${APP_LOCALE:-}"` normaliser that turns anything else into `pt-BR`). It writes that
locale for the owner and the organisation, so a new install would still open in Portuguese.
Add `id` (Bahasa Indonesia) and make it the default. The `install-crm` skill sets `APP_LOCALE=id`.

## 3. Don't break anything

Before pushing, these must pass: `pnpm typecheck`, `pnpm lint`, `pnpm test:unit`, `pnpm build`.

## Don't touch

`START-HERE.md`, the `install-crm` and `setup-agent` skills, and any logic that isn't text.
