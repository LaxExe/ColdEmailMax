# Muse Draft Forwarder (Gmail Extension)

A lightweight Manifest V3 Chrome extension that detects Cold Email Max emails in Gmail (`<subject> |--> <email1> <email2>`) and turns them into one-click clean Gmail drafts addressed to the real recipient(s).

---

## How It Works

When an AI agent sends you a generated email from Cold Email Max:

- **To:** Your inbox (`lakshman.r.2008@gmail.com` or `Karthik.rnag@gmail.com`)
- **Subject:** `quick note re: acme |--> alex@acme.com alex.rivera@acme.com`
- **Body:** The generated cold email body

When you open that email in Gmail (`https://mail.google.com/*`), the extension parses the `|-->` marker in the subject and renders floating **Draft to ...** button(s) in the bottom-right corner:

- **1 email after `|-->`:** Shows `Draft to alex@acme.com`
- **2+ emails after `|-->`:** Shows a combined button (`Draft to alex@acme.com + alex.rivera@acme.com`) plus individual buttons for each address

Clicking any button opens a fresh Gmail compose window (in the same `/mail/u/<n>/` account) with:
- **To:** The selected recipient email(s)
- **Subject:** The clean subject line (everything before `|-->`)
- **Body:** The exact email body text

---

## Installation (Chrome / Brave / Arc / Edge)

1. Open `chrome://extensions` in your browser (or `brave://extensions` / `edge://extensions`).
2. Toggle **Developer mode** ON (top-right corner).
3. Click **Load unpacked**.
4. Select the `muse-draft-extension/` folder from this repository.
5. Refresh any open Gmail tabs (`https://mail.google.com`).

---

## Optional: Restrict to Your Agent's Sender Address

By default, the extension triggers on any incoming email whose subject matches `<subject> |--> <email...>`.

To only show buttons on emails sent by your own agent account:

1. Open `muse-draft-extension/content.js`.
2. Set `ALLOWED_SENDER` on line 2 to your agent's sending email address:
   ```js
   const ALLOWED_SENDER = "your-agent@example.com";
   ```
3. Go back to `chrome://extensions`, click the **Reload** icon on **Muse Draft Forwarder**, and refresh Gmail.

---

## Usage

1. Have your agent generate an email in Cold Email Max and send the `{ "to", "subject", "body" }` JSON to your Gmail inbox.
2. Open the email in Gmail.
3. Click one of the blue **Draft to ...** buttons in the bottom-right corner.
4. Review the clean prefilled draft (attach your resume if needed) and click **Send**.

---

## Troubleshooting

- **Buttons don't appear:**
  - Make sure you refreshed Gmail after installing or reloading the extension.
  - Check that the email subject contains `|-->` followed by one or more valid email addresses (separated by spaces, commas, or semicolons) with no extra non-email text after `|-->`.
  - If `ALLOWED_SENDER` is set in `content.js`, verify it matches the sender email shown in Gmail.
