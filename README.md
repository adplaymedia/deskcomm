# WhatsApp AI CRM: AdPlay edition

The AdPlay edition of [DeskcommCRM](https://github.com/melgarafael/DeskcommCRM), prepared for
Garry Audie's audience. Run a shared WhatsApp inbox, contacts, sales pipelines, and AI agents
on your own VPS. **The app interface defaults to Indonesian. This documentation is in English.**

The original product is built by Rafael and the DeskcommCRM community. This edition builds on
[Thalena's Hostinger edition](https://github.com/thalena-lima/deskcomm), with AdPlay installation
guides and Indonesian interface translations. The [MIT license](LICENSE) is preserved.

## Install on Hostinger

1. [Choose a Hostinger VPS through Garry's affiliate link](https://www.hostg.xyz/aff_c?offer_id=1461&aff_id=241766&url_id=7242&aff_sub=wavideo).
   Purchases through this link may earn Garry a commission.
2. Choose Ubuntu 24.04 with at least 2 vCPU and 4 GB RAM. KVM 2 with 8 GB RAM is recommended.
   Choose the available datacenter closest to your customers.
3. Follow [Start here](START-HERE.md). Claude Code or Codex helps install the CRM through
   Hostinger MCP, then helps configure an AI agent for your business.

Read the [Hostinger installation guide](docs/deploy-hostinger/README.md) for the full process.

## What you get

- A shared WhatsApp inbox for your team.
- Contacts and sales pipelines.
- AI agents with business knowledge and human handoff.
- WhatsApp connections through QR pairing or Meta's official WhatsApp Business Platform.
- An Indonesian app interface, with English installation instructions.

## Install the AdPlay code to keep Indonesian

Use `adplaymedia/deskcomm`. The original project's prebuilt images do not guarantee this
edition's Indonesian translations. The AdPlay guide builds the app from this fork on your VPS.
Building requires more time and memory than downloading a prebuilt image.

WAHA is pinned to 2026.11.1. The installer selects the image for the server architecture.
The local preview displays a QR code with this version. Pairing with a phone still needs
to be tested on your installation and number.

## Updates

Update checks use releases from `adplaymedia/deskcomm`. They do not redirect this edition
to Rafael's releases. No AdPlay release has been published yet, so the in-app updater cannot
currently install a new release.

Source-based installations need a reviewed update from the AdPlay fork. Replacing the app
with an original upstream release can remove the Indonesian translations and AdPlay adaptations.

## Costs and WhatsApp connections

The CRM code is MIT licensed. VPS hosting and AI provider usage have their own costs.
QR pairing uses WAHA and is not Meta's official WhatsApp Business Platform.
For your main business number, consider the official Meta connection and review its requirements.

## Developer documentation

- [Detailed English documentation](README.en.md).
- [Spanish documentation](README.es.md).
- [Documentation index](docs/index.md).
- [Architecture](ARCHITECTURE.md).
- [Contribution rules](CONTRIBUTING.md).

Assistant guides live in `.agents/skills/`. Claude Code uses their mirrors in `.claude/skills/`.
