# cold email max

Minimalist cold email helper for finding likely email addresses, scanning a company URL for a brief 1-line blurb, drafting short plain-text emails, and opening them straight in Gmail or your mail app.

- **No accounts, no login** — everything saves locally in your browser (`localStorage`).
- **SimpleDo-inspired UI** — clean monochrome surfaces, hairline borders, mobile-first navigation.
- **Zero client-side API keys** — AI generation and website scanning run through a separate server-side proxy in `api/`. Until connected, the app runs smoothly in **Template Mode**.

Live site: https://laxexe.github.io/ColdEmailMax/

## Local development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Connecting server-side AI keys

GitHub Pages only hosts static files, so secret AI API keys must **never** be placed in `VITE_*` variables or frontend code.

Deploy the `api/` folder to a serverless host (for example, Vercel) and set **one** of these server-side environment variables:

- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`

Optionally set `ALLOWED_ORIGIN` (defaults to `https://laxexe.github.io,http://localhost:5173`).

Then paste the deployed backend URL into **Settings → API base URL** in the app (or set the public build-time variable `VITE_API_BASE_URL` when building).

### API endpoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Reports whether a server-side AI provider key is configured |
| `/api/company-info` | `POST` | Fetches a public company URL server-side and returns a short 1-line blurb |
| `/api/find-email` | `POST` | Generates ranked email pattern candidates and checks DNS MX records |
| `/api/generate-email` | `POST` | Generates a concise cold email using your server-side AI key |

## Deployment

Pushes to `main` automatically build and deploy `./dist` to GitHub Pages via `.github/workflows/deploy.yml`.
