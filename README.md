# RoleLog Scraper

Local tool that collects recently posted jobs from company career pages and builds a
ready-to-paste caption for the RoleLog LinkedIn page.

## Run it

```bash
npm install
npm run dev          # open http://localhost:3000
```

1. **Generate**: click **Start**. Recent, not-yet-used jobs appear grouped by company, and the top 2 per company are pre-ticked.
2. Tick or untick jobs. The caption on the right updates live.
3. Click **Copy & mark as used** to copy the caption and save those jobs, so they never show up again.
4. **Used jobs**: every job that went into a post, with search and database-level pagination.

The data lives in `data/rolelog.db` (SQLite). Back it up by copying that file.

## Add a company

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
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
