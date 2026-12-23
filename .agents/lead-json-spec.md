# Cold Email Max — Agent Workflow & JSON Spec

This guide defines the exact end-to-end workflow for an AI agent operating Cold Email Max. You do **not** need to manage templates, `[fixed]` blocks, or sender links — all of that is handled automatically by the app and Gemini using the submitted API key.

---

## Step-by-Step Agent Workflow

1. **Open the web page**
   - Navigate to the Cold Email Max Compose page.
2. **Sign in via Secure Credentials (top bar)**
   - Enter the user's **Username** (`#cred-username`, e.g., `lakshman` or `karthik`).
   - Enter the **Passcode (API key)** (`#cred-passcode`).
   - Click **Submit**.
   - Submitting loads that user's preloaded context, links, resumes, and templates from `public/users/<username>/` and activates the Gemini API key for this session.
   - *(Note: Username persists across sessions; the Passcode clears automatically on any page swap or tab close.)*
3. **Do general research & fill the Lead JSON textarea (`#lead-json-input`)**
   - Do **general research** across the web (company website, product pages, docs, blog posts, news, podcasts, hiring pages, LinkedIn, etc. — do **not** limit research to LinkedIn About/bio).
   - Paste or type a single flat JSON object matching the Input Lead JSON schema below.
4. **Select template & optional resume (bottom of the form)**
   - Click one of the loaded **Template** buttons (or **Other**).
   - By default, no resume is linked. Only if the selected template contains a resume tag (`{{resume_link}}`) will the **Upload resume** option appear (if skipped, it defaults to the user's preloaded resume).
5. **Click `Generate email`**
   - The current tab transitions directly to the **Generated Email JSON** page (`#email-output`) — no new tab is opened.
6. **Read & execute the Output Email JSON**
   - Copy or read the `{ "to", "subject", "body" }` JSON shown on the page and send/execute it through your email inbox.
   - *(Browser Back or the Back button returns to Compose if you need to generate another email.)*

---

## Input Lead JSON Format

Paste a single flat JSON object into `#lead-json-input`. Every value must be a plain UTF-8 string (use `""` for any unknown optional field; no `null`, arrays, or nested objects):

```json
{
  "linkedin_url": "https://www.linkedin.com/in/alex-rivera/",
  "name": "Alex Rivera",
  "email": "alex@acme.com",
  "secondary_email": "alex.rivera@acme.com",
  "role": "Staff Software Engineer",
  "company_name": "Acme",
  "company_url": "https://acme.com",
  "company_summary": "Acme builds developer infrastructure for real-time AI inference and model deployment.",
  "additional_context": "Saw your recent post about scaling GPU inference queues.",
  "useful_company_summary": "Acme recently expanded its low-latency GPU serving platform, making inference queue scaling and reliability a core priority for Alex's infrastructure team."
}
```

### Input Field Rules

- `linkedin_url`: Full LinkedIn profile URL (`https://www.linkedin.com/in/...`), or `""` if unavailable.
- `name`: Recipient's full name (`First Last`).
- `email`: Primary email address (lowercase, or `""` if unknown).
- `secondary_email`: Optional backup/second email address (or `""` if none).
- `role`: Recipient's current / most recent job title.
- `company_name`: Recipient's current / most recent employer name.
- `company_url`: Official website URL of the employer (`https://...`).
- `company_summary`: Concise summary of what the company builds/does from **general research** (company site, docs, news, product pages, LinkedIn — not limited to LinkedIn About/bio).
- `additional_context`: Optional personalized opener hook from general research (recent post, blog, launch, hiring signal, open role, or news; `""` if none).
- `useful_company_summary`: General research explaining **how `additional_context` relates to the company** — connecting the hook/context to the company's product direction, recent initiatives, or team priorities.

---

## Output Email JSON Format

After clicking **Generate email**, the current tab displays strictly this 3-key JSON object:

```json
{
  "to": "lakshman.r.2008@gmail.com",
  "subject": "quick note re: acme |--> alex@acme.com alex.rivera@acme.com",
  "body": "Hi Alex,\n\nSaw your recent post about scaling GPU inference queues..."
}
```

- `to`: Destination inbox for the submitted user (`lakshman.r.2008@gmail.com` for `lakshman`, `Karthik.rnag@gmail.com` for `karthik`).
- `subject`: Generated subject line followed by `|-->` and the recipient email address(es) separated by a space (`<subject> |--> <email1> <email2>`).
- `body`: Final plain-text email body ready to send.
