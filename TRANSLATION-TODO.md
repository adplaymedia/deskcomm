# Maintaining the Indonesian app interface

The app uses `lib/i18n/traducoes/id.json`. Indonesian is the default interface language
and is available in the installer. Documentation and assistant instructions use English.

When app text changes, update the catalog and run `tests/unit/i18n-indonesio-cobre-a-tela.test.ts`
and `tests/unit/instalador-indonesio.test.ts`. Use clear Indonesian with "kamu".
Keep familiar terms such as WhatsApp, inbox, pipeline, AI agent, API key, and token.

The obsolete manual translation workflow and its root-level helper files have been removed.
The app's translation catalog and translation checks remain.
