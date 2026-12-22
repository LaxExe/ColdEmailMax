# cold email max

Single-page guided cold email builder. Walk through 5 clean steps to generate a short, natural plain-text email and open it straight in Gmail or your mail app.

- **No accounts, no login, no history clutter** — everything runs locally in your browser.
- **SimpleDo-inspired UI** — clean monochrome surfaces, hairline borders, mobile-friendly layout.
- **Zero client-side API keys** — AI generation, website scanning, and LinkedIn enrichment run through the server-side proxy in `api/`. Until connected, the app runs smoothly in **Template Mode**.

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Open single-page guided cold email builder |
| `/storage` | General & simple cold email template library + explainer of how `[fixed]` and `{{ai: ...}}` work |
| `/lakshman` | Private workspace preloaded from `public/presets/lakshman/` |
| `/lakshman/storage` | Lakshman's preset & custom templates + general starters |
| `/karthik` | Private workspace preloaded from `public/presets/karthik/` |
| `/karthik/storage` | Karthik's preset & custom templates + general starters |

## Guided 5-step flow

1. **Person** — Paste a LinkedIn URL (auto-fills name immediately; server enrichment pulls role/company/email when configured). Role and email are optional.
2. **Company** — Paste a company URL and it auto-scans company name and a brief 1-line blurb.
3. **Additional context** — Pick a trigger chip (`LinkedIn post`, `Team hiring`, `Open role`, `Recent news`) or hit **Speak** to dictate your hook.
4. **Template & length** — Choose a template (or edit/create one inline) and pick `Ultra-short (~60w)` or `Short (~100w)`.
5. **Resume** — Drop a custom-fitted resume (PDF, TXT, MD, DOC, DOCX). On `/lakshman` and `/karthik`, falls back automatically to the preloaded resume and includes toggleable preset context notes.

## How templates work

- Wrap locked lines that must never change in `[fixed]...[/fixed]`.
- Mark AI-editable sections with `{{ai: short instruction}}`.
- Supported variables: `{{recipient_first_name}}`, `{{recipient_name}}`, `{{company}}`, `{{sender_name}}`, `{{sender_link}}`.

In server-side AI mode (`api/generate-email.ts`), the model only fills the `{{ai: ...}}` slots and the server splices them back programmatically so every `[fixed]` block stays 100% verbatim.

## Local development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Connecting server-side API keys

GitHub Pages only hosts static files, so secret keys must **never** be placed in `VITE_*` variables or frontend code. Deploy `api/` to a serverless host (e.g. Vercel) and set:

- One AI key: `GEMINI_API_KEY`, `OPENAI_API_KEY`, or `ANTHROPIC_API_KEY`
- Optional LinkedIn enrichment key: `APOLLO_API_KEY` or `PDL_API_KEY`
- Optional `ALLOWED_ORIGIN` (defaults to `https://laxexe.github.io,http://localhost:5173`)

Then paste the deployed URL into **Settings → Backend API**.
