# cold email max

Single-page guided cold email builder running purely on **GitHub Pages** with Google Gemini's cheapest Flash-Lite model (`gemini-3.5-flash-lite`, with `gemini-2.5-flash-lite` fallback).

- **No server required** — runs directly on GitHub Pages with a linear JSON lead layout and full JSON paste/edit.
- **Secure Credentials bar at the top** — enter a **Username** (persisted in `localStorage`) to load that user's preloaded context, resumes, links, and templates from `public/users/<username>/`, and enter your **Passcode / Gemini API key** (stored strictly in memory — cleared automatically whenever you swap pages or close the tab).
- **SimpleDo-inspired UI** — clean monochrome surfaces, unboxed draft canvas, hairline borders.

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Unified Cold Email Builder (switches user context dynamically via the top Username bar) |
| `/agents` | `.agents` tab — complete JSON schema, extraction rules, and `.agents/lead-json-spec.md` |
| `/storage` | Unified template library showing the active user's preloaded & custom templates |

## Public User Storage (`public/users/<username>/`)

All per-user context, multiple resume kinds, links, and independent copies of starter templates live inside `public/users/<username>/` (e.g., `public/users/lakshman/` and `public/users/karthik/`):

```text
public/users/<username>/
├── manifest.json            # Registers profile (name, email, intro), linksFile, resumes[], templates[], documents[]
├── context/
│   ├── links.json           # Preloaded {{github_url}}, {{website_url}}, {{linkedin_url}}, and custom_tags[]
│   ├── about.md             # Who you are: short bio, school/role, core technical interests
│   ├── projects.md          # Projects & experience: concise bullets + metrics + stack for AI selection
│   └── goals.md             # Outreach goals: target roles, availability dates, preferred ask
├── resumes/
│   ├── general.md           # Default general resume highlights
│   ├── swe.md               # Software engineering resume highlights
│   └── ml-ai.md             # ML / AI resume highlights
└── templates/
    ├── general-cold-email.md # User's own copy of the general cold email template (public-only)
    └── coffee-chat.md        # User's own copy of the coffee chat / role inquiry template (public-only)
```

Use link tags inside any template with `{{github_url}}`, `{{website_url}}`, `{{linkedin_url}}`, `{{resume_link}}`, or `{{<custom_key>}}`.

## How templates work

- Wrap locked lines that must never change in `[fixed]...[/fixed]`.
- Mark AI-editable sections with `{{ai: short instruction}}`.
- When Gemini is connected, it fills only the `{{ai: ...}}` slots and the app splices them back programmatically so every `[fixed]` block stays 100% verbatim.

## Local development

```bash
cp .env.example .env   # add your GEMINI_API_KEY locally (never committed)
npm install
npm run dev
```

Build for GitHub Pages:

```bash
npm run build
```

## Gmail Extension (`muse-draft-extension/`)

The included **Muse Draft Forwarder** Chrome extension detects Cold Email Max emails in Gmail whose subject follows `<subject> |--> <email1> <email2>` and displays one-click **Draft to ...** buttons in the bottom-right corner to open a clean Gmail compose window with the `|-->` routing stripped.

See [muse-draft-extension/README.md](muse-draft-extension/README.md) for installation, optional `ALLOWED_SENDER` restriction, and usage instructions.

## Local LinkedIn Scraper (Optional Flask Server)

GitHub Pages is static-only and cannot run Playwright or Python, so LinkedIn profile scraping runs through a lightweight local Flask server in `local-scraper/` powered by [`joeyism/linkedin_scraper`](https://github.com/joeyism/linkedin_scraper) (v3+ Playwright).

When the local server is running on `http://127.0.0.1:8787`, clicking **Lookup** in Step 01 (from either GitHub Pages or `npm run dev`) scrapes the LinkedIn profile and auto-fills:

- **Full name** (`person.name`)
- **Most recent employer** (`person.experiences[0].institution_name`)
- **Company website URL** (follows `person.experiences[0].linkedin_url` via `CompanyScraper` → `company.website`)
- **Company summary / bio** (`company.about_us` → fills Step 02's 1-line summary field)
- **Most recent job role** (`person.experiences[0].position_title`)
- **Most recent role description** (`person.experiences[0].description`)

If the local server is not running, **Lookup** falls back cleanly to extracting the name from the LinkedIn URL slug.

### Prerequisites

- Python **3.9+**
- A LinkedIn account to generate a local authenticated session (`linkedin_session.json`, gitignored)

### Setup

```bash
cd local-scraper
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
```

### 1. Create your LinkedIn session (one-time)

```bash
python create_session.py
```

This opens a Chromium window to LinkedIn's login page. Sign in manually (including any 2FA/CAPTCHA) and wait until your feed loads. The script saves your cookies to `local-scraper/linkedin_session.json` (never committed to git).

### 2. Start the Flask server

```bash
python server.py
```

By default it listens on `http://127.0.0.1:8787`.

### 3. Use with GitHub Pages

1. Keep `python server.py` running in a terminal on your computer.
2. Open your GitHub Pages app in **Chrome, Brave, Arc, or Firefox** (Safari may block HTTPS → `http://127.0.0.1`). If Chromium prompts to allow local network access, click **Allow**.
3. Paste any `linkedin.com/in/...` URL in Step 01 and click **Lookup** to auto-fill name, employer, company URL, company bio, role, and role description.
4. If LinkedIn cookies expire later, re-run `python create_session.py` to refresh `linkedin_session.json`.

#### Environment Variables (optional)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `SCRAPER_HOST` | `127.0.0.1` | Bind host |
| `SCRAPER_PORT` | `8787` | Bind port |
| `SCRAPER_HEADLESS` | `true` | Set `false` to watch Playwright scrape in a visible window |
| `LINKEDIN_SESSION_PATH` | `local-scraper/linkedin_session.json` | Path to saved LinkedIn session cookies |

### API Spec

CORS (`*`) and `Access-Control-Allow-Private-Network: true` are enabled so the HTTPS GitHub Pages site can call `http://127.0.0.1:8787` directly from your browser.

#### `GET /health`

Check server and session status.

```json
{
  "ok": true,
  "sessionFound": true,
  "sessionPath": "/path/to/local-scraper/linkedin_session.json"
}
```

#### `POST /scrape`

Request body:

```json
{
  "url": "https://www.linkedin.com/in/username/"
}
```

Success response (`200 OK`):

```json
{
  "ok": true,
  "linkedinUrl": "https://www.linkedin.com/in/username/",
  "name": "Jane Doe",
  "company": "Acme Corp",
  "companyUrl": "https://acme.com",
  "companyAbout": "Acme builds distributed developer tools for modern engineering teams.",
  "companyLinkedinUrl": "https://www.linkedin.com/company/acme-corp/",
  "role": "Senior Software Engineer",
  "description": "Leading backend infrastructure and distributed systems...",
  "location": "San Francisco, CA",
  "about": "..."
}
```

Error responses:
- `400 Bad Request` — invalid LinkedIn URL or missing `linkedin_session.json`
- `500 Internal Server Error` — Playwright scrape error (e.g. expired session; re-run `python create_session.py`)
