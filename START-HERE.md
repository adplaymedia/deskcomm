# Start here: WhatsApp CRM and AI agents on your VPS

Install the AdPlay edition of DeskcommCRM on your own VPS. The instructions are in English;
the app interface defaults to Indonesian. Your assistant replies in whatever language you
prompt in. Claude Code or Codex runs the installation from
your laptop through Hostinger MCP, so you do not need to write code or operate the VPS terminal.

[Choose a Hostinger VPS through Garry's affiliate link](https://www.hostg.xyz/aff_c?offer_id=1461&aff_id=241766&url_id=7242&aff_sub=wavideo).
Purchases through this link may earn Garry a commission.
Read the [full Hostinger guide](docs/deploy-hostinger/README.md) for more detail.

## What you need

| Item                                                          | Purpose                                                           |
| ------------------------------------------------------------- | ----------------------------------------------------------------- |
| Hostinger VPS with Ubuntu 24.04, at least 2 vCPU and 4 GB RAM | Runs the CRM. KVM 2 with 8 GB RAM is recommended.                 |
| Claude Code or Codex connected to Hostinger MCP               | Runs the installation from your laptop.                           |
| Supabase account and a personal access token                  | Lets the installer create the database project.                   |
| An email address and password                                 | Creates your CRM owner account.                                   |
| OpenRouter, Anthropic, or OpenAI API key                      | Powers your AI agent. Add this inside the CRM after installation. |
| A phone with WhatsApp                                         | Connects the number your agent will use.                          |

A domain is optional. Without one, the assistant can use an address based on the VPS IP,
such as `crm.31-97-51-218.sslip.io`, with HTTPS.

## 1. Connect your coding assistant to Hostinger

Follow Hostinger's MCP connection instructions in hPanel. Open an empty project folder in
your coding assistant, then ask:

```text
Check my Hostinger VPS.
```

The assistant should identify your server and plan before proceeding.

## 2. Install the CRM

Ask:

```text
Install the WhatsApp CRM from github.com/adplaymedia/deskcomm on my Hostinger VPS.
Follow START-HERE.md and the install-crm skill.
```

The assistant downloads this fork and asks for your preferred CRM address and the owner
account details one at a time.

When you create the Supabase token (supabase.com/dashboard/account/tokens > **Generate new token**),
set **Resource access** to **Organization**, not the default **Project**, and **Permission preset**
to **Full access**. A "Project" token cannot create the CRM's database, even with Full access.
Choose **Expires in: 24 hours** so it switches itself off after the install.

You type the CRM password and paste the token into a terminal window the assistant opens, never
into the chat. That window checks the token with Supabase and tells you what to change if it is
wrong, before anything is installed.

The app is built from this fork on your VPS to include Indonesian. Allow around 15–25 minutes
or longer depending on the server and network. Open the CRM address supplied by the assistant.

## 3. Add an AI provider

In the CRM, open **AI > Kredensial** and add an OpenRouter, Anthropic, or OpenAI key.
AI usage is billed by your provider.

## 4. Configure your agent

Return to your coding assistant and ask:

```text
Set up an AI agent for my business. Follow the setup-agent skill.
```

Describe your products, prices, hours, ordering process, preferred tone, and when a human
should take over. The assistant creates the agent through the CRM API.

## 5. Connect WhatsApp

In the CRM, open **Koneksi > Hubungkan WhatsApp baru > Kode QR**.
On your phone, open **WhatsApp > Linked devices > Link a device**, then scan the QR code.
Test the agent from a different phone or number before using it with customers.

QR pairing is an unofficial WhatsApp connection. Use a test number for evaluation.
For your main business number, consider Meta's official WhatsApp Business Platform.

## Troubleshooting and updates

Ask your assistant to inspect any error. Do not paste configuration files containing secrets.
The installation and agent guides are in `.agents/skills/`, with Claude Code mirrors in `.claude/skills/`.

Update checks stay with AdPlay releases. No AdPlay release has been published yet, so the
in-app updater cannot currently install a new release. Rafael's releases are not installed automatically.
