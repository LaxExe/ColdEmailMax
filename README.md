# cold email max

Single-page guided cold email builder running purely on **GitHub Pages** with Google Gemini's cheapest Flash-Lite model (`gemini-3.5-flash-lite`, with `gemini-2.5-flash-lite` fallback).

- **No accounts, no login, no server required** — runs directly on GitHub Pages.
- **No exposed `.env` or secrets** — `.env` is gitignored and used only by `npm run dev` locally. On GitHub Pages, paste your Gemini key inside **Settings** (stored strictly in your own browser's `localStorage`).
- **SimpleDo-inspired UI** — clean monochrome surfaces, unboxed draft canvas, hairline borders.

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Open single-page guided cold email builder |
| `/storage` | General template library + explainer of how `[fixed]` and `{{ai: ...}}` work |
| `/lakshman` | Private workspace preloaded from `public/presets/lakshman/` |
| `/lakshman/storage` | Lakshman's preset & custom templates |
| `/karthik` | Private workspace preloaded from `public/presets/karthik/` |
| `/karthik/storage` | Karthik's preset & custom templates |

## Preloaded links & tags (`public/presets/<workspace>/links.json`)

Each private workspace loads all of its link tags automatically from `public/presets/<workspace>/links.json`:

```json
{
  "github_url": "https://github.com/you",
  "website_url": "https://yoursite.com",
  "linkedin_url": "https://linkedin.com/in/you",
  "resume_link": "https://yoursite.com/resume.pdf",
  "custom_tags": [
    { "key": "portfolio_url", "url": "https://yoursite.com/work" }
  ]
}
```

Use them inside any template with `{{github_url}}`, `{{website_url}}`, `{{linkedin_url}}`, `{{resume_link}}`, or `{{<custom_key>}}`.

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
