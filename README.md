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

## Voice input

Click **Speak** under **Voice / role context** on the Compose page to dictate the gist of the email (for example, an open role you spotted or a specific angle). Uses the browser Web Speech API (`SpeechRecognition`). If left blank, email generation sticks to the standard minimal-context approach.

## Personal workspace (`/lakshman`)

- Default route (`/`): uses isolated browser `localStorage` for anyone visiting.
- Personal route (`/lakshman`): uses its own isolated `localStorage` namespace **and** automatically loads preset context documents from `public/presets/lakshman/`:
  - `manifest.json` — default profile info and list of preset docs
  - `about.md`, `projects.md`, `goals.md` — toggleable background documents

Edit those files in the repo to update the preloaded context across all devices automatically. You can also add quick browser-only notes directly inside the UI under **Preloaded context → Add**.

## Markdown templates (`[fixed]` & `{{ai: ...}}`)

Open **Templates** to pick a built-in starter (including **Two-Internship Outreach**), upload your own `.md` template, or edit and download templates.

- Wrap locked lines that must never change in `[fixed]...[/fixed]` (or `<!-- fixed -->...<!-- /fixed -->`).
- Mark AI-editable sections with `{{ai: short instruction}}`.
- Supported variables: `{{recipient_first_name}}`, `{{recipient_name}}`, `{{company}}`, `{{sender_name}}`, `{{sender_link}}`.

In server-side AI mode (`api/generate-email.ts`), the model only fills the `{{ai: ...}}` slots and the server reassembles the email programmatically so every `[fixed]` block stays 100% verbatim.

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
