# Cold Email Max — Muse Skill

## 1. Research and Build Input JSON

Receive the link and additional context. Perform **complete, comprehensive, and useful** general web research across all relevant public sources (not limited to LinkedIn About/bio) and do a thorough, high-quality job filling out every field accurately in this flat JSON object (all values must be UTF-8 strings; use `""` only if genuinely unavailable):

```json
{
  "linkedin_url": "",
  "name": "",
  "email": "",
  "secondary_email": "",
  "role": "",
  "company_name": "",
  "company_url": "",
  "company_summary": "",
  "additional_context": "",
  "useful_company_summary": ""
}
```

| Field | What Should Go In It |
| :--- | :--- |
| `linkedin_url` | Full LinkedIn profile URL (`https://www.linkedin.com/in/...`), or `""` if unavailable. |
| `name` | Recipient's full name (`First Last`). |
| `email` | Primary email address (lowercase, or `""` if unknown). |
| `secondary_email` | Optional second/backup email address (or `""` if none). |
| `role` | Recipient's current / most recent job title. |
| `company_name` | Recipient's current / most recent employer name. |
| `company_url` | Official website URL of the employer (`https://...`). |
| `company_summary` | Concise summary of what the company builds/does from general research (not limited to LinkedIn About/bio). |
| `additional_context` | Optional personalized opener hook from general research (recent post, blog, launch, hiring signal, open role, or news; `""` if none). |
| `useful_company_summary` | General research explaining how `additional_context` relates to the company — connecting the hook/context to the company's product direction, initiatives, or team priorities. |

## 2. Navigate and Secure Sign In

1. Open `https://laxexe.github.io/ColdEmailMax/`.
2. Use the **Secure Credentials** sign-in at the top of the page only — do not click any other navigation tabs, links, or buttons:
   - Enter **Username** (`#cred-username`).
   - Enter **Passcode (API key)** (`#cred-passcode`).
   - Click **Submit**.

## 3. Fill Form and Generate

1. Paste the JSON object into `#lead-json-input`.
2. Click the loaded **Template** button that best fits the purpose of the email based on the JSON — do **not** click **Other**.
3. If an **Upload resume** field appears, upload the resume.
4. Click **Generate email**.

## 4. Send via Muse Mail

1. Read the generated JSON (`to`, `subject`, `body`) on the current page.
2. From Muse Mail, send an email to `to` with the exact `subject` and `body`.
