# RoleLog Scraper

Collects recently posted jobs from company career pages and builds a ready-to-paste
caption for the RoleLog LinkedIn page, plus "Who's hiring in ..." image posts. Runs on **Vercel**, data in **Supabase** (Postgres),
behind a username/password login.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and JWT_SECRET
npm run user:create -- <username>   # first time only
npm run dev                  # open http://localhost:3000 and sign in
```

### Caption generator

1. Pick a role (All / Tech / Non-tech), a time range and the companies in the side filter (all by default; untick **All companies** to choose from a list), then click **Scrape jobs**.
   The globe button opens a world map to choose countries (all by default). Jobs that are remote without a country, or "Global", match every country;
   "Remote, Canada" only matches Canada. Jobs with an unclear location only show with **All countries**.
   **Experience** uses the fewest years a job asks for, read from its description. About a quarter of jobs don't say; those only show with **Any**.
   It checks companies in order until it finds 10 with recent, not-yet-used jobs. **Load another 10 companies** continues from there.
2. Each company shows 3 jobs; **Load more roles** shows more. Up to 2 per company are pre-ticked while the caption fits LinkedIn's 3,000 characters.
   The caption contains the ticked jobs that match the current filters.
3. Click **Copy & mark as used** to copy the caption and save those jobs, so they never show up again.
4. **Used jobs**: every job that went into a post, with search and database-level pagination.

### Post generator

Makes 4:5 images for social media. Switch between the two types at the top right.

**Metrics post**: open roles per company.

1. Pick an industry (fintech, edtech, healthtech, AI, climate & energy) and click **Get counts**.
   Every company in that industry is checked live and ranked by its number of open roles.
2. Use **Top 10 / 20 / 30**, or tick and untick companies yourself (30 at most).
3. Use the arrows beside the image to switch template: **Tiles** (sized by open roles), **Rows** (black and white
   list with the RoleLog logo; icons and lines in each company's color) or **Cards** (report with the top 6 in large cards).
4. Edit the headline, subtitle and footer if needed, then **Download PNG** (4:5, 2160 x 2700).

To add a metrics template, write a draw function in `src/post/templates/` and list it in `src/post/draw.ts`.

**Static post**: a short title on a folder. Choose the background, bottom highlight and icon colors (4 ready-made, or
any other), a ready-made or custom title, one of 5 icon layouts (or **Shuffle**) and the tape text (empty = no tape), then **Download PNG**. Colors, titles and layouts are in
`src/post/static/options.ts`; the pictures are next to it.

This doesn't mark any job as used. Icons come from Google's public favicon service, fetched by the server.

## Deploy (Supabase + Vercel)

1. **Supabase**: create a project. Optional: run [supabase/schema.sql](supabase/schema.sql) in the SQL Editor
   (the app creates the tables on first request anyway).
2. Copy **Connect → Transaction pooler** connection string (port 6543) into `.env.local` as `DATABASE_URL`,
   and generate a `JWT_SECRET` (see [.env.example](.env.example)).
3. Create your login: `npm run user:create -- <username>`.
4. Old local data? `npm run migrate:sqlite` copies `data/rolelog.db` into Supabase (safe to re-run).
5. **Vercel**: *Add New → Project*, import the GitHub repo, add `DATABASE_URL` and `JWT_SECRET`
   under *Environment Variables*, deploy. Every push to `main` redeploys.

## Security

- **No public sign-up.** Users are created from the terminal (`npm run user:create`). Passwords are hashed with bcrypt (cost 12).
- **JWT sessions** in `HttpOnly`, `Secure`, `SameSite=Strict` cookies: a 15-minute access token plus a 7-day refresh token
  (rotated on use, only sent to `/api/auth/*`). Tokens are HS256 with a pinned algorithm, issuer, audience and type.
- **Revocation**: logging out or changing the password bumps the user's `token_version`, which kills every session on every device.
- **Brute-force protection**: 5 wrong passwords lock the account for 15 minutes, and 10 failures per IP in 15 minutes are blocked.
  Errors are generic and timing is the same whether or not the user exists.
- **Every request is checked twice**: `src/proxy.ts` gates all pages and APIs, and each API route re-verifies the token against the database.
- **CSRF**: `SameSite=Strict` plus an `Origin` check on every POST.
- **Headers**: nonce-based Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy and Permissions-Policy.
- **Database**: Row Level Security is on for every table with no policies, so Supabase's public REST API can't read anything.
  The app connects with the database connection string, which is a server-only secret.

## Add a company

Your own list is in `companies.config.ts` and is checked first. 208 fintech companies are in `companies.fintech.ts`.
Both are used by the Caption generator.

The Post generator uses `companies.fintech.ts`, `companies.edtech.ts`, `companies.healthtech.ts`, `companies.ai.ts`,
`companies.climate.ts`, and companies in `companies.config.ts` that have an `industry`. These need a `domain` (for the icon)
and a `tag` (the small text on the tile). `color` is optional and overrides the tile color.

Most career pages are hosted on an ATS (Greenhouse, Lever, Ashby, Workable,
SmartRecruiters, Recruitee) with a public JSON API, so a company is one line of config.

```bash
npm run detect -- https://company.com/careers
```

Paste the printed line into `companies.config.ts` and fix the `name` as it should appear
in the post. Then test that one company:

```bash
npm run scrape:one -- <company id>
```

If a result says "found via guess", open the sample job URL to check it is the right company.

### Not on a supported ATS?

Copy `src/scrapers/custom/example.ts`, change the selectors, register it in
`src/scrapers/custom/index.ts`, and use `{ ats: "custom", custom: "<key>" }` in the config.
Such sites usually have no posted date, so a job counts as new from the first time the
scraper sees it. The first scrape of such a company is only a baseline.

### Job in the wrong country?

Places are read from the job's location by `src/geo/resolve.ts`. Add missing cities or names to `src/geo/places.ts`.

## Settings (`companies.config.ts`)

| Setting | Meaning |
|---|---|
| `recentDays` | "Posted in last N days" window (also editable in the UI) |
| `maxJobsPerCompany` | Jobs pre-ticked per company |
| `showSalary` | Add `(salary)` after the title when the ATS publishes it |
| `header`, `hashtags` | Caption first line and last line |
| per company `include` / `exclude` | Title keyword filters, e.g. `exclude: ["intern"]` |

## Scripts

| Command | |
|---|---|
| `npm run dev` | UI |
| `npm run scrape [-- ids --days N]` | Scrape from the terminal (does not mark anything as used) |
| `npm run detect -- <url>` | Find the ATS and slug for a careers page |
| `npm run user:create -- <name>` | Create a login (prompts for the password) |
| `npm run migrate:sqlite` | Copy old local SQLite data into Supabase |
| `npm run build:map` | Regenerate the country list and map in `src/geo/` |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
