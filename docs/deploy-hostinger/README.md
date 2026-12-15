# Install the AdPlay WhatsApp AI CRM on Hostinger

This guide installs the AdPlay edition of DeskcommCRM on a Hostinger VPS. Claude Code or Codex
runs the installation from your laptop through Hostinger MCP. **The guide is in English.
The app interface is Indonesian.** Your assistant replies in whatever language you prompt in.

## 1. Choose a VPS

[Choose a Hostinger VPS through Garry's link](https://www.hostg.xyz/aff_c?offer_id=1461&aff_id=241766&url_id=7242&aff_sub=wavideo).
Purchases through this link may earn you a special discount (while available) and support Garry's channel.

Use at least 2 vCPU and 4 GB RAM. KVM 2 with 8 GB RAM is recommended because this edition
builds the app on the VPS to include its Indonesian translations.

Choose Ubuntu 24.04 and the available datacenter closest to your customers. Prefer an empty
VPS. If other apps already run there, have your assistant inspect their ports and reverse proxy
before installing. Do not stop other apps to make room for the CRM.

## 2. Connect your assistant

Follow Hostinger's MCP connection instructions in hPanel. Open an empty project folder in
Claude Code or Codex, then ask:

```text
Check my Hostinger VPS.
```

The assistant should identify your server and plan. Complete the connection before continuing.

## 3. Install the Indonesian edition

Ask:

```text
Install the WhatsApp CRM from github.com/adplaymedia/deskcomm on my Hostinger VPS.
Follow START-HERE.md and the install-crm skill.
```

The assistant downloads the AdPlay fork and asks about Supabase, the CRM address, and the
owner account one question at a time. See [Start here](../../START-HERE.md).

Prepare a Supabase account and personal access token. This lets the installer create the
database project. Never put the token in a public file.

When you create the Supabase token (supabase.com/dashboard/account/tokens > **Generate new token**),
set **Resource access** to **Organization**, not the default **Project**, and **Permission preset**
to **Full access**. A "Project" token cannot create the CRM's database, even with Full access.
Choose **Expires in: 24 hours** so it switches itself off after the install.

You type the CRM password and paste the token into a terminal window the assistant opens, never
into the chat. That window checks the token with Supabase and tells you what to change if it is
wrong, before anything is installed.

A custom domain is optional. The assistant can use an address based on your VPS IP with HTTPS.
Allow around 15–25 minutes or longer for the build, depending on the server and network.
When installation finishes, open the supplied CRM address and sign in. The app should be in Indonesian.

## 4. Configure AI

In the CRM, open **AI > Kredensial** and add an OpenRouter, Anthropic, or OpenAI key.
Your provider bills AI usage separately.

Then ask your coding assistant:

```text
Set up an AI agent for my business. Follow the setup-agent skill.
```

Describe your products, prices, business hours, ordering process, preferred tone, and when
a person should take over. The assistant creates the agent through the CRM API.

## 5. Connect WhatsApp

Open **Koneksi > Hubungkan WhatsApp baru > Kode QR** in the CRM.
On your phone, open **WhatsApp > Linked devices > Link a device**, then scan the QR code.
Test from another phone or number before serving customers.

QR pairing uses WAHA and is not Meta's official connection. Use a test number for evaluation.
Meta's official WhatsApp Business Platform is available through **API Resmi (Meta)**.

## Troubleshoot an installation

Ask the assistant to inspect the server and explain the cause. Share the error message,
not a configuration file containing credentials.

- If the site does not open, check DNS, HTTPS, ports, and the reverse proxy.
- If the QR does not appear, check WAHA health and image version.
- If the agent does not reply, check AI credentials and whether the agent is enabled.

This edition pins WAHA to 2026.11.1. Do not delete WhatsApp sessions or database volumes
as a troubleshooting experiment.

## Updates and attribution

Install from [adplaymedia/deskcomm](https://github.com/adplaymedia/deskcomm) to keep this edition.
Update checks use AdPlay releases. No AdPlay release has been published yet, so the in-app
updater cannot currently install a new release. Rafael's releases are not installed automatically.

The original product is [DeskcommCRM by Rafael and the community](https://github.com/melgarafael/DeskcommCRM).
The code remains [MIT licensed](../../LICENSE).
