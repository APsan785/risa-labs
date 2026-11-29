# Sponsorship Growth Center: Vercel + Supabase deploy

The same app as the Claude artifact (identical `index.html`), with three small server routes so anyone can use it without a Claude account:

| Route | Does | Secret it holds |
|---|---|---|
| `api/config` | Tells the page which server features are on | none returned |
| `api/data` | Shared saves in one Supabase table (`gc_docs`) | `SUPABASE_SERVICE_ROLE_KEY` |
| `api/chat` | Forwards one model round to Anthropic (Claude) or Gemini | `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` |

The AI analyst's tools still run **in the page**, over the live data, exactly as in the artifact. The server only adds the API key. Every visitor sees the same data; other people's changes appear within 15 seconds.

## Deploy in about 20 minutes

### 1. Supabase (about 5 min)
1. supabase.com → New project (free plan). Any name and region; save the database password somewhere.
2. Left menu **SQL Editor** → New query → paste `supabase/schema.sql` → **Run**. You should see "Success. No rows returned".
3. **Project Settings → API**: copy the **Project URL** and the **service_role** key (not the anon key).

### 2. Model key (about 3 min)
- **Recommended, same model family as the artifact:** console.anthropic.com → API Keys → Create key. Add a few dollars of credit under Billing and set a monthly spend limit. Check the exact model id under Models; the default is `claude-sonnet-5-5`.
- **Free fallback:** aistudio.google.com → Get API key. Set `GEMINI_API_KEY` (and leave `ANTHROPIC_API_KEY` unset, or set `AI_PROVIDER=gemini`).

### 3. Vercel (about 5 min). Pick one route.

**A. GitHub (easiest to update later)**
1. Create a new GitHub repo and upload everything in this folder (keep `api/` and `supabase/` as folders).
2. vercel.com → Add New → Project → import the repo. Framework preset: **Other**. Leave the build and output settings empty.
3. Before deploying, open **Environment Variables** and add:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ANTHROPIC_API_KEY`
   - `ANTHROPIC_MODEL` (optional)
   - `RESET_TOKEN` (optional, recommended)
4. **Deploy**.

**B. CLI**
```bash
npm i -g vercel
cd sponsorship-growth-center
vercel                       # log in, accept defaults, framework "Other"
vercel env add SUPABASE_URL production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add ANTHROPIC_API_KEY production
vercel env add RESET_TOKEN production      # optional
vercel --prod
```
Environment variables only apply to new deployments: redeploy after adding or changing one.

### 4. First run (about 2 min)
1. Open `https://<your-app>.vercel.app/api/config`. It should show `{"db":true,"ai":"anthropic",...}`.
2. Open the app. The header badge says **Shared database**, and a banner says the database is empty. Click **Load the demo data**.
3. The chat header should read **Claude · live tools**.

### 5. Smoke test (about 5 min) before you share the link
- [ ] Execute → Invoices → **Mark paid** on an unpaid invoice → reload: it stays paid, and Overview cash rises.
- [ ] Open the link in a second browser: the same change shows (within 15 s).
- [ ] Ask: "Why is cash behind plan this week, and what should we do?" Expect a tool trace and a drafted task. Press **Confirm**: the task appears under Execute → Tasks, tagged "from analyst".
- [ ] Follow-up: "Which of those matters most?" → it uses the earlier context.
- [ ] Ask: "What was sponsor satisfaction last year?" → it says the data can't answer.
- [ ] Ask: "In 2025, which campaign had the best prospect-to-signed rate?" → it queries `history2025.campaign_funnel`.

## Before you send it to reviewers
- Set `RESET_TOKEN`. Without it, anyone can press "Reset shared data to demo".
- Model calls are rate-limited per visitor (`CHAT_ROUNDS_PER_MINUTE`, default 40; one question uses 2–5 rounds). Each question costs a few cents on your Anthropic account; the spend limit caps the worst case.
- Keep the Claude artifact link as a second option, and a short screen recording as a backup.

## Troubleshooting
| Symptom | Fix |
|---|---|
| Badge says "This browser" | `/api/config` shows `db:false`: add both Supabase variables, then redeploy |
| "Save failed" or "Supabase read failed" | Wrong key (use **service_role**), or `schema.sql` not run |
| Chat says "No model is available" | `/api/config` shows `ai:null`: add the key, then redeploy |
| Chat error mentions the model | Set `ANTHROPIC_MODEL` to an id listed in your Anthropic console |
| Chat error 401 | The API key is wrong, or has no credit |
| Error 429 | Rate limit: wait a minute, or raise `CHAT_ROUNDS_PER_MINUTE` |
| Reset refused | Enter the `RESET_TOKEN` in the confirm dialog |

## Local run
`npm i -g vercel && vercel dev` with a `.env.local` copied from `.env.example`.
